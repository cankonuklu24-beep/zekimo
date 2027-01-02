import { ensureMonotonicXp } from './themeStore';

export type DashboardWidgetId =
  | 'kpi-studied'
  | 'kpi-time'
  | 'kpi-pace'
  | 'kpi-retention'
  | 'study-activity'
  | 'study-hours-month'
  | 'cards-donut'
  | 'activity-heatmap'
  | 'activity-combo'
  | 'study-clock'
  | 'retention-curve'
  | 'study-calendar';

export const UNLOCKED_WIDGETS_KEY = 'osmo_unlocked_widgets_v1';
export const CELEBRATED_WIDGETS_KEY = 'osmo_celebrated_widgets_v1';
export const DASHBOARD_WIDGETS_KEY = 'osmo_dashboard_widgets_v1';

/**
 * Compact, balanced default dashboard:
 * Row 1: [ Studied ] [ Time ] [ Pace ] [ Retention ]  (4 independent 1x1 KPI widgets)
 * Row 2: [           Study Activity (4x1)           ]
 * Fits comfortably on a standard desktop viewport without vertical scrolling.
 */
export const DEFAULT_DASHBOARD_WIDGETS: DashboardWidgetId[] = [
  'kpi-studied',
  'kpi-time',
  'kpi-pace',
  'kpi-retention',
  'study-activity',
];

/**
 * Easily adjustable cumulative XP thresholds to permanently unlock each universal widget.
 * XP is NEVER spent — reaching a threshold permanently unlocks the widget.
 * Widgets are universal across every theme (zero theme-specific widget duplication).
 */
export const WIDGET_UNLOCK_REQUIREMENTS: Record<DashboardWidgetId, number> = {
  'kpi-studied': 0,
  'kpi-time': 0,
  'kpi-pace': 0,
  'kpi-retention': 0,
  'study-activity': 0,
  'study-hours-month': 0,
  'cards-donut': 750,
  'activity-heatmap': 1000,
  'activity-combo': 1500,
  'study-clock': 2000,
  'retention-curve': 2500,
  'study-calendar': 3000,
};

export interface DashboardWidgetMeta {
  id: DashboardWidgetId;
  nameEn: string;
  nameTr: string;
  taglineEn: string;
  taglineTr: string;
  descriptionEn: string;
  descriptionTr: string;
  accent: string;
  /** Grid sizing metadata (4-column desktop grid). */
  defaultColSpan: number;
  defaultRowSpan: number;
  minColSpan: number;
  maxColSpan: number;
  minRowSpan: number;
  maxRowSpan: number;
}

