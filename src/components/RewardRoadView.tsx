import { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  BellRing,
  Check,
  ChevronLeft,
  ChevronRight,
  Compass,
  Crown,
  History,
  Image as ImageIcon,
  LayoutGrid,
  Lock,
  Palette,
  Plus,
  ShieldCheck,
  Sparkles,
  Trash2,
  UserCircle2,
  Zap,
} from 'lucide-react';
import type { UiLanguage, UserProfile } from '../types/vocab';
import type { VisualThemeId } from '../lib/customization';
import { getThemeMeta, VISUAL_THEMES } from '../lib/customization';
import { t } from '../lib/i18n';
import { loc } from '../lib/locale';
import { calculateLevelFromXp } from '../lib/xp';
import { playSfx } from '../lib/sfx';
import { useThemeCustomization } from '../context/ThemeContext';
import { getOrderedThemeCatalog, isThemeUnlocked } from '../lib/themeStore';
import {
  getOrderedWidgetCatalog,
  isWidgetUnlocked,
  type DashboardWidgetId,
} from '../lib/widgetStore';
import {
  AVATAR_CATALOG,
  getAvatarById,
  getWallpaperById,
  THEME_WALLPAPER_CATALOG,
} from '../lib/cosmetics';
import {
  getMilestoneById,
  getNextRewardMilestone,
  getXpRequirementForAvatar,
  getXpRequirementForWallpaper,
  REWARD_ROAD_MILESTONES,
  type RewardCategory,
  type RewardHistoryEntry,
  type RewardMilestone,
} from '../lib/rewardRoad';
import { ThemeMiniPreview } from './ThemePreview';
import { WidgetMiniPreview } from './widgets/WidgetPreview';

export type RewardRoadTab = 'road' | 'collection';

interface RewardRoadViewProps {
  profile: UserProfile;
  uiLang: UiLanguage;
  unlockedThemeIds: VisualThemeId[];
  unlockedWidgetIds: DashboardWidgetId[];
  unlockedMilestoneIds: string[];
  unlockedAvatarIds: string[];
  unlockedWallpaperIds: string[];
  claimedMilestoneIds: string[];
  pendingNotificationIds: string[];
  rewardHistory: RewardHistoryEntry[];
  activeDashboardWidgets: DashboardWidgetId[];
  selectedAvatarId: string | null;
  initialTab?: RewardRoadTab;
  initialCollectionSection?: 'themes' | 'wallpapers' | 'avatars' | 'widgets' | 'history';
  onSelectAvatar: (avatarId: string | null) => void;
  onToggleDashboardWidget: (id: DashboardWidgetId) => void;
  onClaimMilestone: (milestoneId: string) => void;
  onRevealPendingRewards: () => void;
  onClearPendingRewards: () => void;
  onStartStudying: () => void;
}

/**
 * Horizontal, wide, game-inspired Reward Road.
 * Redeem Code & Developer Mode live strictly in Settings — never here.
 */
