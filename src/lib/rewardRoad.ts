import type { VisualThemeId } from './customization';
import { ensureMonotonicXp, isThemeUnlocked, THEME_UNLOCK_REQUIREMENTS } from './themeStore';
import { isWidgetUnlocked, type DashboardWidgetId } from './widgetStore';
import { AVATAR_CATALOG, THEME_WALLPAPER_CATALOG } from './cosmetics';

export type RewardCategory = 'theme' | 'wallpaper' | 'avatar-pack' | 'widget';

export interface RewardMilestone {
  id: string;
  xpRequired: number;
  category: RewardCategory;
  /** Parent theme for theme, wallpaper, and avatar-pack milestones (undefined for universal widgets). */
  themeId?: VisualThemeId;
  wallpaperId?: string;
  avatarIds?: string[];
  widgetId?: DashboardWidgetId;
  titleEn: string;
  titleTr: string;
  subtitleEn: string;
  subtitleTr: string;
  /** Starter rewards unlocked at 0 XP. */
  isDefault?: boolean;
}

export interface RewardHistoryEntry {
  milestoneId: string;
  unlockedAt: string;
}

export interface NextRewardMilestoneInfo {
  milestone: RewardMilestone;
  xpRemaining: number;
  progressPct: number;
  prevThreshold: number;
}

export interface RewardRoadSyncResult {
  unlockedMilestoneIds: string[];
  unlockedAvatarIds: string[];
  unlockedWallpaperIds: string[];
  claimedMilestoneIds: string[];
  pendingNotificationIds: string[];
  newlyUnlocked: RewardMilestone[];
  history: RewardHistoryEntry[];
}

export const CLAIMED_REWARDS_KEY = 'osmo_claimed_rewards_v1';
export const PENDING_REWARDS_KEY = 'osmo_pending_reward_notifs_v1';
export const RECORDED_UNLOCKS_KEY = 'osmo_recorded_reward_unlocks_v1';
export const REWARD_HISTORY_KEY = 'osmo_reward_history_v1';
export const MANUAL_UNLOCKS_KEY = 'osmo_manual_reward_unlocks_v1';
export const REWARD_ROAD_POS_KEY = 'osmo_reward_road_pos_v1';

export interface RewardRoadPosition {
  scrollLeft: number;
  milestoneId: string | null;
  updatedAt: number;
}

export function loadRewardRoadPosition(userId: string): RewardRoadPosition | null {
  if (typeof localStorage === 'undefined') return null;
  try {
    const raw = localStorage.getItem(REWARD_ROAD_POS_KEY);
    if (!raw) return null;
    const map = JSON.parse(raw) as Record<string, unknown>;
    const entry = map[userId] as Partial<RewardRoadPosition> | undefined;
    if (!entry || typeof entry.scrollLeft !== 'number' || !Number.isFinite(entry.scrollLeft)) {
      return null;
    }
    return {
      scrollLeft: Math.max(0, entry.scrollLeft),
      milestoneId: typeof entry.milestoneId === 'string' ? entry.milestoneId : null,
      updatedAt: typeof entry.updatedAt === 'number' ? entry.updatedAt : Date.now(),
    };
  } catch {
    return null;
  }
}

export function saveRewardRoadPosition(
  userId: string,
  pos: { scrollLeft: number; milestoneId: string | null },
): void {
  if (typeof localStorage === 'undefined') return;
  try {
    const raw = localStorage.getItem(REWARD_ROAD_POS_KEY);
    const map = raw ? (JSON.parse(raw) as Record<string, RewardRoadPosition>) : {};
    map[userId] = {
      scrollLeft: Math.max(0, Math.round(pos.scrollLeft)),
      milestoneId: pos.milestoneId,
      updatedAt: Date.now(),
    };
    localStorage.setItem(REWARD_ROAD_POS_KEY, JSON.stringify(map));
  } catch {
    // storage unavailable
  }
}

/**
 * Cumulative XP Reward Road.
 *
 * Rules strictly enforced here:
 * 1. XP is NEVER spent — reaching a milestone permanently grants ownership.
 * 2. Theme-first progression: every theme-specific wallpaper and avatar pack
 *    sits strictly AFTER its parent theme unlocks.
 * 3. Widgets are universal across every theme — never duplicated per theme.
 */