export const DASHBOARD_WIDGET_CATALOG: DashboardWidgetMeta[] = [
  {
    id: 'kpi-studied',
    nameEn: 'Studied Widget',
    nameTr: 'Çalışılan Kartlar',
    taglineEn: 'Total cards studied · Compact KPI tile',
    taglineTr: 'Toplam çalışılan kart · Kompakt KPI kartı',
    descriptionEn:
      'Independent theme-harmonized KPI tile tracking your total studied flashcards.',
    descriptionTr:
      'Toplam çalıştığın kart sayısını gösteren, temayla uyumlu bağımsız KPI widget’ı.',
    accent: '#059669',
    defaultColSpan: 1,
    defaultRowSpan: 1,
    minColSpan: 1,
    maxColSpan: 2,
    minRowSpan: 1,
    maxRowSpan: 2,
  },
  {
    id: 'kpi-time',
    nameEn: 'Time Widget',
    nameTr: 'Çalışma Süresi',
    taglineEn: 'Total study duration · Decimal minutes',
    taglineTr: 'Toplam çalışma süresi · Ondalıklı dakika',
    descriptionEn:
      'Independent theme-harmonized KPI tile displaying your cumulative study time.',
    descriptionTr:
      'Toplam çalışma süreni ondalıklı dakika olarak gösteren bağımsız KPI widget’ı.',
    accent: '#0284c7',
    defaultColSpan: 1,
    defaultRowSpan: 1,
    minColSpan: 1,
    maxColSpan: 2,
    minRowSpan: 1,
    maxRowSpan: 2,
  },
  {
    id: 'kpi-pace',
    nameEn: 'Pace Widget',
    nameTr: 'Kart Hızı',
    taglineEn: 'Average response pace · Seconds per card',
    taglineTr: 'Ortalama yanıt hızı · Saniye / kart',
    descriptionEn:
      'Independent theme-harmonized KPI tile showing your average seconds per card.',
    descriptionTr:
      'Kart başına ortalama cevaplama hızını gösteren bağımsız KPI widget’ı.',
    accent: '#8b5cf6',
    defaultColSpan: 1,
    defaultRowSpan: 1,
    minColSpan: 1,
    maxColSpan: 2,
    minRowSpan: 1,
    maxRowSpan: 2,
  },
  {
    id: 'kpi-retention',
    nameEn: 'Retention Widget',
    nameTr: 'Akılda Kalma',
    taglineEn: 'Estimated retention · 5-star indicator',
    taglineTr: 'Akılda kalma oranı · 5 yıldız göstergesi',
    descriptionEn:
      'Independent theme-harmonized KPI tile presenting your memory retention percentage and 5-star rating.',
    descriptionTr:
      'Akılda kalma yüzdeni ve 5 yıldızlı değerlendirmeni gösteren bağımsız KPI widget’ı.',
    accent: '#14b8a6',
    defaultColSpan: 1,
    defaultRowSpan: 1,
    minColSpan: 1,
    maxColSpan: 2,
    minRowSpan: 1,
    maxRowSpan: 2,
  },
  {
    id: 'study-activity',
    nameEn: 'Study Activity',
    nameTr: 'Çalışma Aktivitesi',
    taglineEn: 'Hourly bars · Streak flame · Annual grid',
    taglineTr: 'Saatlik çubuklar · Seri alevi · Yıllık ızgara',
    descriptionEn:
      'Your daily hourly card chart, streak flame and Monday-aligned annual contribution grid in one cohesive overview.',
    descriptionTr:
      'Günlük saatlik kart grafiğin, seri alevin ve gerçek takvime hizalı yıllık katkı ızgaran tek kartta.',
    accent: '#f97316',
    defaultColSpan: 4,
    defaultRowSpan: 1,
    minColSpan: 2,
    maxColSpan: 4,
    minRowSpan: 1,
    maxRowSpan: 2,
  },
  {
    id: 'study-hours-month',
    nameEn: 'Study Hours by Month',
    nameTr: 'Aylık Çalışma Süresi',
    taglineEn: 'Pastel monthly columns · Busiest month',
    taglineTr: 'Pastel aylık sütunlar · En yoğun ay',
    descriptionEn:
      'Monthly study duration columns with soft gradients plus an automatic busiest-month insight.',
    descriptionTr:
      'Yumuşak geçişli aylık çalışma süresi sütunları ve otomatik en yoğun ay özeti.',
    accent: '#c2845c',
    defaultColSpan: 2,
    defaultRowSpan: 1,
    minColSpan: 2,
    maxColSpan: 4,
    minRowSpan: 1,
    maxRowSpan: 2,
  },
  {
    id: 'cards-donut',
    nameEn: 'Cards',
    nameTr: 'Kart Dağılımı',
    taglineEn: 'Deck donut chart · New · Learning · Mature',
    taglineTr: 'Deste halka grafiği · Yeni · Öğrenilen · Olgun',
    descriptionEn:
      'Compact donut chart displaying the exact distribution of New, Learning and Mature cards in any deck you select.',
    descriptionTr:
      'Seçtiğin destedeki Yeni, Öğrenilen ve Olgun kartların dağılımını gösteren kompakt halka grafik.',
    accent: '#3b82f6',
    defaultColSpan: 2,
    defaultRowSpan: 1,
    minColSpan: 1,
    maxColSpan: 3,
    minRowSpan: 1,
    maxRowSpan: 2,
  },
  {
    id: 'activity-heatmap',
    nameEn: 'Activity Heatmap',
    nameTr: 'Aktivite Haritası',
    taglineEn: 'Year · Month · Week interactive dots',
    taglineTr: 'Yıl · Ay · Hafta etkileşimli noktalar',
    descriptionEn:
      'Interactive activity map with year navigation, streak badge and Year, Month and Week display modes.',
    descriptionTr:
      'Yıl değiştirme, seri göstergesi ve Yıl, Ay, Hafta görünüm modlarıyla etkileşimli aktivite haritası.',
    accent: '#14b8a6',
    defaultColSpan: 4,
    defaultRowSpan: 1,
    minColSpan: 2,
    maxColSpan: 4,
    minRowSpan: 1,
    maxRowSpan: 2,
  },
  {
    id: 'activity-combo',
    nameEn: 'Activity',
    nameTr: 'Detaylı Aktivite',
    taglineEn: 'Stacked daily bars · Cumulative trend · Average',
    taglineTr: 'Yığılmış günlük çubuklar · Kümülatif çizgi · Ortalama',
    descriptionEn:
      'Dual-axis combination chart showing Mature, Relearning and New cards, cumulative trend line, average pace and Time view.',
    descriptionTr:
      'Olgun, Tekrar ve Yeni kartları, kümülatif trend çizgisini, ortalama hızı ve Süre modunu gösteren çift eksenli grafik.',
    accent: '#84cc16',
    defaultColSpan: 2,
    defaultRowSpan: 1,
    minColSpan: 2,
    maxColSpan: 4,
    minRowSpan: 1,
    maxRowSpan: 2,
  },
  {
    id: 'study-clock',
    nameEn: 'Study Clock',
    nameTr: 'Çalışma Saati',
    taglineEn: '7 × 24 golden heatmap · Peak hours',
    taglineTr: '7 × 24 altın ısı haritası · Zirve saatler',
    descriptionEn:
      'Discover when you study most with a Monday-to-Sunday 24-hour heatmap and automatic busiest hour and day insights.',
    descriptionTr:
      'Pazartesiden pazara 24 saatlik ısı haritasıyla en verimli saatini ve gününü otomatik keşfet.',
    accent: '#d97706',
    defaultColSpan: 2,
    defaultRowSpan: 1,
    minColSpan: 2,
    maxColSpan: 4,
    minRowSpan: 1,
    maxRowSpan: 2,
  },
  {
    id: 'retention-curve',
    nameEn: 'Retention Curve',
    nameTr: 'Akılda Kalma Eğrisi',
    taglineEn: 'All · Young · Mature · True spline curves',
    taglineTr: 'Tümü · Genç · Olgun · Gerçek eğrileri',
    descriptionEn:
      'Advanced retention analytics with smooth Mature and Young spline curves, dashed averages and background volume bars.',
    descriptionTr:
      'Olgun ve Genç kart akılda kalma eğrileri, kesikli ortalamalar ve arka plan hacim çubuklarıyla ileri düzey analiz.',
    accent: '#15803d',
    defaultColSpan: 2,
    defaultRowSpan: 1,
    minColSpan: 2,
    maxColSpan: 4,
    minRowSpan: 1,
    maxRowSpan: 2,
  },
  {
    id: 'study-calendar',
    nameEn: 'Study Calendar',
    nameTr: 'Çalışma Takvimi',
    taglineEn: 'Complete 3 × 4 annual calendar heatmap',
    taglineTr: 'Tam 3 × 4 yıllık takvim ısı haritası',
    descriptionEn:
      'Twelve aligned monthly calendar blocks across the full year with year switching and busiest-day highlight.',
    descriptionTr:
      'Gerçek hafta günü hizalamasıyla 12 aylık tam yıl takvimi, yıl geçişi ve en yoğun gün özeti.',
    accent: '#eab308',
    defaultColSpan: 2,
    defaultRowSpan: 2,
    minColSpan: 2,
    maxColSpan: 4,
    minRowSpan: 1,
    maxRowSpan: 3,
  },
];

