import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Flame, Star } from 'lucide-react';
import type { DailyStat, SrsStateRecord, UiLanguage } from '../../types/vocab';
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
  intensityLevel,
  type UserHourlyActivityMap,
} from '../../lib/activityLog';

export interface DashboardWidgetDataProps {
  uiLang: UiLanguage;
  dailyStats: Record<string, DailyStat>;
  hourlyBuckets: UserHourlyActivityMap;
  srsMap: Record<string, SrsStateRecord>;
  streak: number;
}

const SERIF = "Georgia, 'Times New Roman', serif";

/** Warm bronze-to-gold palette shared by Study Clock (Widget E) and Study Calendar (Widget F). */
function warmHeatColor(level: 0 | 1 | 2 | 3 | 4): string {
  switch (level) {
    case 0:
      return 'rgba(115, 102, 92, 0.24)';
    case 1:
      return '#6f4a28';
    case 2:
      return '#a86728';
    case 3:
      return '#d98c2b';
    case 4:
      return '#f6c244';
  }
}

/** Teal intensity palette for Interactive Activity Heatmap (Widget C). */
function tealHeatColor(level: 0 | 1 | 2 | 3 | 4): string {
  switch (level) {
    case 0:
      return 'rgba(148, 163, 184, 0.24)';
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

function buildTrailingYearWeeks(
  dailyStats: Record<string, DailyStat>,
  hourlyBuckets: UserHourlyActivityMap,
  localeTag: string,
  weeksCount = 52,
) {
  const merged = getMergedDailyActivity(dailyStats, hourlyBuckets);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  // Align end to the Saturday of the current week
  const end = new Date(today);
  end.setDate(end.getDate() + (6 - end.getDay()));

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
   WIDGET A — Study Activity, Streak & Annual Heatmap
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
    () => buildTrailingYearWeeks(dailyStats, hourlyBuckets, localeTag, 52),
    [dailyStats, hourlyBuckets, localeTag],
  );

  const firstLabel =
    hourly.firstActiveHour !== null
      ? `${String(hourly.firstActiveHour).padStart(2, '0')}:00`
      : '00:00';
  const weekdayLabels =
    uiLang === 'tr' ? ['', 'Pzt', '', 'Çar', '', 'Cum', ''] : ['', 'Mon', '', 'Wed', '', 'Fri', ''];

  return (
    <section className="va-card space-y-6 p-5 sm:p-6">
      {/* Part 1: Hourly Study Chart */}
      <div>
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="text-[11px] font-extrabold uppercase tracking-[0.16em] opacity-65">
            {t(uiLang, 'Study Activity', 'Çalışma Aktivitesi')}
          </h3>
          <p className="text-[11px] font-bold uppercase tracking-[0.14em] opacity-75">
            <span style={{ fontFamily: SERIF }} className="text-sm font-bold tracking-normal">
              {hourly.totalCards.toLocaleString(localeTag)}
            </span>{' '}
            {t(uiLang, 'CARDS', 'KART')} ·{' '}
            <span style={{ fontFamily: SERIF }} className="text-sm font-bold tracking-normal">
              {hourly.totalMinutes.toLocaleString(localeTag)}
            </span>{' '}
            {t(uiLang, 'MIN', 'DK')}
          </p>
        </div>

        <div className="mt-4 flex h-28 items-end gap-[3px] sm:gap-1">
          {hourly.hours.map((h) => {
            const active = h.cards > 0;
            const heightPct = active
              ? Math.max(16, Math.round((h.cards / Math.max(1, hourly.maxCards)) * 100))
              : 0;
            return (
              <div
                key={h.hour}
                className="flex h-full min-w-0 flex-1 flex-col items-center justify-end"
                title={`${String(h.hour).padStart(2, '0')}:00 · ${h.cards} ${t(uiLang, 'cards', 'kart')}`}
              >
                {active ? (
                  <>
                    <span
                      style={{ fontFamily: SERIF }}
                      className="mb-1 text-[10px] font-bold leading-none opacity-80 tabular-nums"
                    >
                      {h.cards}
                    </span>
                    <div
                      className="w-full max-w-[14px] rounded-t-sm transition-all duration-300"
                      style={{
                        height: `${heightPct}%`,
                        backgroundColor: 'var(--va-accent)',
                      }}
                    />
                  </>
                ) : (
                  <div
                    className="h-[2px] w-full max-w-[12px] rounded-full"
                    style={{ backgroundColor: 'color-mix(in srgb, currentColor 18%, transparent)' }}
                  />
                )}
              </div>
            );
          })}
        </div>

        <div className="mt-2 flex items-center justify-between border-t border-slate-200/60 pt-1.5 text-[10px] font-extrabold uppercase tracking-[0.14em] opacity-55 dark:border-slate-700/60">
          <span>{firstLabel}</span>
          <span>{t(uiLang, 'NOW', 'ŞİMDİ')}</span>
        </div>
      </div>

      {/* Part 2: Centered Streak Counter */}
      <div className="flex flex-col items-center justify-center border-y border-slate-200/60 py-4 dark:border-slate-700/60">
        <div className="flex items-center gap-2.5">
          <span
            className="flex h-11 w-11 items-center justify-center rounded-2xl"
            style={{
              backgroundColor: 'var(--va-accent-soft)',
              color: 'var(--va-accent)',
            }}
          >
            <Flame className="h-6 w-6" fill="currentColor" aria-hidden="true" />
          </span>
          <span
            style={{ fontFamily: SERIF, color: 'var(--va-accent)' }}
            className="text-4xl font-bold leading-none tabular-nums"
          >
            {streak}
          </span>
        </div>
        <span className="mt-1.5 text-[10px] font-extrabold uppercase tracking-[0.18em] opacity-60">
          {t(uiLang, 'Day Streak', 'Günlük Seri')}
        </span>
      </div>

      {/* Part 3: Annual Contribution Heatmap */}
      <div>
        <div className="overflow-x-auto pb-1">
          <div className="inline-flex min-w-full flex-col gap-1">
            {/* Month labels row */}
            <div className="flex items-center gap-[3px] pl-8 text-[10px] font-bold opacity-55">
              {weeks.map((w, idx) => (
                <div key={idx} className="w-[10px] shrink-0 overflow-visible whitespace-nowrap">
                  {w.monthLabel ?? ''}
                </div>
              ))}
            </div>

            <div className="flex gap-1.5">
              {/* Weekday labels */}
              <div className="flex w-6 shrink-0 flex-col justify-between py-[1px] text-[9px] font-bold opacity-55">
                {weekdayLabels.map((lbl, i) => (
                  <span key={i} className="h-[10px] leading-[10px]">
                    {lbl}
                  </span>
                ))}
              </div>

              {/* 52 weekly columns × 7 rows */}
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
   WIDGET B — Four KPI Summary Cards
   ============================================================================ */
export function KpiSummaryWidget({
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

  const totalMinutes = kpi.totalDurationMs / 60_000;
  const timeDisplay =
    totalMinutes >= 60
      ? formatDurationReadable(kpi.totalDurationMs, uiLang)
      : `${totalMinutes.toFixed(totalMinutes > 0 && totalMinutes < 10 ? 1 : 0)} ${t(uiLang, 'min', 'dk')}`;
  const paceDisplay =
    kpi.avgSecondsPerCard !== null
      ? `${kpi.avgSecondsPerCard.toFixed(1)} ${t(uiLang, 's/card', 'sn/kart')}`
      : '—';
  const retentionDisplay = kpi.retentionPct !== null ? `${kpi.retentionPct}%` : '—';

  const cardClass =
    'va-subcard flex flex-col justify-between border border-white/50 bg-white/45 p-4 backdrop-blur-md dark:border-white/15 dark:bg-slate-900/45';

  return (
    <section aria-label={t(uiLang, 'Study KPIs', 'Özet İstatistikler')}>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className={cardClass}>
          <span className="text-[10px] font-extrabold uppercase tracking-[0.16em] opacity-60">
            {t(uiLang, 'STUDIED', 'ÇALIŞILAN')}
          </span>
          <p className="mt-2 font-display text-2xl font-black tabular-nums">
            {kpi.totalCards.toLocaleString(localeTag)}
          </p>
          <span className="mt-0.5 text-xs font-semibold opacity-65">
            {t(uiLang, 'cards', 'kart')}
          </span>
        </div>

        <div className={cardClass}>
          <span className="text-[10px] font-extrabold uppercase tracking-[0.16em] opacity-60">
            {t(uiLang, 'TIME', 'SÜRE')}
          </span>
          <p className="mt-2 font-display text-2xl font-black tabular-nums">{timeDisplay}</p>
          <span className="mt-0.5 text-xs font-semibold opacity-65">
            {t(uiLang, 'total study', 'toplam süre')}
          </span>
        </div>

        <div className={cardClass}>
          <span className="text-[10px] font-extrabold uppercase tracking-[0.16em] opacity-60">
            {t(uiLang, 'PACE', 'HIZ')}
          </span>
          <p className="mt-2 font-display text-2xl font-black tabular-nums">{paceDisplay}</p>
          <span className="mt-0.5 text-xs font-semibold opacity-65">
            {t(uiLang, 'avg per card', 'kart başı ort.')}
          </span>
        </div>

        <div className={cardClass}>
          <span className="text-[10px] font-extrabold uppercase tracking-[0.16em] opacity-60">
            {t(uiLang, 'RETENTION', 'AKILDA KALMA')}
          </span>
          <p className="mt-2 font-display text-2xl font-black tabular-nums">{retentionDisplay}</p>
          <div className="mt-1 flex items-center gap-0.5" aria-label={`${kpi.starRating}/5`}>
            {Array.from({ length: 5 }, (_, i) => (
              <Star
                key={i}
                className="h-3.5 w-3.5"
                style={{
                  color: i < kpi.starRating ? 'var(--va-accent)' : 'color-mix(in srgb, currentColor 25%, transparent)',
                }}
                fill={i < kpi.starRating ? 'currentColor' : 'none'}
                aria-hidden="true"
              />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

/* ============================================================================
   WIDGET C — Interactive Activity Heatmap (Year / Month / Week)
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

  // Full year grid for selected `year`
  const yearGrid = useMemo(() => {
    const start = new Date(year, 0, 1);
    const padStart = start.getDay();
    const gridStart = new Date(year, 0, 1 - padStart);
    const end = new Date(year, 11, 31);
    const totalDays = Math.ceil((end.getTime() - gridStart.getTime()) / 86_400_000) + 1;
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

  // Month mode: current month of selected year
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
      leading: first.getDay(),
      days: raw.map((x) => ({ ...x, level: intensityLevel(x.cards, maxCards) })),
    };
  }, [year, monthIndex, merged, localeTag]);

  // Week mode: last 7 days (or last week of selected past year)
  const weekDays = useMemo(() => {
    const anchor = year === currentYear ? new Date(now) : new Date(year, 11, 31);
    let maxCards = 0;
    const list = Array.from({ length: 7 }, (_, i) => {
      const d = new Date(anchor);
      d.setDate(anchor.getDate() - (6 - i));
      const ds = dateKey(d);
      const cards = merged.get(ds)?.cards ?? 0;
      if (cards > maxCards) maxCards = cards;
      return {
        dateStr: ds,
        label: d.toLocaleDateString(localeTag, { weekday: 'short' }),
        dayNum: d.getDate(),
        cards,
      };
    });
    return list.map((x) => ({ ...x, level: intensityLevel(x.cards, maxCards) }));
  }, [year, currentYear, merged, localeTag]);

  const weekdayShort =
    uiLang === 'tr' ? ['P', 'Pt', 'S', 'Ç', 'P', 'C', 'Ct'] : ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

  return (
    <section className="va-card space-y-4 p-5 sm:p-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <h3 className="font-display text-base font-extrabold">
            {t(uiLang, 'Activity', 'Aktivite')}
          </h3>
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

        {/* Mode toggle: Year / Month / Week */}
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

      {/* Main Visualization */}
      {mode === 'year' && (
        <div className="overflow-x-auto pb-1">
          <div className="inline-flex min-w-full flex-col gap-1">
            <div className="flex gap-[4px] pl-6 text-[10px] font-bold opacity-55">
              {yearGrid.map((w, i) => (
                <div key={i} className="w-[10px] shrink-0 overflow-visible whitespace-nowrap">
                  {w.monthLabel ?? ''}
                </div>
              ))}
            </div>
            <div className="flex gap-1.5">
              <div className="flex w-4 shrink-0 flex-col justify-between text-[9px] font-bold opacity-55">
                {weekdayShort.map((lbl, i) => (
                  <span key={i} className="h-[10px] leading-[10px]">
                    {i % 2 === 1 ? lbl : ''}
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
        <div className="space-y-3">
          <p className="text-xs font-extrabold uppercase tracking-wider opacity-65">{monthData.title}</p>
          <div className="grid grid-cols-7 gap-2 text-center">
            {weekdayShort.map((lbl, i) => (
              <span key={i} className="text-[10px] font-bold opacity-50">
                {lbl}
              </span>
            ))}
            {Array.from({ length: monthData.leading }, (_, i) => (
              <span key={`empty-${i}`} />
            ))}
            {monthData.days.map((d) => (
              <div
                key={d.dateStr}
                title={`${d.dateStr}: ${d.cards} ${t(uiLang, 'cards', 'kart')}`}
                className="flex flex-col items-center gap-1 py-1"
              >
                <span
                  className="flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold tabular-nums"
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
            <div key={d.dateStr} className="va-inset flex flex-col items-center gap-1.5 p-2.5">
              <span className="text-[10px] font-bold uppercase opacity-60">{d.label}</span>
              <span
                className="flex h-9 w-9 items-center justify-center rounded-full text-xs font-black tabular-nums"
                style={{
                  backgroundColor: tealHeatColor(d.level),
                  color: d.level >= 2 ? '#ffffff' : undefined,
                }}
              >
                {d.cards}
              </span>
              <span className="text-[10px] font-semibold opacity-55">{d.dayNum}</span>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

/* ============================================================================
   WIDGET D — Study Hours by Month (Warm Espresso & Pastel Gradients)
   ============================================================================ */
const MONTH_COLUMN_GRADIENTS = [
  'linear-gradient(180deg, #f6e7d8 0%, #d8b594 100%)', // cream -> sand
  'linear-gradient(180deg, #cfe7d1 0%, #8fb996 100%)', // pastel sage green
  'linear-gradient(180deg, #f8d8be 0%, #e19f78 100%)', // warm peach
  'linear-gradient(180deg, #efe2c6 0%, #c8ad7f 100%)', // soft sand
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
    <section
      className="va-card overflow-hidden p-5 sm:p-6"
      style={{
        background: 'linear-gradient(160deg, #2b2019 0%, #1d1510 100%)',
        color: '#f5ece4',
        borderColor: 'rgba(245, 215, 185, 0.18)',
      }}
    >
      <div className="flex items-center justify-between gap-2">
        <h3 className="font-display text-base font-extrabold text-[#faf2ea]">
          {t(uiLang, 'Study Hours by Month', 'Aylık Çalışma Süresi')}
        </h3>
        <span className="text-xs font-bold text-[#d2b8a3] tabular-nums">{year}</span>
      </div>

      <div className="mt-6 flex h-44 items-end gap-1.5 sm:gap-2.5">
        {months.map((m, idx) => {
          const active = m.durationMs > 0;
          const pct = active ? Math.max(14, Math.round((m.durationMs / Math.max(1, maxDurationMs)) * 100)) : 6;
          const label = formatHoursBadge(m.durationMs, uiLang);
          return (
            <div
              key={m.monthIndex}
              className="flex h-full min-w-0 flex-1 flex-col items-center justify-end"
              title={`${m.longLabel} ${year}: ${formatDurationReadable(m.durationMs, uiLang)} (${m.cards} ${t(uiLang, 'cards', 'kart')})`}
            >
              <span className="mb-1.5 min-h-[14px] text-[10px] font-bold text-[#ebd6c3] tabular-nums">
                {label}
              </span>
              <div
                className="w-full max-w-[28px] rounded-t-xl transition-all duration-500"
                style={{
                  height: `${pct}%`,
                  background: active
                    ? MONTH_COLUMN_GRADIENTS[idx % MONTH_COLUMN_GRADIENTS.length]
                    : 'rgba(245, 236, 228, 0.12)',
                }}
              />
              <span className="mt-2 text-[10px] font-bold text-[#bba08b]">
                {m.shortLabel.slice(0, 3)}
              </span>
            </div>
          );
        })}
      </div>

      <p className="mt-4 border-t border-white/10 pt-3 text-xs font-semibold text-[#dfcab7]">
        {busiest && busiest.durationMs > 0 ? (
          <>
            {t(uiLang, 'Busiest month:', 'En yoğun ay:')}{' '}
            <strong className="font-extrabold text-[#fff4e8]">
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
   WIDGET E — Study Clock (7 × 24 Heatmap)
   ============================================================================ */
export function StudyClockWidget({ uiLang, hourlyBuckets }: DashboardWidgetDataProps) {
  const data = useMemo(() => getStudyClockData(hourlyBuckets), [hourlyBuckets]);
  const dayNamesShort =
    uiLang === 'tr' ? ['Paz', 'Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt'] : ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const dayNamesLong =
    uiLang === 'tr'
      ? ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi']
      : ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

  return (
    <section
      className="va-card space-y-4 p-5 sm:p-6"
      style={{
        background: 'linear-gradient(160deg, #211d1a 0%, #171412 100%)',
        color: '#f3ece4',
        borderColor: 'rgba(246, 194, 68, 0.18)',
      }}
    >
      <div className="flex items-center justify-between">
        <h3 className="font-display text-base font-extrabold text-[#faf2ea]">
          {t(uiLang, 'Study Clock', 'Çalışma Saati')}
        </h3>
        <span className="text-[11px] font-bold uppercase tracking-wider text-[#b7a595]">7 × 24</span>
      </div>

      <div className="overflow-x-auto pb-1">
        <div className="min-w-[360px] space-y-1">
          {data.matrix.map((row, dayIdx) => (
            <div key={dayIdx} className="flex items-center gap-2">
              <span className="w-8 shrink-0 text-[10px] font-bold text-[#a9988a]">
                {dayNamesShort[dayIdx]}
              </span>
              <div className="grid flex-1 gap-[3px]" style={{ gridTemplateColumns: 'repeat(24, minmax(0, 1fr))' }}>
                {row.map((ms, hour) => {
                  const lvl = intensityLevel(ms, data.maxCellMs);
                  return (
                    <span
                      key={hour}
                      title={`${dayNamesLong[dayIdx]} ${String(hour).padStart(2, '0')}:00 · ${formatDurationReadable(ms, uiLang)}`}
                      className="aspect-square w-full rounded-[3px]"
                      style={{ backgroundColor: warmHeatColor(lvl) }}
                    />
                  );
                })}
              </div>
            </div>
          ))}

          {/* Hour labels at 00:00, 06:00, 12:00, 18:00 */}
          <div className="flex items-center gap-2 pt-1 text-[10px] font-bold text-[#a9988a] tabular-nums">
            <span className="w-8 shrink-0" />
            <div className="grid flex-1 grid-cols-4">
              <span>00:00</span>
              <span>06:00</span>
              <span>12:00</span>
              <span>18:00</span>
            </div>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap gap-x-6 gap-y-1 border-t border-white/10 pt-3 text-xs font-semibold text-[#d7c6b6]">
        {data.busiestHour && data.busiestDay ? (
          <>
            <span>
              {t(uiLang, 'Busiest hour:', 'En yoğun saat:')}{' '}
              <strong className="font-extrabold text-[#f6c244] tabular-nums">
                {String(data.busiestHour.hour).padStart(2, '0')}:00 ·{' '}
                {formatDurationReadable(data.busiestHour.durationMs, uiLang)}
              </strong>
            </span>
            <span>
              {t(uiLang, 'Busiest day:', 'En yoğun gün:')}{' '}
              <strong className="font-extrabold text-[#f6c244]">
                {dayNamesLong[data.busiestDay.weekday]} ·{' '}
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
   WIDGET F — Study Calendar (3 × 4 Annual Calendar Heatmap)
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

  const weekdayInitials =
    uiLang === 'tr' ? ['P', 'P', 'S', 'Ç', 'P', 'C', 'C'] : ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

  return (
    <section
      className="va-card space-y-5 p-5 sm:p-6"
      style={{
        background: 'linear-gradient(160deg, #211d1a 0%, #171412 100%)',
        color: '#f3ece4',
        borderColor: 'rgba(246, 194, 68, 0.18)',
      }}
    >
      <div className="flex items-center justify-between gap-2">
        <h3 className="font-display text-base font-extrabold text-[#faf2ea]">
          {t(uiLang, 'Study Calendar', 'Çalışma Takvimi')}
        </h3>
        <div className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/5 px-1.5 py-0.5 text-xs font-extrabold tabular-nums">
          <button
            type="button"
            onClick={() => setYear((y) => y - 1)}
            aria-label={t(uiLang, 'Previous year', 'Önceki yıl')}
            className="rounded p-1 hover:bg-white/10 cursor-pointer"
          >
            <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
          <span className="px-1.5">{year}</span>
          <button
            type="button"
            disabled={year >= currentYear}
            onClick={() => setYear((y) => Math.min(currentYear, y + 1))}
            aria-label={t(uiLang, 'Next year', 'Sonraki yıl')}
            className="rounded p-1 hover:bg-white/10 disabled:opacity-35 cursor-pointer"
          >
            <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* 3 columns × 4 rows of 12 monthly calendar blocks */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
        {months.map((m) => (
          <div key={m.monthIndex} className="space-y-1.5">
            <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#d4bfa9]">
              {m.label}
            </p>
            <div className="grid grid-cols-7 gap-[3px]">
              {weekdayInitials.map((w, i) => (
                <span key={i} className="text-center text-[8px] font-bold text-[#8a7a6d]">
                  {w}
                </span>
              ))}
              {Array.from({ length: m.leadingEmpty }, (_, i) => (
                <span key={`pad-${i}`} className="aspect-square" />
              ))}
              {m.days.map((d) => (
                <span
                  key={d.dateStr}
                  title={`${d.dateStr}: ${d.cards} ${t(uiLang, 'cards', 'kart')} · ${formatDurationReadable(d.durationMs, uiLang)}`}
                  className="aspect-square w-full rounded-[3px]"
                  style={{ backgroundColor: warmHeatColor(d.level) }}
                />
              ))}
            </div>
          </div>
        ))}
      </div>

      <p className="border-t border-white/10 pt-3 text-xs font-semibold text-[#d7c6b6]">
        {busiestDay ? (
          <>
            {t(uiLang, 'Busiest day:', 'En yoğun gün:')}{' '}
            <strong className="font-extrabold text-[#f6c244]">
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

/** Renders the widget component matching `id` using real user activity data. */
export function DashboardWidgetRenderer({
  id,
  ...props
}: { id: DashboardWidgetId } & DashboardWidgetDataProps) {
  switch (id) {
    case 'study-activity':
      return <StudyActivityWidget {...props} />;
    case 'kpi-summary':
      return <KpiSummaryWidget {...props} />;
    case 'activity-heatmap':
      return <ActivityHeatmapWidget {...props} />;
    case 'study-hours-month':
      return <StudyHoursMonthWidget {...props} />;
    case 'study-clock':
      return <StudyClockWidget {...props} />;
    case 'study-calendar':
      return <StudyCalendarWidget {...props} />;
  }
}
