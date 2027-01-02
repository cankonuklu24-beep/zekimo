import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  BellRing,
  Check,
  ChevronLeft,
  ChevronRight,
  Compass,
  Crown,
  Eye,
  History,
  Image as ImageIcon,
  LayoutDashboard,
  LayoutGrid,
  Lock,
  Palette,
  Plus,
  ShieldCheck,
  SkipBack,
  Sparkles,
  Trash2,
  UserCircle2,
  X,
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
  type ThemeWallpaperItem,
} from '../lib/cosmetics';
import {
  getMilestoneById,
  getNextRewardMilestone,
  loadRewardRoadPosition,
  REWARD_ROAD_MILESTONES,
  saveRewardRoadPosition,
  type RewardHistoryEntry,
  type RewardMilestone,
} from '../lib/rewardRoad';
import { ThemeMiniPreview } from './ThemePreview';
import { WidgetMiniPreview } from './widgets/WidgetPreview';

export type RewardRoadTab = 'full-road' | 'themes' | 'wallpapers' | 'avatars' | 'widgets';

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
  onChangeTab?: (tab: RewardRoadTab) => void;
  onOpenDashboard: () => void;
  onSelectAvatar: (avatarId: string | null) => void;
  onToggleDashboardWidget: (id: DashboardWidgetId) => void;
  onClaimMilestone: (milestoneId: string) => void;
  onRevealPendingRewards: () => void;
  onClearPendingRewards: () => void;
  onStartStudying: () => void;
}

type PreviewWallpaperState =
  | { kind: 'theme'; wp: ThemeWallpaperItem }
  | { kind: 'custom'; url: string; name: string };