export const REWARD_ROAD_MILESTONES: RewardMilestone[] = [
  // Starter (0 XP)
  {
    id: 'rw-theme-liquid-glass',
    xpRequired: 0,
    category: 'theme',
    themeId: 'liquid-glass',
    titleEn: 'Glass Theme',
    titleTr: 'Cam Teması',
    subtitleEn: 'Starter translucent prism surfaces',
    subtitleTr: 'Başlangıç saydam prizma yüzeyleri',
    isDefault: true,
  },
  {
    id: 'rw-theme-osmo',
    xpRequired: 0,
    category: 'theme',
    themeId: 'osmo',
    titleEn: 'Zekimo Classic Theme',
    titleTr: 'Zekimo Klasik Teması',
    subtitleEn: 'Starter bold chunky surfaces',
    subtitleTr: 'Başlangıç kalın ve enerjik arayüz',
    isDefault: true,
  },
  {
    id: 'rw-avatars-starter',
    xpRequired: 0,
    category: 'avatar-pack',
    themeId: 'liquid-glass',
    avatarIds: ['av-glass-prism', 'av-glass-aurora', 'av-osmo-coral', 'av-osmo-cobalt'],
    titleEn: 'Starter Avatars',
    titleTr: 'Başlangıç Avatarları',
    subtitleEn: '4 static Glass & Zekimo portraits',
    subtitleTr: '4 sabit Cam ve Zekimo avatarı',
    isDefault: true,
  },

  // Glass & Zekimo early progression
  {
    id: 'rw-wp-glass-02',
    xpRequired: 60,
    category: 'wallpaper',
    themeId: 'liquid-glass',
    wallpaperId: 'wp-glass-02',
    titleEn: 'Lavender Prism Wallpaper',
    titleTr: 'Lavanta Prizma Duvar Kağıdı',
    subtitleEn: 'Glass collection · Dreamy lilac & quartz light',
    subtitleTr: 'Cam koleksiyonu · Lila ve kuvars ışık geçişi',
  },
  {
    id: 'rw-avatars-glass-pack',
    xpRequired: 110,
    category: 'avatar-pack',
    themeId: 'liquid-glass',
    avatarIds: ['av-glass-facet', 'av-glass-frost', 'av-glass-pearl'],
    titleEn: 'Glass Avatar Trio',
    titleTr: 'Cam Avatar Üçlüsü',
    subtitleEn: 'Crystal Facet, Frost Lens & Iridescent Pearl',
    subtitleTr: 'Kristal Yüzey, Buzlu Mercek ve Sedef İnci',
  },

  // Chapter 2 — Glossy (Frutiger Aero) Theme (150 XP)
  {
    id: 'rw-theme-frutiger-aero',
    xpRequired: THEME_UNLOCK_REQUIREMENTS['frutiger-aero'],
    category: 'theme',
    themeId: 'frutiger-aero',
    titleEn: 'Glossy Theme',
    titleTr: 'Parlak Tema',
    subtitleEn: 'Sky, water bubbles & early-2000s aqua gel',
    subtitleTr: 'Gök, su baloncukları ve 2000’ler aqua jel',
  },
  {
    id: 'rw-wp-aero-02',
    xpRequired: 220,
    category: 'wallpaper',
    themeId: 'frutiger-aero',
    wallpaperId: 'wp-aero-02',
    titleEn: 'Sunlit Lagoon Wallpaper',
    titleTr: 'Güneşli Lagün Duvar Kağıdı',
    subtitleEn: 'Glossy collection · Turquoise water shimmer',
    subtitleTr: 'Parlak koleksiyon · Turkuaz su parıltısı',
  },
  {
    id: 'rw-avatars-aero-pack',
    xpRequired: 310,
    category: 'avatar-pack',
    themeId: 'frutiger-aero',
    avatarIds: ['av-aero-bubble', 'av-aero-leaf', 'av-aero-wave', 'av-aero-orb'],
    titleEn: 'Glossy Avatar Collection',
    titleTr: 'Parlak Avatar Koleksiyonu',
    subtitleEn: '4 static aqua & meadow avatars',
    subtitleTr: '4 sabit aqua ve doğa avatarı',
  },
  {
    id: 'rw-wp-aero-03',
    xpRequired: 400,
    category: 'wallpaper',
    themeId: 'frutiger-aero',
    wallpaperId: 'wp-aero-03',
    titleEn: 'Meadow Dew Wallpaper',
    titleTr: 'Çayır Çiği Duvar Kağıdı',
    subtitleEn: 'Glossy collection · Spring lime morning sky',
    subtitleTr: 'Parlak koleksiyon · Taze bahar sabahı',
  },

  // Chapter 3 — Retro Theme (500 XP)
  {
    id: 'rw-theme-retro',
    xpRequired: THEME_UNLOCK_REQUIREMENTS.retro,
    category: 'theme',
    themeId: 'retro',
    titleEn: 'Retro Theme',
    titleTr: 'Retro Tema',
    subtitleEn: '1980s–90s beveled desktop & monospace craft',
    subtitleTr: '80–90’lar kabartmalı masaüstü ve eş aralıklı yazı',
  },
  {
    id: 'rw-wp-retro-02',
    xpRequired: 600,
    category: 'wallpaper',
    themeId: 'retro',
    wallpaperId: 'wp-retro-02',
    titleEn: 'CRT Sunset Grid Wallpaper',
    titleTr: 'CRT Gün Batımı Duvar Kağıdı',
    subtitleEn: 'Retro collection · Vintage scanlines & navy',
    subtitleTr: 'Retro koleksiyon · Klasik tarama çizgileri',
  },
  {
    id: 'rw-avatars-retro-01',
    xpRequired: 680,
    category: 'avatar-pack',
    themeId: 'retro',
    avatarIds: ['av-retro-floppy', 'av-retro-crt'],
    titleEn: 'Retro Avatars · Pack I',
    titleTr: 'Retro Avatarlar · Paket I',
    subtitleEn: 'Floppy Disk & CRT Terminal',
    subtitleTr: 'Disket ve CRT Monitör',
  },
  {
    id: 'rw-widget-cards-donut',
    xpRequired: 750,
    category: 'widget',
    widgetId: 'cards-donut',
    titleEn: 'Cards Donut Widget',
    titleTr: 'Kart Dağılımı Widget’ı',
    subtitleEn: 'Universal widget · Adapts to every theme',
    subtitleTr: 'Evrensel widget · Tüm temalara otomatik uyar',
  },
  {
    id: 'rw-wp-retro-03',
    xpRequired: 850,
    category: 'wallpaper',
    themeId: 'retro',
    wallpaperId: 'wp-retro-03',
    titleEn: 'Amber Terminal Wallpaper',
    titleTr: 'Kehribar Terminal Duvar Kağıdı',
    subtitleEn: 'Retro collection · Monochrome phosphor warmth',
    subtitleTr: 'Retro koleksiyon · Sıcak fosfor ekran dokusu',
  },
  {
    id: 'rw-avatars-retro-02',
    xpRequired: 920,
    category: 'avatar-pack',
    themeId: 'retro',
    avatarIds: ['av-retro-cassette', 'av-retro-joystick', 'av-retro-globe'],
    titleEn: 'Retro Avatars · Pack II',
    titleTr: 'Retro Avatarlar · Paket II',
    subtitleEn: 'Mixtape 94, Arcade Stick & Pixel Globe',
    subtitleTr: 'Kaset 94, Atari Kolu ve Piksel Küre',
  },
  {
    id: 'rw-widget-activity-heatmap',
    xpRequired: 1000,
    category: 'widget',
    widgetId: 'activity-heatmap',
    titleEn: 'Activity Heatmap Widget',
    titleTr: 'Aktivite Haritası Widget’ı',
    subtitleEn: 'Universal widget · Year, Month & Week modes',
    subtitleTr: 'Evrensel widget · Yıl, Ay ve Hafta görünümleri',
  },

  // Chapter 4 — Chalkboard Theme (1,200 XP)
  {
    id: 'rw-theme-chalkboard',
    xpRequired: THEME_UNLOCK_REQUIREMENTS.chalkboard,
    category: 'theme',
    themeId: 'chalkboard',
    titleEn: 'Chalkboard Theme',
    titleTr: 'Kara Tahta Teması',
    subtitleEn: 'Classroom slate, hand lettering & yellow chalk',
    subtitleTr: 'Sınıf tahtası, el yazısı ve sarı tebeşir',
  },
  {
    id: 'rw-wp-chalk-02',
    xpRequired: 1350,
    category: 'wallpaper',
    themeId: 'chalkboard',
    wallpaperId: 'wp-chalk-02',
    titleEn: 'Midnight Slate Wallpaper',
    titleTr: 'Gece Arduvazı Duvar Kağıdı',
    subtitleEn: 'Chalkboard collection · Charcoal lecture slate',
    subtitleTr: 'Kara Tahta koleksiyonu · Koyu amfi tahtası',
  },
  {
    id: 'rw-widget-activity-combo',
    xpRequired: 1500,
    category: 'widget',
    widgetId: 'activity-combo',
    titleEn: 'Detailed Activity Widget',
    titleTr: 'Detaylı Aktivite Widget’ı',
    subtitleEn: 'Universal widget · Stacked bars & cumulative trend',
    subtitleTr: 'Evrensel widget · Yığılmış çubuklar ve trend',
  },
  {
    id: 'rw-avatars-chalk-pack',
    xpRequired: 1620,
    category: 'avatar-pack',
    themeId: 'chalkboard',
    avatarIds: ['av-chalk-star', 'av-chalk-plane', 'av-chalk-apple', 'av-chalk-compass', 'av-chalk-book'],
    titleEn: 'Chalkboard Avatar Collection',
    titleTr: 'Kara Tahta Avatar Koleksiyonu',
    subtitleEn: '5 static classroom sketch avatars',
    subtitleTr: '5 sabit tebeşir çizimi avatar',
  },
  {
    id: 'rw-wp-chalk-03',
    xpRequired: 1700,
    category: 'wallpaper',
    themeId: 'chalkboard',
    wallpaperId: 'wp-chalk-03',
    titleEn: 'Graph Paper Slate Wallpaper',
    titleTr: 'Kareli Tahta Duvar Kağıdı',
    subtitleEn: 'Chalkboard collection · Coordinate grid lines',
    subtitleTr: 'Kara Tahta koleksiyonu · İnce koordinat kareleri',
  },

  // Chapter 5 — Christmas Theme (1,800 XP)
  {
    id: 'rw-theme-christmas',
    xpRequired: THEME_UNLOCK_REQUIREMENTS.christmas,
    category: 'theme',
    themeId: 'christmas',
    titleEn: 'Christmas Theme',
    titleTr: 'Yılbaşı Teması',
    subtitleEn: 'Evergreen, cranberry, warm lights & gentle snowfall',
    subtitleTr: 'Çam yeşili, kızılcık, sıcak ışıklar ve kar yağışı',
  },
  {
    id: 'rw-wp-xmas-02',
    xpRequired: 1900,
    category: 'wallpaper',
    themeId: 'christmas',
    wallpaperId: 'wp-xmas-02',
    titleEn: 'Moonlit Pine Sky Wallpaper',
    titleTr: 'Ay Işığında Çamlar Duvar Kağıdı',
    subtitleEn: 'Christmas collection · Crisp winter twilight',
    subtitleTr: 'Yılbaşı koleksiyonu · Berrak kış gecesi',
  },
  {
    id: 'rw-widget-study-clock',
    xpRequired: 2000,
    category: 'widget',
    widgetId: 'study-clock',
    titleEn: 'Study Clock Widget',
    titleTr: 'Çalışma Saati Widget’ı',
    subtitleEn: 'Universal widget · 7 × 24 peak-hours heatmap',
    subtitleTr: 'Evrensel widget · 7 × 24 verimli saat haritası',
  },
  {
    id: 'rw-avatars-xmas-pack',
    xpRequired: 2150,
    category: 'avatar-pack',
    themeId: 'christmas',
    avatarIds: ['av-xmas-wreath', 'av-xmas-ornament', 'av-xmas-snowglobe', 'av-xmas-lantern', 'av-xmas-star'],
    titleEn: 'Christmas Avatar Collection',
    titleTr: 'Yılbaşı Avatar Koleksiyonu',
    subtitleEn: '5 static festive winter portraits',
    subtitleTr: '5 sabit kış ve yılbaşı avatarı',
  },
  {
    id: 'rw-wp-xmas-03',
    xpRequired: 2300,
    category: 'wallpaper',
    themeId: 'christmas',
    wallpaperId: 'wp-xmas-03',
    titleEn: 'Cranberry Hearth Wallpaper',
    titleTr: 'Kızılcık Şömine Duvar Kağıdı',
    subtitleEn: 'Christmas collection · Candlelit pine & burgundy',
    subtitleTr: 'Yılbaşı koleksiyonu · Sıcak mum ışığı ve bordo',
  },

  // Chapter 6 — Zine Print (Risograph) Theme (2,500 XP)
  {
    id: 'rw-theme-risograph',
    xpRequired: THEME_UNLOCK_REQUIREMENTS.risograph,
    category: 'theme',
    themeId: 'risograph',
    titleEn: 'Zine Print Theme',
    titleTr: 'Fanzin Baskı Teması',
    subtitleEn: 'Two-colour print on rough paper',
    subtitleTr: 'Pürüzlü kağıtta pembe ve mavi serigrafi baskı',
  },
  {
    id: 'rw-widget-retention-curve',
    xpRequired: 2500,
    category: 'widget',
    widgetId: 'retention-curve',
    titleEn: 'Retention Curve Widget',
    titleTr: 'Akılda Kalma Eğrisi Widget’ı',
    subtitleEn: 'Universal widget · Mature & Young spline analytics',
    subtitleTr: 'Evrensel widget · Olgun ve Genç akılda kalma grafiği',
  },
  {
    id: 'rw-wp-riso-02',
    xpRequired: 2700,
    category: 'wallpaper',
    themeId: 'risograph',
    wallpaperId: 'wp-riso-02',
    titleEn: 'Cobalt Duotone Wallpaper',
    titleTr: 'Kobalt Çift Ton Duvar Kağıdı',
    subtitleEn: 'Zine Print collection · Screenprint cobalt dots',
    subtitleTr: 'Fanzin koleksiyonu · Kobalt mavi tram dokusu',
  },
  {
    id: 'rw-avatars-riso-pack',
    xpRequired: 2850,
    category: 'avatar-pack',
    themeId: 'risograph',
    avatarIds: ['av-riso-moon', 'av-riso-bolt', 'av-riso-stamp', 'av-riso-wave'],
    titleEn: 'Zine Print Avatar Collection',
    titleTr: 'Fanzin Avatar Koleksiyonu',
    subtitleEn: '4 static duotone ink emblems',
    subtitleTr: '4 sabit iki renkli mürekkep avatarı',
  },
  {
    id: 'rw-widget-study-calendar',
    xpRequired: 3000,
    category: 'widget',
    widgetId: 'study-calendar',
    titleEn: 'Study Calendar Widget',
    titleTr: 'Çalışma Takvimi Widget’ı',
    subtitleEn: 'Universal widget · 3 × 4 annual calendar heatmap',
    subtitleTr: 'Evrensel widget · 12 aylık tam yıl takvimi',
  },
  {
    id: 'rw-wp-riso-03',
    xpRequired: 3400,
    category: 'wallpaper',
    themeId: 'risograph',
    wallpaperId: 'wp-riso-03',
    titleEn: 'Fluorescent Rose Press Wallpaper',
    titleTr: 'Floresan Pembe Duvar Kağıdı',
    subtitleEn: 'Zine Print collection · Vivid pink ink overlay',
    subtitleTr: 'Fanzin koleksiyonu · Canlı pembe baskı dokusu',
  },
  {
    id: 'rw-avatars-osmo-bonus',
    xpRequired: 3800,
    category: 'avatar-pack',
    themeId: 'osmo',
    avatarIds: ['av-osmo-mint', 'av-osmo-grape', 'av-osmo-citrus'],
    titleEn: 'Zekimo Heritage Avatars',
    titleTr: 'Zekimo Özel Avatarları',
    subtitleEn: 'Mint Tile, Grape Crest & Citrus Badge',
    subtitleTr: 'Nane Karo, Üzüm Arma ve Narenciye Rozet',
  },
  {
    id: 'rw-wp-osmo-02',
    xpRequired: 4200,
    category: 'wallpaper',
    themeId: 'osmo',
    wallpaperId: 'wp-osmo-02',
    titleEn: 'Coral Studio Dots Wallpaper',
    titleTr: 'Mercan Noktalar Duvar Kağıdı',
    subtitleEn: 'Zekimo collection · Playful geometric studio grid',
    subtitleTr: 'Zekimo koleksiyonu · Geometrik nokta dokusu',
  },
  {
    id: 'rw-wp-osmo-03',
    xpRequired: 4600,
    category: 'wallpaper',
    themeId: 'osmo',
    wallpaperId: 'wp-osmo-03',
    titleEn: 'Citrus Horizon Wallpaper',
    titleTr: 'Narenciye Ufku Duvar Kağıdı',
    subtitleEn: 'Zekimo collection · Warm apricot horizon wash',
    subtitleTr: 'Zekimo koleksiyonu · Sıcak kayısı ufku',
  },

  // Chapter 7 — Neon Theme (5,000 XP)
  {
    id: 'rw-theme-neon',
    xpRequired: THEME_UNLOCK_REQUIREMENTS.neon,
    category: 'theme',
    themeId: 'neon',
    titleEn: 'Neon Theme',
    titleTr: 'Neon Tema',
    subtitleEn: 'High-contrast cyber panels & electric luminous edges',
    subtitleTr: 'Yüksek kontrastlı siber paneller ve ışıklı kenarlar',
  },
  {
    id: 'rw-wp-neon-02',
    xpRequired: 5500,
    category: 'wallpaper',
    themeId: 'neon',
    wallpaperId: 'wp-neon-02',
    titleEn: 'Cyber Pulse Matrix Wallpaper',
    titleTr: 'Siber Nabız Matrisi Duvar Kağıdı',
    subtitleEn: 'Neon collection · Cyan circuit mesh horizon',
    subtitleTr: 'Neon koleksiyon · Camgöbeği devre ağı',
  },
  {
    id: 'rw-avatars-neon-pack',
    xpRequired: 6000,
    category: 'avatar-pack',
    themeId: 'neon',
    avatarIds: ['av-neon-sun', 'av-neon-prism', 'av-neon-ring', 'av-neon-visor'],
    titleEn: 'Neon Avatar Collection',
    titleTr: 'Neon Avatar Koleksiyonu',
    subtitleEn: '4 static synthwave & cyber emblems',
    subtitleTr: '4 sabit synthwave ve siber avatar',
  },
  {
    id: 'rw-wp-neon-03',
    xpRequired: 6500,
    category: 'wallpaper',
    themeId: 'neon',
    wallpaperId: 'wp-neon-03',
    titleEn: 'Plasma Aurora Wallpaper',
    titleTr: 'Plazma Aurora Duvar Kağıdı',
    subtitleEn: 'Neon collection · Ultraviolet & teal beams',
    subtitleTr: 'Neon koleksiyon · Ultraviyole ve turkuaz ışınlar',
  },
  {
    id: 'rw-wp-glass-03',
    xpRequired: 7500,
    category: 'wallpaper',
    themeId: 'liquid-glass',
    wallpaperId: 'wp-glass-03',
    titleEn: 'Emerald Caustics Wallpaper',
    titleTr: 'Zümrüt Yansımalar Duvar Kağıdı',
    subtitleEn: 'Glass Masterpiece · Luminous jade water caustics',
    subtitleTr: 'Cam Başyapıtı · Işıltılı yeşim yansımaları',
  },
];

