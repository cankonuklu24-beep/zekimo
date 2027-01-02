import {
  DEFAULT_DASHBOARD_WIDGETS,
  getWidgetMeta,
  loadDashboardWidgets,
  saveDashboardWidgets,
  VALID_WIDGET_IDS,
  type DashboardWidgetId,
} from './widgetStore';

export const DASHBOARD_GRID_COLS = 4;
export const DASHBOARD_GRID_STORAGE_KEY = 'osmo_dashboard_grid_v2';

export interface DashboardGridItem {
  id: DashboardWidgetId;
  col: number; // 0 .. DASHBOARD_GRID_COLS - 1
  row: number; // 0 .. N
  colSpan: number; // 1 .. DASHBOARD_GRID_COLS
  rowSpan: number; // 1 .. 3
}

function rectsOverlap(a: DashboardGridItem, b: DashboardGridItem): boolean {
  return (
    a.col < b.col + b.colSpan &&
    a.col + a.colSpan > b.col &&
    a.row < b.row + b.rowSpan &&
    a.row + a.rowSpan > b.row
  );
}

function clampItem(item: DashboardGridItem, cols = DASHBOARD_GRID_COLS): DashboardGridItem {
  const meta = getWidgetMeta(item.id);
  const colSpan = Math.max(meta.minColSpan, Math.min(Math.min(meta.maxColSpan, cols), Math.round(item.colSpan)));
  const rowSpan = Math.max(meta.minRowSpan, Math.min(meta.maxRowSpan, Math.round(item.rowSpan)));
  const col = Math.max(0, Math.min(cols - colSpan, Math.round(item.col)));
  const row = Math.max(0, Math.round(item.row));
  return { id: item.id, col, row, colSpan, rowSpan };
}

/** Finds the first collision-free slot starting at or after (startRow, startCol). */
function findOpenSlot(
  placed: readonly DashboardGridItem[],
  candidate: DashboardGridItem,
  cols = DASHBOARD_GRID_COLS,
): DashboardGridItem {
  const base = clampItem(candidate, cols);
  // First try exact requested position
  if (!placed.some((p) => rectsOverlap(p, base))) {
    return base;
  }
  // Scan row by row from base.row downward to eliminate overlap while preserving proximity
  for (let r = base.row; r < 60; r++) {
    for (let c = 0; c <= cols - base.colSpan; c++) {
      const test: DashboardGridItem = { ...base, row: r, col: c };
      if (!placed.some((p) => rectsOverlap(p, test))) {
        return test;
      }
    }
  }
  return { ...base, row: 60, col: 0 };
}

/**
 * Guarantees zero overlaps and eliminates unnecessary vertical dead space (gravity compaction)
 * while respecting the user's intended horizontal & vertical placement.
 */
export function resolveGridLayout(
  items: readonly DashboardGridItem[],
  cols = DASHBOARD_GRID_COLS,
  priorityId?: DashboardWidgetId,
): DashboardGridItem[] {
  const uniqueMap = new Map<DashboardWidgetId, DashboardGridItem>();
  for (const it of items) {
    if (!VALID_WIDGET_IDS.has(it.id)) continue;
    uniqueMap.set(it.id, clampItem(it, cols));
  }

  const ordered = Array.from(uniqueMap.values()).sort((a, b) => {
    if (priorityId && a.id === priorityId) return -1;
    if (priorityId && b.id === priorityId) return 1;
    if (a.row !== b.row) return a.row - b.row;
    return a.col - b.col;
  });

  const placed: DashboardGridItem[] = [];
  for (const item of ordered) {
    const settled = findOpenSlot(placed, item, cols);
    placed.push(settled);
  }

  // Gravity compaction: pull items upward if there is empty air directly above them
  placed.sort((a, b) => (a.row !== b.row ? a.row - b.row : a.col - b.col));
  for (let i = 0; i < placed.length; i++) {
    const cur = placed[i];
    let targetRow = cur.row;
    while (targetRow > 0) {
      const lifted: DashboardGridItem = { ...cur, row: targetRow - 1 };
      const collides = placed.some((other, j) => j !== i && rectsOverlap(other, lifted));
      if (collides) break;
      targetRow -= 1;
    }
    placed[i] = { ...cur, row: targetRow };
  }

  return placed.sort((a, b) => (a.row !== b.row ? a.row - b.row : a.col - b.col));
}

/** Builds a clean, balanced grid layout from an ordered list of widget IDs. */
export function buildDefaultGridFromIds(
  ids: readonly DashboardWidgetId[],
  cols = DASHBOARD_GRID_COLS,
): DashboardGridItem[] {
  const placed: DashboardGridItem[] = [];
  for (const id of ids) {
    if (!VALID_WIDGET_IDS.has(id) || placed.some((p) => p.id === id)) continue;
    const meta = getWidgetMeta(id);
    const slot = findOpenSlot(
      placed,
      {
        id,
        col: 0,
        row: 0,
        colSpan: Math.min(meta.defaultColSpan, cols),
        rowSpan: meta.defaultRowSpan,
      },
      cols,
    );
    placed.push(slot);
  }
  return resolveGridLayout(placed, cols);
}

