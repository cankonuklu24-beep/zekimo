/**
 * Small look-and-feel choices that sit outside the theme system.
 * Stored in localStorage; every component using usePref() updates instantly.
 */
import { useSyncExternalStore } from 'react';

export interface Prefs {
  /** Home course cards: poster artwork, scattered letters, or just colour. */
  courseArt: 'posters' | 'letters' | 'plain';
  /** Sidebar icons: tinted to the theme's accent, or each a different colour. */
  navIcons: 'theme' | 'colour';
  /** Short sounds for right and wrong answers. */
  sounds: boolean;
  /** Hide headings and editing/library controls on the dashboard for a distraction-free workspace. */
  immersiveMode: boolean;
  /** Collapse left navigation sidebar into a compact icon-only rail when Immersive Mode is enabled. */
  compactSidebar: boolean;
  /** Suppress full-screen reward popups while studying; rewards still unlock and queue in the badge. */
  dndMode: boolean;
  /** Gentle falling snow when the Christmas theme is active (respects reduced motion). */
  snowfallEnabled: boolean;
}

const KEY = 'osmo_prefs_v1';
const DEFAULTS: Prefs = {
  courseArt: 'posters',
  navIcons: 'theme',
  sounds: true,
  immersiveMode: false,
  compactSidebar: true,
  dndMode: false,
  snowfallEnabled: true,
};

function read(): Prefs {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return DEFAULTS;
    const parsed = JSON.parse(raw) as Partial<Prefs>;
    return {
      courseArt: ['posters', 'letters', 'plain'].includes(parsed.courseArt as string)
        ? (parsed.courseArt as Prefs['courseArt'])
        : DEFAULTS.courseArt,
      navIcons: parsed.navIcons === 'colour' ? 'colour' : 'theme',
      sounds: parsed.sounds !== false,
      immersiveMode: parsed.immersiveMode === true,
      compactSidebar: parsed.compactSidebar !== false,
      dndMode: parsed.dndMode === true,
      snowfallEnabled: parsed.snowfallEnabled !== false,
    };
  } catch {
    return DEFAULTS;
  }
}

let current: Prefs = typeof window === 'undefined' ? DEFAULTS : read();
const listeners = new Set<() => void>();

/** For code outside React (sound effects). */
export function getPrefs(): Prefs {
  return current;
}

export function setPref<K extends keyof Prefs>(key: K, value: Prefs[K]) {
  current = { ...current, [key]: value };
  try {
    localStorage.setItem(KEY, JSON.stringify(current));
  } catch {
    // storage unavailable: keep for this visit only
  }
  listeners.forEach((l) => l());
}

/**
 * Toggles Immersive Mode. Enabling Immersive Mode automatically enables Compact Navigation Sidebar
 * so the left rail collapses smoothly; users can then toggle Compact Navigation Sidebar independently.
 */
export function setImmersiveMode(enabled: boolean) {
  current = enabled
    ? { ...current, immersiveMode: true, compactSidebar: true }
    : { ...current, immersiveMode: false };
  try {
    localStorage.setItem(KEY, JSON.stringify(current));
  } catch {
    // storage unavailable
  }
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function usePrefs(): Prefs {
  return useSyncExternalStore(subscribe, () => current, () => DEFAULTS);
}
