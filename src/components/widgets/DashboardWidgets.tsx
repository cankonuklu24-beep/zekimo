import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { ChevronLeft, ChevronRight, Clock, Flame, Gauge, Layers, ShieldCheck, Star } from 'lucide-react';
import type {
  DailyStat,
  RawVocabEntry,
  SrsStateRecord,
  UiLanguage,
  VocabularyDeck,
} from '../../types/vocab';
import { t } from '../../lib/i18n';
import { dateKey } from '../../services/vocabStore';
import type { DashboardWidgetId } from '../../lib/widgetStore';
import {
  formatDurationReadable,
  formatHoursBadge,
  getAnnualCalendarData,
  getKpiMetrics,
  getMergedDailyActivity,
  getMonthlyStudyHours,
  getStudyClockData,
  getTodayHourlyActivity,
  getWeekdayLabels,
  intensityLevel,
  mondayWeekdayIndex,
  type UserDailyBreakdownMap,
  type UserHourlyActivityMap,
} from '../../lib/activityLog';
import {
  ActivityComboWidget,
  CardsDonutWidget,
  RetentionCurveWidget,
} from './AdvancedWidgets';

export interface DashboardWidgetDataProps {
  uiLang: UiLanguage;
  dailyStats: Record<string, DailyStat>;
  hourlyBuckets: UserHourlyActivityMap;
  dailyBreakdown: UserDailyBreakdownMap;
  srsMap: Record<string, SrsStateRecord>;
  decks: VocabularyDeck[];
  entries: RawVocabEntry[];
  streak: number;
}

/** Warm bronze-to-gold palette for Study Clock (Widget E) and Study Calendar (Widget F). */
function warmHeatColor(level: 0 | 1 | 2 | 3 | 4): string {
  switch (level) {
    case 0:
      return 'color-mix(in srgb, currentColor 11%, transparent)';
    case 1:
      return '#8a5a2b';
    case 2:
      return '#b8742a';
    case 3:
      return '#de942c';
    case 4:
      return '#f6c244';
  }
}

/** Teal intensity palette for Interactive Activity Heatmap (Widget C). */
function tealHeatColor(level: 0 | 1 | 2 | 3 | 4): string {
  switch (level) {
    case 0:
      return 'color-mix(in srgb, currentColor 12%, transparent)';
    case 1:
      return '#99f6e4';
    case 2:
      return '#2dd4bf';
    case 3:
      return '#0d9488';
    case 4:
      return '#0f766e';
  }
}

/** Theme-adaptive intensity colors for Widget A's GitHub-style annual grid. */
function themeHeatStyle(level: 0 | 1 | 2 | 3 | 4): string {
  switch (level) {
    case 0:
      return 'color-mix(in srgb, currentColor 10%, transparent)';
    case 1:
      return 'color-mix(in srgb, var(--va-accent) 28%, transparent)';
    case 2:
      return 'color-mix(in srgb, var(--va-accent) 52%, transparent)';
    case 3:
      return 'color-mix(in srgb, var(--va-accent) 78%, transparent)';
    case 4:
      return 'var(--va-accent)';
  }
}

/**
 * Builds Monday-first trailing 52-week grid aligned to real calendar dates.
 * Row 0 is ALWAYS Monday, Row 6 is ALWAYS Sunday (handles leap years accurately).
 */
function buildTrailingYearWeeks(
  dailyStats: Record<string, DailyStat>,
  hourlyBuckets: UserHourlyActivityMap,
  localeTag: string,
  weeksCount = 52,
) {
  const merged = getMergedDailyActivity(dailyStats, hourlyBuckets);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  // End on Sunday of the current Monday-first week
  const end = new Date(today);
  end.setDate(end.getDate() + (6 - mondayWeekdayIndex(today)));

  const totalDays = weeksCount * 7;
  const start = new Date(end);
  start.setDate(start.getDate() - totalDays + 1);

  let maxCards = 0;
  const rawDays: Array<{ date: Date; dateStr: string; cards: number; future: boolean }> = [];
  for (let i = 0; i < totalDays; i++) {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    const ds = dateKey(d);
    const future = d.getTime() > today.getTime();
    const cards = future ? 0 : (merged.get(ds)?.cards ?? 0);
    if (cards > maxCards) maxCards = cards;
    rawDays.push({ date: d, dateStr: ds, cards, future });
  }

  const weeks: Array<{
    monthLabel: string | null;
    days: Array<{ dateStr: string; cards: number; level: 0 | 1 | 2 | 3 | 4; future: boolean }>;
  }> = [];

  let prevMonth = -1;
  for (let w = 0; w < weeksCount; w++) {
    const slice = rawDays.slice(w * 7, w * 7 + 7);
    const firstOfMonth = slice.find((x) => x.date.getDate() <= 7);
    let monthLabel: string | null = null;
    if (firstOfMonth && firstOfMonth.date.getMonth() !== prevMonth) {
      prevMonth = firstOfMonth.date.getMonth();
      monthLabel = firstOfMonth.date.toLocaleDateString(localeTag, { month: 'short' });
    }
    weeks.push({
      monthLabel,
      days: slice.map((x) => ({
        dateStr: x.dateStr,
        cards: x.cards,
        level: x.future ? 0 : intensityLevel(x.cards, maxCards),
        future: x.future,
      })),
    });
  }

  return weeks;
}

