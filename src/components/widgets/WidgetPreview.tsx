import { Clock, Flame, Gauge, Layers, ShieldCheck, Star } from 'lucide-react';
import type { DashboardWidgetId } from '../../lib/widgetStore';

/**
 * Miniature theme-aware live preview of each universal dashboard widget used in
 * the Widget Store and Grid Dashboard Editor. Every preview inherits the active
 * Zekimo theme's surfaces, borders, shadows, typography, radii, and accents.
 */
export function WidgetMiniPreview({
  widgetId,
  heightClass = 'h-32',
}: {
  widgetId: DashboardWidgetId;
  heightClass?: string;
}) {
  if (widgetId === 'kpi-studied') {
    return (
      <div className={`va-subcard va-widget-card relative flex ${heightClass} w-full flex-col justify-between overflow-hidden p-3.5`}>
        <div className="flex items-center justify-between">
          <span className="va-widget-title !text-[9px]">STUDIED</span>
          <span className="flex h-6 w-6 items-center justify-center rounded-lg" style={{ backgroundColor: 'var(--va-accent-soft)', color: 'var(--va-accent)' }}>
            <Layers className="h-3.5 w-3.5" aria-hidden="true" />
          </span>
        </div>
        <div>
          <p className="va-widget-num text-xl">
            33 <span className="text-xs font-bold opacity-65">cards</span>
          </p>
          <p className="mt-0.5 text-[10px] font-semibold opacity-60">1×1 · Resizable</p>
        </div>
      </div>
    );
  }

  if (widgetId === 'kpi-time') {
    return (
      <div className={`va-subcard va-widget-card relative flex ${heightClass} w-full flex-col justify-between overflow-hidden p-3.5`}>
        <div className="flex items-center justify-between">
          <span className="va-widget-title !text-[9px]">TIME</span>
          <span className="flex h-6 w-6 items-center justify-center rounded-lg" style={{ backgroundColor: 'var(--va-accent-soft)', color: 'var(--va-accent)' }}>
            <Clock className="h-3.5 w-3.5" aria-hidden="true" />
          </span>
        </div>
        <div>
          <p className="va-widget-num text-xl">
            4.7 <span className="text-xs font-bold opacity-65">min</span>
          </p>
          <p className="mt-0.5 text-[10px] font-semibold opacity-60">1×1 · Resizable</p>
        </div>
      </div>
    );
  }

  if (widgetId === 'kpi-pace') {
    return (
      <div className={`va-subcard va-widget-card relative flex ${heightClass} w-full flex-col justify-between overflow-hidden p-3.5`}>
        <div className="flex items-center justify-between">
          <span className="va-widget-title !text-[9px]">PACE</span>
          <span className="flex h-6 w-6 items-center justify-center rounded-lg" style={{ backgroundColor: 'var(--va-accent-soft)', color: 'var(--va-accent)' }}>
            <Gauge className="h-3.5 w-3.5" aria-hidden="true" />
          </span>
        </div>
        <div>
          <p className="va-widget-num text-xl">
            8.5 <span className="text-xs font-bold opacity-65">s/card</span>
          </p>
          <p className="mt-0.5 text-[10px] font-semibold opacity-60">1×1 · Resizable</p>
        </div>
      </div>
    );
  }

  if (widgetId === 'kpi-retention') {
    return (
      <div className={`va-subcard va-widget-card relative flex ${heightClass} w-full flex-col justify-between overflow-hidden p-3.5`}>
        <div className="flex items-center justify-between">
          <span className="va-widget-title !text-[9px]">RETENTION</span>
          <span className="flex h-6 w-6 items-center justify-center rounded-lg" style={{ backgroundColor: 'var(--va-accent-soft)', color: 'var(--va-accent)' }}>
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
          </span>
        </div>
        <div className="space-y-1">
          <p className="va-widget-num text-xl">84%</p>
          <div className="flex items-center gap-0.5">
            {[0, 1, 2, 3, 4].map((s) => (
              <Star
                key={s}
                className="h-3 w-3"
                fill={s < 4 ? 'var(--va-accent)' : 'none'}
                stroke={s < 4 ? 'var(--va-accent)' : 'currentColor'}
                strokeOpacity={s < 4 ? 1 : 0.32}
                aria-hidden="true"
              />
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (widgetId === 'study-activity') {
    const bars = [14, 0, 30, 48, 76, 36, 0, 60, 94, 42, 20, 0];
    return (
      <div
        className={`va-subcard va-widget-card relative flex ${heightClass} w-full flex-col justify-between overflow-hidden p-3`}
      >
        <div className="flex h-10 items-end gap-1">
          {bars.map((h, i) => (
            <div key={i} className="flex h-full flex-1 items-end">
              <div
                className="w-full rounded-t-[2px]"
                style={{
                  height: h ? `${h}%` : '2px',
                  backgroundColor: h
                    ? 'var(--va-accent)'
                    : 'color-mix(in srgb, currentColor 22%, transparent)',
                }}
              />
            </div>
          ))}
        </div>
        <div className="flex items-center justify-center gap-1 py-0.5" style={{ color: 'var(--va-accent)' }}>
          <Flame className="h-3.5 w-3.5" fill="currentColor" aria-hidden="true" />
          <span className="va-widget-num text-sm leading-none">14</span>
        </div>
        <div className="grid gap-[2px]" style={{ gridTemplateColumns: 'repeat(14, minmax(0, 1fr))' }}>
          {Array.from({ length: 28 }, (_, i) => {
            const lvl = [0, 1, 2, 0, 3, 4, 1, 0, 2, 4, 3, 0, 1, 2][i % 14];
            return (
              <span
                key={i}
                className="h-2 w-full rounded-[2px]"
                style={{
                  backgroundColor:
                    lvl === 0
                      ? 'color-mix(in srgb, currentColor 12%, transparent)'
                      : `color-mix(in srgb, var(--va-accent) ${lvl * 24}%, transparent)`,
                }}
              />
            );
          })}
        </div>
      </div>
    );
  }

  if (widgetId === 'activity-heatmap') {
    const colors = [
      'color-mix(in srgb, currentColor 13%, transparent)',
      'color-mix(in srgb, var(--va-accent) 32%, #99f6e4)',
      'color-mix(in srgb, var(--va-accent) 45%, #2dd4bf)',
      'color-mix(in srgb, var(--va-accent) 60%, #0d9488)',
      'var(--va-accent)',
    ];
    return (
      <div
        className={`va-subcard va-widget-card relative flex ${heightClass} w-full flex-col justify-between overflow-hidden p-3`}
      >
        <div className="flex items-center justify-between gap-2">
          <span className="va-widget-title !text-[9px]">Activity · 2027</span>
          <span className="va-accent-bg rounded px-1.5 py-0.5 text-[8px] font-extrabold">Year</span>
        </div>
        <div className="grid gap-1" style={{ gridTemplateColumns: 'repeat(14, minmax(0, 1fr))' }}>
          {Array.from({ length: 56 }, (_, i) => {
            const lvl = [0, 0, 2, 4, 1, 3, 0, 1, 4, 2, 0, 3, 1, 0][i % 14];
            return (
              <span
                key={i}
                className="aspect-square w-full rounded-full"
                style={{ backgroundColor: colors[lvl] }}
              />
            );
          })}
        </div>
      </div>
    );
  }

  if (widgetId === 'study-hours-month') {
    const cols = [
      { h: 22, l: 'O', g: 'linear-gradient(180deg, color-mix(in srgb, var(--va-accent-light) 45%, #f6e7d8), color-mix(in srgb, var(--va-accent) 38%, #d8b594))' },
      { h: 38, l: 'N', g: 'linear-gradient(180deg, #cfe7d1, #8fb996)' },
      { h: 58, l: 'D', g: 'linear-gradient(180deg, #f8d8be, #e19f78)' },
      { h: 92, l: 'J', g: 'linear-gradient(180deg, var(--va-accent-light), var(--va-accent))' },
      { h: 66, l: 'F', g: 'linear-gradient(180deg, #efe2c6, #c8ad7f)' },
      { h: 44, l: 'M', g: 'linear-gradient(180deg, #cfe7d1, #8fb996)' },
    ];
    return (
      <div
        className={`va-subcard va-widget-card relative flex ${heightClass} w-full flex-col justify-between overflow-hidden p-3`}
      >
        <div className="flex items-center justify-between">
          <span className="va-widget-title !text-[9px]">Study Hours</span>
          <span className="va-widget-num text-[10px] opacity-75">22h</span>
        </div>
        <div className="flex h-16 items-end gap-2">
          {cols.map((c, i) => (
            <div key={i} className="flex h-full flex-1 flex-col items-center justify-end gap-0.5">
              <div
                className="w-full rounded-t-md"
                style={{ height: `${c.h}%`, background: c.g }}
              />
              <span className="text-[7px] font-bold opacity-55">{c.l}</span>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (widgetId === 'study-clock') {
    const warm = [
      'color-mix(in srgb, currentColor 11%, transparent)',
      'color-mix(in srgb, var(--va-accent) 30%, transparent)',
      'color-mix(in srgb, var(--va-accent) 52%, transparent)',
      'color-mix(in srgb, var(--va-accent) 76%, transparent)',
      'var(--va-accent)',
    ];
    return (
      <div
        className={`va-subcard va-widget-card relative flex ${heightClass} w-full flex-col justify-between overflow-hidden p-3`}
      >
        <div className="flex items-center justify-between">
          <span className="va-widget-title !text-[9px]">Study Clock</span>
          <span className="va-widget-num text-[9px] opacity-70">7 × 24</span>
        </div>
        <div className="grid grid-cols-12 gap-[3px]">
          {Array.from({ length: 48 }, (_, i) => {
            const lvl = [0, 0, 1, 2, 4, 3, 1, 0, 2, 4, 3, 1][(i + Math.floor(i / 12)) % 12];
            return (
              <span
                key={i}
                className="h-2.5 w-full rounded-[2px]"
                style={{ backgroundColor: warm[lvl] }}
              />
            );
          })}
        </div>
      </div>
    );
  }

  if (widgetId === 'activity-combo') {
    const bars = [
      { m: 14, r: 6, n: 18 },
      { m: 24, r: 4, n: 14 },
      { m: 18, r: 10, n: 22 },
      { m: 32, r: 5, n: 12 },
      { m: 26, r: 8, n: 20 },
      { m: 40, r: 6, n: 16 },
      { m: 30, r: 4, n: 24 },
      { m: 46, r: 8, n: 14 },
    ];
    return (
      <div
        className={`va-subcard va-widget-card relative flex ${heightClass} w-full flex-col justify-between overflow-hidden p-3`}
      >
        <div className="flex items-center justify-between">
          <span className="va-widget-title !text-[9px]">ACTIVITY</span>
          <span className="va-accent-bg rounded px-1.5 py-0.5 text-[8px] font-extrabold">Type</span>
        </div>
        <div className="relative flex h-16 items-end gap-1.5">
          {bars.map((b, i) => (
            <div key={i} className="flex h-full flex-1 flex-col justify-end gap-[1px]">
              <div className="w-full rounded-t-[2px] bg-[#f97316]" style={{ height: `${b.n}%` }} />
              <div className="w-full bg-[#ef6351]" style={{ height: `${b.r}%` }} />
              <div className="w-full bg-[#84cc16]" style={{ height: `${b.m}%` }} />
            </div>
          ))}
          <svg viewBox="0 0 100 40" preserveAspectRatio="none" className="pointer-events-none absolute inset-0 h-full w-full">
            <path d="M 4 36 C 30 30, 62 18, 96 4" fill="none" stroke="var(--va-accent)" strokeWidth="2.2" />
            <line x1="0" y1="22" x2="100" y2="22" stroke="currentColor" strokeOpacity="0.35" strokeDasharray="3 3" strokeWidth="1" />
          </svg>
        </div>
      </div>
    );
  }

  if (widgetId === 'cards-donut') {
    return (
      <div
        className={`va-subcard va-widget-card relative flex ${heightClass} w-full items-center justify-around overflow-hidden p-3`}
      >
        <div className="relative flex h-20 w-20 items-center justify-center">
          <svg viewBox="0 0 80 80" className="h-20 w-20 -rotate-90">
            <circle cx="40" cy="40" r="28" fill="none" stroke="#3b82f6" strokeWidth="12" strokeDasharray="74 102" />
            <circle cx="40" cy="40" r="28" fill="none" stroke="#a3e635" strokeWidth="12" strokeDasharray="48 128" strokeDashoffset="-76" />
            <circle cx="40" cy="40" r="28" fill="none" stroke="#16a34a" strokeWidth="12" strokeDasharray="48 128" strokeDashoffset="-126" />
          </svg>
          <span className="va-widget-num absolute text-xs">120</span>
        </div>
        <div className="space-y-1 text-[9px] font-bold">
          <div className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-[#3b82f6]" />New</div>
          <div className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-[#a3e635]" />Learning</div>
          <div className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-[#16a34a]" />Mature</div>
        </div>
      </div>
    );
  }

  if (widgetId === 'retention-curve') {
    return (
      <div
        className={`va-subcard va-widget-card relative flex ${heightClass} w-full flex-col justify-between overflow-hidden p-3`}
      >
        <div className="flex items-center justify-between">
          <span className="va-widget-title !text-[9px]">RETENTION</span>
          <span className="va-widget-num text-[11px] va-accent-text">92%</span>
        </div>
        <svg viewBox="0 0 120 48" preserveAspectRatio="none" className="h-16 w-full">
          {[14, 24, 18, 30, 22, 16, 26, 20].map((vh, i) => (
            <rect key={i} x={i * 15 + 3} y={48 - vh} width="7" height={vh} rx="1" fill="currentColor" fillOpacity="0.14" />
          ))}
          <path d="M 4 22 C 30 16, 65 20, 116 10 L 116 48 L 4 48 Z" fill="#15803d" fillOpacity="0.16" />
          <path d="M 4 22 C 30 16, 65 20, 116 10" fill="none" stroke="#15803d" strokeWidth="2.2" />
          <path d="M 4 30 C 35 24, 70 28, 116 18" fill="none" stroke="#84cc16" strokeWidth="2" />
        </svg>
      </div>
    );
  }

  // Study Calendar (3 × 4)
  const calPalette = [
    'color-mix(in srgb, currentColor 11%, transparent)',
    'color-mix(in srgb, var(--va-accent) 30%, transparent)',
    'color-mix(in srgb, var(--va-accent) 52%, transparent)',
    'color-mix(in srgb, var(--va-accent) 76%, transparent)',
    'var(--va-accent)',
  ];
  return (
    <div
      className={`va-subcard va-widget-card relative flex ${heightClass} w-full flex-col justify-between overflow-hidden p-2.5`}
    >
      <div className="flex items-center justify-between">
        <span className="va-widget-title !text-[9px]">Study Calendar</span>
        <span className="va-widget-num text-[9px] opacity-70">2027</span>
      </div>
      <div className="grid grid-cols-3 gap-2">
        {Array.from({ length: 6 }, (_, m) => (
          <div key={m} className="grid grid-cols-7 gap-[1.5px]">
            {Array.from({ length: 21 }, (_, d) => {
              const lvl = [0, 1, 0, 3, 4, 2, 0][(d + m * 2) % 7];
              return (
                <span
                  key={d}
                  className="aspect-square w-full rounded-[1px]"
                  style={{ backgroundColor: calPalette[lvl] }}
                />
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}
