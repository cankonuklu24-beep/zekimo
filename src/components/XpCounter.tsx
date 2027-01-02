import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ChevronRight, Sparkles, Zap } from 'lucide-react';
import type { UiLanguage } from '../types/vocab';
import { t } from '../lib/i18n';
import { loc } from '../lib/locale';
import { calculateLevelFromXp } from '../lib/xp';
import type { NextUnlockInfo } from '../lib/themeStore';
import type { NextRewardMilestoneInfo } from '../lib/rewardRoad';

interface XpCounterProps {
  xp: number;
  uiLang: UiLanguage;
  nextUnlock: NextUnlockInfo | null;
  nextReward?: NextRewardMilestoneInfo | null;
  unseenRewardCount?: number;
  variant: 'sidebar' | 'compact' | 'dashboard';
  collapsed?: boolean;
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
  nextReward = null,
  unseenRewardCount = 0,
  variant,
  collapsed = false,
  onClick,
  hasNewUnlock = false,
}: XpCounterProps) {
  const { displayed, gain, pulsing } = useAnimatedXp(xp);
  const level = calculateLevelFromXp(xp);
  const localeCode = uiLang === 'tr' ? 'tr-TR' : 'en-US';
  const formattedXp = displayed.toLocaleString(localeCode);
  const badgeText = unseenRewardCount > 9 ? '9+' : String(unseenRewardCount);

  if (variant === 'compact') {
    return (
      <button
        type="button"
        onClick={onClick}
        aria-label={t(
          uiLang,
          unseenRewardCount > 0
            ? `${xp} XP — ${unseenRewardCount} unseen reward notifications`
            : `${xp} XP — Open Reward Road`,
          unseenRewardCount > 0
            ? `${xp} XP — ${unseenRewardCount} görülmemiş ödül bildirimi`
            : `${xp} XP — Ödül Yolunu Aç`,
        )}
        className={`va-subcard va-xp-pill relative inline-flex h-9 shrink-0 items-center gap-1.5 px-2.5 text-sm font-extrabold transition-transform active:scale-95 cursor-pointer ${
          pulsing ? 'zekimo-xp-pulse' : ''
        }`}
      >
        <span className="va-xp-badge flex h-5 w-5 shrink-0 items-center justify-center">
          <Zap className="h-3 w-3" fill="currentColor" strokeWidth={2.5} aria-hidden="true" />
        </span>
        <span className="va-xp-value tabular-nums">{formattedXp}</span>
        {unseenRewardCount > 0 ? (
          <span
            aria-label={t(uiLang, `${unseenRewardCount} unseen rewards`, `${unseenRewardCount} bekleyen ödül`)}
            className="flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-black leading-none text-white shadow-sm tabular-nums"
          >
            {badgeText}
          </span>
        ) : hasNewUnlock ? (
          <span
            aria-hidden="true"
            className="va-xp-dot h-2 w-2 shrink-0 rounded-full"
          />
        ) : null}
        <AnimatePresence>
          {gain && (
            <motion.span
              key={gain.key}
              initial={{ opacity: 0, y: 6, scale: 0.85 }}
              animate={{ opacity: 1, y: -22, scale: 1 }}
              exit={{ opacity: 0, y: -32, scale: 0.9 }}
              transition={{ duration: 0.45, ease: 'easeOut' }}
              className="va-xp-gain pointer-events-none absolute right-0 top-0 whitespace-nowrap px-2 py-0.5 text-[11px] font-black shadow-md"
            >
              +{gain.amount} XP
            </motion.span>
          )}
        </AnimatePresence>
      </button>
    );
  }

  if (variant === 'sidebar') {
    const nextLabel = nextReward
      ? uiLang === 'tr'
        ? nextReward.milestone.titleTr
        : loc(nextReward.milestone.titleEn)
      : nextUnlock
        ? uiLang === 'tr'
          ? nextUnlock.entry.theme.nameTr
          : loc(nextUnlock.entry.theme.nameEn)
        : null;
    const nextPct = nextReward ? nextReward.progressPct : (nextUnlock?.progressPct ?? 100);

    return (
      <button
        type="button"
        onClick={onClick}
        title={t(uiLang, `${xp} XP · Reward Road`, `${xp} XP · Ödül Yolu`)}
        className={`va-subcard va-xp-widget group relative mb-3 flex w-full flex-col items-center p-2 text-left transition-all cursor-pointer ${
          collapsed ? '' : 'lg:items-stretch lg:p-3'
        } ${pulsing ? 'zekimo-xp-pulse' : ''}`}
      >
        {unseenRewardCount > 0 && (
          <span
            aria-label={t(
              uiLang,
              `${unseenRewardCount} unseen reward notification${unseenRewardCount > 1 ? 's' : ''}`,
              `${unseenRewardCount} bekleyen ödül bildirimi`,
            )}
            className="absolute -right-1.5 -top-1.5 z-10 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-rose-600 px-1.5 text-[11px] font-black leading-none text-white shadow-md ring-2 ring-white dark:ring-slate-900 tabular-nums"
          >
            {badgeText}
          </span>
        )}
        <div className={`flex w-full items-center justify-center gap-2.5 ${collapsed ? '' : 'lg:justify-between'}`}>
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="va-xp-badge relative flex h-9 w-9 shrink-0 items-center justify-center">
              <Zap className="h-4 w-4" fill="currentColor" strokeWidth={2.5} aria-hidden="true" />
              {unseenRewardCount === 0 && hasNewUnlock && (
                <span
                  aria-hidden="true"
                  className="va-xp-dot absolute -right-1 -top-1 h-2.5 w-2.5 rounded-full"
                />
              )}
            </span>
            {!collapsed && (
              <div className="hidden min-w-0 lg:block">
                <span className="va-xp-label block text-[11px] font-extrabold uppercase tracking-wider">
                  {t(uiLang, 'Lvl', 'Sv')} {level} · XP
                </span>
                <span className="va-xp-value block text-lg font-black leading-tight tabular-nums">
                  {formattedXp}
                </span>
              </div>
            )}
          </div>
          {!collapsed && (
            <ChevronRight
              className="hidden h-4 w-4 shrink-0 opacity-50 transition-transform group-hover:translate-x-0.5 lg:block"
              strokeWidth={2.5}
              aria-hidden="true"
            />
          )}
        </div>

        {/* Compact XP label under icon (always shown on tablet or collapsed sidebar) */}
        <span className={`va-xp-label mt-1 text-[11px] font-black tabular-nums ${collapsed ? '' : 'lg:hidden'}`}>
          {formattedXp}
        </span>

        {/* Desktop mini progression toward next Reward Road milestone */}
        {!collapsed && (
          nextLabel ? (
            <div className="mt-2.5 hidden w-full space-y-1 lg:block">
              <div className="flex items-center justify-between text-[11px] font-bold opacity-75">
                <span className="flex items-center gap-1 truncate">
                  <Sparkles className="va-xp-spark h-3 w-3 shrink-0" aria-hidden="true" />
                  {nextLabel}
                </span>
                <span className="shrink-0 tabular-nums">{nextPct}%</span>
              </div>
              <div className="va-xp-track h-1.5 w-full overflow-hidden">
                <div
                  className="va-xp-fill zekimo-shimmer-bar h-full transition-[width] duration-500"
                  style={{ width: `${Math.max(nextPct, 4)}%` }}
                />
              </div>
            </div>
          ) : (
            <div className="va-xp-label mt-2 hidden items-center gap-1 text-[11px] font-bold lg:flex">
              <Sparkles className="h-3 w-3" aria-hidden="true" />
              {t(uiLang, 'Reward Road complete', 'Ödül Yolu tamamlandı')}
            </div>
          )
        )}

        <AnimatePresence>
          {gain && (
            <motion.span
              key={gain.key}
              initial={{ opacity: 0, y: 4, scale: 0.85 }}
              animate={{ opacity: 1, y: -14, scale: 1 }}
              exit={{ opacity: 0, y: -26, scale: 0.9 }}
              transition={{ duration: 0.45, ease: 'easeOut' }}
              className="va-xp-gain pointer-events-none absolute -top-2 right-2 whitespace-nowrap px-2.5 py-0.5 text-xs font-black shadow-lg"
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
      className={`va-card va-xp-widget group relative block w-full p-4 text-left transition-transform active:scale-[0.99] cursor-pointer ${
        pulsing ? 'zekimo-xp-pulse' : ''
      }`}
    >
      <div className="flex items-center gap-3">
        <span className="va-xp-badge flex h-11 w-11 shrink-0 items-center justify-center">
          <Zap className="h-5 w-5" fill="currentColor" strokeWidth={2.5} aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="va-xp-label text-[11px] font-extrabold uppercase tracking-wider">
            {t(uiLang, 'Total XP', 'Toplam XP')} · {t(uiLang, 'Lvl', 'Sv')} {level}
          </p>
          <p className="va-xp-value text-2xl font-black leading-tight tabular-nums">
            {formattedXp} XP
          </p>
        </div>
        <ChevronRight
          className="h-5 w-5 shrink-0 opacity-50 transition-transform group-hover:translate-x-0.5"
          strokeWidth={2.5}
          aria-hidden="true"
        />
      </div>

      {nextUnlock && nextThemeName ? (
        <div className="mt-3.5 space-y-1.5">
          <div className="flex items-center justify-between text-xs font-bold">
            <span className="flex items-center gap-1.5 opacity-85">
              <Sparkles className="va-xp-spark h-3.5 w-3.5" aria-hidden="true" />
              {t(uiLang, 'Next theme:', 'Sıradaki tema:')} <strong className="font-extrabold">{nextThemeName}</strong>
            </span>
            <span className="va-xp-label tabular-nums">
              {nextUnlock.xpRemaining.toLocaleString(localeCode)} XP
            </span>
          </div>
          <div className="va-xp-track h-2.5 w-full overflow-hidden">
            <div
              className="va-xp-fill zekimo-shimmer-bar h-full transition-[width] duration-500"
              style={{ width: `${Math.max(nextUnlock.progressPct, 4)}%` }}
            />
          </div>
        </div>
      ) : (
        <div className="va-xp-label mt-3 flex items-center gap-1.5 text-xs font-bold">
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
            className="va-xp-gain pointer-events-none absolute right-3 top-2 whitespace-nowrap px-2.5 py-0.5 text-xs font-black shadow-lg"
          >
            +{gain.amount} XP
          </motion.span>
        )}
      </AnimatePresence>
    </button>
  );
}
