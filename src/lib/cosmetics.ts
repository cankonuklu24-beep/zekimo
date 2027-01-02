import type { VisualThemeId } from './customization';

/**
 * Static User Avatars & Theme-Specific Wallpaper Collections.
 *
 * Design principles:
 * - Avatars are strictly STATIC images (crisp inline SVG data URIs rendered via <img>).
 * - Every avatar and wallpaper belongs to a parent VisualThemeId and only unlocks
 *   AFTER its parent theme is unlocked on the Reward Road.
 * - Selected avatar & wallpaper persist per user in localStorage.
 */

export interface StaticAvatarItem {
  id: string;
  themeId: VisualThemeId;
  nameEn: string;
  nameTr: string;
  /** Static image data URI rendered inside <img>. */
  imageUrl: string;
  /** Dominant swatch color for subtle ring harmonization. */
  ringColor: string;
}

export interface ThemeWallpaperItem {
  id: string;
  themeId: VisualThemeId;
  nameEn: string;
  nameTr: string;
  descriptionEn: string;
  descriptionTr: string;
  /** CSS background value for light mode & preview thumbnails. */
  lightCss: string;
  /** CSS background value for dark mode. */
  darkCss: string;
  /** Whether this wallpaper is included automatically as soon as its theme is unlocked. */
  isThemeBase?: boolean;
}

function svgDataUri(svgBody: string): string {
  const full = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" width="120" height="120">${svgBody}</svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(full)}`;
}

// ---------------------------------------------------------------------------
// 36 Static Avatars (4–5 bespoke static portraits/emblems per theme)
// ---------------------------------------------------------------------------