const MILESTONE_BY_ID = new Map(REWARD_ROAD_MILESTONES.map((m) => [m.id, m]));

function readStringMap(key: string): Record<string, string[]> {
  if (typeof localStorage === 'undefined') return {};
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object') return {};
    const out: Record<string, string[]> = {};
    for (const [uid, val] of Object.entries(parsed)) {
      if (Array.isArray(val)) {
        out[uid] = val.filter((x): x is string => typeof x === 'string');
      }
    }
    return out;
  } catch {
    return {};
  }
}

function writeStringMap(key: string, map: Record<string, string[]>) {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(key, JSON.stringify(map));
  } catch {
    // storage unavailable
  }
}

function readHistoryMap(): Record<string, RewardHistoryEntry[]> {
  if (typeof localStorage === 'undefined') return {};
  try {
    const raw = localStorage.getItem(REWARD_HISTORY_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object') return {};
    const out: Record<string, RewardHistoryEntry[]> = {};
    for (const [uid, val] of Object.entries(parsed)) {
      if (!Array.isArray(val)) continue;
      out[uid] = val.filter(
        (item): item is RewardHistoryEntry =>
          Boolean(item) &&
          typeof (item as RewardHistoryEntry).milestoneId === 'string' &&
          typeof (item as RewardHistoryEntry).unlockedAt === 'string',
      );
    }
    return out;
  } catch {
    return {};
  }
}

function writeHistoryMap(map: Record<string, RewardHistoryEntry[]>) {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(REWARD_HISTORY_KEY, JSON.stringify(map));
  } catch {
    // storage unavailable
  }
}

