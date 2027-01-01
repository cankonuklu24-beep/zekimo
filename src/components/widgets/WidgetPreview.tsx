import { Flame, Star } from 'lucide-react';
import type { DashboardWidgetId } from '../../lib/widgetStore';

/** Visual mini-preview of each widget used in the Widget Store and Dashboard Editor. */
export function WidgetMiniPreview({
  widgetId,
  heightClass = 'h-32',
}: {
  widgetId: DashboardWidgetId;
  heightClass?: string;
}) {
  if (widgetId === 'study-activity') {
    const bars = [12, 0, 28, 45, 72, 34, 0, 58, 92, 40, 18, 0];
    return (
      <div className={`relative flex ${heightClass} w-full flex-col justify-between overflow-hidden rounded-xl border border-slate-200/80 bg-white/90 p-3 dark:border-slate-700 dark:bg-slate-900/90`}>
        <div className="flex items-end gap-1 h-10">
          {bars.map((h, i) => (
            <div key={i} className="flex h-full flex-1 items-end">
              <div
                className="w-full rounded-t-xs"
                style={{
                  height: h ? `${h}%` : '2px',
                  backgroundColor: h ? 'var(--va-accent)' : 'rgba(148,163,184,0.35)',
                }}
              />
            </div>
          ))}
        </div>
        <div className="flex items-center justify-center gap-1 py-0.5" style={{ color: 'var(--va-accent)' }}>
          <Flame className="h-3.5 w-3.5" fill="currentColor" aria-hidden="true" />
          <span className="font-serif text-sm font-bold leading-none">14</span>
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
                      ? 'rgba(148,163,184,0.2)'
                      : `color-mix(in srgb, var(--va-accent) ${lvl * 25}%, transparent)`,
                }}
              />
            );
          })}
        </div>
      </div>
    );
  }

  if (widgetId === 'kpi-summary') {
    return (
      <div className={`relative grid ${heightClass} w-full grid-cols-2 gap-1.5 overflow-hidden rounded-xl border border-sky-200/70 bg-gradient-to-br from-sky-50 via-white to-emerald-50 p-2.5 dark:border-slate-700 dark:from-slate-900 dark:to-slate-800`}>
        {[
          { k: 'STUDIED', v: '33' },
          { k: 'TIME', v: '4.7m' },
          { k: 'PACE', v: '8.5s' },
          { k: 'RETENTION', v: '84%', stars: true },
        ].map((item) => (
          <div
            key={item.k}
            className="flex flex-col justify-between rounded-lg border border-white/80 bg-white/70 p-1.5 backdrop-blur-sm dark:border-white/15 dark:bg-slate-900/60"
          >
            <span className="text-[7px] font-extrabold tracking-widest opacity-60">{item.k}</span>
            <div className="flex items-center justify-between">
              <span className="text-xs font-black tabular-nums">{item.v}</span>
              {item.stars && <Star className="h-2.5 w-2.5 text-amber-500" fill="currentColor" aria-hidden="true" />}
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (widgetId === 'activity-heatmap') {
    const colors = ['rgba(148,163,184,0.24)', '#99f6e4', '#2dd4bf', '#0d9488', '#0f766e'];
    return (
      <div className={`relative flex ${heightClass} w-full flex-col justify-between overflow-hidden rounded-xl border border-teal-300/40 bg-white/90 p-3 dark:border-teal-800/60 dark:bg-slate-900/90`}>
        <div className="flex items-center justify-between">
          <span className="text-[10px] font-extrabold">Activity · 2027</span>
          <span className="rounded bg-teal-600 px-1.5 py-0.5 text-[8px] font-bold text-white">Year</span>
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
      { h: 20, g: 'linear-gradient(180deg,#f6e7d8,#d8b594)' },
      { h: 35, g: 'linear-gradient(180deg,#cfe7d1,#8fb996)' },
      { h: 55, g: 'linear-gradient(180deg,#f8d8be,#e19f78)' },
      { h: 92, g: 'linear-gradient(180deg,#efe2c6,#c8ad7f)' },
      { h: 68, g: 'linear-gradient(180deg,#f6e7d8,#d8b594)' },
      { h: 42, g: 'linear-gradient(180deg,#cfe7d1,#8fb996)' },
    ];
    return (
      <div
        className={`relative flex ${heightClass} w-full flex-col justify-between overflow-hidden rounded-xl border border-amber-200/20 p-3 text-[#f5ece4]`}
        style={{ background: 'linear-gradient(160deg, #2b2019 0%, #1d1510 100%)' }}
      >
        <span className="text-[10px] font-extrabold text-[#faf2ea]">Study Hours</span>
        <div className="flex h-16 items-end gap-2">
          {cols.map((c, i) => (
            <div
              key={i}
              className="flex-1 rounded-t-lg"
              style={{ height: `${c.h}%`, background: c.g }}
            />
          ))}
        </div>
      </div>
    );
  }

  if (widgetId === 'study-clock') {
    const warm = ['rgba(115,102,92,0.28)', '#6f4a28', '#a86728', '#d98c2b', '#f6c244'];
    return (
      <div
        className={`relative flex ${heightClass} w-full flex-col justify-between overflow-hidden rounded-xl border border-amber-400/20 p-3 text-[#f3ece4]`}
        style={{ background: 'linear-gradient(160deg, #211d1a 0%, #171412 100%)' }}
      >
        <div className="flex items-center justify-between text-[9px] font-bold text-[#d4bfa9]">
          <span>Study Clock</span>
          <span>7 × 24</span>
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

  // Study Calendar (3 × 4)
  const warm = ['rgba(115,102,92,0.28)', '#6f4a28', '#a86728', '#d98c2b', '#f6c244'];
  return (
    <div
      className={`relative grid ${heightClass} w-full grid-cols-3 gap-2 overflow-hidden rounded-xl border border-amber-400/20 p-2.5`}
      style={{ background: 'linear-gradient(160deg, #211d1a 0%, #171412 100%)' }}
    >
      {Array.from({ length: 6 }, (_, m) => (
        <div key={m} className="grid grid-cols-7 gap-[1.5px]">
          {Array.from({ length: 21 }, (_, d) => {
            const lvl = [0, 1, 0, 3, 4, 2, 0][(d + m * 2) % 7];
            return (
              <span
                key={d}
                className="aspect-square w-full rounded-[1px]"
                style={{ backgroundColor: warm[lvl] }}
              />
            );
          })}
        </div>
      ))}
    </div>
  );
}
