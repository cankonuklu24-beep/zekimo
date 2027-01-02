import { VISUAL_THEMES, type ThemeMeta, type VisualThemeId } from './customization';

export const UNLOCKED_THEMES_KEY = 'osmo_unlocked_themes_v1';
export const CELEBRATED_THEMES_KEY = 'osmo_celebrated_themes_v1';
export const XP_PEAK_KEY = 'osmo_xp_peak_v1';

/**
 * Cumulative XP thresholds required to permanently unlock each theme.
 * XP is NEVER spent — reaching a threshold permanently unlocks the theme.
 * Adjust values here to tune progression across the entire app.
 */
export const THEME_UNLOCK_REQUIREMENTS: Record<VisualThemeId, number> = {
  'liquid-glass': 0,
  osmo: 0,
  'frutiger-aero': 150,
  retro: 500,
  chalkboard: 1200,
  christmas: 1800,
  risograph: 2500,
  neon: 5000,
};

export interface ThemeStoreEntry {
  theme: ThemeMeta;
  xpRequired: number;
  isDefault: boolean;
}

export interface NextUnlockInfo {
  entry: ThemeStoreEntry;
  xpRemaining: number;
  progressPct: number;
  prevThreshold: number;
}

export interface ThemeUnlockSyncResult {
  unlockedIds: VisualThemeId[];
  newlyUnlocked: ThemeStoreEntry[];
}

const VALID_THEME_IDS = new Set<VisualThemeId>(VISUAL_THEMES.map((t) => t.id));

function readIdMap(key: string): Record<string, VisualThemeId[]> {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object') return {};
    const out: Record<string, VisualThemeId[]> = {};
    for (const [uid, val] of Object.entries(parsed)) {
      if (!Array.isArray(val)) continue;
      out[uid] = val.filter((id): id is VisualThemeId => typeof id === 'string' && VALID_THEME_IDS.has(id as VisualThemeId));
    }
    return out;
  } catch {
    return {};
  }
}

function writeIdMap(key: string, map: Record<string, VisualThemeId[]>) {
  try {
    localStorage.setItem(key, JSON.stringify(map));
  } catch {
    // storage unavailable
  }
}