export function getMilestoneById(id: string): RewardMilestone | null {
  return MILESTONE_BY_ID.get(id) ?? null;
}

export function getManualRewardUnlocks(userId: string): string[] {
  return readStringMap(MANUAL_UNLOCKS_KEY)[userId] ?? [];
}

export function saveManualRewardUnlocks(userId: string, rewardIds: string[]): string[] {
  const unique = Array.from(new Set(rewardIds.filter((id) => MILESTONE_BY_ID.has(id))));
  const map = readStringMap(MANUAL_UNLOCKS_KEY);
  map[userId] = unique;
  writeStringMap(MANUAL_UNLOCKS_KEY, map);
  return unique;
}

/**
 * Checks whether a Reward Road milestone is owned by the user.
 * Enforces theme-first progression: theme-specific wallpapers and avatars
 * require their parent theme to be unlocked first.
 */
export function isMilestoneUnlocked(
  milestone: RewardMilestone,
  xpTotal: number,
  unlockedThemes: readonly VisualThemeId[],
  unlockedWidgets: readonly DashboardWidgetId[],
  manualUnlocks: readonly string[] = [],
): boolean {
  if (manualUnlocks.includes(milestone.id)) return true;
  if (milestone.isDefault) return true;

  if (milestone.category === 'theme' && milestone.themeId) {
    return isThemeUnlocked(milestone.themeId, unlockedThemes) || xpTotal >= milestone.xpRequired;
  }

  if (milestone.category === 'widget' && milestone.widgetId) {
    return isWidgetUnlocked(milestone.widgetId, unlockedWidgets) || xpTotal >= milestone.xpRequired;
  }

  // Theme-specific cosmetics (wallpapers & avatars): MUST have parent theme unlocked first
  if (milestone.themeId) {
    const parentUnlocked = isThemeUnlocked(milestone.themeId, unlockedThemes);
    if (!parentUnlocked) return false;
  }

  return xpTotal >= milestone.xpRequired;
}

