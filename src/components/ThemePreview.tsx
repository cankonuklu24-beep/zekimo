import type { VisualThemeId } from '../lib/customization';

export function ThemeMiniPreview({
  themeId,
  accentColor,
  heightClass = 'h-32',
}: {
  themeId: VisualThemeId;
  accentColor: string;
  heightClass?: string;
}) {
  if (themeId === 'osmo') {
    return (
      <div className={`relative ${heightClass} w-full overflow-hidden rounded-2xl border-2 border-[#E3E5E8] bg-white p-3`}>
        <div className="flex h-full flex-col justify-between rounded-xl border-2 border-b-4 border-[#E3E5E8] bg-white p-2.5">
          <div className="flex items-center justify-between">
            <span className="text-[13px] font-extrabold text-[#2B2D31]" style={{ fontFamily: 'Nunito, sans-serif' }}>
              el libro
            </span>
            <span className="text-[10px] font-bold text-[#80848E]">book · A1</span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <div className="h-2.5 w-24 overflow-hidden rounded-full bg-[#E3E5E8]">
              <div className="h-full w-3/5 rounded-full" style={{ backgroundColor: accentColor }} />
            </div>
            <span
              className="rounded-lg px-2 py-0.5 text-[10px] font-extrabold uppercase text-white"
              style={{ backgroundColor: accentColor, boxShadow: '0 3px 0 rgba(0,0,0,0.22)' }}
            >
              Check
            </span>
          </div>
        </div>
      </div>
    );
  }

  if (themeId === 'frutiger-aero') {
    return (
      <div
        className={`relative ${heightClass} w-full overflow-hidden rounded-xl border border-sky-300/80 p-3`}
        style={{
          background:
            'radial-gradient(circle at 20% 15%, rgba(255,255,255,0.92) 0%, transparent 45%), linear-gradient(170deg, #38bdf8 0%, #bae6fd 52%, #86efac 100%)',
        }}
      >
        <div
          aria-hidden="true"
          className="absolute -right-3 -top-3 h-14 w-14 rounded-full border border-white/80"
          style={{
            background:
              'radial-gradient(circle at 30% 30%, rgba(255,255,255,0.95) 0%, rgba(186,230,253,0.35) 60%, rgba(14,165,233,0.2) 100%)',
          }}
        />
        <div
          aria-hidden="true"
          className="absolute bottom-2 left-3 h-6 w-6 rounded-full border border-white/70 bg-white/40"
        />

        <div
          className="relative z-10 flex h-full flex-col justify-between rounded-xl border border-white/85 p-2.5 shadow-md"
          style={{
            background:
              'linear-gradient(180deg, rgba(255,255,255,0.92) 0%, rgba(224,247,255,0.82) 50%, rgba(196,239,255,0.88) 52%, rgba(235,253,255,0.94) 100%)',
          }}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-sky-950">el mar · sea</span>
            <span
              className="rounded-full px-2 py-0.5 text-[10px] font-bold text-white shadow-sm"
              style={{
                background: 'linear-gradient(180deg, #4ade80 0%, #16a34a 52%, #15803d 100%)',
                boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.65)',
              }}
            >
              A1
            </span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <div className="h-2.5 w-20 overflow-hidden rounded-full bg-sky-200/80">
              <div className="h-full w-3/4 rounded-full bg-sky-500" />
            </div>
            <span
              className="rounded-full px-2.5 py-0.5 text-[10px] font-bold text-white"
              style={{
                background: 'linear-gradient(180deg, #38bdf8 0%, #0284c7 55%, #0369a1 100%)',
                boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.65)',
              }}
            >
              Aqua
            </span>
          </div>
        </div>
      </div>
    );
  }

  if (themeId === 'neon') {
    return (
      <div
        className={`relative ${heightClass} w-full overflow-hidden rounded-xl border border-cyan-500/45 p-3`}
        style={{
          background:
            'radial-gradient(circle at 20% 20%, rgba(6,182,212,0.34) 0%, transparent 50%), radial-gradient(circle at 82% 80%, rgba(219,39,119,0.28) 0%, transparent 50%), linear-gradient(145deg, #050816 0%, #0d132b 100%)',
        }}
      >
        <div
          aria-hidden="true"
          className="absolute inset-0 opacity-25"
          style={{
            backgroundImage:
              'linear-gradient(to right, rgba(6,182,212,0.35) 1px, transparent 1px), linear-gradient(to bottom, rgba(6,182,212,0.35) 1px, transparent 1px)',
            backgroundSize: '18px 18px',
          }}
        />
        <div
          className="relative z-10 flex h-full flex-col justify-between rounded-lg border border-cyan-400/55 bg-[#090f24]/90 p-2.5"
          style={{
            boxShadow: '0 0 16px -3px rgba(6, 182, 212, 0.48)',
          }}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold tracking-tight text-cyan-50">
              la señal · signal
            </span>
            <span
              className="rounded px-2 py-0.5 text-[10px] font-bold text-white"
              style={{
                backgroundColor: '#7c3aed',
                boxShadow: '0 0 10px rgba(124, 58, 237, 0.6)',
              }}
            >
              B2
            </span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <div className="h-2 w-24 overflow-hidden rounded-full border border-cyan-500/30 bg-slate-800">
              <div className="h-full w-4/5 rounded-full bg-cyan-400" />
            </div>
            <span className="rounded border border-pink-500/60 bg-pink-500/20 px-2 py-0.5 text-[10px] font-bold text-pink-200">
              Cyber
            </span>
          </div>
        </div>
      </div>
    );
  }

  if (themeId === 'chalkboard') {
    return (
      <div
        className={`relative ${heightClass} w-full overflow-hidden rounded-md border-4 border-[#6b4a2b] p-3`}
        style={{ backgroundColor: '#2c4a3a', fontFamily: "'Patrick Hand', sans-serif" }}
      >
        <div className="flex h-full flex-col justify-between rounded border-2 border-dashed border-[rgba(239,236,225,0.5)] p-2.5 text-[#efece1]">
          <div className="flex items-center justify-between">
            <span className="text-[15px]">el libro</span>
            <span className="text-[11px] opacity-75">book · A1</span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <div className="h-1.5 w-24 rounded-full bg-[rgba(239,236,225,0.2)]">
              <div className="h-full w-3/5 rounded-full" style={{ backgroundColor: accentColor }} />
            </div>
            <span className="rounded px-2 py-0.5 text-[11px] text-[#2c4a3a]" style={{ backgroundColor: accentColor }}>
              Check
            </span>
          </div>
        </div>
      </div>
    );
  }

  if (themeId === 'christmas') {
    return (
      <div
        className={`relative ${heightClass} w-full overflow-hidden rounded-xl border border-amber-300/45 p-3`}
        style={{
          background:
            'radial-gradient(circle at 20% 15%, rgba(254,243,199,0.42) 0%, transparent 45%), radial-gradient(circle at 82% 85%, rgba(185,28,28,0.34) 0%, transparent 50%), linear-gradient(160deg, #0f3829 0%, #164e38 55%, #0a241b 100%)',
        }}
      >
        {/* Subtle static snow specks */}
        <span aria-hidden="true" className="absolute left-4 top-2.5 h-1.5 w-1.5 rounded-full bg-white/80" />
        <span aria-hidden="true" className="absolute right-8 top-3 h-1 w-1 rounded-full bg-amber-200/90" />
        <span aria-hidden="true" className="absolute left-1/2 top-2 h-1 w-1 rounded-full bg-white/70" />

        <div
          className="relative z-10 flex h-full flex-col justify-between rounded-xl border border-amber-200/40 bg-[#fbfdfc]/92 p-2.5 shadow-md"
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-extrabold text-[#0f3829]">la nieve · snow</span>
            <span className="rounded-full bg-[#fef3c7] px-2 py-0.5 text-[10px] font-extrabold text-[#92400e]">
              Winter
            </span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <div className="h-2 w-24 overflow-hidden rounded-full bg-[#d1fae5]">
              <div className="h-full w-4/5 rounded-full" style={{ backgroundColor: accentColor }} />
            </div>
            <span
              className="rounded-full px-2.5 py-0.5 text-[10px] font-extrabold text-white shadow-sm"
              style={{ backgroundColor: accentColor }}
            >
              Noel
            </span>
          </div>
        </div>
      </div>
    );
  }

  if (themeId === 'risograph') {
    return (
      <div className={`relative ${heightClass} w-full overflow-hidden rounded-sm bg-[#f3eee3] p-3`}>
        <div
          className="flex h-full flex-col justify-between border-2 border-[#0078bf] bg-[#faf7f0] p-2.5 text-[#0078bf]"
          style={{ boxShadow: '4px 4px 0 #ff48b0' }}
        >
          <div className="flex items-center justify-between">
            <span className="text-[13px] font-extrabold uppercase tracking-wide" style={{ textShadow: '1.5px 1.5px 0 rgba(255,72,176,0.55)' }}>
              el libro
            </span>
            <span className="text-[10px] font-bold">book · A1</span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <div className="h-1.5 w-24 bg-[#d9dcec]">
              <div className="h-full w-3/5" style={{ backgroundColor: accentColor }} />
            </div>
            <span
              className="border-2 border-[#0078bf] px-2 py-0.5 text-[10px] font-extrabold uppercase text-white"
              style={{ backgroundColor: accentColor, boxShadow: '2px 2px 0 #0078bf' }}
            >
              Check
            </span>
          </div>
        </div>
      </div>
    );
  }

  if (themeId === 'retro') {
    return (
      <div
        className={`relative ${heightClass} w-full overflow-hidden p-3`}
        style={{
          backgroundColor: '#d7d1c3',
          backgroundImage: 'radial-gradient(rgba(41,37,36,0.16) 1px, transparent 0)',
          backgroundSize: '5px 5px',
          borderTop: '2px solid #ffffff',
          borderLeft: '2px solid #ffffff',
          borderRight: '2px solid #78716c',
          borderBottom: '2px solid #78716c',
        }}
      >
        <div
          className="flex h-full flex-col justify-between bg-[#f3efe4] p-2.5 font-mono"
          style={{
            borderTop: '2px solid #ffffff',
            borderLeft: '2px solid #ffffff',
            borderRight: '2px solid #78716c',
            borderBottom: '2px solid #78716c',
            boxShadow: '2px 2px 0 rgba(28, 25, 23, 0.25)',
          }}
        >
          <div className="flex items-center justify-between bg-[#1e3a8a] px-2 py-0.5 text-white">
            <span className="text-[10px] font-bold">VOCAB.EXE</span>
            <span className="text-[10px] font-bold">[X]</span>
          </div>
          <div className="text-[11px] font-bold text-stone-900">el reloj · clock</div>
          <div className="flex items-center justify-between gap-2">
            <div className="h-2.5 w-20 border border-stone-500 bg-[#dcd6c8] p-0.5">
              <div className="h-full w-3/4 bg-[#b45309]" />
            </div>
            <span
              className="bg-[#b45309] px-2 py-0.5 text-[10px] font-bold text-white"
              style={{
                borderTop: '1px solid rgba(255,255,255,0.65)',
                borderLeft: '1px solid rgba(255,255,255,0.65)',
                borderRight: '1px solid rgba(0,0,0,0.45)',
                borderBottom: '1px solid rgba(0,0,0,0.45)',
              }}
            >
              OK
            </span>
          </div>
        </div>
      </div>
    );
  }

  // Liquid Glass
  return (
    <div
      className={`relative ${heightClass} w-full overflow-hidden rounded-xl border border-white/60 p-3 dark:border-slate-700`}
      style={{
        background:
          'radial-gradient(circle at 18% 20%, rgba(52,211,153,0.55) 0%, transparent 52%), radial-gradient(circle at 82% 80%, rgba(56,189,248,0.55) 0%, transparent 52%), linear-gradient(135deg, #ecfeff 0%, #f0fdf4 50%, #e0f2fe 100%)',
      }}
    >
      <div
        className="relative flex h-full flex-col justify-between rounded-xl border border-white/80 bg-white/55 p-2.5 backdrop-blur-lg"
        style={{
          boxShadow:
            'inset 0 1px 0 rgba(255,255,255,0.9), 0 8px 20px -6px rgba(15,23,42,0.16)',
        }}
      >
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-bold text-slate-900">el cristal · crystal</span>
          <span
            className="rounded-md px-2 py-0.5 text-[10px] font-semibold text-white"
            style={{ backgroundColor: accentColor }}
          >
            A2
          </span>
        </div>
        <div className="flex items-center justify-between gap-2">
          <div className="h-2 w-24 overflow-hidden rounded-full bg-white/70">
            <div className="h-full w-4/5 rounded-full" style={{ backgroundColor: accentColor }} />
          </div>
          <span
            className="rounded-md px-2 py-0.5 text-[10px] font-semibold text-white shadow-sm"
            style={{ backgroundColor: accentColor }}
          >
            Prism
          </span>
        </div>
      </div>
    </div>
  );
}