export function getDefaultDashboardGrid(): DashboardGridItem[] {
  return buildDefaultGridFromIds(DEFAULT_DASHBOARD_WIDGETS, DASHBOARD_GRID_COLS);
}

/** Adds a widget into the cleanest open space on the grid. */
export function addGridWidget(
  layout: readonly DashboardGridItem[],
  id: DashboardWidgetId,
  cols = DASHBOARD_GRID_COLS,
): DashboardGridItem[] {
  if (layout.some((it) => it.id === id)) return [...layout];
  const meta = getWidgetMeta(id);
  const slot = findOpenSlot(
    layout,
    { id, col: 0, row: 0, colSpan: meta.defaultColSpan, rowSpan: meta.defaultRowSpan },
    cols,
  );
  return resolveGridLayout([...layout, slot], cols);
}

export function removeGridWidget(
  layout: readonly DashboardGridItem[],
  id: DashboardWidgetId,
  cols = DASHBOARD_GRID_COLS,
): DashboardGridItem[] {
  return resolveGridLayout(
    layout.filter((it) => it.id !== id),
    cols,
  );
}

/** Moves a widget to (targetCol, targetRow) or swaps when dropped onto another widget of compatible size. */
export function moveGridWidget(
  layout: readonly DashboardGridItem[],
  id: DashboardWidgetId,
  targetCol: number,
  targetRow: number,
  cols = DASHBOARD_GRID_COLS,
): DashboardGridItem[] {
  const current = layout.find((it) => it.id === id);
  if (!current) return [...layout];

  const clampedCol = Math.max(0, Math.min(cols - current.colSpan, Math.round(targetCol)));
  const clampedRow = Math.max(0, Math.round(targetRow));

  // If moving directly onto a single widget with identical span, perform an intuitive clean swap
  const occupant = layout.find(
    (other) =>
      other.id !== id &&
      other.col === clampedCol &&
      other.row === clampedRow &&
      other.colSpan === current.colSpan &&
      other.rowSpan === current.rowSpan,
  );
  if (occupant) {
    const swapped = layout.map((it) => {
      if (it.id === id) return { ...it, col: occupant.col, row: occupant.row };
      if (it.id === occupant.id) return { ...it, col: current.col, row: current.row };
      return it;
    });
    return resolveGridLayout(swapped, cols);
  }

  const next = layout.map((it) =>
    it.id === id ? { ...it, col: clampedCol, row: clampedRow } : it,
  );
  return resolveGridLayout(next, cols, id);
}

/** Nudge a widget horizontally or vertically by (dCol, dRow). */
export function nudgeGridWidget(
  layout: readonly DashboardGridItem[],
  id: DashboardWidgetId,
  dCol: number,
  dRow: number,
  cols = DASHBOARD_GRID_COLS,
): DashboardGridItem[] {
  const current = layout.find((it) => it.id === id);
  if (!current) return [...layout];
  return moveGridWidget(layout, id, current.col + dCol, Math.max(0, current.row + dRow), cols);
}

/** Resizes a widget's width (colSpan) and/or height (rowSpan), automatically reflowing neighbors. */
export function resizeGridWidget(
  layout: readonly DashboardGridItem[],
  id: DashboardWidgetId,
  nextColSpan: number,
  nextRowSpan: number,
  cols = DASHBOARD_GRID_COLS,
): DashboardGridItem[] {
  const current = layout.find((it) => it.id === id);
  if (!current) return [...layout];
  const meta = getWidgetMeta(id);
  const colSpan = Math.max(meta.minColSpan, Math.min(Math.min(meta.maxColSpan, cols), nextColSpan));
  const rowSpan = Math.max(meta.minRowSpan, Math.min(meta.maxRowSpan, nextRowSpan));
  const col = Math.min(current.col, cols - colSpan);
  const next = layout.map((it) =>
    it.id === id ? { ...it, col, colSpan, rowSpan } : it,
  );
  return resolveGridLayout(next, cols, id);
}

/**
 * Checks whether the current grid has unbalanced ragged rows (trailing empty cells)
 * and computes a symmetric, well-aligned alternative layout preserving every widget.
 */