export const AVATAR_CATALOG: StaticAvatarItem[] = [
  // Liquid Glass (5)
  {
    id: 'av-glass-prism',
    themeId: 'liquid-glass',
    nameEn: 'Prism Drop',
    nameTr: 'Prizma Damlası',
    ringColor: '#059669',
    imageUrl: svgDataUri(
      `<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#c7d2fe"/><stop offset="50%" stop-color="#a7f3d0"/><stop offset="100%" stop-color="#bae6fd"/></linearGradient></defs><rect width="120" height="120" fill="url(#g)"/><circle cx="60" cy="60" r="36" fill="rgba(255,255,255,0.45)" stroke="#ffffff" stroke-width="3"/><polygon points="60,30 84,74 36,74" fill="#059669" fill-opacity="0.72" stroke="#ffffff" stroke-width="2.5"/><ellipse cx="49" cy="46" rx="10" ry="5" fill="#ffffff" fill-opacity="0.7" transform="rotate(-24 49 46)"/>`,
    ),
  },
  {
    id: 'av-glass-aurora',
    themeId: 'liquid-glass',
    nameEn: 'Aurora Sphere',
    nameTr: 'Aurora Küresi',
    ringColor: '#38bdf8',
    imageUrl: svgDataUri(
      `<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#0f172a"/><stop offset="100%" stop-color="#1e1b4b"/></linearGradient><radialGradient id="o" cx="35%" cy="30%" r="70%"><stop offset="0%" stop-color="#67e8f9"/><stop offset="55%" stop-color="#818cf8"/><stop offset="100%" stop-color="#34d399"/></radialGradient></defs><rect width="120" height="120" fill="url(#g)"/><circle cx="60" cy="60" r="38" fill="url(#o)" stroke="rgba(255,255,255,0.75)" stroke-width="3"/><ellipse cx="47" cy="43" rx="13" ry="7" fill="#fff" fill-opacity="0.55" transform="rotate(-25 47 43)"/>`,
    ),
  },
  {
    id: 'av-glass-facet',
    themeId: 'liquid-glass',
    nameEn: 'Crystal Facet',
    nameTr: 'Kristal Yüzey',
    ringColor: '#a855f7',
    imageUrl: svgDataUri(
      `<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#f5d0fe"/><stop offset="100%" stop-color="#bfdbfe"/></linearGradient></defs><rect width="120" height="120" fill="url(#g)"/><polygon points="60,20 94,54 60,100 26,54" fill="#a855f7" fill-opacity="0.48" stroke="#fff" stroke-width="3"/><polygon points="60,20 94,54 60,54" fill="#fff" fill-opacity="0.42"/><polygon points="60,54 94,54 60,100" fill="#6366f1" fill-opacity="0.4"/>`,
    ),
  },
  {
    id: 'av-glass-frost',
    themeId: 'liquid-glass',
    nameEn: 'Frost Lens',
    nameTr: 'Buzlu Mercek',
    ringColor: '#06b6d4',
    imageUrl: svgDataUri(
      `<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#e0f2fe"/><stop offset="100%" stop-color="#d1fae5"/></linearGradient></defs><rect width="120" height="120" fill="url(#g)"/><circle cx="50" cy="56" r="28" fill="#38bdf8" fill-opacity="0.45" stroke="#fff" stroke-width="2.5"/><circle cx="72" cy="64" r="26" fill="#34d399" fill-opacity="0.45" stroke="#fff" stroke-width="2.5"/>`,
    ),
  },
  {
    id: 'av-glass-pearl',
    themeId: 'liquid-glass',
    nameEn: 'Iridescent Pearl',
    nameTr: 'Sedef İnci',
    ringColor: '#f472b6',
    imageUrl: svgDataUri(
      `<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#fde68a"/><stop offset="50%" stop-color="#fbcfe8"/><stop offset="100%" stop-color="#c7d2fe"/></linearGradient></defs><rect width="120" height="120" fill="url(#g)"/><circle cx="60" cy="60" r="35" fill="#fff" fill-opacity="0.62" stroke="#fff" stroke-width="3"/><circle cx="60" cy="60" r="20" fill="#f472b6" fill-opacity="0.42"/><circle cx="49" cy="48" r="7" fill="#fff" fill-opacity="0.88"/>`,
    ),
  },

  // Zekimo / Osmo (5)
  {
    id: 'av-osmo-coral',
    themeId: 'osmo',
    nameEn: 'Coral Spark',
    nameTr: 'Mercan Kıvılcım',
    ringColor: '#F2552C',
    imageUrl: svgDataUri(
      `<rect width="120" height="120" fill="#FFF3EE"/><rect x="20" y="20" width="80" height="80" rx="22" fill="#F2552C" stroke="#2B2D31" stroke-width="5"/><path d="M60 35 L67 53 L85 60 L67 67 L60 85 L53 67 L35 60 L53 53 Z" fill="#FFF" stroke="#2B2D31" stroke-width="3" stroke-linejoin="round"/>`,
    ),
  },
  {
    id: 'av-osmo-cobalt',
    themeId: 'osmo',
    nameEn: 'Cobalt Star',
    nameTr: 'Kobalt Yıldız',
    ringColor: '#2F9BFF',
    imageUrl: svgDataUri(
      `<rect width="120" height="120" fill="#EFF7FF"/><circle cx="60" cy="60" r="40" fill="#2F9BFF" stroke="#2B2D31" stroke-width="5"/><polygon points="60,30 69,49 90,52 75,66 78,86 60,76 42,86 45,66 30,52 51,49" fill="#FDE047" stroke="#2B2D31" stroke-width="3" stroke-linejoin="round"/>`,
    ),
  },
  {
    id: 'av-osmo-mint',
    themeId: 'osmo',
    nameEn: 'Mint Tile',
    nameTr: 'Nane Karo',
    ringColor: '#22C55E',
    imageUrl: svgDataUri(
      `<rect width="120" height="120" fill="#ECFDF5"/><rect x="22" y="22" width="76" height="76" rx="18" fill="#22C55E" stroke="#2B2D31" stroke-width="5"/><rect x="38" y="38" width="44" height="44" rx="10" fill="#FFFFFF" stroke="#2B2D31" stroke-width="4"/><circle cx="60" cy="60" r="10" fill="#F2552C"/>`,
    ),
  },
  {
    id: 'av-osmo-grape',
    themeId: 'osmo',
    nameEn: 'Grape Crest',
    nameTr: 'Üzüm Arma',
    ringColor: '#8E5CF7',
    imageUrl: svgDataUri(
      `<rect width="120" height="120" fill="#F5F3FF"/><polygon points="60,18 96,38 96,82 60,102 24,82 24,38" fill="#8E5CF7" stroke="#2B2D31" stroke-width="5" stroke-linejoin="round"/><circle cx="60" cy="54" r="14" fill="#FFF" stroke="#2B2D31" stroke-width="4"/><rect x="44" y="72" width="32" height="10" rx="5" fill="#FDE047" stroke="#2B2D31" stroke-width="3"/>`,
    ),
  },
  {
    id: 'av-osmo-citrus',
    themeId: 'osmo',
    nameEn: 'Citrus Badge',
    nameTr: 'Narenciye Rozet',
    ringColor: '#F59E0B',
    imageUrl: svgDataUri(
      `<rect width="120" height="120" fill="#FFFBEB"/><circle cx="60" cy="60" r="40" fill="#F59E0B" stroke="#2B2D31" stroke-width="5"/><circle cx="60" cy="60" r="24" fill="#FEF3C7" stroke="#2B2D31" stroke-width="4"/><path d="M60 36 V84 M36 60 H84" stroke="#F59E0B" stroke-width="4"/>`,
    ),
  },

  // Frutiger Aero / Glossy (4)
  {
    id: 'av-aero-bubble',
    themeId: 'frutiger-aero',
    nameEn: 'Aqua Bubble',
    nameTr: 'Su Baloncuğu',
    ringColor: '#0284c7',
    imageUrl: svgDataUri(
      `<defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#38bdf8"/><stop offset="60%" stop-color="#bae6fd"/><stop offset="100%" stop-color="#86efac"/></linearGradient><radialGradient id="b" cx="35%" cy="28%" r="65%"><stop offset="0%" stop-color="#ffffff" stop-opacity="0.95"/><stop offset="55%" stop-color="#7dd3fc" stop-opacity="0.5"/><stop offset="100%" stop-color="#0284c7" stop-opacity="0.55"/></radialGradient></defs><rect width="120" height="120" fill="url(#g)"/><circle cx="60" cy="60" r="38" fill="url(#b)" stroke="#ffffff" stroke-width="3"/><ellipse cx="46" cy="42" rx="12" ry="6" fill="#ffffff" fill-opacity="0.85" transform="rotate(-28 46 42)"/>`,
    ),
  },
  {
    id: 'av-aero-leaf',
    themeId: 'frutiger-aero',
    nameEn: 'Meadow Leaf',
    nameTr: 'Çayır Yaprağı',
    ringColor: '#16a34a',
    imageUrl: svgDataUri(
      `<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#e0f2fe"/><stop offset="100%" stop-color="#bbf7d0"/></linearGradient><linearGradient id="l" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#4ade80"/><stop offset="100%" stop-color="#15803d"/></linearGradient></defs><rect width="120" height="120" fill="url(#g)"/><path d="M28 88 C28 42, 62 24, 94 26 C92 64, 72 92, 28 88 Z" fill="url(#l)" stroke="#fff" stroke-width="3"/><path d="M32 84 C52 68, 68 50, 86 34" stroke="#dcfce7" stroke-width="3" fill="none" stroke-linecap="round"/><circle cx="72" cy="48" r="6" fill="#ffffff" fill-opacity="0.75"/>`,
    ),
  },
  {
    id: 'av-aero-wave',
    themeId: 'frutiger-aero',
    nameEn: 'Ocean Horizon',
    nameTr: 'Okyanus Ufku',
    ringColor: '#0ea5e9',
    imageUrl: svgDataUri(
      `<defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#0ea5e9"/><stop offset="100%" stop-color="#22d3ee"/></linearGradient></defs><rect width="120" height="120" fill="url(#g)"/><circle cx="84" cy="34" r="16" fill="#fef08a" fill-opacity="0.9"/><path d="M0 72 Q30 52 60 72 T120 72 L120 120 L0 120 Z" fill="#0369a1" fill-opacity="0.65"/><path d="M0 84 Q30 68 60 84 T120 84 L120 120 L0 120 Z" fill="#e0f2fe" fill-opacity="0.65"/>`,
    ),
  },
  {
    id: 'av-aero-orb',
    themeId: 'frutiger-aero',
    nameEn: 'Gel Orb',
    nameTr: 'Jel Küre',
    ringColor: '#10b981',
    imageUrl: svgDataUri(
      `<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#bae6fd"/><stop offset="100%" stop-color="#a7f3d0"/></linearGradient><linearGradient id="o" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#34d399"/><stop offset="100%" stop-color="#0284c7"/></linearGradient></defs><rect width="120" height="120" fill="url(#g)"/><circle cx="60" cy="60" r="37" fill="url(#o)" stroke="#fff" stroke-width="3"/><path d="M32 54 A30 22 0 0 1 88 54" fill="#ffffff" fill-opacity="0.45"/>`,
    ),
  },

  // Retro (5)
  {
    id: 'av-retro-floppy',
    themeId: 'retro',
    nameEn: 'Floppy Disk',
    nameTr: 'Disket',
    ringColor: '#1e3a8a',
    imageUrl: svgDataUri(
      `<rect width="120" height="120" fill="#008080"/><rect x="24" y="22" width="72" height="76" fill="#1e3a8a" stroke="#fff" stroke-width="3"/><rect x="38" y="22" width="38" height="24" fill="#d7d1c3" stroke="#1c1917" stroke-width="2"/><rect x="58" y="26" width="10" height="16" fill="#1c1917"/><rect x="34" y="58" width="52" height="34" fill="#faf7f0" stroke="#1c1917" stroke-width="2"/><rect x="40" y="66" width="40" height="5" fill="#b45309"/><rect x="40" y="76" width="28" height="4" fill="#78716c"/>`,
    ),
  },
  {
    id: 'av-retro-crt',
    themeId: 'retro',
    nameEn: 'CRT Terminal',
    nameTr: 'CRT Monitör',
    ringColor: '#b45309',
    imageUrl: svgDataUri(
      `<rect width="120" height="120" fill="#d7d1c3"/><rect x="20" y="22" width="80" height="62" fill="#ebe6d8" stroke="#1c1917" stroke-width="3"/><rect x="28" y="30" width="64" height="44" fill="#14532d" stroke="#1c1917" stroke-width="2"/><text x="36" y="56" fill="#4ade80" font-family="monospace" font-size="16" font-weight="700">&gt;ZKM_</text><rect x="44" y="84" width="32" height="10" fill="#a8a29e" stroke="#1c1917" stroke-width="2"/><rect x="32" y="94" width="56" height="6" fill="#78716c"/>`,
    ),
  },
  {
    id: 'av-retro-cassette',
    themeId: 'retro',
    nameEn: 'Mixtape 94',
    nameTr: 'Kaset 94',
    ringColor: '#d97706',
    imageUrl: svgDataUri(
      `<rect width="120" height="120" fill="#c7bfb0"/><rect x="16" y="32" width="88" height="56" fill="#292524" stroke="#fff" stroke-width="3"/><rect x="24" y="40" width="72" height="28" fill="#f59e0b"/><circle cx="44" cy="54" r="9" fill="#292524" stroke="#fff" stroke-width="2"/><circle cx="76" cy="54" r="9" fill="#292524" stroke="#fff" stroke-width="2"/><rect x="36" y="74" width="48" height="8" fill="#57534e"/>`,
    ),
  },
  {
    id: 'av-retro-joystick',
    themeId: 'retro',
    nameEn: 'Arcade Stick',
    nameTr: 'Atari Kolu',
    ringColor: '#dc2626',
    imageUrl: svgDataUri(
      `<rect width="120" height="120" fill="#1e3a8a"/><rect x="22" y="68" width="76" height="30" fill="#292524" stroke="#fff" stroke-width="3"/><rect x="55" y="42" width="10" height="28" fill="#d6d3d1"/><circle cx="60" cy="36" r="14" fill="#dc2626" stroke="#fff" stroke-width="2.5"/><circle cx="36" cy="82" r="6" fill="#facc15"/>`,
    ),
  },
  {
    id: 'av-retro-globe',
    themeId: 'retro',
    nameEn: 'Pixel Globe',
    nameTr: 'Piksel Küre',
    ringColor: '#0f766e',
    imageUrl: svgDataUri(
      `<rect width="120" height="120" fill="#1c1917"/><circle cx="60" cy="60" r="38" fill="#0d9488" stroke="#f5efe0" stroke-width="3"/><ellipse cx="60" cy="60" rx="18" ry="38" fill="none" stroke="#f5efe0" stroke-width="2.5"/><line x1="22" y1="60" x2="98" y2="60" stroke="#f5efe0" stroke-width="2.5"/><line x1="28" y1="42" x2="92" y2="42" stroke="#f5efe0" stroke-width="2"/><line x1="28" y1="78" x2="92" y2="78" stroke="#f5efe0" stroke-width="2"/>`,
    ),
  },

  // Chalkboard (5)
  {
    id: 'av-chalk-star',
    themeId: 'chalkboard',
    nameEn: 'Chalk Star',
    nameTr: 'Tebeşir Yıldız',
    ringColor: '#F4D35E',
    imageUrl: svgDataUri(
      `<rect width="120" height="120" fill="#2c4a3a"/><circle cx="60" cy="60" r="44" fill="none" stroke="#efece1" stroke-width="2.5" stroke-dasharray="6 5"/><polygon points="60,26 69,48 92,50 74,65 80,88 60,75 40,88 46,65 28,50 51,48" fill="none" stroke="#F4D35E" stroke-width="4" stroke-linejoin="round"/>`,
    ),
  },
  {
    id: 'av-chalk-plane',
    themeId: 'chalkboard',
    nameEn: 'Paper Plane',
    nameTr: 'Kağıt Uçak',
    ringColor: '#efece1',
    imageUrl: svgDataUri(
      `<rect width="120" height="120" fill="#243d30"/><polygon points="24,62 94,28 74,90 56,68" fill="none" stroke="#efece1" stroke-width="4" stroke-linejoin="round"/><line x1="94" y1="28" x2="56" y2="68" stroke="#F4D35E" stroke-width="3"/><path d="M18 86 Q32 76 44 82" fill="none" stroke="#efece1" stroke-width="2.5" stroke-dasharray="4 4"/>`,
    ),
  },
  {
    id: 'av-chalk-apple',
    themeId: 'chalkboard',
    nameEn: 'Classroom Apple',
    nameTr: 'Sınıf Elması',
    ringColor: '#f87171',
    imageUrl: svgDataUri(
      `<rect width="120" height="120" fill="#2c4a3a"/><path d="M60 40 C42 32 26 48 30 70 C34 90 48 96 60 90 C72 96 86 90 90 70 C94 48 78 32 60 40 Z" fill="none" stroke="#fca5a5" stroke-width="4"/><path d="M60 40 C60 28 68 22 76 22" fill="none" stroke="#F4D35E" stroke-width="3.5" stroke-linecap="round"/><ellipse cx="74" cy="30" rx="8" ry="4" fill="#86efac" transform="rotate(-20 74 30)"/>`,
    ),
  },
  {
    id: 'av-chalk-compass',
    themeId: 'chalkboard',
    nameEn: 'Drafting Compass',
    nameTr: 'Pergel',
    ringColor: '#93c5fd',
    imageUrl: svgDataUri(
      `<rect width="120" height="120" fill="#243d30"/><circle cx="60" cy="64" r="34" fill="none" stroke="#93c5fd" stroke-width="2.5" stroke-dasharray="5 4"/><line x1="60" y1="26" x2="40" y2="90" stroke="#efece1" stroke-width="4" stroke-linecap="round"/><line x1="60" y1="26" x2="80" y2="90" stroke="#efece1" stroke-width="4" stroke-linecap="round"/><circle cx="60" cy="26" r="6" fill="#F4D35E"/>`,
    ),
  },
  {
    id: 'av-chalk-book',
    themeId: 'chalkboard',
    nameEn: 'Open Notebook',
    nameTr: 'Açık Defter',
    ringColor: '#F4D35E',
    imageUrl: svgDataUri(
      `<rect width="120" height="120" fill="#2c4a3a"/><path d="M22 36 Q41 28 60 38 Q79 28 98 36 V86 Q79 78 60 88 Q41 78 22 86 Z" fill="none" stroke="#efece1" stroke-width="3.5" stroke-linejoin="round"/><line x1="60" y1="38" x2="60" y2="88" stroke="#F4D35E" stroke-width="3"/>`,
    ),
  },

  // Christmas (5)
  {
    id: 'av-xmas-wreath',
    themeId: 'christmas',
    nameEn: 'Evergreen Wreath',
    nameTr: 'Çam Çelengi',
    ringColor: '#15803d',
    imageUrl: svgDataUri(
      `<rect width="120" height="120" fill="#0f2e22"/><circle cx="60" cy="60" r="33" fill="none" stroke="#166534" stroke-width="16"/><circle cx="60" cy="60" r="33" fill="none" stroke="#22c55e" stroke-width="6" stroke-dasharray="10 8"/><circle cx="60" cy="27" r="7" fill="#dc2626"/><circle cx="48" cy="31" r="4.5" fill="#facc15"/><circle cx="72" cy="31" r="4.5" fill="#facc15"/><circle cx="88" cy="62" r="4.5" fill="#dc2626"/><circle cx="32" cy="62" r="4.5" fill="#dc2626"/><circle cx="60" cy="93" r="4.5" fill="#facc15"/>`,
    ),
  },
  {
    id: 'av-xmas-ornament',
    themeId: 'christmas',
    nameEn: 'Cranberry Bauble',
    nameTr: 'Kızılcık Süs',
    ringColor: '#b91c1c',
    imageUrl: svgDataUri(
      `<defs><radialGradient id="b" cx="35%" cy="32%" r="70%"><stop offset="0%" stop-color="#f87171"/><stop offset="55%" stop-color="#b91c1c"/><stop offset="100%" stop-color="#7f1d1d"/></radialGradient></defs><rect width="120" height="120" fill="#133a2b"/><rect x="52" y="20" width="16" height="12" rx="3" fill="#eab308"/><circle cx="60" cy="66" r="34" fill="url(#b)" stroke="#fef08a" stroke-width="2.5"/><path d="M30 66 Q60 80 90 66" fill="none" stroke="#fef08a" stroke-width="3"/><ellipse cx="47" cy="52" rx="9" ry="5" fill="#fff" fill-opacity="0.45" transform="rotate(-28 47 52)"/>`,
    ),
  },
  {
    id: 'av-xmas-snowglobe',
    themeId: 'christmas',
    nameEn: 'Winter Snowglobe',
    nameTr: 'Kar Küresi',
    ringColor: '#38bdf8',
    imageUrl: svgDataUri(
      `<rect width="120" height="120" fill="#0d261d"/><circle cx="60" cy="54" r="34" fill="#1e3a5f" stroke="#e2e8f0" stroke-width="3"/><polygon points="60,32 45,66 75,66" fill="#15803d"/><polygon points="60,44 42,72 78,72" fill="#16a34a"/><circle cx="42" cy="40" r="2.5" fill="#fff"/><circle cx="76" cy="44" r="2" fill="#fff"/><circle cx="50" cy="52" r="2" fill="#fff"/><rect x="36" y="84" width="48" height="14" rx="4" fill="#991b1b" stroke="#facc15" stroke-width="2"/>`,
    ),
  },
  {
    id: 'av-xmas-lantern',
    themeId: 'christmas',
    nameEn: 'Warm Lantern',
    nameTr: 'Kış Feneri',
    ringColor: '#f59e0b',
    imageUrl: svgDataUri(
      `<rect width="120" height="120" fill="#0f2e22"/><circle cx="60" cy="62" r="34" fill="#f59e0b" fill-opacity="0.22"/><rect x="42" y="34" width="36" height="52" rx="6" fill="#fef3c7" stroke="#92400e" stroke-width="4"/><rect x="38" y="26" width="44" height="10" rx="3" fill="#7f1d1d"/><rect x="38" y="84" width="44" height="10" rx="3" fill="#7f1d1d"/><path d="M60 48 C65 56 66 64 60 70 C54 64 55 56 60 48 Z" fill="#f59e0b"/>`,
    ),
  },
  {
    id: 'av-xmas-star',
    themeId: 'christmas',
    nameEn: 'North Star',
    nameTr: 'Kuzey Yıldızı',
    ringColor: '#eab308',
    imageUrl: svgDataUri(
      `<rect width="120" height="120" fill="#0c241b"/><path d="M60 16 L68 50 L102 60 L68 70 L60 104 L52 70 L18 60 L52 50 Z" fill="#facc15" stroke="#fef9c3" stroke-width="2"/><circle cx="60" cy="60" r="8" fill="#ffffff"/><circle cx="30" cy="30" r="2.5" fill="#fff"/><circle cx="90" cy="34" r="2" fill="#fff"/><circle cx="88" cy="88" r="2.5" fill="#fff"/>`,
    ),
  },

  // Risograph / Zine Print (4)
  {
    id: 'av-riso-moon',
    themeId: 'risograph',
    nameEn: 'Halftone Moon',
    nameTr: 'Tramlı Ay',
    ringColor: '#FF48B0',
    imageUrl: svgDataUri(
      `<rect width="120" height="120" fill="#f6efe3"/><circle cx="64" cy="64" r="32" fill="#FF48B0" fill-opacity="0.72"/><circle cx="56" cy="56" r="32" fill="none" stroke="#0078bf" stroke-width="4"/><circle cx="72" cy="48" r="14" fill="#f6efe3"/>`,
    ),
  },
  {
    id: 'av-riso-bolt',
    themeId: 'risograph',
    nameEn: 'Zine Bolt',
    nameTr: 'Fanzin Şimşek',
    ringColor: '#0078bf',
    imageUrl: svgDataUri(
      `<rect width="120" height="120" fill="#f6efe3"/><polygon points="68,20 34,64 58,64 50,100 88,54 64,54" fill="#FF48B0" transform="translate(5 5)"/><polygon points="68,20 34,64 58,64 50,100 88,54 64,54" fill="#0078bf"/>`,
    ),
  },
  {
    id: 'av-riso-stamp',
    themeId: 'risograph',
    nameEn: 'Ink Stamp',
    nameTr: 'Mürekkep Mühür',
    ringColor: '#FF48B0',
    imageUrl: svgDataUri(
      `<rect width="120" height="120" fill="#faf7f0"/><rect x="24" y="24" width="72" height="72" fill="#0078bf" fill-opacity="0.18" stroke="#0078bf" stroke-width="4"/><rect x="30" y="30" width="60" height="60" fill="none" stroke="#FF48B0" stroke-width="3" stroke-dasharray="6 4"/><circle cx="60" cy="60" r="16" fill="#FF48B0"/>`,
    ),
  },
  {
    id: 'av-riso-wave',
    themeId: 'risograph',
    nameEn: 'Duotone Wave',
    nameTr: 'İki Renkli Dalga',
    ringColor: '#0078bf',
    imageUrl: svgDataUri(
      `<rect width="120" height="120" fill="#f6efe3"/><path d="M12 52 Q36 28 60 52 T108 52" fill="none" stroke="#FF48B0" stroke-width="10" stroke-linecap="round"/><path d="M12 72 Q36 48 60 72 T108 72" fill="none" stroke="#0078bf" stroke-width="10" stroke-linecap="round"/>`,
    ),
  },

  // Neon (4)
  {
    id: 'av-neon-sun',
    themeId: 'neon',
    nameEn: 'Synth Sun',
    nameTr: 'Synth Güneşi',
    ringColor: '#ec4899',
    imageUrl: svgDataUri(
      `<defs><linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#fde047"/><stop offset="50%" stop-color="#ec4899"/><stop offset="100%" stop-color="#7c3aed"/></linearGradient></defs><rect width="120" height="120" fill="#070a1a"/><circle cx="60" cy="58" r="34" fill="url(#s)"/><rect x="20" y="64" width="80" height="4" fill="#070a1a"/><rect x="20" y="73" width="80" height="5" fill="#070a1a"/><rect x="20" y="83" width="80" height="6" fill="#070a1a"/>`,
    ),
  },
  {
    id: 'av-neon-prism',
    themeId: 'neon',
    nameEn: 'Laser Prism',
    nameTr: 'Lazer Prizma',
    ringColor: '#06b6d4',
    imageUrl: svgDataUri(
      `<rect width="120" height="120" fill="#050816"/><polygon points="60,22 96,88 24,88" fill="none" stroke="#06b6d4" stroke-width="4"/><polygon points="60,36 84,80 36,80" fill="#7c3aed" fill-opacity="0.45" stroke="#ec4899" stroke-width="2.5"/>`,
    ),
  },
  {
    id: 'av-neon-ring',
    themeId: 'neon',
    nameEn: 'Plasma Ring',
    nameTr: 'Plazma Halka',
    ringColor: '#7c3aed',
    imageUrl: svgDataUri(
      `<rect width="120" height="120" fill="#070a1a"/><circle cx="60" cy="60" r="34" fill="none" stroke="#7c3aed" stroke-width="8"/><circle cx="60" cy="60" r="22" fill="none" stroke="#22d3ee" stroke-width="3"/><circle cx="60" cy="60" r="8" fill="#f472b6"/>`,
    ),
  },
  {
    id: 'av-neon-visor',
    themeId: 'neon',
    nameEn: 'Cyber Visor',
    nameTr: 'Siber Vizör',
    ringColor: '#22d3ee',
    imageUrl: svgDataUri(
      `<rect width="120" height="120" fill="#050816"/><rect x="20" y="42" width="80" height="36" rx="18" fill="#0e7490" fill-opacity="0.55" stroke="#22d3ee" stroke-width="3.5"/><line x1="34" y1="60" x2="86" y2="60" stroke="#f472b6" stroke-width="4" stroke-linecap="round"/><circle cx="42" cy="60" r="4" fill="#fff"/><circle cx="78" cy="60" r="4" fill="#fff"/>`,
    ),
  },
];