export function getXpRequirementForAvatar(avatarId: string): number {
  const milestone = REWARD_ROAD_MILESTONES.find(
    (m) => m.category === 'avatar-pack' && m.avatarIds?.includes(avatarId),
  );
  return milestone?.xpRequired ?? 0;
}

export function getXpRequirementForWallpaper(wallpaperId: string): number {
  const wp = THEME_WALLPAPER_CATALOG.find((w) => w.id === wallpaperId);
  if (wp?.isThemeBase) {
    return THEME_UNLOCK_REQUIREMENTS[wp.themeId] ?? 0;
  }
  const milestone = REWARD_ROAD_MILESTONES.find(
    (m) => m.category === 'wallpaper' && m.wallpaperId === wallpaperId,
  );
  return milestone?.xpRequired ?? 0;
}

/**
 * Evaluates all Reward Road milestones for `userId`, records newly unlocked rewards
 * into persistent pending notifications & history, and computes owned avatars & wallpapers.
 */
export function syncRewardRoadForXp(
  userId: string,
  xpTotal: number,
  options: {
    celebrate: boolean;
    unlockedThemes: readonly VisualThemeId[];
    unlockedWidgets: readonly DashboardWidgetId[];
    manualUnlocks?: readonly string[];
  },
): RewardRoadSyncResult {
  const effectiveXp = ensureMonotonicXp(userId, xpTotal);
  const manual = options.manualUnlocks ?? getManualRewardUnlocks(userId);

  const recordedMap = readStringMap(RECORDED_UNLOCKS_KEY);
  const claimedMap = readStringMap(CLAIMED_REWARDS_KEY);
  const pendingMap = readStringMap(PENDING_REWARDS_KEY);
  const historyMap = readHistoryMap();

  const recordedSet = new Set(recordedMap[userId] ?? []);
  const claimedSet = new Set(claimedMap[userId] ?? []);
  const pendingList = [...(pendingMap[userId] ?? [])];
  const historyList = [...(historyMap[userId] ?? [])];

  const unlockedMilestoneIds: string[] = [];
  const newlyUnlocked: RewardMilestone[] = [];
  const unlockedAvatarSet = new Set<string>();
  const unlockedWallpaperSet = new Set<string>();

  // Base wallpapers belong to any unlocked theme immediately
  for (const wp of THEME_WALLPAPER_CATALOG) {
    if (wp.isThemeBase && isThemeUnlocked(wp.themeId, options.unlockedThemes)) {
      unlockedWallpaperSet.add(wp.id);
    }
  }

  const nowIso = new Date().toISOString();

  for (const milestone of REWARD_ROAD_MILESTONES) {
    const owned = isMilestoneUnlocked(
      milestone,
      effectiveXp,
      options.unlockedThemes,
      options.unlockedWidgets,
      manual,
    );
    if (!owned) continue;

    unlockedMilestoneIds.push(milestone.id);

    if (milestone.category === 'avatar-pack' && milestone.avatarIds) {
      for (const avId of milestone.avatarIds) unlockedAvatarSet.add(avId);
    }
    if (milestone.category === 'wallpaper' && milestone.wallpaperId) {
      unlockedWallpaperSet.add(milestone.wallpaperId);
    }

    if (milestone.isDefault) {
      recordedSet.add(milestone.id);
      claimedSet.add(milestone.id);
      continue;
    }

    if (!recordedSet.has(milestone.id)) {
      recordedSet.add(milestone.id);
      if (!historyList.some((h) => h.milestoneId === milestone.id)) {
        historyList.unshift({ milestoneId: milestone.id, unlockedAt: nowIso });
      }
      if (options.celebrate) {
        newlyUnlocked.push(milestone);
        if (!pendingList.includes(milestone.id)) {
          pendingList.push(milestone.id);
        }
      } else {
        // Existing user migrating with XP already earned: mark already-owned milestones claimed quietly
        claimedSet.add(milestone.id);
      }
    }
  }

  // Filter pending list to valid unlocked milestone IDs not yet claimed
  const cleanPending = pendingList.filter(
    (id, idx, arr) =>
      arr.indexOf(id) === idx &&
      unlockedMilestoneIds.includes(id) &&
      !claimedSet.has(id),
  );

  recordedMap[userId] = Array.from(recordedSet);
  claimedMap[userId] = Array.from(claimedSet);
  pendingMap[userId] = cleanPending;
  historyMap[userId] = historyList.slice(0, 100);

  writeStringMap(RECORDED_UNLOCKS_KEY, recordedMap);
  writeStringMap(CLAIMED_REWARDS_KEY, claimedMap);
  writeStringMap(PENDING_REWARDS_KEY, pendingMap);
  writeHistoryMap(historyMap);

  return {
    unlockedMilestoneIds,
    unlockedAvatarIds: AVATAR_CATALOG.map((a) => a.id).filter((id) => unlockedAvatarSet.has(id)),
    unlockedWallpaperIds: THEME_WALLPAPER_CATALOG.map((w) => w.id).filter((id) =>
      unlockedWallpaperSet.has(id),
    ),
    claimedMilestoneIds: claimedMap[userId],
    pendingNotificationIds: cleanPending,
    newlyUnlocked,
    history: historyMap[userId],
  };
}

