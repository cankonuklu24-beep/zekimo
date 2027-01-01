import { beforeEach, describe, expect, it } from 'vitest';
import {
  THEME_UNLOCK_REQUIREMENTS,
  ensureMonotonicXp,
  getNextUnlockableTheme,
  getOrderedThemeCatalog,
  isThemeUnlocked,
  syncThemeUnlocksForXp,
} from '../lib/themeStore';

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

describe('Zekimo XP-Based Theme Store & Permanent Unlock Economy', () => {
  beforeEach(() => {
    mockLocalStorage();
  });

  it('unlocks default themes at 0 XP and orders catalog by ascending XP requirement', () => {
    const catalog = getOrderedThemeCatalog();
    for (let i = 1; i < catalog.length; i += 1) {
      expect(catalog[i].xpRequired).toBeGreaterThanOrEqual(catalog[i - 1].xpRequired);
    }

    const { unlockedIds, newlyUnlocked } = syncThemeUnlocksForXp('u1', 0, { celebrate: false });
    expect(unlockedIds).toEqual(['liquid-glass', 'osmo']);
    expect(newlyUnlocked).toEqual([]);
    expect(isThemeUnlocked('liquid-glass', unlockedIds)).toBe(true);
    expect(isThemeUnlocked('retro', unlockedIds)).toBe(false);
  });

  it('permanently unlocks themes at XP milestones without duplicate celebrations or XP loss', () => {
    syncThemeUnlocksForXp('u1', 0, { celebrate: false });

    // Reach first milestone (frutiger-aero at 150 XP)
    const first = syncThemeUnlocksForXp('u1', THEME_UNLOCK_REQUIREMENTS['frutiger-aero'], { celebrate: true });
    expect(first.unlockedIds).toContain('frutiger-aero');
    expect(first.newlyUnlocked.map((e) => e.theme.id)).toEqual(['frutiger-aero']);

    // Re-syncing at the same XP must NEVER duplicate unlock celebration
    const repeat = syncThemeUnlocksForXp('u1', THEME_UNLOCK_REQUIREMENTS['frutiger-aero'], { celebrate: true });
    expect(repeat.newlyUnlocked).toEqual([]);
    expect(repeat.unlockedIds).toContain('frutiger-aero');

    // XP never decreases even if a lower value is passed
    expect(ensureMonotonicXp('u1', 10)).toBe(THEME_UNLOCK_REQUIREMENTS['frutiger-aero']);

    // Reach Retro (500 XP) — only Retro is newly celebrated
    const second = syncThemeUnlocksForXp('u1', THEME_UNLOCK_REQUIREMENTS.retro, { celebrate: true });
    expect(second.unlockedIds).toContain('frutiger-aero');
    expect(second.unlockedIds).toContain('retro');
    expect(second.newlyUnlocked.map((e) => e.theme.id)).toEqual(['retro']);
  });

  it('preserves an existing user active theme as permanently unlocked', () => {
    const { unlockedIds, newlyUnlocked } = syncThemeUnlocksForXp('u2', 0, {
      celebrate: false,
      activeThemeId: 'neon',
    });
    expect(unlockedIds).toContain('neon');
    expect(newlyUnlocked).toEqual([]);

    // Persists after reload even when activeThemeId is not passed again
    const afterReload = syncThemeUnlocksForXp('u2', 0, { celebrate: true });
    expect(afterReload.unlockedIds).toContain('neon');
    expect(afterReload.newlyUnlocked).toEqual([]);
  });

  it('computes accurate next unlockable theme progress and returns null when all unlocked', () => {
    const { unlockedIds } = syncThemeUnlocksForXp('u3', 75, { celebrate: false });
    const next = getNextUnlockableTheme(75, unlockedIds);
    expect(next?.entry.theme.id).toBe('frutiger-aero');
    expect(next?.xpRemaining).toBe(75);
    expect(next?.progressPct).toBe(50);

    const all = syncThemeUnlocksForXp('u3', 10_000, { celebrate: false });
    expect(getNextUnlockableTheme(10_000, all.unlockedIds)).toBeNull();
  });
});
