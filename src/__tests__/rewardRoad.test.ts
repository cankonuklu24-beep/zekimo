import { beforeEach, describe, expect, it } from 'vitest';
import { VISUAL_THEMES } from '../lib/customization';
import { AVATAR_CATALOG, getAvatarsForTheme, getWallpapersForTheme, loadSelectedAvatarId, saveSelectedAvatarId } from '../lib/cosmetics';
import { THEME_UNLOCK_REQUIREMENTS, syncThemeUnlocksForXp } from '../lib/themeStore';
import { DASHBOARD_WIDGET_CATALOG, syncWidgetUnlocksForXp } from '../lib/widgetStore';
import {
  REWARD_ROAD_MILESTONES,
  claimRewardMilestone,
  clearPendingRewardNotifications,
  isMilestoneUnlocked,
  loadRewardRoadPosition,
  saveRewardRoadPosition,
  syncRewardRoadForXp,
} from '../lib/rewardRoad';
import { getPrefs, setImmersiveMode, setPref } from '../lib/prefs';

function mockLocalStorage() {
  const store = new Map<string, string>();
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => store.set(k, v),
      removeItem: (k: string) => store.delete(k),
    },
  });
  return store;
}

describe('Zekimo Reward Road, Static Avatars, Theme Wallpapers, Notifications & DND', () => {
  beforeEach(() => {
    mockLocalStorage();
  });

  it('gives every theme 4–5 static avatars and 3 wallpapers, including Christmas', () => {
    expect(VISUAL_THEMES.some((t) => t.id === 'christmas')).toBe(true);
    for (const theme of VISUAL_THEMES) {
      const avatars = getAvatarsForTheme(theme.id);
      expect(avatars.length).toBeGreaterThanOrEqual(4);
      expect(avatars.length).toBeLessThanOrEqual(5);
      for (const av of avatars) {
        expect(av.imageUrl.startsWith('data:image/svg+xml')).toBe(true);
      }
      const wallpapers = getWallpapersForTheme(theme.id);
      expect(wallpapers.length).toBeGreaterThanOrEqual(3);
    }
    expect(AVATAR_CATALOG.length).toBeGreaterThanOrEqual(32);
  });

  it('strictly enforces theme-first progression so theme cosmetics never unlock before their theme', () => {
    for (const m of REWARD_ROAD_MILESTONES) {
      if ((m.category === 'wallpaper' || m.category === 'avatar-pack') && m.themeId) {
        const themeReq = THEME_UNLOCK_REQUIREMENTS[m.themeId];
        expect(m.xpRequired).toBeGreaterThanOrEqual(themeReq);
        if (themeReq > 0) {
          // Without parent theme unlocked, cosmetic must remain locked even at high XP
          expect(isMilestoneUnlocked(m, 99999, ['liquid-glass', 'osmo'], [])).toBe(false);
        }
      }
    }
  });

  it('keeps dashboard widgets universal with zero theme-duplicated widget IDs', () => {
    const widgetIds = DASHBOARD_WIDGET_CATALOG.map((w) => w.id);
    for (const id of widgetIds) {
      expect(id).not.toContain('retro');
      expect(id).not.toContain('christmas');
      expect(id).not.toContain('neon');
    }
  });

  it('records unseen pending reward notifications on XP gain and clears them only when claimed', () => {
    const u = 'road-user-1';
    const t0 = syncThemeUnlocksForXp(u, 0, { celebrate: false });
    const w0 = syncWidgetUnlocksForXp(u, 0, { celebrate: false });
    const r0 = syncRewardRoadForXp(u, 0, {
      celebrate: false,
      unlockedThemes: t0.unlockedIds,
      unlockedWidgets: w0.unlockedIds,
    });
    expect(r0.pendingNotificationIds).toEqual([]);

    // User earns 600 XP (unlocks Glossy, Retro, plus wallpapers & avatar packs)
    const t1 = syncThemeUnlocksForXp(u, 600, { celebrate: false });
    const w1 = syncWidgetUnlocksForXp(u, 600, { celebrate: false });
    const r1 = syncRewardRoadForXp(u, 600, {
      celebrate: true,
      unlockedThemes: t1.unlockedIds,
      unlockedWidgets: w1.unlockedIds,
    });
    expect(r1.newlyUnlocked.length).toBeGreaterThan(2);
    expect(r1.pendingNotificationIds.length).toBe(r1.newlyUnlocked.length);

    // Claiming one reward decrements pending badge by 1 without losing ownership
    const firstId = r1.pendingNotificationIds[0];
    const afterClaim = claimRewardMilestone(u, firstId);
    expect(afterClaim.pendingNotificationIds.length).toBe(r1.pendingNotificationIds.length - 1);

    // Clearing all empties the badge
    const cleared = clearPendingRewardNotifications(u);
    expect(cleared.pendingNotificationIds).toEqual([]);
  });

  it('persists avatar selection and DND/snowfall preferences cleanly', () => {
    saveSelectedAvatarId('u-av', 'av-xmas-wreath');
    expect(loadSelectedAvatarId('u-av')).toBe('av-xmas-wreath');
    saveSelectedAvatarId('u-av', null);
    expect(loadSelectedAvatarId('u-av')).toBeNull();

    setPref('dndMode', true);
    expect(getPrefs().dndMode).toBe(true);
    setPref('dndMode', false);
    expect(getPrefs().dndMode).toBe(false);

    setPref('snowfallEnabled', false);
    expect(getPrefs().snowfallEnabled).toBe(false);
    setPref('snowfallEnabled', true);
  });

  it('persists Reward Road scroll/milestone position and manages Immersive Mode + Compact Sidebar independently', () => {
    expect(loadRewardRoadPosition('u-pos')).toBeNull();
    saveRewardRoadPosition('u-pos', { scrollLeft: 1420, milestoneId: 'rw-theme-christmas' });
    const restored = loadRewardRoadPosition('u-pos');
    expect(restored?.scrollLeft).toBe(1420);
    expect(restored?.milestoneId).toBe('rw-theme-christmas');

    // Immersive Mode OFF -> ON automatically enables Compact Navigation Sidebar
    setImmersiveMode(false);
    expect(getPrefs().immersiveMode).toBe(false);
    setPref('compactSidebar', false);
    setImmersiveMode(true);
    expect(getPrefs().immersiveMode).toBe(true);
    expect(getPrefs().compactSidebar).toBe(true);

    // User can disable Compact Navigation Sidebar while staying in Immersive Mode
    setPref('compactSidebar', false);
    expect(getPrefs().immersiveMode).toBe(true);
    expect(getPrefs().compactSidebar).toBe(false);

    // Disabling Immersive Mode returns to normal expanded sidebar
    setImmersiveMode(false);
    expect(getPrefs().immersiveMode).toBe(false);
  });
});
