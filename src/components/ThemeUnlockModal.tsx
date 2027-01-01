import { useEffect } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Check, ShieldCheck, Sparkles, X, Zap } from 'lucide-react';
import type { UiLanguage } from '../types/vocab';
import type { ThemeStoreEntry } from '../lib/themeStore';
import { useThemeCustomization } from '../context/ThemeContext';
import { t } from '../lib/i18n';
import { loc } from '../lib/locale';
import { playSfx } from '../lib/sfx';
import { ThemeMiniPreview } from './ThemePreview';

interface ThemeUnlockModalProps {
  entry: ThemeStoreEntry | null;
  currentXp: number;
  uiLang: UiLanguage;
  onActivate: () => void;
  onClose: () => void;
}

const SPARKS = [
  { x: -130, y: -95, delay: 0.04, size: 10 },
  { x: 135, y: -88, delay: 0.08, size: 9 },
  { x: -150, y: 12, delay: 0.12, size: 8 },
  { x: 152, y: 18, delay: 0.16, size: 11 },
  { x: -95, y: 110, delay: 0.2, size: 8 },
  { x: 105, y: 105, delay: 0.24, size: 9 },
  { x: 0, y: -125, delay: 0.06, size: 12 },
];

export function ThemeUnlockModal({
  entry,
  currentXp,
  uiLang,
  onActivate,
  onClose,
}: ThemeUnlockModalProps) {
  const { effectiveAnimations } = useThemeCustomization();

  useEffect(() => {
    if (!entry) return;
    playSfx('unlock');
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [entry, onClose]);

  const localeCode = uiLang === 'tr' ? 'tr-TR' : 'en-US';

  return (
    <AnimatePresence>
      {entry && (
        <motion.div
          key={entry.theme.id}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.22 }}
          className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-md"
          role="dialog"
          aria-modal="true"
          aria-label={t(uiLang, 'New theme unlocked', 'Yeni tema açıldı')}
          onClick={onClose}
        >
          <motion.div
            initial={effectiveAnimations ? { opacity: 0, scale: 0.88, y: 18 } : { opacity: 0 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={effectiveAnimations ? { opacity: 0, scale: 0.94, y: 10 } : { opacity: 0 }}
            transition={{ type: 'spring', stiffness: 260, damping: 24 }}
            onClick={(e) => e.stopPropagation()}
            className="va-card relative w-full max-w-md overflow-hidden p-6 text-center shadow-2xl"
          >
            {/* Theme-tinted ambient glow */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-24 left-1/2 h-56 w-72 -translate-x-1/2 rounded-full opacity-35 blur-3xl"
              style={{
                background: `radial-gradient(circle, ${entry.theme.defaultAccent}, transparent 70%)`,
              }}
            />

            {/* Celebratory sparkle particles */}
            {effectiveAnimations && (
              <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
                {SPARKS.map((sp, i) => (
                  <motion.span
                    key={i}
                    className="absolute left-1/2 top-20 rounded-full"
                    style={{
                      width: sp.size,
                      height: sp.size,
                      backgroundColor: i % 2 === 0 ? entry.theme.defaultAccent : '#fbbf24',
                    }}
                    initial={{ x: 0, y: 0, opacity: 0, scale: 0.2 }}
                    animate={{
                      x: sp.x,
                      y: sp.y,
                      opacity: [0, 1, 0],
                      scale: [0.2, 1.15, 0.4],
                    }}
                    transition={{ duration: 0.95, delay: sp.delay, ease: 'easeOut' }}
                  />
                ))}
              </div>
            )}

            {/* Close button */}
            <button
              type="button"
              onClick={onClose}
              aria-label={t(uiLang, 'Dismiss', 'Kapat')}
              className="absolute right-3.5 top-3.5 flex h-9 w-9 items-center justify-center rounded-full text-slate-400 transition-colors hover:bg-slate-200/70 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200 cursor-pointer"
            >
              <X className="h-4 w-4" strokeWidth={2.5} aria-hidden="true" />
            </button>

            <div className="relative z-10 flex flex-col items-center">
              {/* Emblem */}
              <motion.div
                initial={effectiveAnimations ? { scale: 0.5, rotate: -14 } : false}
                animate={{ scale: 1, rotate: 0 }}
                transition={{ type: 'spring', stiffness: 320, damping: 18, delay: 0.08 }}
                className="flex h-16 w-16 items-center justify-center rounded-3xl text-white shadow-xl"
                style={{
                  background: `linear-gradient(135deg, ${entry.theme.defaultAccent}, #f59e0b)`,
                }}
              >
                <Sparkles className="h-8 w-8" strokeWidth={2.2} aria-hidden="true" />
              </motion.div>

              <span className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-amber-500/15 px-3 py-1 text-[11px] font-black uppercase tracking-wider text-amber-700 dark:text-amber-300">
                <Zap className="h-3.5 w-3.5" fill="currentColor" aria-hidden="true" />
                {t(uiLang, 'New theme unlocked!', 'Yeni tema açıldı!')} ·{' '}
                {entry.xpRequired.toLocaleString(localeCode)} XP
              </span>

              <h2 className="mt-3 font-display text-2xl font-black text-slate-900 dark:text-slate-100">
                {uiLang === 'tr' ? entry.theme.nameTr : loc(entry.theme.nameEn)}
              </h2>
              <p className="mt-1 text-xs font-bold text-slate-500 dark:text-slate-400">
                {uiLang === 'tr' ? entry.theme.taglineTr : loc(entry.theme.taglineEn)}
              </p>

              {/* Live preview with shimmer sweep */}
              <div className="zekimo-shimmer-bar mt-5 w-full overflow-hidden rounded-2xl shadow-lg">
                <ThemeMiniPreview
                  themeId={entry.theme.id}
                  accentColor={entry.theme.defaultAccent}
                  heightClass="h-36"
                />
              </div>

              <p className="mt-3 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                {uiLang === 'tr' ? entry.theme.descriptionTr : loc(entry.theme.descriptionEn)}
              </p>

              <div className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-emerald-500/10 px-3 py-1 text-[11px] font-extrabold text-emerald-700 dark:text-emerald-300">
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                {t(
                  uiLang,
                  `Permanently unlocked · Your XP stays at ${currentXp.toLocaleString(localeCode)} XP`,
                  `Kalıcı olarak açıldı · XP’n ${currentXp.toLocaleString(localeCode)} XP olarak korunur`,
                )}
              </div>

              <div className="mt-5 flex w-full flex-col gap-2.5 sm:flex-row">
                <button
                  type="button"
                  onClick={onActivate}
                  className="va-btn-primary inline-flex flex-1 items-center justify-center gap-1.5 px-5 py-3 text-sm font-black uppercase tracking-wide cursor-pointer"
                >
                  <Check className="h-4 w-4" strokeWidth={3} aria-hidden="true" />
                  {t(uiLang, 'Activate now', 'Hemen kullan')}
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="va-btn-secondary inline-flex items-center justify-center px-4 py-3 text-sm font-bold cursor-pointer"
                >
                  {t(uiLang, 'Keep current', 'Şimdilik kalsın')}
                </button>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