export interface WidgetStoreEntry {
  widget: DashboardWidgetMeta;
  xpRequired: number;
  isDefault: boolean;
}

export interface NextWidgetUnlockInfo {
  entry: WidgetStoreEntry;
  xpRemaining: number;
  progressPct: number;
  prevThreshold: number;
}

export interface WidgetUnlockSyncResult {
  unlockedIds: DashboardWidgetId[];
  newlyUnlocked: WidgetStoreEntry[];
}

export const VALID_WIDGET_IDS = new Set<DashboardWidgetId>(DASHBOARD_WIDGET_CATALOG.map((w) => w.id));

/** Migrates legacy 'kpi-summary' into the 4 independent KPI widgets without losing order. */
export function migrateLegacyWidgetIds(rawIds: readonly unknown[]): DashboardWidgetId[] {
  const expanded: DashboardWidgetId[] = [];
  for (const item of rawIds) {
    if (item === 'kpi-summary') {
      expanded.push('kpi-studied', 'kpi-time', 'kpi-pace', 'kpi-retention');
    } else if (typeof item === 'string' && VALID_WIDGET_IDS.has(item as DashboardWidgetId)) {
      expanded.push(item as DashboardWidgetId);
    }
  }
  return Array.from(new Set(expanded));
}

function readIdMap(key: string): Record<string, DashboardWidgetId[]> {
  if (typeof localStorage === 'undefined') return {};
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object') return {};
    const out: Record<string, DashboardWidgetId[]> = {};
    for (const [uid, val] of Object.entries(parsed)) {
      if (!Array.isArray(val)) continue;
      out[uid] = migrateLegacyWidgetIds(val);
    }
    return out;
  } catch {
    return {};
  }
}