/* ============================================================================
   WIDGET A — Study Activity, Streak & Annual Heatmap (Compact Desktop-Friendly)
   ============================================================================ */
export function StudyActivityWidget({
  uiLang,
  dailyStats,
  hourlyBuckets,
  streak,
}: DashboardWidgetDataProps) {
  const localeTag = uiLang === 'tr' ? 'tr-TR' : 'en-US';
  const todayStr = dateKey(new Date());
  const todayStat = dailyStats[todayStr];

  const hourly = useMemo(
    () => getTodayHourlyActivity(hourlyBuckets, todayStat),
    [hourlyBuckets, todayStat],
  );
  const weeks = useMemo(
    () => buildTrailingYearWeeks(dailyStats, hourlyBuckets, localeTag, 40),
    [dailyStats, hourlyBuckets, localeTag],
  );
  const weekdays = useMemo(() => getWeekdayLabels(uiLang), [uiLang]);

  const firstLabel =
    hourly.firstActiveHour !== null
      ? `${String(hourly.firstActiveHour).padStart(2, '0')}:00`
      : '00:00';

  return (
    <section className="va-card va-widget-card p-4">
      <div className="grid gap-4 lg:grid-cols-[260px_minmax(0,1fr)] lg:items-center">
        {/* Left: Hourly Study Chart + Streak pill */}
        <div className="flex flex-col justify-between gap-3 lg:border-r lg:pr-4 va-widget-divider">
          <div>
            <div className="flex items-baseline justify-between gap-2">
              <h3 className="va-widget-title">
                {t(uiLang, 'Study Activity', 'Çalışma Aktivitesi')}
              </h3>
              <p className="text-[10px] font-extrabold uppercase tracking-[0.12em] opacity-75 tabular-nums">
                <span className="va-widget-num text-xs">{hourly.totalCards.toLocaleString(localeTag)}</span>{' '}
                {t(uiLang, 'CARDS', 'KART')} ·{' '}
                <span className="va-widget-num text-xs">{hourly.totalMinutes.toLocaleString(localeTag)}</span>{' '}
                {t(uiLang, 'MIN', 'DK')}
              </p>
            </div>

            <div className="mt-3 flex h-16 items-end gap-[2px]">
              {hourly.hours.map((h) => {
                const active = h.cards > 0;
                const heightPct = active
                  ? Math.max(18, Math.round((h.cards / Math.max(1, hourly.maxCards)) * 100))
                  : 0;
                return (
                  <div
                    key={h.hour}
                    className="flex h-full min-w-0 flex-1 flex-col items-center justify-end"
                    title={`${String(h.hour).padStart(2, '0')}:00 · ${h.cards} ${t(uiLang, 'cards', 'kart')}`}
                  >
                    {active ? (
                      <>
                        <span className="va-widget-num mb-0.5 text-[9px] leading-none opacity-80">
                          {h.cards}
                        </span>
                        <div
                          className="w-full max-w-[10px] rounded-t-xs transition-all duration-300"
                          style={{ height: `${heightPct}%`, backgroundColor: 'var(--va-accent)' }}
                        />
                      </>
                    ) : (
                      <div
                        className="h-[2px] w-full max-w-[8px] rounded-full"
                        style={{ backgroundColor: 'color-mix(in srgb, currentColor 18%, transparent)' }}
                      />
                    )}
                  </div>
                );
              })}
            </div>

            <div className="va-widget-divider mt-1.5 flex items-center justify-between border-t pt-1 text-[9px] font-extrabold uppercase tracking-[0.14em] opacity-55">
              <span>{firstLabel}</span>
              <span>{t(uiLang, 'NOW', 'ŞİMDİ')}</span>
            </div>
          </div>

          {/* Centered Streak Counter */}
          <div className="va-inset flex items-center justify-center gap-2.5 px-3 py-2">
            <span
              className="flex h-8 w-8 items-center justify-center rounded-xl"
              style={{ backgroundColor: 'var(--va-accent-soft)', color: 'var(--va-accent)' }}
            >
              <Flame className="h-4 w-4" fill="currentColor" aria-hidden="true" />
            </span>
            <span className="va-widget-num text-2xl" style={{ color: 'var(--va-accent)' }}>
              {streak}
            </span>
            <span className="text-[10px] font-extrabold uppercase tracking-[0.14em] opacity-65">
              {t(uiLang, 'Day Streak', 'Günlük Seri')}
            </span>
          </div>
        </div>

        {/* Right: Monday-aligned Annual Contribution Heatmap */}
        <div className="min-w-0 overflow-x-auto pb-0.5">
          <div className="inline-flex min-w-full flex-col gap-1">
            <div className="flex items-center gap-[3px] pl-5 text-[9px] font-bold opacity-55">
              {weeks.map((w, idx) => (
                <div key={idx} className="w-[10px] shrink-0 overflow-visible whitespace-nowrap">
                  {w.monthLabel ?? ''}
                </div>
              ))}
            </div>

            <div className="flex gap-1.5">
              <div className="flex w-3.5 shrink-0 flex-col justify-between py-[1px] text-[9px] font-extrabold opacity-60">
                {weekdays.map((wd, i) => (
                  <span
                    key={i}
                    title={wd.full}
                    aria-label={wd.full}
                    className="h-[10px] text-center leading-[10px]"
                  >
                    {wd.short}
                  </span>
                ))}
              </div>

              <div className="flex gap-[3px]">
                {weeks.map((week, wi) => (
                  <div key={wi} className="flex flex-col gap-[3px]">
                    {week.days.map((day) => (
                      <span
                        key={day.dateStr}
                        title={`${day.dateStr}: ${day.cards} ${t(uiLang, 'cards', 'kart')}`}
                        className="block h-[10px] w-[10px] rounded-[2px] transition-colors"
                        style={{
                          backgroundColor: day.future ? 'transparent' : themeHeatStyle(day.level),
                        }}
                      />
                    ))}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ============================================================================
   WIDGETS B1–B4 — Four Independent, Theme-Harmonized Universal KPI Widgets
   Typography, icon scale, star size, and centering adapt continuously to each
   widget's actual rendered width & height via ResizeObserver.
   ============================================================================ */
function useContainerSize<T extends HTMLElement>() {
  const ref = useRef<T | null>(null);
  const [size, setSize] = useState<{ width: number; height: number }>({ width: 220, height: 112 });

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const update = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setSize((prev) =>
          Math.abs(prev.width - rect.width) > 2 || Math.abs(prev.height - rect.height) > 2
            ? { width: rect.width, height: rect.height }
            : prev,
        );
      }
    };
    update();

    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  return { ref, ...size };
}

function KpiTileFrame({
  label,
  icon,
  value,
  unit,
  renderStars,
}: {
  label: string;
  icon: ReactNode;
  value: string;
  unit?: string;
  renderStars?: (starPx: number) => ReactNode;
}) {
  const { ref, width, height } = useContainerSize<HTMLElement>();

  // Continuous responsive typography based on actual rendered container dimensions
  const isExpanded = width >= 270 || height >= 150;
  const isLarge = width >= 360 || height >= 200;
  const lengthPenalty = value.length > 6 ? 0.84 : value.length > 4 ? 0.92 : 1;
  const baseScale = Math.min(width * 0.145, height * 0.285);
  const valueFontPx = Math.round(Math.max(20, Math.min(54, baseScale * lengthPenalty)));
  const unitFontPx = Math.round(Math.max(12, Math.min(20, valueFontPx * 0.44)));
  const labelFontPx = Math.round(Math.max(10.5, Math.min(14.5, 10.5 + (valueFontPx - 20) * 0.12)));
  const badgePx = Math.round(Math.max(26, Math.min(42, 26 + (valueFontPx - 20) * 0.42)));
  const starPx = Math.round(Math.max(13, Math.min(23, 13 + (valueFontPx - 20) * 0.28)));
  const padPx = isLarge ? 22 : isExpanded ? 18 : 14;

  return (
    <section
      ref={ref}
      aria-label={label}
      style={{ padding: `${padPx}px` }}
      className={`va-card va-widget-card va-kpi-tile flex h-full w-full flex-col overflow-hidden ${
        isExpanded ? 'items-center justify-center text-center' : 'justify-between'
      }`}
    >
      <div
        className={`flex items-center gap-2 ${
          isExpanded ? 'justify-center' : 'w-full justify-between'
        }`}
      >
        {isExpanded && (
          <span
            className="flex shrink-0 items-center justify-center rounded-xl transition-all"
            style={{
              width: `${badgePx}px`,
              height: `${badgePx}px`,
              backgroundColor: 'var(--va-accent-soft)',
              color: 'var(--va-accent)',
            }}
          >
            {icon}
          </span>
        )}
        <span
          className="va-widget-title truncate"
          style={{ fontSize: `${labelFontPx}px` }}
        >
          {label}
        </span>
        {!isExpanded && (
          <span
            className="flex shrink-0 items-center justify-center rounded-lg"
            style={{
              width: `${badgePx}px`,
              height: `${badgePx}px`,
              backgroundColor: 'var(--va-accent-soft)',
              color: 'var(--va-accent)',
            }}
          >
            {icon}
          </span>
        )}
      </div>

      <div
        className={`flex flex-col ${isExpanded ? 'items-center' : 'items-start'}`}
        style={{ marginTop: isExpanded ? `${Math.round(Math.min(18, height * 0.06))}px` : '8px' }}
      >
        <p
          className="va-widget-num leading-none tracking-tight"
          style={{ fontSize: `${valueFontPx}px` }}
        >
          {value}
          {unit && (
            <span
              className="ml-1.5 font-bold opacity-65"
              style={{ fontSize: `${unitFontPx}px` }}
            >
              {unit}
            </span>
          )}
        </p>
        {renderStars && (
          <div style={{ marginTop: isExpanded ? '10px' : '6px' }}>
            {renderStars(starPx)}
          </div>
        )}
      </div>
    </section>
  );
}

export function StudiedKpiWidget({
  uiLang,
  dailyStats,
  hourlyBuckets,
  srsMap,
}: DashboardWidgetDataProps) {
  const localeTag = uiLang === 'tr' ? 'tr-TR' : 'en-US';
  const kpi = useMemo(
    () => getKpiMetrics(dailyStats, hourlyBuckets, srsMap),
    [dailyStats, hourlyBuckets, srsMap],
  );
  return (
    <KpiTileFrame
      label={t(uiLang, 'STUDIED', 'ÇALIŞILAN')}
      icon={<Layers className="h-[52%] w-[52%]" aria-hidden="true" />}
      value={kpi.totalCards.toLocaleString(localeTag)}
      unit={t(uiLang, 'cards', 'kart')}
    />
  );
}

export function TimeKpiWidget({
  uiLang,
  dailyStats,
  hourlyBuckets,
  srsMap,
}: DashboardWidgetDataProps) {
  const kpi = useMemo(
    () => getKpiMetrics(dailyStats, hourlyBuckets, srsMap),
    [dailyStats, hourlyBuckets, srsMap],
  );
  const decimalMinutes = (kpi.totalDurationMs / 60_000).toFixed(1);
  return (
    <KpiTileFrame
      label={t(uiLang, 'TIME', 'SÜRE')}
      icon={<Clock className="h-[52%] w-[52%]" aria-hidden="true" />}
      value={decimalMinutes}
      unit={t(uiLang, 'min', 'dk')}
    />
  );
}

export function PaceKpiWidget({
  uiLang,
  dailyStats,
  hourlyBuckets,
  srsMap,
}: DashboardWidgetDataProps) {
  const kpi = useMemo(
    () => getKpiMetrics(dailyStats, hourlyBuckets, srsMap),
    [dailyStats, hourlyBuckets, srsMap],
  );
  return (
    <KpiTileFrame
      label={t(uiLang, 'PACE', 'HIZ')}
      icon={<Gauge className="h-[52%] w-[52%]" aria-hidden="true" />}
      value={kpi.avgSecondsPerCard !== null ? kpi.avgSecondsPerCard.toFixed(1) : '—'}
      unit={kpi.avgSecondsPerCard !== null ? t(uiLang, 's/card', 'sn/kart') : undefined}
    />
  );
}

export function RetentionKpiWidget({
  uiLang,
  dailyStats,
  hourlyBuckets,
  srsMap,
}: DashboardWidgetDataProps) {
  const kpi = useMemo(
    () => getKpiMetrics(dailyStats, hourlyBuckets, srsMap),
    [dailyStats, hourlyBuckets, srsMap],
  );
  const retentionDisplay = kpi.retentionPct !== null ? `${kpi.retentionPct}%` : '—';
  return (
    <KpiTileFrame
      label={t(uiLang, 'RETENTION', 'AKILDA KALMA')}
      icon={<ShieldCheck className="h-[52%] w-[52%]" aria-hidden="true" />}
      value={retentionDisplay}
      renderStars={(starPx) => (
        <div className="flex items-center gap-1" aria-label={`${kpi.starRating}/5`}>
          {Array.from({ length: 5 }, (_, i) => {
            const filled = i < kpi.starRating;
            return (
              <Star
                key={i}
                style={{
                  width: `${starPx}px`,
                  height: `${starPx}px`,
                  color: filled
                    ? 'var(--va-accent)'
                    : 'color-mix(in srgb, currentColor 24%, transparent)',
                }}
                fill={filled ? 'var(--va-accent)' : 'none'}
                aria-hidden="true"
              />
            );
          })}
        </div>
      )}
    />
  );
}

/* ============================================================================
   WIDGET C — Interactive Activity Heatmap (Monday-First Aligned Year/Month/Week)
   ============================================================================ */
export function ActivityHeatmapWidget({
  uiLang,
  dailyStats,
  hourlyBuckets,
  streak,
}: DashboardWidgetDataProps) {
  const now = new Date();
  const currentYear = now.getFullYear();
  const localeTag = uiLang === 'tr' ? 'tr-TR' : 'en-US';
  const [year, setYear] = useState(currentYear);
  const [mode, setMode] = useState<'year' | 'month' | 'week'>('year');

  const merged = useMemo(
    () => getMergedDailyActivity(dailyStats, hourlyBuckets),
    [dailyStats, hourlyBuckets],
  );
  const weekdays = useMemo(() => getWeekdayLabels(uiLang), [uiLang]);

  // Exact Monday-first annual grid for `year` (handles leap years accurately)
  const yearGrid = useMemo(() => {
    const start = new Date(year, 0, 1);
    const padStart = mondayWeekdayIndex(start);
    const gridStart = new Date(year, 0, 1 - padStart);
    const end = new Date(year, 11, 31);
    const totalDays = Math.round((end.getTime() - gridStart.getTime()) / 86_400_000) + 1;
    const totalWeeks = Math.ceil(totalDays / 7);

    let maxCards = 0;
    const prefix = `${year}-`;
    for (const pt of merged.values()) {
      if (pt.dateStr.startsWith(prefix) && pt.cards > maxCards) maxCards = pt.cards;
    }

    const weeks: Array<{
      monthLabel: string | null;
      days: Array<{ dateStr: string; inYear: boolean; cards: number; level: 0 | 1 | 2 | 3 | 4 }>;
    }> = [];
    let seenMonth = -1;

    for (let w = 0; w < totalWeeks; w++) {
      let monthLabel: string | null = null;
      const days = Array.from({ length: 7 }, (_, r) => {
        const d = new Date(gridStart);
        d.setDate(gridStart.getDate() + w * 7 + r);
        const inYear = d.getFullYear() === year;
        if (inYear && d.getDate() <= 7 && d.getMonth() !== seenMonth) {
          seenMonth = d.getMonth();
          monthLabel = d.toLocaleDateString(localeTag, { month: 'short' });
        }
        const ds = dateKey(d);
        const cards = inYear ? (merged.get(ds)?.cards ?? 0) : 0;
        return {
          dateStr: ds,
          inYear,
          cards,
          level: inYear ? intensityLevel(cards, maxCards) : (0 as const),
        };
      });
      weeks.push({ monthLabel, days });
    }
    return weeks;
  }, [year, merged, localeTag]);

  // Month mode: exact Monday-first alignment
  const monthIndex = year === currentYear ? now.getMonth() : 0;
  const monthData = useMemo(() => {
    const first = new Date(year, monthIndex, 1);
    const count = new Date(year, monthIndex + 1, 0).getDate();
    let maxCards = 0;
    const raw = Array.from({ length: count }, (_, i) => {
      const d = new Date(year, monthIndex, i + 1);
      const ds = dateKey(d);
      const cards = merged.get(ds)?.cards ?? 0;
      if (cards > maxCards) maxCards = cards;
      return { day: i + 1, dateStr: ds, cards };
    });
    return {
      title: first.toLocaleDateString(localeTag, { month: 'long', year: 'numeric' }),
      leading: mondayWeekdayIndex(first),
      days: raw.map((x) => ({ ...x, level: intensityLevel(x.cards, maxCards) })),
    };
  }, [year, monthIndex, merged, localeTag]);

  // Week mode: Monday -> Sunday of current week (or last week of selected past year)
  const weekDays = useMemo(() => {
    const anchor = year === currentYear ? new Date(now.getFullYear(), now.getMonth(), now.getDate()) : new Date(year, 11, 31);
    const monday = new Date(anchor);
    monday.setDate(anchor.getDate() - mondayWeekdayIndex(anchor));
    let maxCards = 0;
    const list = Array.from({ length: 7 }, (_, i) => {
      const d = new Date(monday);
      d.setDate(monday.getDate() + i);
      const ds = dateKey(d);
      const cards = merged.get(ds)?.cards ?? 0;
      if (cards > maxCards) maxCards = cards;
      return {
        dateStr: ds,
        weekday: weekdays[i],
        dayNum: d.getDate(),
        cards,
      };
    });
    return list.map((x) => ({ ...x, level: intensityLevel(x.cards, maxCards) }));
  }, [year, currentYear, merged, weekdays]);

  return (
    <section className="va-card va-widget-card space-y-4 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5">
          <h3 className="va-widget-title">{t(uiLang, 'Activity', 'Aktivite')}</h3>
          <div className="va-inset inline-flex items-center gap-1 px-1.5 py-0.5 text-xs font-extrabold tabular-nums">
            <button
              type="button"
              onClick={() => setYear((y) => y - 1)}
              aria-label={t(uiLang, 'Previous year', 'Önceki yıl')}
              className="rounded p-1 hover:bg-slate-200/70 dark:hover:bg-slate-700 cursor-pointer"
            >
              <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
            <span className="px-1">{year}</span>
            <button
              type="button"
              disabled={year >= currentYear}
              onClick={() => setYear((y) => Math.min(currentYear, y + 1))}
              aria-label={t(uiLang, 'Next year', 'Sonraki yıl')}
              className="rounded p-1 hover:bg-slate-200/70 disabled:opacity-35 dark:hover:bg-slate-700 cursor-pointer"
            >
              <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
          <span className="inline-flex items-center gap-1 rounded-full bg-teal-500/15 px-2.5 py-0.5 text-xs font-extrabold text-teal-600 tabular-nums dark:text-teal-300">
            <Flame className="h-3.5 w-3.5" fill="currentColor" aria-hidden="true" />
            {streak}
          </span>
        </div>

        <div className="va-inset inline-flex p-0.5 text-xs font-extrabold" role="tablist">
          {(
            [
              { id: 'year' as const, label: t(uiLang, 'Year', 'Yıl') },
              { id: 'month' as const, label: t(uiLang, 'Month', 'Ay') },
              { id: 'week' as const, label: t(uiLang, 'Week', 'Hafta') },
            ]
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={mode === tab.id}
              onClick={() => setMode(tab.id)}
              className={`px-2.5 py-1 va-radius-xs transition-colors cursor-pointer ${
                mode === tab.id ? 'bg-teal-600 text-white' : 'opacity-70 hover:opacity-100'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {mode === 'year' && (
        <div className="overflow-x-auto pb-1">
          <div className="inline-flex min-w-full flex-col gap-1">
            <div className="flex gap-[4px] pl-5 text-[9.5px] font-bold opacity-55">
              {yearGrid.map((w, i) => (
                <div key={i} className="w-[10px] shrink-0 overflow-visible whitespace-nowrap">
                  {w.monthLabel ?? ''}
                </div>
              ))}
            </div>
            <div className="flex gap-1.5">
              <div className="flex w-3.5 shrink-0 flex-col justify-between text-[9px] font-extrabold opacity-60">
                {weekdays.map((wd, i) => (
                  <span
                    key={i}
                    title={wd.full}
                    aria-label={wd.full}
                    className="h-[10px] text-center leading-[10px]"
                  >
                    {wd.short}
                  </span>
                ))}
              </div>
              <div className="flex gap-[4px]">
                {yearGrid.map((w, wi) => (
                  <div key={wi} className="flex flex-col gap-[4px]">
                    {w.days.map((d) => (
                      <span
                        key={d.dateStr}
                        title={d.inYear ? `${d.dateStr}: ${d.cards} ${t(uiLang, 'cards', 'kart')}` : undefined}
                        className="block h-[10px] w-[10px] rounded-full transition-transform hover:scale-125"
                        style={{
                          backgroundColor: d.inYear ? tealHeatColor(d.level) : 'transparent',
                        }}
                      />
                    ))}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {mode === 'month' && (
        <div className="space-y-2.5">
          <p className="va-widget-caption uppercase tracking-wider">{monthData.title}</p>
          <div className="grid grid-cols-7 gap-2 text-center">
            {weekdays.map((wd, i) => (
              <span key={i} title={wd.full} aria-label={wd.full} className="text-[10px] font-extrabold opacity-55">
                {wd.short}
              </span>
            ))}
            {Array.from({ length: monthData.leading }, (_, i) => (
              <span key={`empty-${i}`} />
            ))}
            {monthData.days.map((d) => (
              <div
                key={d.dateStr}
                title={`${d.dateStr}: ${d.cards} ${t(uiLang, 'cards', 'kart')}`}
                className="flex flex-col items-center py-0.5"
              >
                <span
                  className="va-widget-num flex h-7 w-7 items-center justify-center rounded-full text-xs"
                  style={{
                    backgroundColor: tealHeatColor(d.level),
                    color: d.level >= 2 ? '#ffffff' : undefined,
                  }}
                >
                  {d.day}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {mode === 'week' && (
        <div className="grid grid-cols-7 gap-2 text-center">
          {weekDays.map((d) => (
            <div key={d.dateStr} className="va-inset flex flex-col items-center gap-1.5 p-2">
              <span title={d.weekday.full} aria-label={d.weekday.full} className="text-[10px] font-extrabold opacity-60">
                {d.weekday.short}
              </span>
              <span
                className="va-widget-num flex h-8 w-8 items-center justify-center rounded-full text-xs"
                style={{
                  backgroundColor: tealHeatColor(d.level),
                  color: d.level >= 2 ? '#ffffff' : undefined,
                }}
              >
                {d.cards}
              </span>
              <span className="text-[10px] font-semibold opacity-55 tabular-nums">{d.dayNum}</span>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

/* ============================================================================
   WIDGET D — Study Hours by Month (Theme-Consistent Card + Pastel Columns)
   ============================================================================ */
const MONTH_COLUMN_GRADIENTS = [
  'linear-gradient(180deg, #f6e7d8 0%, #d8b594 100%)',
  'linear-gradient(180deg, #cfe7d1 0%, #8fb996 100%)',
  'linear-gradient(180deg, #f8d8be 0%, #e19f78 100%)',
  'linear-gradient(180deg, #efe2c6 0%, #c8ad7f 100%)',
];

export function StudyHoursMonthWidget({
  uiLang,
  dailyStats,
  hourlyBuckets,
}: DashboardWidgetDataProps) {
  const year = new Date().getFullYear();
  const localeTag = uiLang === 'tr' ? 'tr-TR' : 'en-US';
  const { months, busiest, maxDurationMs } = useMemo(
    () => getMonthlyStudyHours(dailyStats, hourlyBuckets, year, localeTag),
    [dailyStats, hourlyBuckets, year, localeTag],
  );

  return (
    <section className="va-card va-widget-card p-4">
      <div className="flex items-center justify-between gap-2">
        <h3 className="va-widget-title">
          {t(uiLang, 'Study Hours by Month', 'Aylık Çalışma Süresi')}
        </h3>
        <span className="va-widget-caption tabular-nums">{year}</span>
      </div>

      <div className="mt-4 flex h-36 items-end gap-1.5 sm:gap-2">
        {months.map((m, idx) => {
          const active = m.durationMs > 0;
          const pct = active
            ? Math.max(16, Math.round((m.durationMs / Math.max(1, maxDurationMs)) * 100))
            : 6;
          const label = formatHoursBadge(m.durationMs, uiLang);
          return (
            <div
              key={m.monthIndex}
              className="flex h-full min-w-0 flex-1 flex-col items-center justify-end"
              title={`${m.longLabel} ${year}: ${formatDurationReadable(m.durationMs, uiLang)} (${m.cards} ${t(uiLang, 'cards', 'kart')})`}
            >
              <span className="va-widget-num mb-1 min-h-[13px] text-[10px] opacity-80">
                {label}
              </span>
              <div
                className="w-full max-w-[26px] rounded-t-lg transition-all duration-500"
                style={{
                  height: `${pct}%`,
                  background: active
                    ? MONTH_COLUMN_GRADIENTS[idx % MONTH_COLUMN_GRADIENTS.length]
                    : 'color-mix(in srgb, currentColor 11%, transparent)',
                }}
              />
              <span className="mt-1.5 text-[10px] font-bold opacity-60">
                {m.shortLabel.slice(0, 3)}
              </span>
            </div>
          );
        })}
      </div>

      <p className="va-widget-divider va-widget-caption mt-3 border-t pt-2.5">
        {busiest && busiest.durationMs > 0 ? (
          <>
            {t(uiLang, 'Busiest month:', 'En yoğun ay:')}{' '}
            <strong className="font-extrabold">
              {busiest.longLabel} {busiest.year} · {formatDurationReadable(busiest.durationMs, uiLang)}
            </strong>
          </>
        ) : (
          t(
            uiLang,
            'Complete a study session to see your monthly study hours here.',
            'Aylık çalışma süreni görmek için bir çalışma oturumu tamamla.',
          )
        )}
      </p>
    </section>
  );
}

/* ============================================================================
   WIDGET E — Study Clock (Monday-First 7 × 24 Heatmap)
   ============================================================================ */
export function StudyClockWidget({ uiLang, hourlyBuckets }: DashboardWidgetDataProps) {
  const data = useMemo(() => getStudyClockData(hourlyBuckets), [hourlyBuckets]);
  const weekdays = useMemo(() => getWeekdayLabels(uiLang), [uiLang]);

  return (
    <section className="va-card va-widget-card space-y-3 p-4">
      <div className="flex items-center justify-between">
        <h3 className="va-widget-title">{t(uiLang, 'Study Clock', 'Çalışma Saati')}</h3>
        <span className="va-widget-caption tabular-nums">7 × 24</span>
      </div>

      <div className="overflow-x-auto pb-1">
        <div className="min-w-[340px] space-y-1">
          {data.matrix.map((row, dayIdx) => (
            <div key={dayIdx} className="flex items-center gap-2">
              <span
                title={weekdays[dayIdx].full}
                aria-label={weekdays[dayIdx].full}
                className="w-4 shrink-0 text-center text-[10px] font-extrabold opacity-65"
              >
                {weekdays[dayIdx].short}
              </span>
              <div
                className="grid flex-1 gap-[3px]"
                style={{ gridTemplateColumns: 'repeat(24, minmax(0, 1fr))' }}
              >
                {row.map((ms, hour) => {
                  const lvl = intensityLevel(ms, data.maxCellMs);
                  return (
                    <span
                      key={hour}
                      title={`${weekdays[dayIdx].full} ${String(hour).padStart(2, '0')}:00 · ${formatDurationReadable(ms, uiLang)}`}
                      className="aspect-square w-full rounded-[3px]"
                      style={{ backgroundColor: warmHeatColor(lvl) }}
                    />
                  );
                })}
              </div>
            </div>
          ))}

          <div className="flex items-center gap-2 pt-1 text-[10px] font-bold opacity-60 tabular-nums">
            <span className="w-4 shrink-0" />
            <div className="grid flex-1 grid-cols-4">
              <span>00:00</span>
              <span>06:00</span>
              <span>12:00</span>
              <span>18:00</span>
            </div>
          </div>
        </div>
      </div>

      <div className="va-widget-divider va-widget-caption flex flex-wrap gap-x-5 gap-y-1 border-t pt-2.5">
        {data.busiestHour && data.busiestDay ? (
          <>
            <span>
              {t(uiLang, 'Busiest hour:', 'En yoğun saat:')}{' '}
              <strong className="font-extrabold tabular-nums">
                {String(data.busiestHour.hour).padStart(2, '0')}:00 ·{' '}
                {formatDurationReadable(data.busiestHour.durationMs, uiLang)}
              </strong>
            </span>
            <span>
              {t(uiLang, 'Busiest day:', 'En yoğun gün:')}{' '}
              <strong className="font-extrabold">
                {weekdays[data.busiestDay.mondayIdx].full} ·{' '}
                {formatDurationReadable(data.busiestDay.durationMs, uiLang)}
              </strong>
            </span>
          </>
        ) : (
          <span>
            {t(
              uiLang,
              'Your peak study hours will appear automatically as you practice.',
              'Çalışmaya başladığında en verimli saatlerin burada otomatik görünecek.',
            )}
          </span>
        )}
      </div>
    </section>
  );
}

/* ============================================================================
   WIDGET F — Study Calendar (Monday-First 3 × 4 Annual Calendar Heatmap)
   ============================================================================ */
export function StudyCalendarWidget({
  uiLang,
  dailyStats,
  hourlyBuckets,
}: DashboardWidgetDataProps) {
  const currentYear = new Date().getFullYear();
  const localeTag = uiLang === 'tr' ? 'tr-TR' : 'en-US';
  const [year, setYear] = useState(currentYear);

  const { months, busiestDay } = useMemo(
    () => getAnnualCalendarData(dailyStats, hourlyBuckets, year, localeTag),
    [dailyStats, hourlyBuckets, year, localeTag],
  );
  const weekdays = useMemo(() => getWeekdayLabels(uiLang), [uiLang]);

  return (
    <section className="va-card va-widget-card space-y-4 p-4">
      <div className="flex items-center justify-between gap-2">
        <h3 className="va-widget-title">{t(uiLang, 'Study Calendar', 'Çalışma Takvimi')}</h3>
        <div className="va-inset inline-flex items-center gap-1 px-1.5 py-0.5 text-xs font-extrabold tabular-nums">
          <button
            type="button"
            onClick={() => setYear((y) => y - 1)}
            aria-label={t(uiLang, 'Previous year', 'Önceki yıl')}
            className="rounded p-1 hover:bg-slate-200/70 dark:hover:bg-slate-700 cursor-pointer"
          >
            <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
          <span className="px-1.5">{year}</span>
          <button
            type="button"
            disabled={year >= currentYear}
            onClick={() => setYear((y) => Math.min(currentYear, y + 1))}
            aria-label={t(uiLang, 'Next year', 'Sonraki yıl')}
            className="rounded p-1 hover:bg-slate-200/70 disabled:opacity-35 dark:hover:bg-slate-700 cursor-pointer"
          >
            <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
        {months.map((m) => (
          <div key={m.monthIndex} className="space-y-1.5">
            <p className="text-[11px] font-extrabold uppercase tracking-wider opacity-75">
              {m.label}
            </p>
            <div className="grid grid-cols-7 gap-[3px]">
              {weekdays.map((wd, i) => (
                <span
                  key={i}
                  title={wd.full}
                  aria-label={wd.full}
                  className="text-center text-[8.5px] font-extrabold opacity-55"
                >
                  {wd.short}
                </span>
              ))}
              {Array.from({ length: m.leadingEmpty }, (_, i) => (
                <span key={`pad-${i}`} className="aspect-square" />
              ))}
              {m.days.map((d) => (
                <span
                  key={d.dateStr}
                  title={`${d.dateStr} (${weekdays[d.weekdayIdx].full}): ${d.cards} ${t(uiLang, 'cards', 'kart')} · ${formatDurationReadable(d.durationMs, uiLang)}`}
                  className="aspect-square w-full rounded-[3px]"
                  style={{ backgroundColor: warmHeatColor(d.level) }}
                />
              ))}
            </div>
          </div>
        ))}
      </div>

      <p className="va-widget-divider va-widget-caption border-t pt-2.5">
        {busiestDay ? (
          <>
            {t(uiLang, 'Busiest day:', 'En yoğun gün:')}{' '}
            <strong className="font-extrabold">
              {busiestDay.date.toLocaleDateString(localeTag, {
                weekday: 'short',
                month: 'short',
                day: 'numeric',
                year: 'numeric',
              })}{' '}
              · {busiestDay.cards} {t(uiLang, 'cards', 'kart')} ·{' '}
              {formatDurationReadable(busiestDay.durationMs, uiLang)}
            </strong>
          </>
        ) : (
          t(
            uiLang,
            `No study activity recorded in ${year} yet.`,
            `${year} yılında henüz kayıtlı çalışma aktivitesi yok.`,
          )
        )}
      </p>
    </section>
  );
}

/** Renders any of the 12 universal dashboard widgets using real user activity data. */
export function DashboardWidgetRenderer({
  id,
  ...props
}: { id: DashboardWidgetId } & DashboardWidgetDataProps) {
  switch (id) {
    case 'kpi-studied':
      return <StudiedKpiWidget {...props} />;
    case 'kpi-time':
      return <TimeKpiWidget {...props} />;
    case 'kpi-pace':
      return <PaceKpiWidget {...props} />;
    case 'kpi-retention':
      return <RetentionKpiWidget {...props} />;
    case 'study-activity':
      return <StudyActivityWidget {...props} />;
    case 'activity-heatmap':
      return <ActivityHeatmapWidget {...props} />;
    case 'study-hours-month':
      return <StudyHoursMonthWidget {...props} />;
    case 'study-clock':
      return <StudyClockWidget {...props} />;
    case 'study-calendar':
      return <StudyCalendarWidget {...props} />;
    case 'activity-combo':
      return <ActivityComboWidget {...props} />;
    case 'cards-donut':
      return <CardsDonutWidget {...props} />;
    case 'retention-curve':
      return <RetentionCurveWidget {...props} />;
  }
}