export function analyzeGridSymmetry(
  layout: readonly DashboardGridItem[],
  cols = DASHBOARD_GRID_COLS,
): { hasGaps: boolean; suggested: DashboardGridItem[] } {
  if (layout.length === 0) return { hasGaps: false, suggested: [] };

  const maxRow = layout.reduce((m, it) => Math.max(m, it.row + it.rowSpan), 0);
  const occupiedPerRow = Array.from({ length: maxRow }, () => 0);
  for (const it of layout) {
    for (let r = it.row; r < it.row + it.rowSpan; r++) {
      occupiedPerRow[r] += it.colSpan;
    }
  }
  const hasGaps = occupiedPerRow.some((count) => count > 0 && count < cols);

  // Build symmetric alternative: group KPIs neatly first, then expand lone widgets to fill rows cleanly
  const compact = buildDefaultGridFromIds(
    layout.map((it) => it.id),
    cols,
  );
  const byRow = new Map<number, DashboardGridItem[]>();
  for (const it of compact) {
    const arr = byRow.get(it.row) ?? [];
    arr.push(it);
    byRow.set(it.row, arr);
  }
  const balanced: DashboardGridItem[] = [];
  for (const rowItems of byRow.values()) {
    if (rowItems.length === 1) {
      const only = rowItems[0];
      const meta = getWidgetMeta(only.id);
      const widened = Math.min(cols, meta.maxColSpan);
      balanced.push({ ...only, col: 0, colSpan: widened });
    } else if (rowItems.length === 2) {
      const [a, b] = rowItems;
      const ma = getWidgetMeta(a.id);
      const mb = getWidgetMeta(b.id);
      if (a.colSpan + b.colSpan < cols && ma.maxColSpan >= 2 && mb.maxColSpan >= 2) {
        balanced.push({ ...a, col: 0, colSpan: 2 });
        balanced.push({ ...b, col: 2, colSpan: 2 });
      } else {
        balanced.push(...rowItems);
      }
    } else {
      balanced.push(...rowItems);
    }
  }

  return {
    hasGaps,
    suggested: resolveGridLayout(balanced, cols),
  };
}

/** Validates raw JSON (from localStorage or Supabase) and migrates legacy formats safely. */
export function parseDashboardGridLayout(raw: unknown): DashboardGridItem[] | null {
  if (!Array.isArray(raw)) return null;
  const parsed: DashboardGridItem[] = [];
  for (const entry of raw) {
    if (!entry || typeof entry !== 'object') continue;
    const obj = entry as Record<string, unknown>;
    if (obj.id === 'kpi-summary') {
      // Legacy single KPI summary migrated into 4 independent KPI tiles
      const baseRow = typeof obj.row === 'number' ? obj.row : 0;
      const kpis: DashboardWidgetId[] = ['kpi-studied', 'kpi-time', 'kpi-pace', 'kpi-retention'];
      kpis.forEach((kid, idx) => {
        parsed.push({ id: kid, col: idx, row: baseRow, colSpan: 1, rowSpan: 1 });
      });
      continue;
    }
    if (typeof obj.id !== 'string' || !VALID_WIDGET_IDS.has(obj.id as DashboardWidgetId)) continue;
    const meta = getWidgetMeta(obj.id as DashboardWidgetId);
    parsed.push({
      id: obj.id as DashboardWidgetId,
      col: typeof obj.col === 'number' ? obj.col : 0,
      row: typeof obj.row === 'number' ? obj.row : 0,
      colSpan: typeof obj.colSpan === 'number' ? obj.colSpan : meta.defaultColSpan,
      rowSpan: typeof obj.rowSpan === 'number' ? obj.rowSpan : meta.defaultRowSpan,
    });
  }
  return resolveGridLayout(parsed, DASHBOARD_GRID_COLS);
}

function readGridMap(): Record<string, DashboardGridItem[]> {
  if (typeof localStorage === 'undefined') return {};
  try {
    const raw = localStorage.getItem(DASHBOARD_GRID_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object') return {};
    const out: Record<string, DashboardGridItem[]> = {};
    for (const [uid, val] of Object.entries(parsed)) {
      const grid = parseDashboardGridLayout(val);
      if (grid) out[uid] = grid;
    }
    return out;
  } catch {
    return {};
  }
}

function writeGridMap(map: Record<string, DashboardGridItem[]>) {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(DASHBOARD_GRID_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // storage unavailable
  }
}

export function loadDashboardGridLayout(userId: string): DashboardGridItem[] {
  const map = readGridMap();
  if (Object.prototype.hasOwnProperty.call(map, userId)) {
    return map[userId];
  }
  // Seamlessly migrate existing user's v1 widget list into v2 2D grid without losing their selection
  const legacyIds = loadDashboardWidgets(userId);
  return buildDefaultGridFromIds(legacyIds, DASHBOARD_GRID_COLS);
}

export function saveDashboardGridLayout(
  userId: string,
  layout: readonly DashboardGridItem[],
): DashboardGridItem[] {
  const resolved = resolveGridLayout(layout, DASHBOARD_GRID_COLS);
  const map = readGridMap();
  map[userId] = resolved;
  writeGridMap(map);
  // Keep legacy ID list mirrored for backwards compatibility
  saveDashboardWidgets(
    userId,
    resolved.map((it) => it.id),
  );
  return resolved;
}

export function restoreDefaultDashboardGrid(userId: string): DashboardGridItem[] {
  return saveDashboardGridLayout(userId, getDefaultDashboardGrid());
}