/**
 * Claims / marks a reward notification as seen without ever deducting XP
 * or altering permanent ownership.
 */
export function claimRewardMilestone(userId: string, milestoneId: string): {
  claimedMilestoneIds: string[];
  pendingNotificationIds: string[];
} {
  const claimedMap = readStringMap(CLAIMED_REWARDS_KEY);
  const pendingMap = readStringMap(PENDING_REWARDS_KEY);

  const claimedSet = new Set(claimedMap[userId] ?? []);
  claimedSet.add(milestoneId);

  const nextPending = (pendingMap[userId] ?? []).filter((id) => id !== milestoneId);

  claimedMap[userId] = Array.from(claimedSet);
  pendingMap[userId] = nextPending;

  writeStringMap(CLAIMED_REWARDS_KEY, claimedMap);
  writeStringMap(PENDING_REWARDS_KEY, pendingMap);

  return {
    claimedMilestoneIds: claimedMap[userId],
    pendingNotificationIds: nextPending,
  };
}

export function clearPendingRewardNotifications(userId: string): {
  claimedMilestoneIds: string[];
  pendingNotificationIds: string[];
} {
  const claimedMap = readStringMap(CLAIMED_REWARDS_KEY);
  const pendingMap = readStringMap(PENDING_REWARDS_KEY);
  const claimedSet = new Set(claimedMap[userId] ?? []);
  for (const id of pendingMap[userId] ?? []) {
    claimedSet.add(id);
  }
  claimedMap[userId] = Array.from(claimedSet);
  pendingMap[userId] = [];
  writeStringMap(CLAIMED_REWARDS_KEY, claimedMap);
  writeStringMap(PENDING_REWARDS_KEY, pendingMap);
  return {
    claimedMilestoneIds: claimedMap[userId],
    pendingNotificationIds: [],
  };
}

export function getNextRewardMilestone(
  xpTotal: number,
  unlockedMilestoneIds: readonly string[],
): NextRewardMilestoneInfo | null {
  const safeXp = Math.max(0, Math.floor(xpTotal));
  const ordered = [...REWARD_ROAD_MILESTONES].sort((a, b) => a.xpRequired - b.xpRequired);
  const next = ordered.find((m) => !unlockedMilestoneIds.includes(m.id));
  if (!next) return null;

  const prevThresholds = ordered
    .filter((m) => unlockedMilestoneIds.includes(m.id))
    .map((m) => m.xpRequired);
  const prevThreshold = prevThresholds.length > 0 ? Math.max(...prevThresholds) : 0;
  const span = Math.max(1, next.xpRequired - prevThreshold);
  const within = Math.max(0, safeXp - prevThreshold);
  const progressPct = Math.min(100, Math.round((within / span) * 100));

  return {
    milestone: next,
    xpRemaining: Math.max(0, next.xpRequired - safeXp),
    progressPct,
    prevThreshold,
  };
}