/**
 * Full-Viewport Reward Road & Owned Collection Hub (With Always-Visible Navigation).
 * - Fills 100% of the available main workspace width and height inside the standard app shell
 *   while keeping both the standard sidebar and the Immersive floating menu bar unobstructed.
 * - 5 clear tabs:
 *   1. Full Road  — Expansive horizontal XP roadmap with normalized mouse-wheel scroll & position memory.
 *   2. Themes     — Theme showcase & activation grid.
 *   3. Wallpapers — Owned wallpapers grid (+ custom uploaded wallpaper) with direct Preview/Apply.
 *   4. Avatars    — Owned avatars grid with direct Equip / Use as Profile Picture.
 *   5. Widgets    — Owned universal widgets grid with Add / Remove / Manage on Dashboard.
 * - Never contains Redeem Code or Developer controls (those live exclusively in Settings).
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
  initialTab = 'full-road',
  onChangeTab,
  onOpenDashboard,
  onSelectAvatar,
  onToggleDashboardWidget,
  onClaimMilestone,
  onRevealPendingRewards,
  onClearPendingRewards,
  onStartStudying,
}: RewardRoadViewProps) {
  const {
    settings,
    colorMode,
    effectiveAnimations,
    customBackgroundUrl,
    customBackgroundMeta,
    setVisualTheme,
    setThemeWallpaper,
    setBackgroundPreset,
  } = useThemeCustomization();

  const [tab, setTab] = useState<RewardRoadTab>(initialTab);
  const [showHistory, setShowHistory] = useState(false);
  const [previewWallpaper, setPreviewWallpaper] = useState<PreviewWallpaperState | null>(null);

  const roadSectionRef = useRef<HTMLElement | null>(null);
  const trackRef = useRef<HTMLDivElement | null>(null);
  const cardRefs = useRef<Record<string, HTMLElement | null>>({});
  const saveTimerRef = useRef<number | null>(null);
  const dragStateRef = useRef<{ active: boolean; startX: number; startLeft: number; moved: boolean }>({
    active: false,
    startX: 0,
    startLeft: 0,
    moved: false,
  });

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  // Close wallpaper preview modal on Escape
  useEffect(() => {
    if (!previewWallpaper) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPreviewWallpaper(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [previewWallpaper]);

  const localeCode = uiLang === 'tr' ? 'tr-TR' : 'en-US';
  const level = calculateLevelFromXp(profile.xp_total);
  const nextReward = useMemo(
    () => getNextRewardMilestone(profile.xp_total, unlockedMilestoneIds),
    [profile.xp_total, unlockedMilestoneIds],
  );
  const themeCatalog = useMemo(() => getOrderedThemeCatalog(), []);
  const widgetCatalog = useMemo(() => getOrderedWidgetCatalog(), []);

  // Owned-only collections for Wallpapers, Avatars, and Widgets tabs
  const ownedWallpapers = useMemo(
    () => THEME_WALLPAPER_CATALOG.filter((wp) => unlockedWallpaperIds.includes(wp.id)),
    [unlockedWallpaperIds],
  );
  const ownedAvatars = useMemo(
    () =>
      AVATAR_CATALOG.filter(
        (av) => unlockedAvatarIds.includes(av.id) || (selectedAvatarId !== null && av.id === selectedAvatarId),
      ),
    [unlockedAvatarIds, selectedAvatarId],
  );
  const ownedWidgets = useMemo(
    () => widgetCatalog.filter(({ widget }) => isWidgetUnlocked(widget.id, unlockedWidgetIds)),
    [widgetCatalog, unlockedWidgetIds],
  );

  const overallPct = Math.round(
    (unlockedMilestoneIds.length / Math.max(1, REWARD_ROAD_MILESTONES.length)) * 100,
  );

  const railFillPct = useMemo(() => {
    if (REWARD_ROAD_MILESTONES.length === 0) return 0;
    let lastUnlockedIdx = -1;
    for (let i = 0; i < REWARD_ROAD_MILESTONES.length; i++) {
      if (unlockedMilestoneIds.includes(REWARD_ROAD_MILESTONES[i].id)) {
        lastUnlockedIdx = i;
      }
    }
    if (lastUnlockedIdx < 0) return 2;
    if (lastUnlockedIdx >= REWARD_ROAD_MILESTONES.length - 1) return 100;
    const prevXp = REWARD_ROAD_MILESTONES[lastUnlockedIdx].xpRequired;
    const nextXp = REWARD_ROAD_MILESTONES[lastUnlockedIdx + 1].xpRequired;
    const frac =
      nextXp > prevXp
        ? Math.min(1, Math.max(0, (profile.xp_total - prevXp) / (nextXp - prevXp)))
        : 0;
    return Math.min(
      100,
      Math.round(((lastUnlockedIdx + frac) / (REWARD_ROAD_MILESTONES.length - 1)) * 100),
    );
  }, [unlockedMilestoneIds, profile.xp_total]);

  const centerMilestoneInTrack = useCallback(
    (milestoneId: string, smooth: boolean) => {
      const container = trackRef.current;
      const el = cardRefs.current[milestoneId];
      if (!container || !el) return;
      const targetLeft = Math.max(
        0,
        el.offsetLeft - (container.clientWidth - el.offsetWidth) / 2,
      );
      container.scrollTo({
        left: targetLeft,
        behavior: smooth && effectiveAnimations ? 'smooth' : 'auto',
      });
    },
    [effectiveAnimations],
  );

  const persistCurrentPosition = useCallback(() => {
    const container = trackRef.current;
    if (!container) return;
    const centerX = container.scrollLeft + container.clientWidth / 2;
    let closestId: string | null = null;
    let minDist = Infinity;
    for (const m of REWARD_ROAD_MILESTONES) {
      const el = cardRefs.current[m.id];
      if (!el) continue;
      const elCenter = el.offsetLeft + el.offsetWidth / 2;
      const dist = Math.abs(elCenter - centerX);
      if (dist < minDist) {
        minDist = dist;
        closestId = m.id;
      }
    }
    saveRewardRoadPosition(profile.id, {
      scrollLeft: container.scrollLeft,
      milestoneId: closestId,
    });
  }, [profile.id]);

  // Restore saved scroll/milestone position whenever entering Full Road (initial load, tab return, or reload)
  useEffect(() => {
    if (tab !== 'full-road') return;
    const raf = window.requestAnimationFrame(() => {
      const container = trackRef.current;
      if (!container) return;
      const saved = loadRewardRoadPosition(profile.id);
      if (saved) {
        const maxScroll = Math.max(0, container.scrollWidth - container.clientWidth);
        if (saved.scrollLeft > 0 || saved.milestoneId === REWARD_ROAD_MILESTONES[0]?.id) {
          container.scrollTo({
            left: Math.min(saved.scrollLeft, maxScroll),
            behavior: 'auto',
          });
        } else if (saved.milestoneId && cardRefs.current[saved.milestoneId]) {
          centerMilestoneInTrack(saved.milestoneId, false);
        }
      } else {
        const targetId =
          nextReward?.milestone.id ??
          REWARD_ROAD_MILESTONES[REWARD_ROAD_MILESTONES.length - 1]?.id;
        if (targetId) {
          centerMilestoneInTrack(targetId, false);
        }
      }
    });
    return () => window.cancelAnimationFrame(raf);
  }, [tab, profile.id, nextReward?.milestone.id, centerMilestoneInTrack]);

  const scheduleSavePosition = useCallback(() => {
    if (saveTimerRef.current !== null) window.clearTimeout(saveTimerRef.current);
    saveTimerRef.current = window.setTimeout(() => {
      persistCurrentPosition();
    }, 100);
  }, [persistCurrentPosition]);

  // Scoped non-passive horizontal mouse-wheel scrolling strictly on the Full Road stage
  useEffect(() => {
    if (tab !== 'full-road') return;
    const host = roadSectionRef.current;
    const el = trackRef.current;
    if (!host || !el) return;

    const handleWheel = (e: WheelEvent) => {
      if (el.scrollWidth <= el.clientWidth + 2) return;

      // Preserve native horizontal scrolling (trackpad two-finger swipe or horizontal wheel)
      if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) {
        return;
      }
      if (e.deltaY === 0) return;

      // Normalize deltaMode across browsers (pixel / line / page)
      let delta = e.deltaY;
      if (e.deltaMode === 1) {
        delta *= 36;
      } else if (e.deltaMode === 2) {
        delta *= el.clientWidth * 0.85;
      }

      e.preventDefault();
      el.scrollLeft += delta;
      scheduleSavePosition();
    };

    host.addEventListener('wheel', handleWheel, { passive: false });
    return () => {
      host.removeEventListener('wheel', handleWheel);
    };
  }, [tab, scheduleSavePosition]);

  // Flush saved position cleanly on unmount
  useEffect(() => {
    return () => {
      if (saveTimerRef.current !== null) window.clearTimeout(saveTimerRef.current);
      persistCurrentPosition();
    };
  }, [persistCurrentPosition]);

  const handleSelectTab = (next: RewardRoadTab) => {
    if (tab === 'full-road' && next !== 'full-road') {
      persistCurrentPosition();
    }
    setTab(next);
    onChangeTab?.(next);
  };

  const handleTrackScroll = () => {
    scheduleSavePosition();
  };

  const handleTrackPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'mouse' || e.button !== 0) return;
    const target = e.target as HTMLElement | null;
    if (target?.closest('button, a, input, select')) return;
    const container = trackRef.current;
    if (!container) return;
    dragStateRef.current = {
      active: true,
      startX: e.clientX,
      startLeft: container.scrollLeft,
      moved: false,
    };
  };

  const handleTrackPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragStateRef.current;
    if (!drag.active || !trackRef.current) return;
    const dx = e.clientX - drag.startX;
    if (Math.abs(dx) > 5) drag.moved = true;
    if (drag.moved) {
      trackRef.current.scrollLeft = drag.startLeft - dx;
    }
  };

  const handleTrackPointerEnd = () => {
    if (dragStateRef.current.active && dragStateRef.current.moved) {
      persistCurrentPosition();
    }
    dragStateRef.current.active = false;
    dragStateRef.current.moved = false;
  };

  const scrollTrackBy = (delta: number) => {
    trackRef.current?.scrollBy({
      left: delta,
      behavior: effectiveAnimations ? 'smooth' : 'auto',
    });
  };

  const jumpToBeginning = () => {
    trackRef.current?.scrollTo({
      left: 0,
      behavior: effectiveAnimations ? 'smooth' : 'auto',
    });
    const firstId = REWARD_ROAD_MILESTONES[0]?.id ?? null;
    saveRewardRoadPosition(profile.id, { scrollLeft: 0, milestoneId: firstId });
  };

  const jumpToCurrentProgression = () => {
    const targetId =
      nextReward?.milestone.id ??
      REWARD_ROAD_MILESTONES[REWARD_ROAD_MILESTONES.length - 1]?.id;
    if (!targetId) return;
    centerMilestoneInTrack(targetId, true);
    window.setTimeout(() => persistCurrentPosition(), 260);
  };

  const handleEquipMilestone = (m: RewardMilestone) => {
    const container = trackRef.current;
    if (container) {
      saveRewardRoadPosition(profile.id, {
        scrollLeft: container.scrollLeft,
        milestoneId: m.id,
      });
    }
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

  const applyThemeWallpaper = (wp: ThemeWallpaperItem) => {
    if (settings.visualTheme !== wp.themeId) {
      setVisualTheme(wp.themeId);
    }
    setThemeWallpaper(wp.isThemeBase ? null : wp.id);
    playSfx('good');
  };

  const isWallpaperActive = (wp: ThemeWallpaperItem) =>
    settings.visualTheme === wp.themeId &&
    settings.backgroundPreset !== 'custom-upload' &&
    (wp.isThemeBase ? !settings.themeWallpaperId : settings.themeWallpaperId === wp.id);

  const renderMilestonePreview = (m: RewardMilestone, heightClass = 'h-24') => {
    if (m.category === 'theme' && m.themeId) {
      const meta = getThemeMeta(m.themeId);
      return (
        <ThemeMiniPreview
          themeId={meta.id}
          accentColor={meta.defaultAccent}
          heightClass={heightClass}
        />
      );
    }
    if (m.category === 'wallpaper' && m.wallpaperId) {
      const wp = getWallpaperById(m.wallpaperId);
      if (wp) {
        return (
          <div
            className={`relative ${heightClass} w-full overflow-hidden rounded-xl border border-white/40`}
            style={{ background: colorMode === 'dark' ? wp.darkCss : wp.lightCss }}
          >
            <span className="absolute bottom-1.5 left-1.5 rounded-full bg-slate-950/65 px-2 py-0.5 text-[10px] font-bold text-white backdrop-blur-xs">
              {uiLang === 'tr'
                ? getThemeMeta(wp.themeId).nameTr
                : getThemeMeta(wp.themeId).nameEn}
            </span>
          </div>
        );
      }
    }
    if (m.category === 'avatar-pack' && m.avatarIds?.length) {
      const items = m.avatarIds.map((id) => getAvatarById(id)).filter(Boolean);
      return (
        <div
          className={`va-inset flex ${heightClass} w-full flex-wrap items-center justify-center gap-2 p-2`}
        >
          {items.slice(0, 5).map((av) =>
            av ? (
              <img
                key={av.id}
                src={av.imageUrl}
                alt={uiLang === 'tr' ? av.nameTr : av.nameEn}
                loading="lazy"
                className="h-10 w-10 rounded-full object-cover shadow-xs ring-2 ring-white/80 dark:ring-slate-700"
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

  const wallpaperOwnedCount = ownedWallpapers.length + (customBackgroundUrl ? 1 : 0);

  const tabs: Array<{
    id: RewardRoadTab;
    icon: typeof Sparkles;
    label: string;
    badge?: string;
  }> = [
    {
      id: 'full-road',
      icon: Sparkles,
      label: t(uiLang, 'Full Road', 'Tüm Yol'),
    },
    {
      id: 'themes',
      icon: Palette,
      label: t(uiLang, 'Themes', 'Temalar'),
      badge: `${unlockedThemeIds.length}/${VISUAL_THEMES.length}`,
    },
    {
      id: 'wallpapers',
      icon: ImageIcon,
      label: t(uiLang, 'Wallpapers', 'Duvar Kağıtları'),
      badge: String(wallpaperOwnedCount),
    },
    {
      id: 'avatars',
      icon: UserCircle2,
      label: t(uiLang, 'Avatars', 'Avatarlar'),
      badge: String(ownedAvatars.length),
    },
    {
      id: 'widgets',
      icon: LayoutGrid,
      label: t(uiLang, 'Widgets', 'Widget’lar'),
      badge: String(ownedWidgets.length),
    },
  ];

  return (
    <div data-testid="reward-road-shell" className="flex min-h-0 flex-1 flex-col gap-3">
      {/* Progression Header */}
      <header className="va-card relative flex shrink-0 flex-wrap items-center justify-between gap-2.5 px-4 py-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="va-xp-badge flex h-9 w-9 shrink-0 items-center justify-center rounded-xl">
            <Zap className="h-4 w-4" fill="currentColor" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-baseline gap-2">
              <span className="font-display text-lg font-black leading-none tabular-nums">
                {profile.xp_total.toLocaleString(localeCode)} XP
              </span>
              <span className="text-[11px] font-extrabold opacity-65 tabular-nums">
                {t(uiLang, `Lvl ${level}`, `Sv ${level}`)} · {overallPct}%
              </span>
            </div>
            <div className="mt-1 hidden items-center gap-2 sm:flex">
              <div className="va-xp-track h-1.5 w-32 overflow-hidden">
                <motion.div
                  className="va-xp-fill zekimo-shimmer-bar h-full"
                  initial={false}
                  animate={{ width: `${Math.max(nextReward?.progressPct ?? 100, 4)}%` }}
                  transition={{ type: 'spring', stiffness: 120, damping: 20 }}
                />
              </div>
              <span className="truncate text-[10px] font-bold opacity-70">
                {nextReward
                  ? `${t(uiLang, 'Next:', 'Sıradaki:')} ${
                      uiLang === 'tr' ? nextReward.milestone.titleTr : loc(nextReward.milestone.titleEn)
                    } (${nextReward.xpRemaining.toLocaleString(localeCode)} XP)`
                  : t(uiLang, 'All milestones unlocked!', 'Tüm ödüller açık!')}
              </span>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <span className="va-inset hidden items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold xl:inline-flex">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-500" aria-hidden="true" />
            {t(uiLang, 'XP is never spent', 'XP asla harcanmaz')}
          </span>

          {pendingNotificationIds.length > 0 && (
            <button
              type="button"
              onClick={onRevealPendingRewards}
              className="va-btn-secondary inline-flex items-center gap-1.5 border-rose-500/40 px-2.5 py-1.5 text-xs font-extrabold cursor-pointer"
            >
              <span className="flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-black text-white tabular-nums">
                {pendingNotificationIds.length}
              </span>
              <BellRing className="h-3.5 w-3.5 text-rose-500" aria-hidden="true" />
              <span className="hidden sm:inline">{t(uiLang, 'Claim', 'Al')}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setShowHistory((v) => !v)}
            aria-expanded={showHistory}
            title={t(uiLang, 'Reward history', 'Ödül geçmişi')}
            className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-extrabold cursor-pointer va-radius-sm ${
              showHistory ? 'va-accent-bg' : 'va-btn-secondary'
            }`}
          >
            <History className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="tabular-nums">{rewardHistory.length}</span>
          </button>

          <button
            type="button"
            onClick={onStartStudying}
            className="va-btn-primary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-black cursor-pointer"
          >
            <Zap className="h-3.5 w-3.5" fill="currentColor" aria-hidden="true" />
            {t(uiLang, 'Earn XP', 'XP Kazan')}
          </button>
        </div>
      </header>

      {/* Primary 5-Tab Bar */}
      <div
        role="tablist"
        aria-label={t(uiLang, 'Reward Road sections', 'Ödül Yolu bölümleri')}
        className="flex shrink-0 flex-wrap items-center justify-between gap-2"
      >
        <div className="flex flex-wrap items-center gap-1.5">
          {tabs.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => handleSelectTab(item.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-extrabold cursor-pointer va-radius-sm transition-colors ${
                  active ? 'va-accent-bg shadow-xs' : 'va-btn-secondary'
                }`}
              >
                <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{item.label}</span>
                {item.badge && (
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[10px] font-black leading-none tabular-nums ${
                      active ? 'bg-white/25' : 'bg-slate-500/15 opacity-80'
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {pendingNotificationIds.length > 0 && (
          <button
            type="button"
            onClick={onClearPendingRewards}
            className="text-[11px] font-bold opacity-65 hover:opacity-100 hover:underline cursor-pointer"
          >
            {t(uiLang, 'Mark rewards seen', 'Ödülleri görüldü yap')}
          </button>
        )}
      </div>

      {/* Collapsible Reward History Drawer (optional, keeps 5 main tabs clean) */}
      {showHistory && (
        <section className="va-card p-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Crown className="h-4 w-4 va-accent-text" aria-hidden="true" />
              <h2 className="font-display text-sm font-black">
                {t(uiLang, 'Unlocked Reward History', 'Kazanılan Ödül Geçmişi')}
              </h2>
            </div>
            <button
              type="button"
              onClick={() => setShowHistory(false)}
              aria-label={t(uiLang, 'Close history', 'Geçmişi kapat')}
              className="va-btn-secondary flex h-7 w-7 items-center justify-center cursor-pointer"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
          {rewardHistory.length === 0 ? (
            <p className="mt-2 text-xs opacity-65">
              {t(
                uiLang,
                'Earn XP by studying to unlock your first Reward Road milestone.',
                'İlk Ödül Yolu ödülünü açmak için çalışarak XP kazan.',
              )}
            </p>
          ) : (
            <ul className="mt-2 max-h-44 divide-y divide-slate-200/60 overflow-y-auto dark:divide-slate-700/60">
              {rewardHistory.map((h) => {
                const m = getMilestoneById(h.milestoneId);
                if (!m) return null;
                return (
                  <li
                    key={h.milestoneId}
                    className="flex items-center justify-between gap-3 py-2 text-xs"
                  >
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
        </section>
      )}

      {/* TAB 1: FULL ROAD — Expansive Full-Viewport Horizontal Progression Track */}
      {tab === 'full-road' && (
        <section
          ref={roadSectionRef}
          data-testid="reward-road-full-track"
          className="va-card relative flex min-h-0 flex-1 flex-col justify-between overflow-hidden p-4 sm:p-6"
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full opacity-14 blur-3xl"
            style={{ background: 'radial-gradient(circle, var(--va-accent), transparent 70%)' }}
          />

          {/* Road Controls Row */}
          <div className="relative z-10 flex shrink-0 flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-bold opacity-70 tabular-nums">
              {unlockedMilestoneIds.length} / {REWARD_ROAD_MILESTONES.length}{' '}
              {t(uiLang, 'milestones unlocked', 'ödül açıldı')}
            </span>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={jumpToBeginning}
                className="va-btn-secondary inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-extrabold cursor-pointer"
                title={t(uiLang, 'Return to start of road', 'Yolun başına dön')}
              >
                <SkipBack className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">{t(uiLang, 'Start', 'Başa dön')}</span>
              </button>
              <button
                type="button"
                onClick={jumpToCurrentProgression}
                className="va-btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-extrabold cursor-pointer"
              >
                <Compass className="h-3.5 w-3.5 va-accent-text" aria-hidden="true" />
                {t(uiLang, 'My position', 'Konumuma git')}
              </button>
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

          {/* Vertically Centered Expansive Horizontal Milestone Track */}
          <div className="relative z-10 my-auto flex flex-col justify-center py-3">
            <div
              ref={trackRef}
              data-testid="reward-road-scroll-container"
              onScroll={handleTrackScroll}
              onPointerDown={handleTrackPointerDown}
              onPointerMove={handleTrackPointerMove}
              onPointerUp={handleTrackPointerEnd}
              onPointerCancel={handleTrackPointerEnd}
              className="va-road-scroll relative -mx-1 overflow-x-auto px-3 pb-4 pt-3 select-none"
            >
              <div className="relative inline-flex min-w-full items-stretch gap-5 px-3 pb-2 pt-14">
                {/* Continuous Connected XP Rail */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute left-12 right-12 top-[26px] h-2.5 overflow-hidden rounded-full"
                  style={{ backgroundColor: 'color-mix(in srgb, currentColor 14%, transparent)' }}
                >
                  <div
                    className="va-xp-fill zekimo-shimmer-bar h-full rounded-full transition-[width] duration-500"
                    style={{ width: `${railFillPct}%` }}
                  />
                </div>

                {REWARD_ROAD_MILESTONES.map((m, idx) => {
                  const unlocked = unlockedMilestoneIds.includes(m.id);
                  const claimed = claimedMilestoneIds.includes(m.id);
                  const isPendingClaim = unlocked && !claimed;
                  const isNextTarget = nextReward?.milestone.id === m.id;
                  const isThemeMilestone = m.category === 'theme';
                  const xpNeeded = Math.max(0, m.xpRequired - profile.xp_total);
                  const pct =
                    m.xpRequired <= 0
                      ? 100
                      : Math.min(100, Math.round((profile.xp_total / m.xpRequired) * 100));
                  const isActiveEquipped =
                    (m.category === 'theme' && m.themeId === settings.visualTheme) ||
                    (m.category === 'wallpaper' &&
                      m.wallpaperId === settings.themeWallpaperId &&
                      settings.backgroundPreset !== 'custom-upload') ||
                    (m.category === 'avatar-pack' &&
                      Boolean(m.avatarIds?.includes(selectedAvatarId ?? ''))) ||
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
                      ref={(node) => {
                        cardRefs.current[m.id] = node;
                      }}
                      className="relative flex w-[264px] shrink-0 flex-col sm:w-[292px]"
                    >
                      {/* Milestone Node Seated on Rail */}
                      <div className="absolute -top-14 left-1/2 z-10 flex -translate-x-1/2 flex-col items-center">
                        <span
                          className={`flex items-center justify-center rounded-full border-2 font-mono text-[11px] font-black shadow-md transition-transform ${
                            isThemeMilestone ? 'h-10 min-w-[84px] px-3' : 'h-8 min-w-[70px] px-2.5'
                          } ${
                            unlocked
                              ? 'border-white bg-emerald-500 text-white dark:border-slate-900'
                              : isNextTarget
                                ? 'border-white va-accent-bg scale-110 dark:border-slate-900'
                                : 'border-slate-300 bg-slate-100 text-slate-600 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-300'
                          }`}
                        >
                          {unlocked ? (
                            <span className="inline-flex items-center gap-1">
                              <Check className="h-3.5 w-3.5" strokeWidth={3.5} aria-hidden="true" />
                              {m.xpRequired === 0
                                ? '0 XP'
                                : m.xpRequired.toLocaleString(localeCode)}
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1">
                              <Lock className="h-3 w-3" aria-hidden="true" />
                              {m.xpRequired.toLocaleString(localeCode)}
                            </span>
                          )}
                        </span>
                        <span
                          aria-hidden="true"
                          className="h-4 w-0.5"
                          style={{
                            backgroundColor: unlocked
                              ? '#10b981'
                              : isNextTarget
                                ? 'var(--va-accent)'
                                : 'color-mix(in srgb, currentColor 24%, transparent)',
                          }}
                        />
                      </div>

                      {/* Spacious Reward Card */}
                      <motion.div
                        initial={effectiveAnimations ? { opacity: 0, y: 10 } : false}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.2, delay: Math.min(idx * 0.015, 0.16) }}
                        className={`va-subcard flex h-full flex-col justify-between gap-3 p-4 transition-all ${
                          isPendingClaim
                            ? 'ring-2 ring-[var(--va-accent)] shadow-xl'
                            : isNextTarget
                              ? 'va-selected-ring shadow-lg'
                              : isThemeMilestone && unlocked
                                ? 'border-emerald-500/45 shadow-md'
                                : !unlocked
                                  ? 'opacity-85'
                                  : ''
                        }`}
                      >
                        <div className="space-y-2.5">
                          <div className="flex items-center justify-between gap-1.5">
                            <span
                              className={`rounded-full px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider ${
                                isThemeMilestone ? 'va-accent-bg' : 'bg-slate-500/15 opacity-80'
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
                            {renderMilestonePreview(m, 'h-32')}
                          </div>

                          <div>
                            <h3 className="font-display text-base font-black leading-snug line-clamp-1">
                              {uiLang === 'tr' ? m.titleTr : loc(m.titleEn)}
                            </h3>
                            <p className="mt-1 line-clamp-2 text-xs leading-relaxed opacity-70">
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
                                <div
                                  className="va-xp-fill h-full"
                                  style={{ width: `${Math.max(pct, 3)}%` }}
                                />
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
                                  <Check
                                    className="h-3.5 w-3.5 text-emerald-500"
                                    strokeWidth={3}
                                    aria-hidden="true"
                                  />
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
                            <div className="va-inset flex items-center justify-center gap-1.5 py-2 text-xs font-extrabold opacity-70 tabular-nums">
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
          </div>

          <div className="relative z-10 flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-slate-200/50 pt-3 text-[11px] font-semibold opacity-65 dark:border-slate-700/50">
            <span>
              {t(
                uiLang,
                'Your position on the road is remembered automatically.',
                'Ödül Yolundaki son konumun otomatik olarak hatırlanır.',
              )}
            </span>
            <span>
              {t(
                uiLang,
                'Scroll horizontally with mouse wheel, drag, or arrows.',
                'Fare tekerleği, sürükleme veya oklarla yatay kaydır.',
              )}
            </span>
          </div>
        </section>
      )}

      {/* TAB 2: THEMES — Existing Themes Catalog */}
      {tab === 'themes' && (
        <section data-testid="reward-road-themes-tab" className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
          {themeCatalog.map(({ theme, xpRequired }) => {
            const unlocked = isThemeUnlocked(theme.id, unlockedThemeIds);
            const active = settings.visualTheme === theme.id;
            return (
              <article
                key={theme.id}
                className={`va-card flex flex-col justify-between gap-3 p-3.5 ${active ? 'va-selected-ring' : ''}`}
              >
                <div className="space-y-2">
                  <ThemeMiniPreview
                    themeId={theme.id}
                    accentColor={theme.defaultAccent}
                    heightClass="h-24"
                  />
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-display text-sm font-black">
                      {uiLang === 'tr' ? theme.nameTr : loc(theme.nameEn)}
                    </h3>
                    <span className="font-mono text-[10px] font-bold opacity-65 tabular-nums">
                      {xpRequired === 0 ? t(uiLang, 'Starter', 'Başlangıç') : `${xpRequired} XP`}
                    </span>
                  </div>
                  <p className="line-clamp-2 text-xs opacity-70">
                    {uiLang === 'tr' ? theme.taglineTr : loc(theme.taglineEn)}
                  </p>
                </div>
                {unlocked ? (
                  <button
                    type="button"
                    onClick={() => {
                      setVisualTheme(theme.id);
                      playSfx('good');
                    }}
                    className={`w-full py-2 text-xs font-extrabold cursor-pointer ${
                      active ? 'va-btn-secondary' : 'va-btn-primary'
                    }`}
                  >
                    {active
                      ? t(uiLang, 'Active Theme', 'Aktif Tema')
                      : t(uiLang, 'Activate Theme', 'Temayı Kullan')}
                  </button>
                ) : (
                  <div className="va-inset flex items-center justify-center gap-1.5 py-2 text-xs font-bold opacity-70 tabular-nums">
                    <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                    {xpRequired.toLocaleString(localeCode)} XP
                  </div>
                )}
              </article>
            );
          })}
        </section>
      )}

      {/* TAB 3: WALLPAPERS — Owned Collection Grid (+ Custom Uploaded Wallpaper) */}
      {tab === 'wallpapers' && (
        <section data-testid="reward-road-owned-wallpapers" className="space-y-3">
          {ownedWallpapers.length === 0 && !customBackgroundUrl ? (
            <div className="va-card flex flex-col items-center gap-3 p-8 text-center">
              <ImageIcon className="h-8 w-8 opacity-45" aria-hidden="true" />
              <div className="space-y-1">
                <h2 className="font-display text-base font-black">
                  {t(uiLang, 'No wallpapers unlocked yet', 'Henüz açılmış duvar kağıdı yok')}
                </h2>
                <p className="text-xs opacity-70">
                  {t(
                    uiLang,
                    'Earn XP along the Full Road to unlock themed wallpapers, or upload your own in Settings.',
                    'Tema uyumlu duvar kağıtları açmak için Tüm Yol boyunca XP kazan veya Ayarlar’dan kendi görselini yükle.',
                  )}
                </p>
              </div>
              <button
                type="button"
                onClick={() => handleSelectTab('full-road')}
                className="va-btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-xs font-extrabold cursor-pointer"
              >
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                {t(uiLang, 'View Full Road', 'Tüm Yola Git')}
              </button>
            </div>
          ) : (
            <>
              <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
                {/* Custom User-Uploaded Wallpaper (if uploaded) */}
                {customBackgroundUrl && (
                  <article
                    className={`va-card flex flex-col justify-between gap-2.5 p-3.5 ${
                      settings.backgroundPreset === 'custom-upload' ? 'va-selected-ring' : ''
                    }`}
                  >
                    <div className="space-y-2">
                      <div className="relative h-28 w-full overflow-hidden rounded-xl border border-white/40">
                        <img
                          src={customBackgroundUrl}
                          alt={customBackgroundMeta?.fileName ?? t(uiLang, 'Custom wallpaper', 'Özel duvar kağıdı')}
                          loading="lazy"
                          className="h-full w-full object-cover"
                        />
                        <span className="absolute bottom-2 left-2 rounded-full bg-slate-950/70 px-2 py-0.5 text-[10px] font-bold text-white">
                          {t(uiLang, 'Custom Upload', 'Özel Yükleme')}
                        </span>
                        {settings.backgroundPreset === 'custom-upload' && (
                          <span className="absolute right-2 top-2 inline-flex items-center gap-1 rounded-full bg-emerald-500 px-2 py-0.5 text-[10px] font-black text-white shadow">
                            <Check className="h-3 w-3" strokeWidth={3} aria-hidden="true" />
                            {t(uiLang, 'Applied', 'Aktif')}
                          </span>
                        )}
                      </div>
                      <h3 className="truncate font-display text-sm font-black">
                        {customBackgroundMeta?.fileName ?? t(uiLang, 'Your Custom Wallpaper', 'Özel Duvar Kağıdın')}
                      </h3>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setBackgroundPreset('custom-upload');
                          playSfx('good');
                        }}
                        className={`flex-1 py-1.5 text-xs font-extrabold cursor-pointer ${
                          settings.backgroundPreset === 'custom-upload' ? 'va-btn-secondary' : 'va-btn-primary'
                        }`}
                      >
                        {settings.backgroundPreset === 'custom-upload'
                          ? t(uiLang, 'Active', 'Aktif')
                          : t(uiLang, 'Apply', 'Uygula')}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setPreviewWallpaper({
                            kind: 'custom',
                            url: customBackgroundUrl,
                            name:
                              customBackgroundMeta?.fileName ??
                              t(uiLang, 'Your Custom Wallpaper', 'Özel Duvar Kağıdın'),
                          })
                        }
                        aria-label={t(uiLang, 'Preview wallpaper', 'Duvar kağıdını önizle')}
                        className="va-btn-secondary inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-bold cursor-pointer"
                      >
                        <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                        {t(uiLang, 'Preview', 'Önizle')}
                      </button>
                    </div>
                  </article>
                )}

                {/* Owned Theme Wallpapers */}
                {ownedWallpapers.map((wp) => {
                  const active = isWallpaperActive(wp);
                  const themeMeta = getThemeMeta(wp.themeId);
                  return (
                    <article
                      key={wp.id}
                      className={`va-card flex flex-col justify-between gap-2.5 p-3.5 ${
                        active ? 'va-selected-ring' : ''
                      }`}
                    >
                      <div className="space-y-2">
                        <div
                          className="relative h-28 w-full overflow-hidden rounded-xl border border-white/40"
                          style={{ background: colorMode === 'dark' ? wp.darkCss : wp.lightCss }}
                        >
                          <span className="absolute bottom-2 left-2 rounded-full bg-slate-950/65 px-2 py-0.5 text-[10px] font-bold text-white backdrop-blur-xs">
                            {uiLang === 'tr' ? themeMeta.nameTr : loc(themeMeta.nameEn)}
                          </span>
                          {active && (
                            <span className="absolute right-2 top-2 inline-flex items-center gap-1 rounded-full bg-emerald-500 px-2 py-0.5 text-[10px] font-black text-white shadow">
                              <Check className="h-3 w-3" strokeWidth={3} aria-hidden="true" />
                              {t(uiLang, 'Applied', 'Aktif')}
                            </span>
                          )}
                        </div>
                        <div>
                          <h3 className="truncate font-display text-sm font-black">
                            {uiLang === 'tr' ? wp.nameTr : loc(wp.nameEn)}
                          </h3>
                          <p className="line-clamp-1 text-[11px] opacity-65">
                            {uiLang === 'tr' ? wp.descriptionTr : loc(wp.descriptionEn)}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => applyThemeWallpaper(wp)}
                          className={`flex-1 py-1.5 text-xs font-extrabold cursor-pointer ${
                            active ? 'va-btn-secondary' : 'va-btn-primary'
                          }`}
                        >
                          {active ? t(uiLang, 'Active', 'Aktif') : t(uiLang, 'Apply', 'Uygula')}
                        </button>
                        <button
                          type="button"
                          onClick={() => setPreviewWallpaper({ kind: 'theme', wp })}
                          aria-label={t(uiLang, 'Preview wallpaper', 'Duvar kağıdını önizle')}
                          className="va-btn-secondary inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-bold cursor-pointer"
                        >
                          <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                          {t(uiLang, 'Preview', 'Önizle')}
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>

              {ownedWallpapers.length < THEME_WALLPAPER_CATALOG.length && (
                <div className="va-inset flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-xs">
                  <span className="font-semibold opacity-75">
                    {t(
                      uiLang,
                      `${THEME_WALLPAPER_CATALOG.length - ownedWallpapers.length} more wallpapers can be unlocked on the Full Road.`,
                      `Tüm Yol boyunca açılabilecek ${THEME_WALLPAPER_CATALOG.length - ownedWallpapers.length} duvar kağıdı daha var.`,
                    )}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleSelectTab('full-road')}
                    className="inline-flex items-center gap-1 font-extrabold va-accent-text hover:underline cursor-pointer"
                  >
                    <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                    {t(uiLang, 'View Full Road', 'Tüm Yola Git')}
                  </button>
                </div>
              )}
            </>
          )}
        </section>
      )}

      {/* TAB 4: AVATARS — Owned Collection Grid */}
      {tab === 'avatars' && (
        <section data-testid="reward-road-owned-avatars" className="space-y-3">
          {selectedAvatarId && (
            <div className="va-inset flex flex-wrap items-center justify-between gap-2 px-4 py-2 text-xs font-bold">
              <span>
                {t(
                  uiLang,
                  'Your owned avatars stay synced with your profile settings.',
                  'Sahip olduğun avatarlar profil ayarlarınla anında senkronize olur.',
                )}
              </span>
              <button
                type="button"
                onClick={() => onSelectAvatar(null)}
                className="va-btn-secondary px-2.5 py-1 text-[11px] font-bold cursor-pointer"
              >
                {t(uiLang, 'Use initial letter', 'Baş harf kullan')}
              </button>
            </div>
          )}

          {ownedAvatars.length === 0 ? (
            <div className="va-card flex flex-col items-center gap-3 p-8 text-center">
              <UserCircle2 className="h-8 w-8 opacity-45" aria-hidden="true" />
              <div className="space-y-1">
                <h2 className="font-display text-base font-black">
                  {t(uiLang, 'No avatars unlocked yet', 'Henüz açılmış avatar yok')}
                </h2>
                <p className="text-xs opacity-70">
                  {t(
                    uiLang,
                    'Unlock static theme-matched avatars as you progress along the Full Road.',
                    'Tüm Yol boyunca ilerledikçe tema uyumlu sabit avatarların kilidini aç.',
                  )}
                </p>
              </div>
              <button
                type="button"
                onClick={() => handleSelectTab('full-road')}
                className="va-btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-xs font-extrabold cursor-pointer"
              >
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                {t(uiLang, 'View Full Road', 'Tüm Yola Git')}
              </button>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
                {ownedAvatars.map((av) => {
                  const equipped = selectedAvatarId === av.id;
                  const themeMeta = getThemeMeta(av.themeId);
                  return (
                    <article
                      key={av.id}
                      className={`va-card flex flex-col items-center justify-between gap-2.5 p-3.5 text-center transition-all ${
                        equipped ? 'va-selected-ring' : ''
                      }`}
                    >
                      <div className="flex flex-col items-center gap-2">
                        <div className="relative">
                          <img
                            src={av.imageUrl}
                            alt={uiLang === 'tr' ? av.nameTr : av.nameEn}
                            loading="lazy"
                            className="h-16 w-16 rounded-full object-cover shadow-sm"
                          />
                          {equipped && (
                            <span className="absolute -bottom-0.5 -right-0.5 flex h-5 w-5 items-center justify-center rounded-full bg-emerald-500 text-white shadow">
                              <Check className="h-3 w-3" strokeWidth={3} aria-hidden="true" />
                            </span>
                          )}
                        </div>
                        <div>
                          <h3 className="line-clamp-1 font-display text-xs font-black">
                            {uiLang === 'tr' ? av.nameTr : av.nameEn}
                          </h3>
                          <span className="mt-0.5 inline-block rounded-full bg-slate-500/12 px-2 py-0.5 text-[10px] font-bold opacity-75">
                            {uiLang === 'tr' ? themeMeta.nameTr : loc(themeMeta.nameEn)}
                          </span>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          onSelectAvatar(av.id);
                          playSfx('good');
                        }}
                        className={`w-full py-1.5 text-[11px] font-extrabold cursor-pointer ${
                          equipped ? 'va-btn-secondary' : 'va-btn-primary'
                        }`}
                      >
                        {equipped
                          ? t(uiLang, 'Equipped', 'Kullanımda')
                          : t(uiLang, 'Use as Profile Picture', 'Profil Resmi Yap')}
                      </button>
                    </article>
                  );
                })}
              </div>

              {ownedAvatars.length < AVATAR_CATALOG.length && (
                <div className="va-inset flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-xs">
                  <span className="font-semibold opacity-75">
                    {t(
                      uiLang,
                      `${AVATAR_CATALOG.length - ownedAvatars.length} more avatars can be unlocked on the Full Road.`,
                      `Tüm Yol üzerinde açılabilecek ${AVATAR_CATALOG.length - ownedAvatars.length} avatar daha var.`,
                    )}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleSelectTab('full-road')}
                    className="inline-flex items-center gap-1 font-extrabold va-accent-text hover:underline cursor-pointer"
                  >
                    <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                    {t(uiLang, 'View Full Road', 'Tüm Yola Git')}
                  </button>
                </div>
              )}
            </>
          )}
        </section>
      )}

      {/* TAB 5: WIDGETS — Owned Universal Widgets Collection Grid */}
      {tab === 'widgets' && (
        <section data-testid="reward-road-owned-widgets" className="space-y-3">
          {ownedWidgets.length === 0 ? (
            <div className="va-card flex flex-col items-center gap-3 p-8 text-center">
              <LayoutGrid className="h-8 w-8 opacity-45" aria-hidden="true" />
              <div className="space-y-1">
                <h2 className="font-display text-base font-black">
                  {t(uiLang, 'No widgets unlocked yet', 'Henüz açılmış widget yok')}
                </h2>
                <p className="text-xs opacity-70">
                  {t(
                    uiLang,
                    'Unlock universal analytics widgets on the Full Road to customize your dashboard.',
                    'Panelini özelleştirmek için Tüm Yol üzerinden evrensel analiz widget’larını aç.',
                  )}
                </p>
              </div>
              <button
                type="button"
                onClick={() => handleSelectTab('full-road')}
                className="va-btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-xs font-extrabold cursor-pointer"
              >
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                {t(uiLang, 'View Full Road', 'Tüm Yola Git')}
              </button>
            </div>
          ) : (
            <>
              <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
                {ownedWidgets.map(({ widget }) => {
                  const onDash = activeDashboardWidgets.includes(widget.id);
                  return (
                    <article
                      key={widget.id}
                      className={`va-card flex flex-col justify-between gap-3 p-3.5 ${
                        onDash ? 'va-selected-ring' : ''
                      }`}
                    >
                      <div className="space-y-2">
                        <WidgetMiniPreview widgetId={widget.id} heightClass="h-24" />
                        <div className="flex items-center justify-between gap-2">
                          <h3 className="font-display text-sm font-black">
                            {uiLang === 'tr' ? widget.nameTr : loc(widget.nameEn)}
                          </h3>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-black ${
                              onDash
                                ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                                : 'bg-slate-500/15 opacity-75'
                            }`}
                          >
                            {onDash
                              ? t(uiLang, 'On Dashboard', 'Panelde')
                              : t(uiLang, 'Owned', 'Açık')}
                          </span>
                        </div>
                        <p className="line-clamp-2 text-xs opacity-70">
                          {uiLang === 'tr' ? widget.descriptionTr : loc(widget.descriptionEn)}
                        </p>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            onToggleDashboardWidget(widget.id);
                            playSfx('good');
                          }}
                          className={`inline-flex flex-1 items-center justify-center gap-1.5 py-1.5 text-xs font-extrabold cursor-pointer ${
                            onDash ? 'va-btn-secondary' : 'va-btn-primary'
                          }`}
                        >
                          {onDash ? (
                            <>
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                              {t(uiLang, 'Remove', 'Kaldır')}
                            </>
                          ) : (
                            <>
                              <Plus className="h-3.5 w-3.5" strokeWidth={3} aria-hidden="true" />
                              {t(uiLang, 'Add to Dashboard', 'Panele Ekle')}
                            </>
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={onOpenDashboard}
                          title={t(uiLang, 'Manage on Dashboard', 'Panelde Düzenle')}
                          className="va-btn-secondary inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-bold cursor-pointer"
                        >
                          <LayoutDashboard className="h-3.5 w-3.5" aria-hidden="true" />
                          <span className="hidden sm:inline">{t(uiLang, 'Manage', 'Düzenle')}</span>
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>

              {ownedWidgets.length < widgetCatalog.length && (
                <div className="va-inset flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-xs">
                  <span className="font-semibold opacity-75">
                    {t(
                      uiLang,
                      `${widgetCatalog.length - ownedWidgets.length} more universal widgets can be unlocked on the Full Road.`,
                      `Tüm Yol üzerinde açılabilecek ${widgetCatalog.length - ownedWidgets.length} evrensel widget daha var.`,
                    )}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleSelectTab('full-road')}
                    className="inline-flex items-center gap-1 font-extrabold va-accent-text hover:underline cursor-pointer"
                  >
                    <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                    {t(uiLang, 'View Full Road', 'Tüm Yola Git')}
                  </button>
                </div>
              )}
            </>
          )}
        </section>
      )}

      {/* Lightweight Wallpaper Preview Lightbox */}
      {previewWallpaper && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={t(uiLang, 'Wallpaper preview', 'Duvar kağıdı önizlemesi')}
          onClick={() => setPreviewWallpaper(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-xs"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="va-modal w-full max-w-xl space-y-3.5 p-4"
          >
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="font-display text-base font-black">
                  {previewWallpaper.kind === 'theme'
                    ? (uiLang === 'tr' ? previewWallpaper.wp.nameTr : loc(previewWallpaper.wp.nameEn))
                    : previewWallpaper.name}
                </h3>
                <p className="text-xs opacity-65">
                  {previewWallpaper.kind === 'theme'
                    ? (uiLang === 'tr'
                        ? getThemeMeta(previewWallpaper.wp.themeId).nameTr
                        : loc(getThemeMeta(previewWallpaper.wp.themeId).nameEn))
                    : t(uiLang, 'Custom Upload', 'Özel Yükleme')}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewWallpaper(null)}
                aria-label={t(uiLang, 'Close preview', 'Önizlemeyi kapat')}
                className="va-btn-secondary flex h-8 w-8 items-center justify-center cursor-pointer"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="relative h-56 w-full overflow-hidden rounded-xl border border-white/40 sm:h-64">
              {previewWallpaper.kind === 'theme' ? (
                <div
                  className="h-full w-full"
                  style={{
                    background:
                      colorMode === 'dark'
                        ? previewWallpaper.wp.darkCss
                        : previewWallpaper.wp.lightCss,
                  }}
                />
              ) : (
                <img
                  src={previewWallpaper.url}
                  alt={previewWallpaper.name}
                  className="h-full w-full object-cover"
                />
              )}
              <div className="va-card pointer-events-none absolute inset-x-6 bottom-5 p-3">
                <div className="text-xs font-black">Zekimo</div>
                <div className="mt-0.5 text-[11px] opacity-75">
                  {t(uiLang, 'Sample card preview on this wallpaper.', 'Bu duvar kağıdı üzerinde örnek kart görünümü.')}
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setPreviewWallpaper(null)}
                className="va-btn-secondary px-3.5 py-2 text-xs font-bold cursor-pointer"
              >
                {t(uiLang, 'Close', 'Kapat')}
              </button>
              <button
                type="button"
                onClick={() => {
                  if (previewWallpaper.kind === 'theme') {
                    applyThemeWallpaper(previewWallpaper.wp);
                  } else {
                    setBackgroundPreset('custom-upload');
                    playSfx('good');
                  }
                  setPreviewWallpaper(null);
                }}
                className="va-btn-primary px-4 py-2 text-xs font-extrabold cursor-pointer"
              >
                {t(uiLang, 'Apply Wallpaper', 'Duvar Kağıdını Uygula')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