export function RewardRoadView({
  profile,
  uiLang,
  unlockedThemeIds,
  unlockedWidgetIds,
  unlockedMilestoneIds,
  unlockedAvatarIds,
  unlockedWallpaperIds,
  claimedMilestoneIds,
  pendingNotificationIds,
  rewardHistory,
  activeDashboardWidgets,
  selectedAvatarId,
  initialTab = 'road',
  initialCollectionSection = 'themes',
  onSelectAvatar,
  onToggleDashboardWidget,
  onClaimMilestone,
  onRevealPendingRewards,
  onClearPendingRewards,
  onStartStudying,
}: RewardRoadViewProps) {
  const { settings, colorMode, effectiveAnimations, setVisualTheme, setThemeWallpaper } =
    useThemeCustomization();
  const [tab, setTab] = useState<RewardRoadTab>(initialTab);
  const [roadFilter, setRoadFilter] = useState<'all' | RewardCategory>('all');
  const [collectionSub, setCollectionSub] = useState<
    'themes' | 'wallpapers' | 'avatars' | 'widgets' | 'history'
  >(initialCollectionSection);

  const trackRef = useRef<HTMLDivElement | null>(null);
  const nextCardRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    setCollectionSub(initialCollectionSection);
  }, [initialCollectionSection]);

  const localeCode = uiLang === 'tr' ? 'tr-TR' : 'en-US';
  const level = calculateLevelFromXp(profile.xp_total);
  const nextReward = useMemo(
    () => getNextRewardMilestone(profile.xp_total, unlockedMilestoneIds),
    [profile.xp_total, unlockedMilestoneIds],
  );
  const themeCatalog = useMemo(() => getOrderedThemeCatalog(), []);
  const widgetCatalog = useMemo(() => getOrderedWidgetCatalog(), []);

  const filteredMilestones = useMemo(() => {
    if (roadFilter === 'all') return REWARD_ROAD_MILESTONES;
    return REWARD_ROAD_MILESTONES.filter((m) => m.category === roadFilter);
  }, [roadFilter]);

  const overallPct = Math.round(
    (unlockedMilestoneIds.length / Math.max(1, REWARD_ROAD_MILESTONES.length)) * 100,
  );

  // Compute continuous horizontal fill percentage across filtered milestones
  const railFillPct = useMemo(() => {
    if (filteredMilestones.length === 0) return 0;
    let lastUnlockedIdx = -1;
    for (let i = 0; i < filteredMilestones.length; i++) {
      if (unlockedMilestoneIds.includes(filteredMilestones[i].id)) {
        lastUnlockedIdx = i;
      }
    }
    if (lastUnlockedIdx < 0) return 2;
    if (lastUnlockedIdx >= filteredMilestones.length - 1) return 100;
    const prevXp = filteredMilestones[lastUnlockedIdx].xpRequired;
    const nextXp = filteredMilestones[lastUnlockedIdx + 1].xpRequired;
    const frac = nextXp > prevXp ? Math.min(1, Math.max(0, (profile.xp_total - prevXp) / (nextXp - prevXp))) : 0;
    return Math.min(100, Math.round(((lastUnlockedIdx + frac) / (filteredMilestones.length - 1)) * 100));
  }, [filteredMilestones, unlockedMilestoneIds, profile.xp_total]);

  const scrollTrackBy = (delta: number) => {
    trackRef.current?.scrollBy({ left: delta, behavior: effectiveAnimations ? 'smooth' : 'auto' });
  };

  const scrollToCurrentMilestone = () => {
    nextCardRef.current?.scrollIntoView({
      behavior: effectiveAnimations ? 'smooth' : 'auto',
      inline: 'center',
      block: 'nearest',
    });
  };

  const handleEquipMilestone = (m: RewardMilestone) => {
    if (!claimedMilestoneIds.includes(m.id)) {
      onClaimMilestone(m.id);
    }
    if (m.category === 'theme' && m.themeId) {
      setVisualTheme(m.themeId);
      playSfx('good');
    } else if (m.category === 'wallpaper' && m.wallpaperId && m.themeId) {
      if (settings.visualTheme !== m.themeId) {
        setVisualTheme(m.themeId);
      }
      setThemeWallpaper(m.wallpaperId);
      playSfx('good');
    } else if (m.category === 'avatar-pack' && m.avatarIds?.length) {
      onSelectAvatar(m.avatarIds[0]);
      playSfx('good');
    } else if (m.category === 'widget' && m.widgetId) {
      onToggleDashboardWidget(m.widgetId);
      playSfx('good');
    }
  };

  const renderMilestonePreview = (m: RewardMilestone, heightClass = 'h-32') => {
    if (m.category === 'theme' && m.themeId) {
      const meta = getThemeMeta(m.themeId);
      return <ThemeMiniPreview themeId={meta.id} accentColor={meta.defaultAccent} heightClass={heightClass} />;
    }
    if (m.category === 'wallpaper' && m.wallpaperId) {
      const wp = getWallpaperById(m.wallpaperId);
      if (wp) {
        return (
          <div
            className={`relative ${heightClass} w-full overflow-hidden rounded-xl border border-white/40`}
            style={{ background: colorMode === 'dark' ? wp.darkCss : wp.lightCss }}
          >
            <span className="absolute bottom-2 left-2 rounded-full bg-slate-950/65 px-2.5 py-0.5 text-[10px] font-bold text-white backdrop-blur-xs">
              {uiLang === 'tr' ? getThemeMeta(wp.themeId).nameTr : getThemeMeta(wp.themeId).nameEn}
            </span>
          </div>
        );
      }
    }
    if (m.category === 'avatar-pack' && m.avatarIds?.length) {
      const items = m.avatarIds.map((id) => getAvatarById(id)).filter(Boolean);
      return (
        <div className={`va-inset flex ${heightClass} w-full flex-wrap items-center justify-center gap-2 p-2.5`}>
          {items.slice(0, 5).map((av) =>
            av ? (
              <img
                key={av.id}
                src={av.imageUrl}
                alt={uiLang === 'tr' ? av.nameTr : av.nameEn}
                className="h-12 w-12 rounded-full object-cover shadow-sm ring-2 ring-white/80 dark:ring-slate-700"
              />
            ) : null,
          )}
        </div>
      );
    }
    if (m.category === 'widget' && m.widgetId) {
      return <WidgetMiniPreview widgetId={m.widgetId} heightClass={heightClass} />;
    }
    return null;
  };

  return (
    <div className="space-y-5">
      {/* Immersive Wide Hero Header */}
      <section className="va-card relative overflow-hidden p-5 sm:p-6">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-24 -top-24 h-64 w-64 rounded-full opacity-20 blur-3xl"
          style={{ background: 'radial-gradient(circle, var(--va-accent), transparent 70%)' }}
        />

        <div className="relative z-10 grid gap-5 lg:grid-cols-[minmax(0,1fr)_280px] lg:items-center">
          <div className="space-y-3.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="va-xp-badge inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-black uppercase tracking-wider">
                <Zap className="h-3.5 w-3.5" fill="currentColor" aria-hidden="true" />
                {t(uiLang, 'Reward Road', 'Ödül Yolu')}
              </span>
              <span className="va-inset inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold">
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                {t(uiLang, 'XP is never spent', 'XP asla harcanmaz')}
              </span>
            </div>

            <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
              <h1 className="font-display text-3xl font-black tracking-tight tabular-nums sm:text-4xl">
                {profile.xp_total.toLocaleString(localeCode)}{' '}
                <span className="va-xp-label text-xl font-black sm:text-2xl">XP</span>
              </h1>
              <span className="text-sm font-bold opacity-75">
                {t(uiLang, `Level ${level}`, `Seviye ${level}`)} ·{' '}
                {t(
                  uiLang,
                  `${unlockedMilestoneIds.length}/${REWARD_ROAD_MILESTONES.length} unlocked (${overallPct}%)`,
                  `${unlockedMilestoneIds.length}/${REWARD_ROAD_MILESTONES.length} açık (%${overallPct})`,
                )}
              </span>
            </div>

            {nextReward ? (
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-extrabold sm:text-sm">
                  <span className="flex items-center gap-1.5">
                    <Sparkles className="h-4 w-4 va-accent-text" aria-hidden="true" />
                    {t(uiLang, 'Next milestone:', 'Sıradaki hedef:')}{' '}
                    <span className="va-accent-text">
                      {uiLang === 'tr' ? nextReward.milestone.titleTr : loc(nextReward.milestone.titleEn)}
                    </span>
                  </span>
                  <span className="va-xp-label tabular-nums">
                    {t(
                      uiLang,
                      `${nextReward.xpRemaining.toLocaleString(localeCode)} XP to go`,
                      `${nextReward.xpRemaining.toLocaleString(localeCode)} XP kaldı`,
                    )}
                  </span>
                </div>
                <div className="va-xp-track h-3 w-full overflow-hidden p-0.5">
                  <motion.div
                    className="va-xp-fill zekimo-shimmer-bar h-full"
                    initial={false}
                    animate={{ width: `${Math.max(nextReward.progressPct, 4)}%` }}
                    transition={{ type: 'spring', stiffness: 120, damping: 20 }}
                  />
                </div>
              </div>
            ) : (
              <div className="va-inset flex items-center gap-3 p-3">
                <Crown className="h-5 w-5 shrink-0 va-accent-text" aria-hidden="true" />
                <p className="text-xs font-extrabold">
                  {t(uiLang, 'Every Reward Road milestone unlocked!', 'Ödül Yolundaki tüm ödüller açıldı!')}
                </p>
              </div>
            )}
          </div>

          {/* Upcoming Reward Spotlight */}
          {nextReward && (
            <div className="va-subcard flex flex-col gap-2.5 p-3">
              <div className="flex items-center justify-between text-[11px] font-extrabold">
                <span className="va-xp-label inline-flex items-center gap-1 uppercase">
                  <Sparkles className="h-3 w-3" aria-hidden="true" />
                  {t(uiLang, 'Up next', 'Sıradaki')}
                </span>
                <span className="tabular-nums opacity-75">
                  {nextReward.milestone.xpRequired.toLocaleString(localeCode)} XP
                </span>
              </div>
              {renderMilestonePreview(nextReward.milestone, 'h-24')}
              <button
                type="button"
                onClick={onStartStudying}
                className="va-btn-primary inline-flex w-full items-center justify-center gap-1.5 px-3 py-2 text-xs font-black uppercase tracking-wide cursor-pointer"
              >
                <Zap className="h-3.5 w-3.5" fill="currentColor" aria-hidden="true" />
                {t(uiLang, 'Earn XP now', 'Şimdi XP kazan')}
              </button>
            </div>
          )}
        </div>

        {/* Unseen Pending Rewards Banner */}
        {pendingNotificationIds.length > 0 && (
          <div className="va-inset mt-4 flex flex-wrap items-center justify-between gap-3 border border-rose-500/35 px-4 py-3">
            <div className="flex items-center gap-2.5">
              <span className="flex h-7 min-w-[28px] items-center justify-center rounded-full bg-rose-600 px-2 text-xs font-black text-white tabular-nums">
                {pendingNotificationIds.length}
              </span>
              <span className="text-xs font-extrabold">
                {t(
                  uiLang,
                  `You have ${pendingNotificationIds.length} unseen reward${pendingNotificationIds.length > 1 ? 's' : ''} ready to claim!`,
                  `Alınmayı bekleyen ${pendingNotificationIds.length} görülmemiş ödülün var!`,
                )}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onRevealPendingRewards}
                className="va-btn-primary inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-extrabold cursor-pointer"
              >
                <BellRing className="h-3.5 w-3.5" aria-hidden="true" />
                {t(uiLang, 'Open Rewards', 'Ödülleri Aç')}
              </button>
              <button
                type="button"
                onClick={onClearPendingRewards}
                className="va-btn-secondary px-3 py-1.5 text-xs font-bold cursor-pointer"
              >
                {t(uiLang, 'Mark all seen', 'Hepsini görüldü yap')}
              </button>
            </div>
          </div>
        )}

        {/* Clean Two-Tab Switcher (No Redeem Code here — Redeem Code lives in Settings) */}
        <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/60 pt-4 dark:border-slate-700/60">
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                { id: 'road' as const, icon: Sparkles, label: t(uiLang, 'Reward Road', 'Ödül Yolu') },
                { id: 'collection' as const, icon: Palette, label: t(uiLang, 'Collection & Widget Store', 'Koleksiyon ve Widget Mağazası') },
              ]
            ).map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-extrabold cursor-pointer ${
                    active ? 'va-btn-primary' : 'va-btn-secondary'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                  {item.label}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* TAB 1: HORIZONTAL IMMERSIVE REWARD ROAD */}
      {tab === 'road' && (
        <section className="va-card overflow-hidden p-4 sm:p-5 space-y-4">
          {/* Road Toolbar: Category filters + Horizontal navigation controls */}
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: 'all' as const, label: t(uiLang, 'Full Road', 'Tüm Yol') },
                  { id: 'theme' as const, label: t(uiLang, 'Themes', 'Temalar') },
                  { id: 'wallpaper' as const, label: t(uiLang, 'Wallpapers', 'Duvar Kağıtları') },
                  { id: 'avatar-pack' as const, label: t(uiLang, 'Avatars', 'Avatarlar') },
                  { id: 'widget' as const, label: t(uiLang, 'Widgets', 'Widget’lar') },
                ]
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setRoadFilter(f.id)}
                  className={`px-3 py-1.5 text-xs font-extrabold cursor-pointer va-radius-sm ${
                    roadFilter === f.id ? 'va-accent-bg' : 'va-btn-secondary'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1.5">
              {nextReward && (
                <button
                  type="button"
                  onClick={scrollToCurrentMilestone}
                  className="va-btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-extrabold cursor-pointer"
                >
                  <Compass className="h-3.5 w-3.5 va-accent-text" aria-hidden="true" />
                  {t(uiLang, 'My position', 'Konumuma git')}
                </button>
              )}
              <button
                type="button"
                onClick={() => scrollTrackBy(-340)}
                aria-label={t(uiLang, 'Scroll left', 'Sola kaydır')}
                className="va-btn-secondary flex h-8 w-8 items-center justify-center cursor-pointer"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => scrollTrackBy(340)}
                aria-label={t(uiLang, 'Scroll right', 'Sağa kaydır')}
                className="va-btn-secondary flex h-8 w-8 items-center justify-center cursor-pointer"
              >
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Horizontal Scrollable Trophy-Road Track */}
          <div
            ref={trackRef}
            onWheel={(e) => {
              // Map vertical mouse wheel cleanly to horizontal road scrolling on desktop
              if (Math.abs(e.deltaY) > Math.abs(e.deltaX) && trackRef.current) {
                const el = trackRef.current;
                const canScrollHoriz = el.scrollWidth > el.clientWidth + 4;
                if (canScrollHoriz) {
                  el.scrollLeft += e.deltaY;
                }
              }
            }}
            className="va-road-scroll relative -mx-2 overflow-x-auto px-2 pb-4 pt-2 snap-x snap-mandatory"
          >
            <div className="relative inline-flex min-w-full items-stretch gap-4 px-2 pb-2 pt-11">
              {/* Continuous Connecting Horizontal Track Line */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute left-10 right-10 top-[22px] h-2 overflow-hidden rounded-full"
                style={{ backgroundColor: 'color-mix(in srgb, currentColor 14%, transparent)' }}
              >
                <div
                  className="va-xp-fill zekimo-shimmer-bar h-full rounded-full transition-[width] duration-500"
                  style={{ width: `${railFillPct}%` }}
                />
              </div>

              {filteredMilestones.map((m, idx) => {
                const unlocked = unlockedMilestoneIds.includes(m.id);
                const claimed = claimedMilestoneIds.includes(m.id);
                const isPendingClaim = unlocked && !claimed;
                const isNextTarget = nextReward?.milestone.id === m.id;
                const isThemeMilestone = m.category === 'theme';
                const xpNeeded = Math.max(0, m.xpRequired - profile.xp_total);
                const pct =
                  m.xpRequired <= 0 ? 100 : Math.min(100, Math.round((profile.xp_total / m.xpRequired) * 100));
                const isActiveEquipped =
                  (m.category === 'theme' && m.themeId === settings.visualTheme) ||
                  (m.category === 'wallpaper' &&
                    m.wallpaperId === settings.themeWallpaperId &&
                    settings.backgroundPreset !== 'custom-upload') ||
                  (m.category === 'avatar-pack' && Boolean(m.avatarIds?.includes(selectedAvatarId ?? ''))) ||
                  (m.category === 'widget' &&
                    Boolean(m.widgetId && activeDashboardWidgets.includes(m.widgetId)));

                const categoryLabel =
                  m.category === 'theme'
                    ? t(uiLang, 'Theme Milestone', 'Ana Tema')
                    : m.category === 'wallpaper'
                      ? t(uiLang, 'Wallpaper', 'Duvar Kağıdı')
                      : m.category === 'avatar-pack'
                        ? t(uiLang, 'Avatar Pack', 'Avatar Paketi')
                        : t(uiLang, 'Universal Widget', 'Evrensel Widget');

                return (
                  <article
                    key={m.id}
                    ref={isNextTarget ? nextCardRef : undefined}
                    className="relative flex w-[256px] shrink-0 snap-center flex-col sm:w-[278px]"
                  >
                    {/* Milestone Node seated directly on the horizontal XP track */}
                    <div className="absolute -top-11 left-1/2 z-10 flex -translate-x-1/2 flex-col items-center">
                      <span
                        className={`flex items-center justify-center rounded-full border-2 font-mono text-[10px] font-black shadow-md transition-transform ${
                          isThemeMilestone ? 'h-9 min-w-[74px] px-2.5' : 'h-7 min-w-[64px] px-2'
                        } ${
                          unlocked
                            ? 'border-white bg-emerald-500 text-white dark:border-slate-900'
                            : isNextTarget
                              ? 'border-white va-accent-bg scale-105 dark:border-slate-900'
                              : 'border-slate-300 bg-slate-100 text-slate-600 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-300'
                        }`}
                      >
                        {unlocked ? (
                          <span className="inline-flex items-center gap-1">
                            <Check className="h-3 w-3" strokeWidth={3.5} aria-hidden="true" />
                            {m.xpRequired === 0 ? t(uiLang, '0 XP', '0 XP') : `${m.xpRequired.toLocaleString(localeCode)}`}
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1">
                            <Lock className="h-2.5 w-2.5" aria-hidden="true" />
                            {m.xpRequired.toLocaleString(localeCode)}
                          </span>
                        )}
                      </span>
                      <span
                        aria-hidden="true"
                        className="h-3 w-0.5"
                        style={{
                          backgroundColor: unlocked
                            ? '#10b981'
                            : isNextTarget
                              ? 'var(--va-accent)'
                              : 'color-mix(in srgb, currentColor 22%, transparent)',
                        }}
                      />
                    </div>

                    {/* Milestone Card */}
                    <motion.div
                      initial={effectiveAnimations ? { opacity: 0, y: 10 } : false}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.22, delay: Math.min(idx * 0.025, 0.25) }}
                      className={`va-subcard flex h-full flex-col justify-between gap-3 p-3.5 transition-all ${
                        isPendingClaim
                          ? 'ring-2 ring-[var(--va-accent)] shadow-lg'
                          : isNextTarget
                            ? 'va-selected-ring shadow-md'
                            : isThemeMilestone && unlocked
                              ? 'border-emerald-500/40'
                              : !unlocked
                                ? 'opacity-85'
                                : ''
                      }`}
                    >
                      <div className="space-y-2.5">
                        <div className="flex items-center justify-between gap-1.5">
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-black uppercase tracking-wider ${
                              isThemeMilestone
                                ? 'va-accent-bg'
                                : 'bg-slate-500/15 opacity-80'
                            }`}
                          >
                            {categoryLabel}
                          </span>
                          {isNextTarget && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-black text-amber-600 dark:text-amber-300">
                              <Sparkles className="h-2.5 w-2.5" aria-hidden="true" />
                              {t(uiLang, 'Next', 'Sıradaki')}
                            </span>
                          )}
                          {isPendingClaim && (
                            <span className="rounded-full bg-rose-600 px-2 py-0.5 text-[10px] font-black text-white">
                              {t(uiLang, 'NEW', 'YENİ')}
                            </span>
                          )}
                        </div>

                        <div className={!unlocked ? 'opacity-80 grayscale-[22%]' : ''}>
                          {renderMilestonePreview(m, 'h-28')}
                        </div>

                        <div>
                          <h3 className="font-display text-sm font-black leading-snug">
                            {uiLang === 'tr' ? m.titleTr : loc(m.titleEn)}
                          </h3>
                          <p className="mt-0.5 line-clamp-2 text-[11px] leading-relaxed opacity-70">
                            {uiLang === 'tr' ? m.subtitleTr : loc(m.subtitleEn)}
                          </p>
                        </div>
                      </div>

                      <div className="space-y-2 pt-1">
                        {!unlocked && (
                          <div className="space-y-1">
                            <div className="flex items-center justify-between text-[10px] font-bold opacity-65 tabular-nums">
                              <span>{pct}%</span>
                              <span>
                                {t(
                                  uiLang,
                                  `${xpNeeded.toLocaleString(localeCode)} XP left`,
                                  `${xpNeeded.toLocaleString(localeCode)} XP kaldı`,
                                )}
                              </span>
                            </div>
                            <div className="va-xp-track h-1.5 w-full overflow-hidden">
                              <div className="va-xp-fill h-full" style={{ width: `${Math.max(pct, 3)}%` }} />
                            </div>
                          </div>
                        )}

                        {isPendingClaim ? (
                          <button
                            type="button"
                            onClick={() => handleEquipMilestone(m)}
                            className="va-btn-primary inline-flex w-full items-center justify-center gap-1.5 py-2 text-xs font-black cursor-pointer"
                          >
                            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                            {t(uiLang, 'Claim Reward', 'Ödülü Al')}
                          </button>
                        ) : unlocked ? (
                          <button
                            type="button"
                            onClick={() => handleEquipMilestone(m)}
                            className={`inline-flex w-full items-center justify-center gap-1.5 py-2 text-xs font-extrabold cursor-pointer ${
                              isActiveEquipped ? 'va-btn-secondary' : 'va-btn-primary'
                            }`}
                          >
                            {isActiveEquipped ? (
                              <>
                                <Check className="h-3.5 w-3.5 text-emerald-500" strokeWidth={3} aria-hidden="true" />
                                {m.category === 'widget'
                                  ? t(uiLang, 'On Dashboard', 'Panelde')
                                  : t(uiLang, 'Active', 'Aktif')}
                              </>
                            ) : m.category === 'theme' ? (
                              t(uiLang, 'Activate Theme', 'Temayı Kullan')
                            ) : m.category === 'wallpaper' ? (
                              t(uiLang, 'Apply Wallpaper', 'Duvar Kağıdını Uygula')
                            ) : m.category === 'avatar-pack' ? (
                              t(uiLang, 'Equip Avatar', 'Avatarı Kullan')
                            ) : (
                              <>
                                <Plus className="h-3.5 w-3.5" strokeWidth={3} aria-hidden="true" />
                                {t(uiLang, 'Add to Dashboard', 'Panele Ekle')}
                              </>
                            )}
                          </button>
                        ) : (
                          <div className="va-inset flex items-center justify-center gap-1.5 py-2 text-[11px] font-extrabold opacity-70 tabular-nums">
                            <Lock className="h-3 w-3" aria-hidden="true" />
                            {m.xpRequired.toLocaleString(localeCode)} XP
                          </div>
                        )}
                      </div>
                    </motion.div>
                  </article>
                );
              })}
            </div>
          </div>

          <p className="text-center text-[11px] font-semibold opacity-60">
            {t(
              uiLang,
              'Swipe or scroll horizontally to explore upcoming themes, wallpapers, avatars, and universal widgets.',
              'Yaklaşan temaları, duvar kağıtlarını, avatarları ve evrensel widget’ları keşfetmek için yatay kaydır.',
            )}
          </p>
        </section>
      )}

      {/* TAB 2: COLLECTION & UNIVERSAL WIDGET STORE */}
      {tab === 'collection' && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'themes' as const, icon: Palette, label: `${t(uiLang, 'Themes', 'Temalar')} (${unlockedThemeIds.length}/${VISUAL_THEMES.length})` },
                { id: 'wallpapers' as const, icon: ImageIcon, label: `${t(uiLang, 'Wallpapers', 'Duvar Kağıtları')} (${unlockedWallpaperIds.length}/${THEME_WALLPAPER_CATALOG.length})` },
                { id: 'avatars' as const, icon: UserCircle2, label: `${t(uiLang, 'Avatars', 'Avatarlar')} (${unlockedAvatarIds.length}/${AVATAR_CATALOG.length})` },
                { id: 'widgets' as const, icon: LayoutGrid, label: `${t(uiLang, 'Widget Store', 'Widget Mağazası')} (${unlockedWidgetIds.length}/${widgetCatalog.length})` },
                { id: 'history' as const, icon: History, label: `${t(uiLang, 'History', 'Geçmiş')} (${rewardHistory.length})` },
              ]
            ).map((sub) => {
              const Icon = sub.icon;
              return (
                <button
                  key={sub.id}
                  type="button"
                  onClick={() => setCollectionSub(sub.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-extrabold cursor-pointer va-radius-sm ${
                    collectionSub === sub.id ? 'va-accent-bg' : 'va-btn-secondary'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                  {sub.label}
                </button>
              );
            })}
          </div>

          {/* Themes Locker */}
          {collectionSub === 'themes' && (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {themeCatalog.map(({ theme, xpRequired }) => {
                const unlocked = isThemeUnlocked(theme.id, unlockedThemeIds);
                const active = settings.visualTheme === theme.id;
                return (
                  <article key={theme.id} className={`va-card flex flex-col justify-between gap-3 p-4 ${active ? 'va-selected-ring' : ''}`}>
                    <div className="space-y-2.5">
                      <ThemeMiniPreview themeId={theme.id} accentColor={theme.defaultAccent} heightClass="h-28" />
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="font-display text-base font-black">
                          {uiLang === 'tr' ? theme.nameTr : loc(theme.nameEn)}
                        </h3>
                        <span className="font-mono text-[11px] font-bold opacity-65">
                          {xpRequired === 0 ? t(uiLang, 'Starter', 'Başlangıç') : `${xpRequired} XP`}
                        </span>
                      </div>
                      <p className="text-xs opacity-70">{uiLang === 'tr' ? theme.taglineTr : loc(theme.taglineEn)}</p>
                    </div>
                    {unlocked ? (
                      <button
                        type="button"
                        onClick={() => {
                          setVisualTheme(theme.id);
                          playSfx('good');
                        }}
                        className={`w-full py-2 text-xs font-extrabold cursor-pointer ${active ? 'va-btn-secondary' : 'va-btn-primary'}`}
                      >
                        {active ? t(uiLang, 'Active Theme', 'Aktif Tema') : t(uiLang, 'Activate Theme', 'Temayı Kullan')}
                      </button>
                    ) : (
                      <div className="va-inset flex items-center justify-center gap-1.5 py-2 text-xs font-bold opacity-70">
                        <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                        {xpRequired.toLocaleString(localeCode)} XP
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}

          {/* Wallpapers Locker */}
          {collectionSub === 'wallpapers' && (
            <div className="space-y-4">
              {VISUAL_THEMES.map((theme) => {
                const wps = THEME_WALLPAPER_CATALOG.filter((w) => w.themeId === theme.id);
                return (
                  <div key={theme.id} className="va-card space-y-3 p-4">
                    <h3 className="font-display text-sm font-black">
                      {uiLang === 'tr' ? theme.nameTr : loc(theme.nameEn)}
                    </h3>
                    <div className="grid gap-3 sm:grid-cols-3">
                      {wps.map((wp) => {
                        const unlocked = unlockedWallpaperIds.includes(wp.id);
                        const req = getXpRequirementForWallpaper(wp.id);
                        const active =
                          settings.visualTheme === wp.themeId &&
                          settings.backgroundPreset !== 'custom-upload' &&
                          (wp.isThemeBase ? !settings.themeWallpaperId : settings.themeWallpaperId === wp.id);
                        return (
                          <button
                            key={wp.id}
                            type="button"
                            disabled={!unlocked}
                            onClick={() => {
                              if (settings.visualTheme !== wp.themeId) setVisualTheme(wp.themeId);
                              setThemeWallpaper(wp.isThemeBase ? null : wp.id);
                              playSfx('good');
                            }}
                            className={`va-subcard flex flex-col gap-2 p-2.5 text-left transition-all ${
                              active ? 'va-selected-ring' : ''
                            } ${unlocked ? 'cursor-pointer' : 'cursor-not-allowed opacity-70'}`}
                          >
                            <div
                              className="relative h-20 w-full rounded-lg border border-white/40"
                              style={{ background: colorMode === 'dark' ? wp.darkCss : wp.lightCss }}
                            >
                              {!unlocked && (
                                <span className="absolute right-1.5 top-1.5 inline-flex items-center gap-1 rounded-full bg-slate-950/75 px-2 py-0.5 text-[10px] font-bold text-white">
                                  <Lock className="h-2.5 w-2.5" aria-hidden="true" />
                                  {req} XP
                                </span>
                              )}
                              {active && (
                                <span className="absolute right-1.5 top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-emerald-500 text-white shadow">
                                  <Check className="h-3 w-3" strokeWidth={3} aria-hidden="true" />
                                </span>
                              )}
                            </div>
                            <span className="truncate text-xs font-extrabold">
                              {uiLang === 'tr' ? wp.nameTr : loc(wp.nameEn)}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Static Avatars Locker */}
          {collectionSub === 'avatars' && (
            <div className="space-y-4">
              <div className="va-inset flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-xs font-bold">
                <span>
                  {t(
                    uiLang,
                    'Static profile avatars — pick any unlocked portrait below or reset to your letter initial.',
                    'Sabit profil avatarları — açtığın herhangi bir görseli seç veya baş harfe dön.',
                  )}
                </span>
                {selectedAvatarId && (
                  <button
                    type="button"
                    onClick={() => onSelectAvatar(null)}
                    className="va-btn-secondary px-2.5 py-1 text-[11px] font-bold cursor-pointer"
                  >
                    {t(uiLang, 'Use initial letter', 'Baş harf kullan')}
                  </button>
                )}
              </div>

              {VISUAL_THEMES.map((theme) => {
                const avatars = AVATAR_CATALOG.filter((a) => a.themeId === theme.id);
                return (
                  <div key={theme.id} className="va-card space-y-3 p-4">
                    <h3 className="font-display text-sm font-black">
                      {uiLang === 'tr' ? theme.nameTr : loc(theme.nameEn)}
                    </h3>
                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 md:grid-cols-5">
                      {avatars.map((av) => {
                        const unlocked = unlockedAvatarIds.includes(av.id);
                        const selected = selectedAvatarId === av.id;
                        const req = getXpRequirementForAvatar(av.id);
                        return (
                          <button
                            key={av.id}
                            type="button"
                            disabled={!unlocked}
                            onClick={() => {
                              onSelectAvatar(av.id);
                              playSfx('good');
                            }}
                            className={`va-subcard relative flex flex-col items-center gap-2 p-3 text-center transition-all ${
                              selected ? 'va-selected-ring' : ''
                            } ${unlocked ? 'cursor-pointer' : 'cursor-not-allowed opacity-65'}`}
                          >
                            <div className="relative">
                              <img
                                src={av.imageUrl}
                                alt={uiLang === 'tr' ? av.nameTr : av.nameEn}
                                className={`h-16 w-16 rounded-full object-cover shadow-sm ${!unlocked ? 'grayscale' : ''}`}
                              />
                              {selected && (
                                <span className="absolute -bottom-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full bg-emerald-500 text-white shadow">
                                  <Check className="h-3 w-3" strokeWidth={3} aria-hidden="true" />
                                </span>
                              )}
                              {!unlocked && (
                                <span className="absolute -bottom-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full bg-slate-900 text-white shadow">
                                  <Lock className="h-2.5 w-2.5" aria-hidden="true" />
                                </span>
                              )}
                            </div>
                            <span className="line-clamp-1 text-xs font-extrabold">
                              {uiLang === 'tr' ? av.nameTr : loc(av.nameEn)}
                            </span>
                            {!unlocked && (
                              <span className="font-mono text-[10px] font-bold opacity-65 tabular-nums">
                                {req} XP
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Universal Widgets Store (includes all 4 independent KPI widgets + 8 analytics widgets) */}
          {collectionSub === 'widgets' && (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {widgetCatalog.map(({ widget, xpRequired }) => {
                const unlocked = isWidgetUnlocked(widget.id, unlockedWidgetIds);
                const onDash = activeDashboardWidgets.includes(widget.id);
                return (
                  <article key={widget.id} className={`va-card flex flex-col justify-between gap-3 p-4 ${onDash ? 'va-selected-ring' : ''}`}>
                    <div className="space-y-2.5">
                      <WidgetMiniPreview widgetId={widget.id} heightClass="h-28" />
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="font-display text-base font-black">
                          {uiLang === 'tr' ? widget.nameTr : loc(widget.nameEn)}
                        </h3>
                        <span className="font-mono text-[11px] font-bold opacity-65">
                          {xpRequired === 0 ? t(uiLang, 'Starter', 'Başlangıç') : `${xpRequired} XP`}
                        </span>
                      </div>
                      <p className="text-xs opacity-70">
                        {uiLang === 'tr' ? widget.descriptionTr : loc(widget.descriptionEn)}
                      </p>
                    </div>
                    {unlocked ? (
                      <button
                        type="button"
                        onClick={() => {
                          onToggleDashboardWidget(widget.id);
                          playSfx('good');
                        }}
                        className={`inline-flex w-full items-center justify-center gap-1.5 py-2 text-xs font-extrabold cursor-pointer ${
                          onDash ? 'va-btn-secondary' : 'va-btn-primary'
                        }`}
                      >
                        {onDash ? (
                          <>
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            {t(uiLang, 'Remove from Dashboard', 'Panelden Kaldır')}
                          </>
                        ) : (
                          <>
                            <Plus className="h-3.5 w-3.5" strokeWidth={3} aria-hidden="true" />
                            {t(uiLang, 'Add to Dashboard', 'Panele Ekle')}
                          </>
                        )}
                      </button>
                    ) : (
                      <div className="va-inset flex items-center justify-center gap-1.5 py-2 text-xs font-bold opacity-70">
                        <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                        {xpRequired.toLocaleString(localeCode)} XP
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}

          {/* Reward History */}
          {collectionSub === 'history' && (
            <div className="va-card p-5">
              <h3 className="font-display text-base font-black">
                {t(uiLang, 'Unlocked Reward History', 'Kazanılan Ödül Geçmişi')}
              </h3>
              {rewardHistory.length === 0 ? (
                <p className="mt-3 text-xs opacity-65">
                  {t(uiLang, 'Earn XP by studying to unlock your first Reward Road milestone.', 'İlk Ödül Yolu ödülünü açmak için çalışarak XP kazan.')}
                </p>
              ) : (
                <ul className="mt-3 divide-y divide-slate-200/60 dark:divide-slate-700/60">
                  {rewardHistory.map((h) => {
                    const m = getMilestoneById(h.milestoneId);
                    if (!m) return null;
                    return (
                      <li key={h.milestoneId} className="flex items-center justify-between gap-3 py-2.5 text-xs">
                        <div>
                          <span className="font-extrabold">
                            {uiLang === 'tr' ? m.titleTr : loc(m.titleEn)}
                          </span>
                          <span className="ml-2 opacity-60">
                            {m.xpRequired.toLocaleString(localeCode)} XP
                          </span>
                        </div>
                        <span className="opacity-60 tabular-nums">
                          {new Date(h.unlockedAt).toLocaleDateString(localeCode)}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