function readPeakMap(): Record<string, number> {
  try {
    const raw = localStorage.getItem(XP_PEAK_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object') return {};
    const out: Record<string, number> = {};
    for (const [uid, val] of Object.entries(parsed)) {
      if (typeof val === 'number' && Number.isFinite(val) && val >= 0) {
        out[uid] = Math.floor(val);
      }
    }
    return out;
  } catch {
    return {};
  }
}

function writePeakMap(map: Record<string, number>) {
  try {
    localStorage.setItem(XP_PEAK_KEY, JSON.stringify(map));
  } catch {
    // storage unavailable
  }
}

/**
 * Guarantees XP is monotonic and never accidentally decreases for a user.
 * Theme unlocks never subtract XP.
 */
export function ensureMonotonicXp(userId: string, candidateXp: number): number {
  const safeCandidate = Math.max(0, Math.floor(Number.isFinite(candidateXp) ? candidateXp : 0));
  const peaks = readPeakMap();
  const prevPeak = peaks[userId] ?? 0;
  const nextXp = Math.max(prevPeak, safeCandidate);
  if (nextXp > prevPeak) {
    peaks[userId] = nextXp;
    writePeakMap(peaks);
  }
  return nextXp;
}

export function getThemeXpRequirement(themeId: VisualThemeId): number {
  return THEME_UNLOCK_REQUIREMENTS[themeId] ?? 0;
}

export function getOrderedThemeCatalog(): ThemeStoreEntry[] {
  return VISUAL_THEMES.map((theme) => {
    const xpRequired = getThemeXpRequirement(theme.id);
    return {
      theme,
      xpRequired,
      isDefault: xpRequired <= 0,
    };
  }).sort((a, b) => a.xpRequired - b.xpRequired);
}

/**
 * Evaluates and persists all unlocked themes for `userId` given their cumulative `xpTotal`.
 * - Default (0 XP) themes are always unlocked.
 * - Any theme whose threshold <= `xpTotal` becomes permanently unlocked.
 * - Previously unlocked themes remain unlocked forever.
 * - If `activeThemeId` was already active for an existing user before the store existed,
 *   it is preserved as permanently unlocked so existing user settings never break.
 * - When `celebrate` is true, returns themes unlocked for the very first time (never duplicates).
 */
export function syncThemeUnlocksForXp(
  userId: string,
  xpTotal: number,
  options?: { celebrate?: boolean; activeThemeId?: VisualThemeId },
): ThemeUnlockSyncResult {
  const effectiveXp = ensureMonotonicXp(userId, xpTotal);
  const catalog = getOrderedThemeCatalog();

  const unlockedMap = readIdMap(UNLOCKED_THEMES_KEY);
  const celebratedMap = readIdMap(CELEBRATED_THEMES_KEY);

  const unlockedSet = new Set<VisualThemeId>(unlockedMap[userId] ?? []);
  const celebratedSet = new Set<VisualThemeId>(celebratedMap[userId] ?? []);

  // Preserve an existing user's currently active theme if they picked it before the store existed
  if (options?.activeThemeId && VALID_THEME_IDS.has(options.activeThemeId)) {
    unlockedSet.add(options.activeThemeId);
    celebratedSet.add(options.activeThemeId);
  }

  const newlyUnlocked: ThemeStoreEntry[] = [];

  for (const entry of catalog) {
    const qualifies = entry.isDefault || effectiveXp >= entry.xpRequired;
    if (!qualifies) continue;

    unlockedSet.add(entry.theme.id);

    if (entry.isDefault) {
      celebratedSet.add(entry.theme.id);
    } else if (!celebratedSet.has(entry.theme.id)) {
      celebratedSet.add(entry.theme.id);
      if (options?.celebrate) {
        newlyUnlocked.push(entry);
      }
    }
  }

  const orderedUnlocked = catalog
    .map((e) => e.theme.id)
    .filter((id) => unlockedSet.has(id));
  const orderedCelebrated = catalog
    .map((e) => e.theme.id)
    .filter((id) => celebratedSet.has(id));

  unlockedMap[userId] = orderedUnlocked;
  celebratedMap[userId] = orderedCelebrated;
  writeIdMap(UNLOCKED_THEMES_KEY, unlockedMap);
  writeIdMap(CELEBRATED_THEMES_KEY, celebratedMap);

  return {
    unlockedIds: orderedUnlocked,
    newlyUnlocked,
  };
}

export function isThemeUnlocked(themeId: VisualThemeId, unlockedIds: readonly VisualThemeId[]): boolean {
  if (getThemeXpRequirement(themeId) <= 0) return true;
  return unlockedIds.includes(themeId);
}

/** Returns progress details toward the very next locked theme, or null if all themes are unlocked. */
export function getNextUnlockableTheme(
  xpTotal: number,
  unlockedIds: readonly VisualThemeId[],
): NextUnlockInfo | null {
  const safeXp = Math.max(0, Math.floor(xpTotal));
  const catalog = getOrderedThemeCatalog();
  const nextEntry = catalog.find((e) => !isThemeUnlocked(e.theme.id, unlockedIds));
  if (!nextEntry) return null;

  const unlockedThresholds = catalog
    .filter((e) => isThemeUnlocked(e.theme.id, unlockedIds))
    .map((e) => e.xpRequired);
  const prevThreshold = unlockedThresholds.length > 0 ? Math.max(...unlockedThresholds) : 0;
  const span = Math.max(1, nextEntry.xpRequired - prevThreshold);
  const withinSpan = Math.max(0, safeXp - prevThreshold);
  const progressPct = Math.min(100, Math.round((withinSpan / span) * 100));

  return {
    entry: nextEntry,
    xpRemaining: Math.max(0, nextEntry.xpRequired - safeXp),
    progressPct,
    prevThreshold,
  };
}
