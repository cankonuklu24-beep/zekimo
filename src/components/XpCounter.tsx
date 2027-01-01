import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ChevronRight, Sparkles, Zap } from 'lucide-react';
import type { UiLanguage } from '../types/vocab';
import { t } from '../lib/i18n';
import { loc } from '../lib/locale';
import { calculateLevelFromXp } from '../lib/xp';
import type { NextUnlockInfo } from '../lib/themeStore';

interface XpCounterProps {
  xp: number;
  uiLang: UiLanguage;
  nextUnlock: NextUnlockInfo | null;
  variant: 'sidebar' | 'compact' | 'dashboard';
  onClick: () => void;
  hasNewUnlock?: boolean;
}

/** Smoothly counts up to `target` whenever XP increases, and exposes the recent `+delta`. */
function useAnimatedXp(target: number) {
  const [displayed, setDisplayed] = useState(target);
  const [gain, setGain] = useState<{ amount: number; key: number } | null>(null);
  const [pulsing, setPulsing] = useState(false);
  const prevRef = useRef(target);
  const displayRef = useRef(target);
  const gainSeqRef = useRef(0);

  useEffect(() => {
    const prev = prevRef.current;
    prevRef.current = target;
    if (target === prev) return;

    const delta = target - prev;
    if (delta > 0) {
      gainSeqRef.current += 1;
      setGain({ amount: delta, key: gainSeqRef.current });
      setPulsing(true);
    }

    const from = displayRef.current;
    const duration = Math.min(720, Math.max(280, Math.abs(target - from) * 16));
    const start = performance.now();
    let rafId = 0;

    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / duration);
      // cubic ease-out for a snappy, premium settle
      const eased = 1 - Math.pow(1 - p, 3);
      const val = Math.round(from + (target - from) * eased);
      displayRef.current = val;
      setDisplayed(val);
      if (p < 1) {
        rafId = window.requestAnimationFrame(tick);
      }
    };
    rafId = window.requestAnimationFrame(tick);

    const clearTimer = window.setTimeout(() => {
      setPulsing(false);
      setGain(null);
    }, 1500);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(clearTimer);
    };
  }, [target]);

  return { displayed, gain, pulsing };
}

