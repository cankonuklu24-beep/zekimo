import { useEffect } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Check, Image as ImageIcon, LayoutGrid, Palette, ShieldCheck, Sparkles, UserCircle2, X, Zap } from 'lucide-react';
import type { UiLanguage } from '../types/vocab';
import type { RewardMilestone } from '../lib/rewardRoad';
import { getThemeMeta, type VisualThemeId } from '../lib/customization';
import { getAvatarById, getWallpaperById } from '../lib/cosmetics';
import { useThemeCustomization } from '../context/ThemeContext';
import { t } from '../lib/i18n';
import { loc } from '../lib/locale';
import { playSfx } from '../lib/sfx';
import { ThemeMiniPreview } from './ThemePreview';
import { WidgetMiniPreview } from './widgets/WidgetPreview';
import type { DashboardWidgetId } from '../lib/widgetStore';

interface RewardNotificationModalProps {
  milestone: RewardMilestone | null;
  pendingCount: number;
  currentXp: number;
  uiLang: UiLanguage;
  onClaimAndEquip: (milestone: RewardMilestone) => void;
  onClaimOnly: (milestone: RewardMilestone) => void;
  onDismissForLater: () => void;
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

export function RewardNotificationModal({
  milestone,
  pendingCount,
  currentXp,
  uiLang,
  onClaimAndEquip,
  onClaimOnly,
  onDismissForLater,
}: RewardNotificationModalProps) {
  const { colorMode, effectiveAnimations } = useThemeCustomization();

  useEffect(() => {
    if (!milestone) return;
    playSfx('unlock');
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onDismissForLater();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [milestone, onDismissForLater]);

  const localeCode = uiLang === 'tr' ? 'tr-TR' : 'en-US';

  const renderCategoryBadge = (m: RewardMilestone) => {
    if (m.category === 'theme') {
      return {
        icon: Palette,
        label: t(uiLang, 'Theme Unlocked', 'Yeni Tema Açıldı'),
        cta: t(uiLang, 'Claim & Activate Theme', 'Al ve Temayı Kullan'),
      };
    }
    if (m.category === 'wallpaper') {
      return {
        icon: ImageIcon,
        label: t(uiLang, 'Wallpaper Unlocked', 'Yeni Duvar Kağıdı'),
        cta: t(uiLang, 'Claim & Apply Wallpaper', 'Al ve Duvar Kağıdını Uygula'),
      };
    }
    if (m.category === 'avatar-pack') {
      return {
        icon: UserCircle2,
        label: t(uiLang, 'Avatars Unlocked', 'Yeni Avatar Koleksiyonu'),
        cta: t(uiLang, 'Claim & Equip Avatar', 'Al ve Avatarı Kullan'),
      };
    }
    return {
      icon: LayoutGrid,
      label: t(uiLang, 'Universal Widget Unlocked', 'Evrensel Widget Açıldı'),
      cta: t(uiLang, 'Claim & Add to Dashboard', 'Al ve Panele Ekle'),
    };
  };

  const renderArtwork = (m: RewardMilestone) => {
    if (m.category === 'theme' && m.themeId) {
      const meta = getThemeMeta(m.themeId as VisualThemeId);
      return (
        <div className="zekimo-shimmer-bar mt-5 w-full overflow-hidden rounded-2xl shadow-lg">
          <ThemeMiniPreview themeId={meta.id} accentColor={meta.defaultAccent} heightClass="h-36" />
        </div>
      );
    }

    if (m.category === 'wallpaper' && m.wallpaperId) {
      const wp = getWallpaperById(m.wallpaperId);
      if (wp) {
        return (
          <div
            className="zekimo-shimmer-bar mt-5 h-36 w-full overflow-hidden rounded-2xl border border-white/40 shadow-lg"
            style={{ background: colorMode === 'dark' ? wp.darkCss : wp.lightCss }}
          />
        );
      }
    }

    if (m.category === 'avatar-pack' && m.avatarIds?.length) {
      const items = m.avatarIds.map((id) => getAvatarById(id)).filter(Boolean);
      return (
        <div className="va-inset mt-5 flex flex-wrap items-center justify-center gap-3 p-4">
          {items.map((av) =>
            av ? (
              <div key={av.id} className="flex flex-col items-center gap-1">
                <img
                  src={av.imageUrl}
                  alt={uiLang === 'tr' ? av.nameTr : av.nameEn}
                  className="h-14 w-14 rounded-full object-cover shadow-md ring-2 ring-white/80 dark:ring-slate-700"
                />
                <span className="max-w-[74px] truncate text-[10px] font-bold opacity-80">
                  {uiLang === 'tr' ? av.nameTr : loc(av.nameEn)}
                </span>
              </div>
            ) : null,
          )}
        </div>
      );
    }

    if (m.category === 'widget' && m.widgetId) {
      return (
        <div className="mt-5 w-full overflow-hidden rounded-2xl shadow-lg">
          <WidgetMiniPreview widgetId={m.widgetId as DashboardWidgetId} heightClass="h-36" />
        </div>
      );
    }

    return null;
  };

  return (
    <AnimatePresence>
      {milestone && (() => {
        const badge = renderCategoryBadge(milestone);
        const CategoryIcon = badge.icon;
        return (
          <motion.div
            key={milestone.id}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.22 }}
            className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-md"
            role="dialog"
            aria-modal="true"
            aria-label={badge.label}
            onClick={onDismissForLater}
          >
            <motion.div
              initial={effectiveAnimations ? { opacity: 0, scale: 0.88, y: 18 } : { opacity: 0 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={effectiveAnimations ? { opacity: 0, scale: 0.94, y: 10 } : { opacity: 0 }}
              transition={{ type: 'spring', stiffness: 260, damping: 24 }}
              onClick={(e) => e.stopPropagation()}
              className="va-modal relative w-full max-w-md overflow-hidden p-6 text-center shadow-2xl"
            >
              {/* Active theme accent glow */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -top-24 left-1/2 h-56 w-72 -translate-x-1/2 rounded-full opacity-30 blur-3xl"
                style={{
                  background: 'radial-gradient(circle, var(--va-accent), transparent 70%)',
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
                        backgroundColor: i % 2 === 0 ? 'var(--va-accent)' : '#fbbf24',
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

              {/* Dismiss for later (keeps unseen badge active) */}
              <button
                type="button"
                onClick={onDismissForLater}
                aria-label={t(uiLang, 'View later', 'Sonra gör')}
                title={t(uiLang, 'Dismiss — stays in your reward badge', 'Kapat — ödül bildiriminde bekler')}
                className="absolute right-3.5 top-3.5 flex h-9 w-9 items-center justify-center rounded-full opacity-65 transition-opacity hover:opacity-100 cursor-pointer"
              >
                <X className="h-4 w-4" strokeWidth={2.5} aria-hidden="true" />
              </button>

              <div className="relative z-10 flex flex-col items-center">
                <motion.div
                  initial={effectiveAnimations ? { scale: 0.5, rotate: -12 } : false}
                  animate={{ scale: 1, rotate: 0 }}
                  transition={{ type: 'spring', stiffness: 320, damping: 18, delay: 0.08 }}
                  className="va-xp-badge flex h-16 w-16 items-center justify-center rounded-3xl shadow-xl"
                >
                  <CategoryIcon className="h-8 w-8" strokeWidth={2.2} aria-hidden="true" />
                </motion.div>

                <span className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-amber-500/15 px-3 py-1 text-[11px] font-black uppercase tracking-wider text-amber-700 dark:text-amber-300">
                  <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                  {badge.label} · {milestone.xpRequired.toLocaleString(localeCode)} XP
                </span>

                <h2 className="mt-3 font-display text-2xl font-black leading-tight">
                  {uiLang === 'tr' ? milestone.titleTr : loc(milestone.titleEn)}
                </h2>
                <p className="mt-1 text-xs font-bold opacity-70">
                  {uiLang === 'tr' ? milestone.subtitleTr : loc(milestone.subtitleEn)}
                </p>

                {renderArtwork(milestone)}

                <div className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-emerald-500/10 px-3 py-1 text-[11px] font-extrabold text-emerald-700 dark:text-emerald-300">
                  <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                  {t(
                    uiLang,
                    `Permanently owned · XP stays at ${currentXp.toLocaleString(localeCode)}`,
                    `Kalıcı olarak senin · XP’n ${currentXp.toLocaleString(localeCode)} olarak korunur`,
                  )}
                </div>

                {pendingCount > 1 && (
                  <p className="mt-2 inline-flex items-center gap-1 text-[11px] font-extrabold va-accent-text">
                    <Zap className="h-3 w-3" fill="currentColor" aria-hidden="true" />
                    {t(
                      uiLang,
                      `${pendingCount - 1} more reward${pendingCount - 1 > 1 ? 's' : ''} waiting`,
                      `${pendingCount - 1} ödül daha bekliyor`,
                    )}
                  </p>
                )}

                <div className="mt-5 flex w-full flex-col gap-2.5 sm:flex-row">
                  <button
                    type="button"
                    onClick={() => onClaimAndEquip(milestone)}
                    className="va-btn-primary inline-flex flex-1 items-center justify-center gap-1.5 px-4 py-3 text-xs font-black tracking-wide cursor-pointer"
                  >
                    <Check className="h-4 w-4" strokeWidth={3} aria-hidden="true" />
                    {badge.cta}
                  </button>
                  <button
                    type="button"
                    onClick={() => onClaimOnly(milestone)}
                    className="va-btn-secondary inline-flex items-center justify-center px-4 py-3 text-xs font-extrabold cursor-pointer"
                  >
                    {t(uiLang, 'Claim', 'Ödülü Al')}
                  </button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        );
      })()}
    </AnimatePresence>
  );
}