function writeIdMap(key: string, map: Record<string, DashboardWidgetId[]>) {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(key, JSON.stringify(map));
  } catch {
    // storage unavailable
  }
}

export function getWidgetXpRequirement(id: DashboardWidgetId): number {
  return WIDGET_UNLOCK_REQUIREMENTS[id] ?? 0;
}

export function getWidgetMeta(id: DashboardWidgetId): DashboardWidgetMeta {
  return DASHBOARD_WIDGET_CATALOG.find((w) => w.id === id) ?? DASHBOARD_WIDGET_CATALOG[0];
}

export function getOrderedWidgetCatalog(): WidgetStoreEntry[] {
  return DASHBOARD_WIDGET_CATALOG.map((widget) => {
    const xpRequired = getWidgetXpRequirement(widget.id);
    return {
      widget,
      xpRequired,
      isDefault: xpRequired <= 0,
    };
  }).sort((a, b) => a.xpRequired - b.xpRequired);
}

export function isWidgetUnlocked(
  id: DashboardWidgetId,
  unlockedIds: readonly DashboardWidgetId[],
): boolean {
  if (getWidgetXpRequirement(id) <= 0) return true;
  return unlockedIds.includes(id);
}

export function syncWidgetUnlocksForXp(
  userId: string,
  xpTotal: number,
  options?: { celebrate?: boolean },
): WidgetUnlockSyncResult {
  const effectiveXp = ensureMonotonicXp(userId, xpTotal);
  const catalog = getOrderedWidgetCatalog();

  const unlockedMap = readIdMap(UNLOCKED_WIDGETS_KEY);
  const celebratedMap = readIdMap(CELEBRATED_WIDGETS_KEY);

  const unlockedSet = new Set<DashboardWidgetId>(unlockedMap[userId] ?? []);
  const celebratedSet = new Set<DashboardWidgetId>(celebratedMap[userId] ?? []);

  const newlyUnlocked: WidgetStoreEntry[] = [];

  for (const entry of catalog) {
    const qualifies = entry.isDefault || effectiveXp >= entry.xpRequired;
    if (!qualifies) continue;

    unlockedSet.add(entry.widget.id);

    if (entry.isDefault) {
      celebratedSet.add(entry.widget.id);
    } else if (!celebratedSet.has(entry.widget.id)) {
      celebratedSet.add(entry.widget.id);
      if (options?.celebrate) {
        newlyUnlocked.push(entry);
      }
    }
  }

  const orderedUnlocked = catalog.map((e) => e.widget.id).filter((id) => unlockedSet.has(id));
  const orderedCelebrated = catalog.map((e) => e.widget.id).filter((id) => celebratedSet.has(id));

  unlockedMap[userId] = orderedUnlocked;
  celebratedMap[userId] = orderedCelebrated;
  writeIdMap(UNLOCKED_WIDGETS_KEY, unlockedMap);
  writeIdMap(CELEBRATED_WIDGETS_KEY, celebratedMap);

  return {
    unlockedIds: orderedUnlocked,
    newlyUnlocked,
  };
}

export function getNextUnlockableWidget(
  xpTotal: number,
  unlockedIds: readonly DashboardWidgetId[],
): NextWidgetUnlockInfo | null {
  const safeXp = Math.max(0, Math.floor(xpTotal));
  const catalog = getOrderedWidgetCatalog();
  const nextEntry = catalog.find((e) => !isWidgetUnlocked(e.widget.id, unlockedIds));
  if (!nextEntry) return null;

  const unlockedThresholds = catalog
    .filter((e) => isWidgetUnlocked(e.widget.id, unlockedIds))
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

export function loadDashboardWidgets(userId: string): DashboardWidgetId[] {
  const map = readIdMap(DASHBOARD_WIDGETS_KEY);
  if (Object.prototype.hasOwnProperty.call(map, userId)) {
    return Array.from(new Set(map[userId]));
  }
  return [...DEFAULT_DASHBOARD_WIDGETS];
}

export function saveDashboardWidgets(userId: string, widgets: DashboardWidgetId[]): DashboardWidgetId[] {
  const unique = migrateLegacyWidgetIds(widgets);
  const map = readIdMap(DASHBOARD_WIDGETS_KEY);
  map[userId] = unique;
  writeIdMap(DASHBOARD_WIDGETS_KEY, map);
  return unique;
}

export function restoreDefaultDashboardWidgets(userId: string): DashboardWidgetId[] {
  return saveDashboardWidgets(userId, [...DEFAULT_DASHBOARD_WIDGETS]);
}