export function XpCounter({
  xp,
  uiLang,
  nextUnlock,
  variant,
  onClick,
  hasNewUnlock = false,
}: XpCounterProps) {
  const { displayed, gain, pulsing } = useAnimatedXp(xp);
  const level = calculateLevelFromXp(xp);
  const localeCode = uiLang === 'tr' ? 'tr-TR' : 'en-US';
  const formattedXp = displayed.toLocaleString(localeCode);

  if (variant === 'compact') {
    return (
      <button
        type="button"
        onClick={onClick}
        aria-label={t(uiLang, `${xp} XP — Open Theme Store`, `${xp} XP — Tema Mağazasını Aç`)}
        className={`relative inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border border-amber-400/40 bg-gradient-to-r from-amber-400/15 via-orange-400/15 to-amber-500/15 px-2.5 text-sm font-black text-amber-700 transition-transform active:scale-95 dark:border-amber-400/35 dark:text-amber-300 cursor-pointer ${
          pulsing ? 'zekimo-xp-pulse' : ''
        }`}
      >
        <span className="flex h-5 w-5 items-center justify-center rounded-full bg-gradient-to-br from-amber-400 to-orange-500 text-white shadow-sm">
          <Zap className="h-3 w-3" fill="currentColor" strokeWidth={2.5} aria-hidden="true" />
        </span>
        <span className="tabular-nums">{formattedXp}</span>
        {hasNewUnlock && (
          <span
            aria-hidden="true"
            className="h-2 w-2 rounded-full bg-emerald-500 ring-2 ring-white dark:ring-slate-900"
          />
        )}
        <AnimatePresence>
          {gain && (
            <motion.span
              key={gain.key}
              initial={{ opacity: 0, y: 6, scale: 0.85 }}
              animate={{ opacity: 1, y: -22, scale: 1 }}
              exit={{ opacity: 0, y: -32, scale: 0.9 }}
              transition={{ duration: 0.45, ease: 'easeOut' }}
              className="pointer-events-none absolute right-0 top-0 whitespace-nowrap rounded-full bg-gradient-to-r from-amber-500 to-orange-500 px-2 py-0.5 text-[11px] font-black text-white shadow-md"
            >
              +{gain.amount} XP
            </motion.span>
          )}
        </AnimatePresence>
      </button>
    );
  }

  if (variant === 'sidebar') {
    const nextThemeName = nextUnlock
      ? uiLang === 'tr'
        ? nextUnlock.entry.theme.nameTr
        : loc(nextUnlock.entry.theme.nameEn)
      : null;

    return (
      <button
        type="button"
        onClick={onClick}
        title={t(uiLang, `${xp} XP · Theme Store`, `${xp} XP · Tema Mağazası`)}
        className={`va-subcard group relative mb-3 flex w-full flex-col items-center p-2 text-left transition-all lg:items-stretch lg:p-3 cursor-pointer ${
          pulsing ? 'zekimo-xp-pulse' : ''
        }`}
      >
        <div className="flex w-full items-center justify-center gap-2.5 lg:justify-between">
          <div className="flex items-center gap-2.5">
            <span className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-amber-400 via-orange-500 to-amber-600 text-white shadow-md shadow-amber-500/25">
              <Zap className="h-4 w-4" fill="currentColor" strokeWidth={2.5} aria-hidden="true" />
              {hasNewUnlock && (
                <span
                  aria-hidden="true"
                  className="absolute -right-1 -top-1 h-3 w-3 rounded-full border-2 border-white bg-emerald-500 dark:border-slate-900"
                />
              )}
            </span>
            <div className="hidden min-w-0 lg:block">
              <span className="block text-[11px] font-extrabold uppercase tracking-wider text-amber-600 dark:text-amber-400">
                {t(uiLang, 'Lvl', 'Sv')} {level} · XP
              </span>
              <span className="block text-lg font-black leading-tight text-slate-900 tabular-nums dark:text-slate-100">
                {formattedXp}
              </span>
            </div>
          </div>
          <ChevronRight
            className="hidden h-4 w-4 shrink-0 text-slate-400 transition-transform group-hover:translate-x-0.5 lg:block"
            strokeWidth={2.5}
            aria-hidden="true"
          />
        </div>

        {/* Tablet compact XP label under icon */}
        <span className="mt-1 text-[11px] font-black text-amber-700 tabular-nums lg:hidden dark:text-amber-300">
          {formattedXp}
        </span>

        {/* Desktop mini progression toward next theme unlock */}
        {nextUnlock && nextThemeName ? (
          <div className="mt-2.5 hidden w-full space-y-1 lg:block">
            <div className="flex items-center justify-between text-[11px] font-bold text-slate-500 dark:text-slate-400">
              <span className="flex items-center gap-1 truncate">
                <Sparkles className="h-3 w-3 shrink-0 text-amber-500" aria-hidden="true" />
                {nextThemeName}
              </span>
              <span className="shrink-0 tabular-nums">{nextUnlock.progressPct}%</span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200/80 dark:bg-slate-700/80">
              <div
                className="zekimo-shimmer-bar h-full rounded-full bg-gradient-to-r from-amber-400 via-orange-500 to-pink-500 transition-[width] duration-500"
                style={{ width: `${Math.max(nextUnlock.progressPct, 4)}%` }}
              />
            </div>
          </div>
        ) : (
          <div className="mt-2 hidden items-center gap-1 text-[11px] font-bold text-emerald-600 lg:flex dark:text-emerald-400">
            <Sparkles className="h-3 w-3" aria-hidden="true" />
            {t(uiLang, 'All themes unlocked', 'Tüm temalar açık')}
          </div>
        )}

        <AnimatePresence>
          {gain && (
            <motion.span
              key={gain.key}
              initial={{ opacity: 0, y: 4, scale: 0.85 }}
              animate={{ opacity: 1, y: -14, scale: 1 }}
              exit={{ opacity: 0, y: -26, scale: 0.9 }}
              transition={{ duration: 0.45, ease: 'easeOut' }}
              className="pointer-events-none absolute -top-2 right-2 whitespace-nowrap rounded-full bg-gradient-to-r from-amber-500 to-orange-500 px-2.5 py-0.5 text-xs font-black text-white shadow-lg"
            >
              +{gain.amount} XP
            </motion.span>
          )}
        </AnimatePresence>
      </button>
    );
  }

  // Dashboard card (Home side panel)
  const nextThemeName = nextUnlock
    ? uiLang === 'tr'
      ? nextUnlock.entry.theme.nameTr
      : loc(nextUnlock.entry.theme.nameEn)
    : null;

  return (
    <button
      type="button"
      onClick={onClick}
      className={`va-card group relative block w-full p-4 text-left transition-transform active:scale-[0.99] cursor-pointer ${
        pulsing ? 'zekimo-xp-pulse' : ''
      }`}
    >
      <div className="flex items-center gap-3">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-400 via-orange-500 to-amber-600 text-white shadow-md shadow-amber-500/25">
          <Zap className="h-5 w-5" fill="currentColor" strokeWidth={2.5} aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-extrabold uppercase tracking-wider text-amber-600 dark:text-amber-400">
            {t(uiLang, 'Total XP', 'Toplam XP')} · {t(uiLang, 'Lvl', 'Sv')} {level}
          </p>
          <p className="text-2xl font-black leading-tight text-slate-900 tabular-nums dark:text-slate-100">
            {formattedXp} XP
          </p>
        </div>
        <ChevronRight
          className="h-5 w-5 shrink-0 text-slate-400 transition-transform group-hover:translate-x-0.5"
          strokeWidth={2.5}
          aria-hidden="true"
        />
      </div>

      {nextUnlock && nextThemeName ? (
        <div className="mt-3.5 space-y-1.5">
          <div className="flex items-center justify-between text-xs font-bold">
            <span className="flex items-center gap-1.5 text-slate-700 dark:text-slate-200">
              <Sparkles className="h-3.5 w-3.5 text-amber-500" aria-hidden="true" />
              {t(uiLang, 'Next theme:', 'Sıradaki tema:')} <strong className="font-extrabold">{nextThemeName}</strong>
            </span>
            <span className="text-amber-600 tabular-nums dark:text-amber-400">
              {nextUnlock.xpRemaining.toLocaleString(localeCode)} XP
            </span>
          </div>
          <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-200/80 dark:bg-slate-700/80">
            <div
              className="zekimo-shimmer-bar h-full rounded-full bg-gradient-to-r from-amber-400 via-orange-500 to-pink-500 transition-[width] duration-500"
              style={{ width: `${Math.max(nextUnlock.progressPct, 4)}%` }}
            />
          </div>
        </div>
      ) : (
        <div className="mt-3 flex items-center gap-1.5 text-xs font-bold text-emerald-600 dark:text-emerald-400">
          <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
          {t(uiLang, 'All themes unlocked · Visit Theme Store', 'Tüm temalar açık · Tema Mağazasına git')}
        </div>
      )}

      <AnimatePresence>
        {gain && (
          <motion.span
            key={gain.key}
            initial={{ opacity: 0, y: 6, scale: 0.85 }}
            animate={{ opacity: 1, y: -14, scale: 1 }}
            exit={{ opacity: 0, y: -26, scale: 0.9 }}
            transition={{ duration: 0.45, ease: 'easeOut' }}
            className="pointer-events-none absolute right-3 top-2 whitespace-nowrap rounded-full bg-gradient-to-r from-amber-500 to-orange-500 px-2.5 py-0.5 text-xs font-black text-white shadow-lg"
          >
            +{gain.amount} XP
          </motion.span>
        )}
      </AnimatePresence>
    </button>
  );
}