// ---------------------------------------------------------------------------
// 24 Theme-Specific Wallpapers (3 per theme: Base + 2 Reward Road unlocks)
// ---------------------------------------------------------------------------

export const THEME_WALLPAPER_CATALOG: ThemeWallpaperItem[] = [
  // Liquid Glass
  {
    id: 'wp-glass-01',
    themeId: 'liquid-glass',
    nameEn: 'Glass Signature',
    nameTr: 'Cam İmzası',
    descriptionEn: 'Soft pastel glass refraction backdrop.',
    descriptionTr: 'Yumuşak pastel cam kırılımı arka planı.',
    isThemeBase: true,
    lightCss: 'linear-gradient(140deg, #dfe9ff 0%, #f6e8ff 45%, #e2fbf2 100%)',
    darkCss: 'linear-gradient(140deg, #0b1030 0%, #1a0f2e 50%, #06201d 100%)',
  },
  {
    id: 'wp-glass-02',
    themeId: 'liquid-glass',
    nameEn: 'Lavender Prism',
    nameTr: 'Lavanta Prizma',
    descriptionEn: 'Dreamy lilac, rose quartz, and ice blue refraction.',
    descriptionTr: 'Lila, gül kuvarsı ve buz mavisi ışık geçişi.',
    lightCss:
      'radial-gradient(circle at 18% 22%, rgba(192,132,252,0.48), transparent 52%), radial-gradient(circle at 82% 76%, rgba(244,114,182,0.38), transparent 52%), linear-gradient(145deg, #f3e8ff 0%, #eef2ff 52%, #e0f2fe 100%)',
    darkCss:
      'radial-gradient(circle at 20% 24%, rgba(168,85,247,0.34), transparent 54%), radial-gradient(circle at 80% 78%, rgba(236,72,153,0.28), transparent 54%), linear-gradient(145deg, #130b24 0%, #1e1338 55%, #0f172a 100%)',
  },
  {
    id: 'wp-glass-03',
    themeId: 'liquid-glass',
    nameEn: 'Emerald Caustics',
    nameTr: 'Zümrüt Yansımalar',
    descriptionEn: 'Luminous jade and aquamarine glass waves.',
    descriptionTr: 'Işıltılı yeşim ve akuamarin cam dalgaları.',
    lightCss:
      'radial-gradient(circle at 25% 20%, rgba(16,185,129,0.42), transparent 52%), radial-gradient(circle at 78% 72%, rgba(6,182,212,0.42), transparent 52%), linear-gradient(135deg, #ecfdf5 0%, #cffafe 55%, #e0f2fe 100%)',
    darkCss:
      'radial-gradient(circle at 25% 20%, rgba(16,185,129,0.3), transparent 54%), radial-gradient(circle at 78% 72%, rgba(6,182,212,0.3), transparent 54%), linear-gradient(135deg, #022c22 0%, #083344 55%, #0f172a 100%)',
  },

  // Zekimo / Osmo
  {
    id: 'wp-osmo-01',
    themeId: 'osmo',
    nameEn: 'Zekimo Clean',
    nameTr: 'Zekimo Sade',
    descriptionEn: 'Crisp studio canvas built for focus.',
    descriptionTr: 'Odaklanma için ferah stüdyo tuvali.',
    isThemeBase: true,
    lightCss: 'linear-gradient(180deg, #ffffff 0%, #f8fafc 100%)',
    darkCss: 'linear-gradient(180deg, #1e1f22 0%, #17181b 100%)',
  },
  {
    id: 'wp-osmo-02',
    themeId: 'osmo',
    nameEn: 'Coral Studio Dots',
    nameTr: 'Mercan Noktalar',
    descriptionEn: 'Playful geometric dot grid on warm paper.',
    descriptionTr: 'Sıcak zemin üstünde neşeli geometrik nokta dokusu.',
    lightCss:
      'radial-gradient(rgba(242,85,44,0.16) 1.5px, transparent 1.5px) 0 0 / 22px 22px, linear-gradient(160deg, #fff7f4 0%, #fffbf5 100%)',
    darkCss:
      'radial-gradient(rgba(242,85,44,0.2) 1.5px, transparent 1.5px) 0 0 / 22px 22px, linear-gradient(160deg, #211c1c 0%, #18181b 100%)',
  },
  {
    id: 'wp-osmo-03',
    themeId: 'osmo',
    nameEn: 'Citrus Horizon',
    nameTr: 'Narenciye Ufku',
    descriptionEn: 'Warm apricot and sky gradient wash.',
    descriptionTr: 'Sıcak kayısı ve açık gökyüzü geçişi.',
    lightCss:
      'radial-gradient(circle at 15% 15%, rgba(251,191,36,0.28), transparent 48%), radial-gradient(circle at 85% 85%, rgba(242,85,44,0.22), transparent 50%), linear-gradient(145deg, #fffbeb 0%, #fff5f2 100%)',
    darkCss:
      'radial-gradient(circle at 15% 15%, rgba(245,158,11,0.2), transparent 50%), radial-gradient(circle at 85% 85%, rgba(242,85,44,0.2), transparent 50%), linear-gradient(145deg, #1c1917 0%, #1f1715 100%)',
  },

  // Frutiger Aero / Glossy
  {
    id: 'wp-aero-01',
    themeId: 'frutiger-aero',
    nameEn: 'Sky & Water',
    nameTr: 'Gök ve Su',
    descriptionEn: 'Signature glossy cyan sky and sunlit meadow.',
    descriptionTr: 'İmza parlak gökyüzü ve güneşli çayır atmosferi.',
    isThemeBase: true,
    lightCss: 'linear-gradient(175deg, #38bdf8 0%, #bae6fd 38%, #e0f2fe 65%, #a7f3d0 100%)',
    darkCss: 'linear-gradient(175deg, #082f49 0%, #0c4a6e 48%, #064e3b 100%)',
  },
  {
    id: 'wp-aero-02',
    themeId: 'frutiger-aero',
    nameEn: 'Sunlit Lagoon',
    nameTr: 'Güneşli Lagün',
    descriptionEn: 'Crystal turquoise water shimmer with golden sun flare.',
    descriptionTr: 'Altın güneş ışıklı turkuaz lagün parıltısı.',
    lightCss:
      'radial-gradient(circle at 82% 16%, rgba(254,240,138,0.85) 0%, transparent 38%), radial-gradient(circle at 20% 80%, rgba(45,212,191,0.5) 0%, transparent 55%), linear-gradient(170deg, #0ea5e9 0%, #7dd3fc 48%, #99f6e4 100%)',
    darkCss:
      'radial-gradient(circle at 82% 16%, rgba(250,204,21,0.26) 0%, transparent 40%), linear-gradient(170deg, #082f49 0%, #115e59 55%, #042f2e 100%)',
  },
  {
    id: 'wp-aero-03',
    themeId: 'frutiger-aero',
    nameEn: 'Meadow Dew',
    nameTr: 'Çayır Çiği',
    descriptionEn: 'Fresh spring lime and clear morning sky.',
    descriptionTr: 'Taze bahar yeşili ve berrak sabah gökyüzü.',
    lightCss:
      'radial-gradient(circle at 24% 22%, rgba(255,255,255,0.75), transparent 44%), linear-gradient(165deg, #60a5fa 0%, #bae6fd 45%, #86efac 82%, #4ade80 100%)',
    darkCss:
      'radial-gradient(circle at 24% 22%, rgba(56,189,248,0.24), transparent 48%), linear-gradient(165deg, #0f2942 0%, #0d3b3e 55%, #064e3b 100%)',
  },

  // Retro
  {
    id: 'wp-retro-01',
    themeId: 'retro',
    nameEn: 'Classic Desktop 95',
    nameTr: 'Klasik Masaüstü 95',
    descriptionEn: 'Authentic 1990s teal workstation desktop.',
    descriptionTr: 'Özgün 90’lar petrol yeşili masaüstü.',
    isThemeBase: true,
    lightCss: 'linear-gradient(180deg, #008080 0%, #006b6b 100%)',
    darkCss: 'linear-gradient(180deg, #1c1917 0%, #0f172a 100%)',
  },
  {
    id: 'wp-retro-02',
    themeId: 'retro',
    nameEn: 'CRT Sunset Grid',
    nameTr: 'CRT Gün Batımı Izgarası',
    descriptionEn: 'Warm amber scanlines over vintage workstation navy.',
    descriptionTr: 'Klasik lacivert üstünde sıcak kehribar tarama çizgileri.',
    lightCss:
      'repeating-linear-gradient(0deg, rgba(255,255,255,0.06) 0 1px, transparent 1px 4px), linear-gradient(160deg, #1e3a8a 0%, #312e81 55%, #92400e 100%)',
    darkCss:
      'repeating-linear-gradient(0deg, rgba(255,255,255,0.05) 0 1px, transparent 1px 4px), linear-gradient(160deg, #0f172a 0%, #1e1b4b 55%, #451a03 100%)',
  },
  {
    id: 'wp-retro-03',
    themeId: 'retro',
    nameEn: 'Amber Terminal',
    nameTr: 'Kehribar Terminal',
    descriptionEn: 'Warm monochrome phosphor monitor texture.',
    descriptionTr: 'Sıcak monokrom fosfor ekran dokusu.',
    lightCss:
      'repeating-linear-gradient(0deg, rgba(180,83,9,0.08) 0 2px, transparent 2px 6px), linear-gradient(160deg, #e7e1d3 0%, #d6cbb8 100%)',
    darkCss:
      'repeating-linear-gradient(0deg, rgba(245,158,11,0.08) 0 2px, transparent 2px 6px), linear-gradient(160deg, #1c1610 0%, #120e0a 100%)',
  },

  // Chalkboard
  {
    id: 'wp-chalk-01',
    themeId: 'chalkboard',
    nameEn: 'Forest Green Board',
    nameTr: 'Yeşil Okul Tahtası',
    descriptionEn: 'Classic classroom slate with dusty chalk haze.',
    descriptionTr: 'Tebeşir tozlu klasik yeşil sınıf tahtası.',
    isThemeBase: true,
    lightCss: 'radial-gradient(circle at 50% 35%, #345744 0%, #243d30 100%)',
    darkCss: 'radial-gradient(circle at 50% 35%, #345744 0%, #243d30 100%)',
  },
  {
    id: 'wp-chalk-02',
    themeId: 'chalkboard',
    nameEn: 'Midnight Slate',
    nameTr: 'Gece Arduvazı',
    descriptionEn: 'Deep charcoal lecture hall slate.',
    descriptionTr: 'Koyu kömür amfi karatahtası.',
    lightCss: 'radial-gradient(circle at 45% 30%, #334155 0%, #1e293b 58%, #0f172a 100%)',
    darkCss: 'radial-gradient(circle at 45% 30%, #334155 0%, #1e293b 58%, #0f172a 100%)',
  },
  {
    id: 'wp-chalk-03',
    themeId: 'chalkboard',
    nameEn: 'Graph Paper Slate',
    nameTr: 'Kareli Tahta',
    descriptionEn: 'Fine chalk coordinate lines for structured study.',
    descriptionTr: 'Düzenli çalışma için ince tebeşir kareleri.',
    lightCss:
      'linear-gradient(rgba(239,236,225,0.08) 1px, transparent 1px) 0 0 / 32px 32px, linear-gradient(90deg, rgba(239,236,225,0.08) 1px, transparent 1px) 0 0 / 32px 32px, #233c2f',
    darkCss:
      'linear-gradient(rgba(239,236,225,0.08) 1px, transparent 1px) 0 0 / 32px 32px, linear-gradient(90deg, rgba(239,236,225,0.08) 1px, transparent 1px) 0 0 / 32px 32px, #233c2f',
  },

  // Christmas
  {
    id: 'wp-xmas-01',
    themeId: 'christmas',
    nameEn: 'Evergreen Snowfall',
    nameTr: 'Çam Ormanı & Kar',
    descriptionEn: 'Deep pine forest twilight with soft golden hearth glow.',
    descriptionTr: 'Altın ışık parıltılı koyu çam ormanı alacakaranlığı.',
    isThemeBase: true,
    lightCss:
      'radial-gradient(circle at 20% 15%, rgba(254,243,199,0.55), transparent 46%), radial-gradient(circle at 85% 82%, rgba(185,28,28,0.22), transparent 50%), linear-gradient(165deg, #0f3829 0%, #154d38 48%, #0b261c 100%)',
    darkCss:
      'radial-gradient(circle at 20% 15%, rgba(251,191,36,0.2), transparent 46%), radial-gradient(circle at 85% 82%, rgba(185,28,28,0.26), transparent 52%), linear-gradient(165deg, #071e16 0%, #0d3023 52%, #05140e 100%)',
  },
  {
    id: 'wp-xmas-02',
    themeId: 'christmas',
    nameEn: 'Moonlit Pine Sky',
    nameTr: 'Ay Işığında Çamlar',
    descriptionEn: 'Crisp winter indigo melting into frosted evergreen.',
    descriptionTr: 'Buzlu çam yeşiline karışan berrak kış gecesi mavisi.',
    lightCss:
      'radial-gradient(circle at 75% 18%, rgba(226,232,240,0.45), transparent 42%), linear-gradient(170deg, #102a43 0%, #134433 60%, #0a241b 100%)',
    darkCss:
      'radial-gradient(circle at 75% 18%, rgba(226,232,240,0.25), transparent 44%), linear-gradient(170deg, #091929 0%, #0c2d22 60%, #05150f 100%)',
  },
  {
    id: 'wp-xmas-03',
    themeId: 'christmas',
    nameEn: 'Cranberry Hearth',
    nameTr: 'Kızılcık Şömine',
    descriptionEn: 'Warm festive burgundy, pine shadow, and candlelight amber.',
    descriptionTr: 'Sıcak bordo, çam gölgesi ve mum ışığı kehribarı.',
    lightCss:
      'radial-gradient(circle at 24% 24%, rgba(251,191,36,0.34), transparent 48%), radial-gradient(circle at 80% 78%, rgba(185,28,28,0.42), transparent 52%), linear-gradient(150deg, #3b1014 0%, #19382a 55%, #0e241b 100%)',
    darkCss:
      'radial-gradient(circle at 24% 24%, rgba(245,158,11,0.24), transparent 48%), radial-gradient(circle at 80% 78%, rgba(153,27,27,0.38), transparent 52%), linear-gradient(150deg, #2a0a0d 0%, #0f291e 58%, #071610 100%)',
  },

  // Risograph
  {
    id: 'wp-riso-01',
    themeId: 'risograph',
    nameEn: 'Rough Newsprint',
    nameTr: 'Fanzin Kağıdı',
    descriptionEn: 'Warm textured print stock with off-register ink.',
    descriptionTr: 'Hafif kaymış pembe-mavi mürekkepli pürüzlü baskı kağıdı.',
    isThemeBase: true,
    lightCss: 'linear-gradient(145deg, #f6efe3 0%, #eee4d2 100%)',
    darkCss: 'linear-gradient(145deg, #1a181c 0%, #141216 100%)',
  },
  {
    id: 'wp-riso-02',
    themeId: 'risograph',
    nameEn: 'Cobalt Duotone',
    nameTr: 'Kobalt Çift Ton',
    descriptionEn: 'Bold screenprint blue wash with halftone edge.',
    descriptionTr: 'Tram dokulu canlı kobalt mavi serigrafi baskı.',
    lightCss:
      'radial-gradient(rgba(0,120,191,0.16) 1.5px, transparent 1.5px) 0 0 / 10px 10px, linear-gradient(150deg, #eef6fc 0%, #f6efe3 100%)',
    darkCss:
      'radial-gradient(rgba(0,120,191,0.24) 1.5px, transparent 1.5px) 0 0 / 10px 10px, linear-gradient(150deg, #0d1c2b 0%, #18161a 100%)',
  },
  {
    id: 'wp-riso-03',
    themeId: 'risograph',
    nameEn: 'Fluorescent Rose Press',
    nameTr: 'Floresan Pembe Baskı',
    descriptionEn: 'Vibrant zine pink overlay on cream stock.',
    descriptionTr: 'Krem kağıt üstünde canlı fanzin pembe baskı.',
    lightCss:
      'radial-gradient(rgba(255,72,176,0.18) 1.4px, transparent 1.4px) 0 0 / 9px 9px, linear-gradient(140deg, #fdf2f8 0%, #f6efe3 100%)',
    darkCss:
      'radial-gradient(rgba(255,72,176,0.22) 1.4px, transparent 1.4px) 0 0 / 9px 9px, linear-gradient(140deg, #271022 0%, #18161a 100%)',
  },

  // Neon
  {
    id: 'wp-neon-01',
    themeId: 'neon',
    nameEn: 'Synthwave Horizon',
    nameTr: 'Synthwave Ufku',
    descriptionEn: 'Electric grid twilight with cyber violet aura.',
    descriptionTr: 'Siber mor parıltılı elektrik ızgara gecesi.',
    isThemeBase: true,
    lightCss: 'linear-gradient(160deg, #070a1a 0%, #121036 58%, #091326 100%)',
    darkCss: 'linear-gradient(160deg, #070a1a 0%, #121036 58%, #091326 100%)',
  },
  {
    id: 'wp-neon-02',
    themeId: 'neon',
    nameEn: 'Cyber Pulse Matrix',
    nameTr: 'Siber Nabız Matrisi',
    descriptionEn: 'Cyan circuit mesh with deep indigo horizon.',
    descriptionTr: 'Derin çivit ufku üzerinde camgöbeği devre ağı.',
    lightCss:
      'linear-gradient(rgba(6,182,212,0.12) 1px, transparent 1px) 0 0 / 28px 28px, linear-gradient(90deg, rgba(6,182,212,0.12) 1px, transparent 1px) 0 0 / 28px 28px, radial-gradient(circle at 80% 20%, rgba(219,39,119,0.28), transparent 52%), #050816',
    darkCss:
      'linear-gradient(rgba(6,182,212,0.12) 1px, transparent 1px) 0 0 / 28px 28px, linear-gradient(90deg, rgba(6,182,212,0.12) 1px, transparent 1px) 0 0 / 28px 28px, radial-gradient(circle at 80% 20%, rgba(219,39,119,0.28), transparent 52%), #050816',
  },
  {
    id: 'wp-neon-03',
    themeId: 'neon',
    nameEn: 'Plasma Aurora',
    nameTr: 'Plazma Aurora',
    descriptionEn: 'High-contrast ultraviolet and electric teal beams.',
    descriptionTr: 'Yüksek kontrastlı ultraviyole ve elektrik turkuaz ışınları.',
    lightCss:
      'radial-gradient(circle at 18% 25%, rgba(124,58,237,0.45), transparent 50%), radial-gradient(circle at 82% 75%, rgba(6,182,212,0.38), transparent 50%), linear-gradient(145deg, #040712 0%, #0f0a2a 100%)',
    darkCss:
      'radial-gradient(circle at 18% 25%, rgba(124,58,237,0.45), transparent 50%), radial-gradient(circle at 82% 75%, rgba(6,182,212,0.38), transparent 50%), linear-gradient(145deg, #040712 0%, #0f0a2a 100%)',
  },
];

