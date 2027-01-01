import { useMemo, useState } from 'react';
import { List } from 'lucide-react';
import type {
  DailyStat,
  RawVocabEntry,
  SrsStateRecord,
  UiLanguage,
  VocabularyDeck,
} from '../../types/vocab';
import { t } from '../../lib/i18n';
import {
  getActivityComboSeries,
  getRetentionSeries,
  type DateRangePreset,
  type UserDailyBreakdownMap,
  type UserHourlyActivityMap,
} from '../../lib/activityLog';

export interface AdvancedWidgetDataProps {
  uiLang: UiLanguage;
  dailyStats: Record<string, DailyStat>;
  hourlyBuckets: UserHourlyActivityMap;
  dailyBreakdown: UserDailyBreakdownMap;
  srsMap: Record<string, SrsStateRecord>;
  decks: VocabularyDeck[];
  entries: RawVocabEntry[];
}

/** Converts a list of `(x, y)` points into a smooth SVG cubic Bezier spline path. */
function buildSmoothSplinePath(pts: Array<{ x: number; y: number }>): string {
  if (pts.length === 0) return '';
  if (pts.length === 1) return `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
  let d = `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[Math.min(pts.length - 1, i + 2)];
    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = p1.y + (p2.y - p0.y) / 6;
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = p2.y - (p3.y - p1.y) / 6;
    d += ` C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
  }
  return d;
}

function buildRangeOptions(uiLang: UiLanguage): Array<{ value: DateRangePreset; label: string }> {
  return [
    { value: '7d', label: t(uiLang, 'Past 7 Days', 'Son 7 Gün') },
    { value: '30d', label: t(uiLang, 'Past Month', 'Son 1 Ay') },
    { value: '90d', label: t(uiLang, 'Past 3 Months', 'Son 3 Ay') },
    { value: '365d', label: t(uiLang, 'Past Year', 'Son 1 Yıl') },
  ];
}

/* ============================================================================
   WIDGET G — ACTIVITY (Dual-Axis Stacked Bar + Cumulative Trend + Avg Line)
   ============================================================================ */
export function ActivityComboWidget({
  uiLang,
  dailyStats,
  hourlyBuckets,
  dailyBreakdown,
}: AdvancedWidgetDataProps) {
  const [range, setRange] = useState<DateRangePreset>('30d');
  const [viewMode, setViewMode] = useState<'type' | 'time'>('type');
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const localeTag = uiLang === 'tr' ? 'tr-TR' : 'en-US';
  const series = useMemo(
    () => getActivityComboSeries(dailyStats, hourlyBuckets, dailyBreakdown, range),
    [dailyStats, hourlyBuckets, dailyBreakdown, range],
  );

  const W = 560;
  const H = 190;
  const padL = 34;
  const padR = 40;
  const padT = 14;
  const padB = 26;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  const isTime = viewMode === 'time';
  const maxLeft = Math.max(1, isTime ? Math.ceil(series.maxDailyMinutes) : series.maxDailyCards);
  const maxRight = Math.max(1, isTime ? Math.ceil(series.totalMinutes) : series.totalCards);
  const avgVal = isTime ? series.avgMinutes : series.avgCards;

  const n = series.days.length;
  const stepX = plotW / Math.max(1, n);
  const barW = Math.max(2, Math.min(14, stepX * 0.68));

  const yLeft = (v: number) => padT + plotH - (v / maxLeft) * plotH;
  const yRight = (v: number) => padT + plotH - (v / maxRight) * plotH;

  const cumPath = useMemo(() => {
    const pts = series.days.map((d, i) => ({
      x: padL + i * stepX + stepX / 2,
      y: yRight(isTime ? d.cumulativeMinutes : d.cumulativeCards),
    }));
    return buildSmoothSplinePath(pts);
  }, [series.days, stepX, isTime, maxRight]);

  const midDay = series.days[Math.floor(series.days.length / 2)];
  const midLabel = midDay
    ? midDay.date.toLocaleDateString(localeTag, { month: 'short', day: 'numeric' })
    : '';
  const hovered = hoverIdx !== null ? series.days[hoverIdx] ?? null : null;
  const avgY = yLeft(avgVal);

  return (
    <section className="va-card va-widget-card space-y-3 p-4">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="va-widget-title">{t(uiLang, 'ACTIVITY', 'AKTİVİTE')}</h3>
          <select
            value={range}
            onChange={(e) => setRange(e.target.value as DateRangePreset)}
            aria-label={t(uiLang, 'Date range', 'Tarih aralığı')}
            className="va-widget-select cursor-pointer"
          >
            {buildRangeOptions(uiLang).map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        <div className="va-inset inline-flex p-0.5 text-[11px] font-extrabold" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={!isTime}
            onClick={() => setViewMode('type')}
            className={`px-2.5 py-1 va-radius-xs transition-colors cursor-pointer ${
              !isTime ? 'va-accent-bg' : 'opacity-65 hover:opacity-100'
            }`}
          >
            {t(uiLang, 'Breakdown by Type', 'Türe Göre')}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={isTime}
            onClick={() => setViewMode('time')}
            className={`px-2.5 py-1 va-radius-xs transition-colors cursor-pointer ${
              isTime ? 'va-accent-bg' : 'opacity-65 hover:opacity-100'
            }`}
          >
            {t(uiLang, 'Time', 'Süre')}
          </button>
        </div>
      </div>

      {/* Hover / Summary bar */}
      <div className="flex min-h-[20px] flex-wrap items-center justify-between gap-2 text-[11px] font-bold">
        {hovered ? (
          <div className="flex flex-wrap items-center gap-3 tabular-nums">
            <span className="font-extrabold">
              {hovered.date.toLocaleDateString(localeTag, { month: 'short', day: 'numeric', year: 'numeric' })}
            </span>
            {isTime ? (
              <span>
                {hovered.minutes.toFixed(1)} {t(uiLang, 'min', 'dk')} · {t(uiLang, 'Total', 'Toplam')}{' '}
                {hovered.cumulativeMinutes.toFixed(1)} {t(uiLang, 'min', 'dk')}
              </span>
            ) : (
              <>
                <span className="inline-flex items-center gap-1">
                  <span className="h-2 w-2 rounded-full bg-[#84cc16]" />
                  {t(uiLang, 'Mature', 'Olgun')}: {hovered.mature}
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="h-2 w-2 rounded-full bg-[#ef6351]" />
                  {t(uiLang, 'Relearn', 'Tekrar')}: {hovered.relearn}
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="h-2 w-2 rounded-full bg-[#f97316]" />
                  {t(uiLang, 'New', 'Yeni')}: {hovered.learningNew}
                </span>
                <span className="opacity-70">
                  ({t(uiLang, 'Cum.', 'Top.')}: {hovered.cumulativeCards})
                </span>
              </>
            )}
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-3 text-[11px] opacity-75">
            {!isTime ? (
              <>
                <span className="inline-flex items-center gap-1">
                  <span className="h-2 w-2 rounded-full bg-[#84cc16]" />
                  {t(uiLang, 'Mature', 'Olgun')}
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="h-2 w-2 rounded-full bg-[#ef6351]" />
                  {t(uiLang, 'Relearn', 'Tekrar')}
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="h-2 w-2 rounded-full bg-[#f97316]" />
                  {t(uiLang, 'New', 'Yeni')}
                </span>
              </>
            ) : (
              <span>
                {t(uiLang, 'Daily minutes & cumulative time', 'Günlük dakika ve kümülatif süre')}
              </span>
            )}
          </div>
        )}
        <span className="va-widget-caption tabular-nums">
          {t(uiLang, 'Avg', 'Ort.')}:{' '}
          {isTime ? `${avgVal.toFixed(1)} ${t(uiLang, 'min', 'dk')}` : `${avgVal.toFixed(1)}`}
        </span>
      </div>

      {/* Dual-axis SVG Chart */}
      <div className="relative w-full">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="h-44 w-full select-none overflow-visible"
          role="img"
          aria-label={t(uiLang, 'Daily and cumulative study activity chart', 'Günlük ve kümülatif çalışma aktivitesi grafiği')}
          onMouseLeave={() => setHoverIdx(null)}
        >
          {/* Horizontal gridlines + Left & Right Y-Axis ticks */}
          {[0, 0.5, 1].map((frac, idx) => {
            const y = padT + plotH * (1 - frac);
            const lVal = Math.round(maxLeft * frac);
            const rVal = Math.round(maxRight * frac);
            return (
              <g key={idx}>
                <line
                  x1={padL}
                  y1={y}
                  x2={W - padR}
                  y2={y}
                  stroke="currentColor"
                  strokeOpacity={0.1}
                  strokeWidth={1}
                />
                <text
                  x={padL - 6}
                  y={y + 3}
                  textAnchor="end"
                  fontSize="9.5"
                  fontWeight="700"
                  fill="currentColor"
                  opacity={0.55}
                >
                  {lVal}
                </text>
                <text
                  x={W - padR + 6}
                  y={y + 3}
                  textAnchor="start"
                  fontSize="9.5"
                  fontWeight="700"
                  fill="currentColor"
                  opacity={0.55}
                >
                  {isTime ? `${rVal}m` : rVal}
                </text>
              </g>
            );
          })}

          {/* Stacked bars (Type) or Duration bars (Time) */}
          {series.days.map((d, i) => {
            const x = padL + i * stepX + (stepX - barW) / 2;
            const isHov = hoverIdx === i;

            if (isTime) {
              const h = (d.minutes / maxLeft) * plotH;
              return (
                <g key={d.dateStr} onMouseEnter={() => setHoverIdx(i)}>
                  <rect
                    x={padL + i * stepX}
                    y={padT}
                    width={stepX}
                    height={plotH}
                    fill={isHov ? 'currentColor' : 'transparent'}
                    fillOpacity={isHov ? 0.06 : 0}
                  />
                  {h > 0 && (
                    <rect
                      x={x}
                      y={padT + plotH - h}
                      width={barW}
                      height={Math.max(2, h)}
                      rx={2}
                      fill="var(--va-accent)"
                      opacity={isHov ? 1 : 0.85}
                    />
                  )}
                </g>
              );
            }

            const hMature = (d.mature / maxLeft) * plotH;
            const hRelearn = (d.relearn / maxLeft) * plotH;
            const hNew = (d.learningNew / maxLeft) * plotH;
            const yMature = padT + plotH - hMature;
            const yRelearn = yMature - hRelearn;
            const yNew = yRelearn - hNew;

            return (
              <g key={d.dateStr} onMouseEnter={() => setHoverIdx(i)}>
                <rect
                  x={padL + i * stepX}
                  y={padT}
                  width={stepX}
                  height={plotH}
                  fill={isHov ? 'currentColor' : 'transparent'}
                  fillOpacity={isHov ? 0.06 : 0}
                />
                {hMature > 0 && (
                  <rect x={x} y={yMature} width={barW} height={hMature} rx={1.5} fill="#84cc16" />
                )}
                {hRelearn > 0 && (
                  <rect x={x} y={yRelearn} width={barW} height={hRelearn} rx={1.5} fill="#ef6351" />
                )}
                {hNew > 0 && (
                  <rect x={x} y={yNew} width={barW} height={hNew} rx={1.5} fill="#f97316" />
                )}
              </g>
            );
          })}

          {/* Horizontal dashed average reference line */}
          {avgVal > 0 && (
            <line
              x1={padL}
              y1={avgY}
              x2={W - padR}
              y2={avgY}
              stroke="currentColor"
              strokeOpacity={0.45}
              strokeWidth={1.2}
              strokeDasharray="4 4"
            />
          )}

          {/* Thin cumulative trend line */}
          {(isTime ? series.totalMinutes : series.totalCards) > 0 && (
            <path
              d={cumPath}
              fill="none"
              stroke="var(--va-accent)"
              strokeWidth={1.8}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}

          {/* Centered X-axis reference date */}
          {midLabel && (
            <text
              x={padL + plotW / 2}
              y={H - 6}
              textAnchor="middle"
              fontSize="10"
              fontWeight="700"
              fill="currentColor"
              opacity={0.6}
            >
              {midLabel}
            </text>
          )}
        </svg>

        {series.totalCards === 0 && (
          <p className="va-widget-caption mt-1 text-center">
            {t(
              uiLang,
              'No activity in this period yet. Complete a few cards to populate the chart.',
              'Bu dönemde henüz aktivite yok. Grafiğin dolması için birkaç kart çalış.',
            )}
          </p>
        )}
      </div>
    </section>
  );
}

/* ============================================================================
   WIDGET H — CARDS (Deck Card Distribution Donut Chart)
   ============================================================================ */
export function CardsDonutWidget({
  uiLang,
  decks,
  entries,
  srsMap,
}: AdvancedWidgetDataProps) {
  const [selectedDeckId, setSelectedDeckId] = useState<string>('__all__');
  const [showLegend, setShowLegend] = useState<boolean>(true);
  const [hoverSeg, setHoverSeg] = useState<'new' | 'learning' | 'mature' | null>(null);

  const localeTag = uiLang === 'tr' ? 'tr-TR' : 'en-US';

  const stats = useMemo(() => {
    // Index SRS by senseId (taking best maturity if studied in multiple directions)
    const srsBySense = new Map<string, SrsStateRecord>();
    for (const rec of Object.values(srsMap)) {
      const prev = srsBySense.get(rec.sense_id);
      if (!prev || rec.scheduled_days > prev.scheduled_days || rec.reps > prev.reps) {
        srsBySense.set(rec.sense_id, rec);
      }
    }

    let senseIds: string[];
    if (selectedDeckId === '__all__') {
      const set = new Set<string>();
      for (const d of decks) {
        for (const id of d.sense_ids) set.add(id);
      }
      if (set.size === 0) {
        for (const e of entries) {
          if (e.id) set.add(e.id);
        }
      }
      senseIds = Array.from(set);
    } else {
      const deck = decks.find((d) => d.id === selectedDeckId);
      senseIds = deck ? deck.sense_ids : [];
    }

    let newCount = 0;
    let learningCount = 0;
    let matureCount = 0;

    for (const sid of senseIds) {
      const rec = srsBySense.get(sid);
      if (!rec || rec.reps <= 0) {
        newCount += 1;
      } else if (rec.scheduled_days >= 7) {
        matureCount += 1;
      } else {
        learningCount += 1;
      }
    }

    return {
      total: senseIds.length,
      newCount,
      learningCount,
      matureCount,
    };
  }, [selectedDeckId, decks, entries, srsMap]);

  const size = 152;
  const strokeWidth = 22;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const gapPx = 3;

  const segments: Array<{
    key: 'new' | 'learning' | 'mature';
    label: string;
    count: number;
    color: string;
  }> = [
    { key: 'new', label: t(uiLang, 'New', 'Yeni'), count: stats.newCount, color: '#3b82f6' },
    { key: 'learning', label: t(uiLang, 'Learning', 'Öğrenilen'), count: stats.learningCount, color: '#a3e635' },
    { key: 'mature', label: t(uiLang, 'Mature', 'Olgun'), count: stats.matureCount, color: '#16a34a' },
  ];

  const nonZero = segments.filter((s) => s.count > 0);
  let cumulativeFrac = 0;
  const arcs = nonZero.map((seg) => {
    const frac = seg.count / Math.max(1, stats.total);
    const rawLen = frac * circumference;
    const len = nonZero.length > 1 ? Math.max(2, rawLen - gapPx) : rawLen;
    const offset = -cumulativeFrac * circumference;
    cumulativeFrac += frac;
    return { ...seg, len, offset, pct: Math.round(frac * 100) };
  });

  const activeSeg = hoverSeg ? segments.find((s) => s.key === hoverSeg) : null;

  return (
    <section className="va-card va-widget-card space-y-3 p-4">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <h3 className="va-widget-title shrink-0">{t(uiLang, 'CARDS', 'KARTLAR')}</h3>
          <select
            value={selectedDeckId}
            onChange={(e) => setSelectedDeckId(e.target.value)}
            aria-label={t(uiLang, 'Select deck', 'Deste seç')}
            className="va-widget-select min-w-0 max-w-[190px] truncate cursor-pointer"
          >
            <option value="__all__">{t(uiLang, 'All decks', 'Tüm desteler')}</option>
            {decks.map((d) => (
              <option key={d.id} value={d.id}>
                {d.title}
              </option>
            ))}
          </select>
        </div>

        <button
          type="button"
          onClick={() => setShowLegend((s) => !s)}
          aria-pressed={showLegend}
          aria-label={t(uiLang, 'Toggle legend', 'Açıklamayı göster/gizle')}
          className="va-inset flex h-7 w-7 items-center justify-center opacity-75 hover:opacity-100 cursor-pointer"
        >
          <List className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>

      {/* Donut + Legend */}
      <div className="flex flex-col items-center gap-4 sm:flex-row sm:justify-around">
        <div className="relative flex shrink-0 items-center justify-center" style={{ width: size, height: size }}>
          <svg
            viewBox={`0 0 ${size} ${size}`}
            className="h-full w-full -rotate-90"
            role="img"
            aria-label={t(uiLang, 'Deck card distribution donut chart', 'Deste kart dağılımı halka grafiği')}
          >
            {/* Empty / base ring */}
            <circle
              cx={size / 2}
              cy={size / 2}
              r={radius}
              fill="none"
              stroke="currentColor"
              strokeOpacity={0.12}
              strokeWidth={strokeWidth}
            />
            {arcs.map((arc) => (
              <circle
                key={arc.key}
                cx={size / 2}
                cy={size / 2}
                r={radius}
                fill="none"
                stroke={arc.color}
                strokeWidth={hoverSeg === arc.key ? strokeWidth + 3 : strokeWidth}
                strokeDasharray={`${arc.len} ${circumference - arc.len}`}
                strokeDashoffset={arc.offset}
                className="transition-all duration-200 cursor-pointer"
                onMouseEnter={() => setHoverSeg(arc.key)}
                onMouseLeave={() => setHoverSeg(null)}
              />
            ))}
          </svg>

          {/* Center total */}
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
            <span className="va-widget-num text-2xl">
              {(activeSeg ? activeSeg.count : stats.total).toLocaleString(localeTag)}
            </span>
            <span className="va-widget-caption text-[11px]">
              {activeSeg ? activeSeg.label : t(uiLang, 'cards', 'kart')}
            </span>
          </div>
        </div>

        {showLegend && (
          <div className="flex w-full max-w-[220px] flex-col gap-2">
            {segments.map((seg) => {
              const pct = stats.total > 0 ? Math.round((seg.count / stats.total) * 100) : 0;
              return (
                <div
                  key={seg.key}
                  onMouseEnter={() => setHoverSeg(seg.key)}
                  onMouseLeave={() => setHoverSeg(null)}
                  className="va-inset flex items-center justify-between gap-2 px-2.5 py-1.5 text-xs font-bold cursor-default"
                >
                  <span className="flex items-center gap-2">
                    <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: seg.color }} />
                    <span>{seg.label}</span>
                  </span>
                  <span className="va-widget-num text-xs">
                    {seg.count.toLocaleString(localeTag)} <span className="opacity-60">({pct}%)</span>
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {stats.total === 0 && (
        <p className="va-widget-caption text-center">
          {t(uiLang, 'This deck has no cards yet.', 'Bu destede henüz kart yok.')}
        </p>
      )}
    </section>
  );
}

/* ============================================================================
   WIDGET I — RETENTION (Smooth Spline Curves + Volume Bars + Filter Pills)
   ============================================================================ */
type RetentionFilter = 'all' | 'young' | 'mature' | 'true';

export function RetentionCurveWidget({
  uiLang,
  dailyStats,
  dailyBreakdown,
}: AdvancedWidgetDataProps) {
  const [range, setRange] = useState<DateRangePreset>('30d');
  const [filter, setFilter] = useState<RetentionFilter>('all');
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const localeTag = uiLang === 'tr' ? 'tr-TR' : 'en-US';
  const series = useMemo(
    () => getRetentionSeries(dailyStats, dailyBreakdown, range),
    [dailyStats, dailyBreakdown, range],
  );

  const W = 560;
  const H = 195;
  const padL = 38;
  const padR = 14;
  const padT = 14;
  const padB = 26;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;
  const n = series.days.length;
  const stepX = plotW / Math.max(1, n);
  const barW = Math.max(2, Math.min(12, stepX * 0.6));

  const yPct = (pct: number) => padT + plotH - (Math.min(100, Math.max(0, pct)) / 100) * plotH;

  const extractCurve = (getter: (d: (typeof series.days)[number]) => number | null) => {
    const pts: Array<{ x: number; y: number }> = [];
    series.days.forEach((d, i) => {
      const val = getter(d);
      if (val !== null) {
        pts.push({ x: padL + i * stepX + stepX / 2, y: yPct(val) });
      }
    });
    const line = buildSmoothSplinePath(pts);
    const area =
      pts.length >= 2
        ? `${line} L ${pts[pts.length - 1].x.toFixed(1)} ${(padT + plotH).toFixed(1)} L ${pts[0].x.toFixed(1)} ${(padT + plotH).toFixed(1)} Z`
        : '';
    return { pts, line, area };
  };

  const matureCurve = useMemo(() => extractCurve((d) => d.maturePct), [series.days, stepX]);
  const youngCurve = useMemo(() => extractCurve((d) => d.youngPct), [series.days, stepX]);
  const trueCurve = useMemo(() => extractCurve((d) => d.truePct), [series.days, stepX]);
  const allCurve = useMemo(() => extractCurve((d) => d.allPct), [series.days, stepX]);

  const showMature = filter === 'all' || filter === 'mature';
  const showYoung = filter === 'all' || filter === 'young';
  const showTrue = filter === 'true';
  const showAllFallback = filter === 'all' && matureCurve.pts.length === 0 && youngCurve.pts.length === 0 && allCurve.pts.length > 0;

  const hovered = hoverIdx !== null ? series.days[hoverIdx] ?? null : null;
  const firstDay = series.days[0];
  const midDay = series.days[Math.floor(n / 2)];
  const lastDay = series.days[n - 1];

  const hasVisibleCurve =
    (showMature && matureCurve.pts.length > 0) ||
    (showYoung && youngCurve.pts.length > 0) ||
    (showTrue && trueCurve.pts.length > 0) ||
    showAllFallback;

  return (
    <section className="va-card va-widget-card space-y-3 p-4">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="va-widget-title">{t(uiLang, 'RETENTION', 'AKILDA KALMA')}</h3>
          <select
            value={range}
            onChange={(e) => setRange(e.target.value as DateRangePreset)}
            aria-label={t(uiLang, 'Date range', 'Tarih aralığı')}
            className="va-widget-select cursor-pointer"
          >
            {buildRangeOptions(uiLang).map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        <div className="va-inset inline-flex p-0.5 text-[11px] font-extrabold" role="tablist">
          {(
            [
              { id: 'all' as const, label: t(uiLang, 'All', 'Tümü') },
              { id: 'young' as const, label: t(uiLang, 'Young', 'Genç') },
              { id: 'mature' as const, label: t(uiLang, 'Mature', 'Olgun') },
              { id: 'true' as const, label: t(uiLang, 'True', 'Gerçek') },
            ]
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={filter === tab.id}
              onClick={() => setFilter(tab.id)}
              className={`px-2.5 py-1 va-radius-xs transition-colors cursor-pointer ${
                filter === tab.id ? 'va-accent-bg' : 'opacity-65 hover:opacity-100'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Hover / Legend bar */}
      <div className="flex min-h-[20px] flex-wrap items-center justify-between gap-2 text-[11px] font-bold">
        {hovered ? (
          <div className="flex flex-wrap items-center gap-3 tabular-nums">
            <span className="font-extrabold">
              {hovered.date.toLocaleDateString(localeTag, { month: 'short', day: 'numeric' })}
            </span>
            <span className="opacity-70">
              {hovered.volume} {t(uiLang, 'cards', 'kart')}
            </span>
            {hovered.maturePct !== null && (
              <span className="inline-flex items-center gap-1 text-[#15803d] dark:text-[#4ade80]">
                {t(uiLang, 'Mature', 'Olgun')}: {hovered.maturePct}%
              </span>
            )}
            {hovered.youngPct !== null && (
              <span className="inline-flex items-center gap-1 text-[#65a30d] dark:text-[#a3e635]">
                {t(uiLang, 'Young', 'Genç')}: {hovered.youngPct}%
              </span>
            )}
            {hovered.truePct !== null && (
              <span className="inline-flex items-center gap-1 text-teal-600 dark:text-teal-300">
                {t(uiLang, 'True', 'Gerçek')}: {hovered.truePct}%
              </span>
            )}
            {hovered.maturePct === null && hovered.youngPct === null && hovered.allPct !== null && (
              <span>{t(uiLang, 'All', 'Tümü')}: {hovered.allPct}%</span>
            )}
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-3 opacity-75">
            {showMature && (
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-[#15803d]" />
                {t(uiLang, 'Mature', 'Olgun')}
                {series.avgMature !== null ? ` (${series.avgMature}%)` : ''}
              </span>
            )}
            {showYoung && (
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-[#84cc16]" />
                {t(uiLang, 'Young', 'Genç')}
                {series.avgYoung !== null ? ` (${series.avgYoung}%)` : ''}
              </span>
            )}
            {showTrue && (
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-[#0d9488]" />
                {t(uiLang, 'True', 'Gerçek')}
                {series.avgTrue !== null ? ` (${series.avgTrue}%)` : ''}
              </span>
            )}
          </div>
        )}
        {series.avgAll !== null && (
          <span className="va-widget-caption tabular-nums">
            {t(uiLang, 'Avg', 'Ort.')}: {series.avgAll}%
          </span>
        )}
      </div>

      {/* SVG Spline + Volume Chart */}
      <div className="relative w-full">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="h-44 w-full select-none overflow-visible"
          role="img"
          aria-label={t(uiLang, 'Retention spline chart', 'Akılda kalma eğrisi grafiği')}
          onMouseLeave={() => setHoverIdx(null)}
        >
          {/* Percentage Y-axis gridlines */}
          {[0, 50, 100].map((pct) => {
            const y = yPct(pct);
            return (
              <g key={pct}>
                <line
                  x1={padL}
                  y1={y}
                  x2={W - padR}
                  y2={y}
                  stroke="currentColor"
                  strokeOpacity={0.1}
                  strokeWidth={1}
                />
                <text
                  x={padL - 6}
                  y={y + 3}
                  textAnchor="end"
                  fontSize="9.5"
                  fontWeight="700"
                  fill="currentColor"
                  opacity={0.55}
                >
                  {pct}%
                </text>
              </g>
            );
          })}

          {/* Subtle background volume bars */}
          {series.days.map((d, i) => {
            const x = padL + i * stepX + (stepX - barW) / 2;
            const vh = series.maxVolume > 0 ? (d.volume / series.maxVolume) * (plotH * 0.42) : 0;
            const isHov = hoverIdx === i;
            return (
              <g key={d.dateStr} onMouseEnter={() => setHoverIdx(i)}>
                <rect
                  x={padL + i * stepX}
                  y={padT}
                  width={stepX}
                  height={plotH}
                  fill={isHov ? 'currentColor' : 'transparent'}
                  fillOpacity={isHov ? 0.05 : 0}
                />
                {vh > 0 && (
                  <rect
                    x={x}
                    y={padT + plotH - vh}
                    width={barW}
                    height={vh}
                    rx={1.5}
                    fill="currentColor"
                    fillOpacity={isHov ? 0.2 : 0.1}
                  />
                )}
              </g>
            );
          })}

          {/* Dashed average reference lines */}
          {showMature && series.avgMature !== null && (
            <line
              x1={padL}
              y1={yPct(series.avgMature)}
              x2={W - padR}
              y2={yPct(series.avgMature)}
              stroke="#15803d"
              strokeOpacity={0.45}
              strokeWidth={1.1}
              strokeDasharray="4 4"
            />
          )}
          {showYoung && series.avgYoung !== null && (
            <line
              x1={padL}
              y1={yPct(series.avgYoung)}
              x2={W - padR}
              y2={yPct(series.avgYoung)}
              stroke="#84cc16"
              strokeOpacity={0.5}
              strokeWidth={1.1}
              strokeDasharray="4 4"
            />
          )}
          {showTrue && series.avgTrue !== null && (
            <line
              x1={padL}
              y1={yPct(series.avgTrue)}
              x2={W - padR}
              y2={yPct(series.avgTrue)}
              stroke="#0d9488"
              strokeOpacity={0.55}
              strokeWidth={1.1}
              strokeDasharray="4 4"
            />
          )}

          {/* Area fills + Smooth Spline Curves */}
          {showYoung && youngCurve.area && (
            <path d={youngCurve.area} fill="#84cc16" fillOpacity={0.12} />
          )}
          {showYoung && youngCurve.line && (
            <path d={youngCurve.line} fill="none" stroke="#84cc16" strokeWidth={2.2} strokeLinecap="round" />
          )}
          {showYoung && youngCurve.pts.map((pt, i) => (
            <circle key={`y-${i}`} cx={pt.x} cy={pt.y} r={3} fill="#84cc16" />
          ))}

          {showMature && matureCurve.area && (
            <path d={matureCurve.area} fill="#15803d" fillOpacity={0.14} />
          )}
          {showMature && matureCurve.line && (
            <path d={matureCurve.line} fill="none" stroke="#15803d" strokeWidth={2.4} strokeLinecap="round" />
          )}
          {showMature && matureCurve.pts.map((pt, i) => (
            <circle key={`m-${i}`} cx={pt.x} cy={pt.y} r={3} fill="#15803d" />
          ))}

          {showTrue && trueCurve.area && (
            <path d={trueCurve.area} fill="#0d9488" fillOpacity={0.14} />
          )}
          {showTrue && trueCurve.line && (
            <path d={trueCurve.line} fill="none" stroke="#0d9488" strokeWidth={2.4} strokeLinecap="round" />
          )}
          {showTrue && trueCurve.pts.map((pt, i) => (
            <circle key={`t-${i}`} cx={pt.x} cy={pt.y} r={3} fill="#0d9488" />
          ))}

          {showAllFallback && allCurve.area && (
            <path d={allCurve.area} fill="#15803d" fillOpacity={0.12} />
          )}
          {showAllFallback && allCurve.line && (
            <path d={allCurve.line} fill="none" stroke="#15803d" strokeWidth={2.2} strokeLinecap="round" />
          )}
          {showAllFallback && allCurve.pts.map((pt, i) => (
            <circle key={`a-${i}`} cx={pt.x} cy={pt.y} r={3} fill="#15803d" />
          ))}

          {/* Minimal X-axis date labels */}
          {firstDay && (
            <text x={padL} y={H - 6} textAnchor="start" fontSize="9.5" fontWeight="700" fill="currentColor" opacity={0.55}>
              {firstDay.date.toLocaleDateString(localeTag, { month: 'short', day: 'numeric' })}
            </text>
          )}
          {midDay && (
            <text x={padL + plotW / 2} y={H - 6} textAnchor="middle" fontSize="9.5" fontWeight="700" fill="currentColor" opacity={0.55}>
              {midDay.date.toLocaleDateString(localeTag, { month: 'short', day: 'numeric' })}
            </text>
          )}
          {lastDay && (
            <text x={W - padR} y={H - 6} textAnchor="end" fontSize="9.5" fontWeight="700" fill="currentColor" opacity={0.55}>
              {lastDay.date.toLocaleDateString(localeTag, { month: 'short', day: 'numeric' })}
            </text>
          )}
        </svg>

        {!hasVisibleCurve && (
          <p className="va-widget-caption mt-1 text-center">
            {t(
              uiLang,
              'Not enough review data for this filter yet. Study and review cards to build your real retention curve.',
              'Bu filtre için henüz yeterli tekrar verisi yok. Gerçek akılda kalma eğrini oluşturmak için kart çalış.',
            )}
          </p>
        )}
      </div>
    </section>
  );
}