export const SELECTED_AVATAR_KEY = 'osmo_selected_avatar_v1';

export function getAvatarById(id: string | null | undefined): StaticAvatarItem | null {
  if (!id) return null;
  return AVATAR_CATALOG.find((a) => a.id === id) ?? null;
}

export function getAvatarsForTheme(themeId: VisualThemeId): StaticAvatarItem[] {
  return AVATAR_CATALOG.filter((a) => a.themeId === themeId);
}

export function getWallpaperById(id: string | null | undefined): ThemeWallpaperItem | null {
  if (!id) return null;
  return THEME_WALLPAPER_CATALOG.find((w) => w.id === id) ?? null;
}

export function getWallpapersForTheme(themeId: VisualThemeId): ThemeWallpaperItem[] {
  return THEME_WALLPAPER_CATALOG.filter((w) => w.themeId === themeId);
}

export function loadSelectedAvatarId(userId: string): string | null {
  if (typeof localStorage === 'undefined') return null;
  try {
    const raw = localStorage.getItem(SELECTED_AVATAR_KEY);
    if (!raw) return null;
    const map = JSON.parse(raw) as Record<string, unknown>;
    const val = map[userId];
    return typeof val === 'string' && getAvatarById(val) ? val : null;
  } catch {
    return null;
  }
}

export function saveSelectedAvatarId(userId: string, avatarId: string | null): void {
  if (typeof localStorage === 'undefined') return;
  try {
    const raw = localStorage.getItem(SELECTED_AVATAR_KEY);
    const map = raw ? (JSON.parse(raw) as Record<string, string | null>) : {};
    map[userId] = avatarId;
    localStorage.setItem(SELECTED_AVATAR_KEY, JSON.stringify(map));
  } catch {
    // storage unavailable
  }
}
