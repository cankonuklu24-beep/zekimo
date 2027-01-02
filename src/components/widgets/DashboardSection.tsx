import { useEffect, useMemo, useState, type CSSProperties } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Check,
  GripVertical,
  LayoutGrid,
  Maximize2,
  Minimize2,
  Pencil,
  Plus,
  RotateCcw,
  Sparkles,
  Wand2,
  X,
} from 'lucide-react';
import type {
  DailyStat,
  RawVocabEntry,
  SrsStateRecord,
  UiLanguage,
  VocabularyDeck,
} from '../../types/vocab';
import { t } from '../../lib/i18n';
import { loc } from '../../lib/locale';
import { playSfx } from '../../lib/sfx';
import {
  DASHBOARD_WIDGET_CATALOG,
  getWidgetMeta,
  isWidgetUnlocked,
  type DashboardWidgetId,
} from '../../lib/widgetStore';
import {
  addGridWidget,
  analyzeGridSymmetry,
  DASHBOARD_GRID_COLS,
  getDefaultDashboardGrid,
  moveGridWidget,
  nudgeGridWidget,
  removeGridWidget,
  resizeGridWidget,
  type DashboardGridItem,
} from '../../lib/dashboardGrid';
import type { UserDailyBreakdownMap, UserHourlyActivityMap } from '../../lib/activityLog';
import { DashboardWidgetRenderer } from './DashboardWidgets';
import { WidgetMiniPreview } from './WidgetPreview';

interface DashboardSectionProps {
  uiLang: UiLanguage;
  dailyStats: Record<string, DailyStat>;
  hourlyBuckets: UserHourlyActivityMap;
  dailyBreakdown: UserDailyBreakdownMap;
  srsMap: Record<string, SrsStateRecord>;
  decks: VocabularyDeck[];
  entries: RawVocabEntry[];
  streak: number;
  gridLayout: DashboardGridItem[];
  unlockedWidgetIds: DashboardWidgetId[];
  onChangeGridLayout: (next: DashboardGridItem[]) => void;
  onRestoreDefaults: () => void;
  onOpenWidgetStore: () => void;
  immersiveMode?: boolean;
}

function useBreakpoint(): 'desktop' | 'tablet' | 'mobile' {
  const [bp, setBp] = useState<'desktop' | 'tablet' | 'mobile'>(() => {
    if (typeof window === 'undefined') return 'desktop';
    if (window.innerWidth >= 1024) return 'desktop';
    if (window.innerWidth >= 640) return 'tablet';
    return 'mobile';
  });

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onResize = () => {
      if (window.innerWidth >= 1024) setBp('desktop');
      else if (window.innerWidth >= 640) setBp('tablet');
      else setBp('mobile');
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  return bp;
}

export function DashboardSection({
  uiLang,
  dailyStats,
  hourlyBuckets,
  dailyBreakdown,
  srsMap,
  decks,
  entries,
  streak,
  gridLayout,
  unlockedWidgetIds,
  onChangeGridLayout,
  onRestoreDefaults,
  onOpenWidgetStore,
  immersiveMode = false,
}: DashboardSectionProps) {
  const breakpoint = useBreakpoint();
  const [editing, setEditing] = useState(false);
  const [showAddPicker, setShowAddPicker] = useState(false);
  const [draggedId, setDraggedId] = useState<DashboardWidgetId | null>(null);
  const [dropTargetId, setDropTargetId] = useState<DashboardWidgetId | null>(null);
  const [exceedsDesktopScreen, setExceedsDesktopScreen] = useState(false);

  // Exit edit mode cleanly when Immersive Mode is enabled without altering saved layout
  useEffect(() => {
    if (immersiveMode) {
      setEditing(false);
      setShowAddPicker(false);
    }
  }, [immersiveMode]);

  const activeWidgetIds = useMemo(() => gridLayout.map((it) => it.id), [gridLayout]);

  const defaultGrid = useMemo(() => getDefaultDashboardGrid(), []);
  const isDefaultLayout = useMemo(() => {
    if (gridLayout.length !== defaultGrid.length) return false;
    return gridLayout.every((it, idx) => {
      const def = defaultGrid[idx];
      return (
        it.id === def.id &&
        it.col === def.col &&
        it.row === def.row &&
        it.colSpan === def.colSpan &&
        it.rowSpan === def.rowSpan
      );
    });
  }, [gridLayout, defaultGrid]);

  const symmetry = useMemo(
    () => analyzeGridSymmetry(gridLayout, DASHBOARD_GRID_COLS),
    [gridLayout],
  );

  // Detect when a custom dashboard selection exceeds single-screen desktop height
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const check = () => {
      if (window.innerWidth < 1024 || isDefaultLayout) {
        setExceedsDesktopScreen(false);
        return;
      }
      const overflows = document.documentElement.scrollHeight > window.innerHeight + 16;
      setExceedsDesktopScreen(overflows);
    };
    const raf = window.requestAnimationFrame(check);
    window.addEventListener('resize', check);
    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener('resize', check);
    };
  }, [gridLayout, isDefaultLayout, editing]);

  const addableWidgets = DASHBOARD_WIDGET_CATALOG.filter(
    (w) => isWidgetUnlocked(w.id, unlockedWidgetIds) && !activeWidgetIds.includes(w.id),
  );
  const lockedCount = DASHBOARD_WIDGET_CATALOG.filter(
    (w) => !isWidgetUnlocked(w.id, unlockedWidgetIds),
  ).length;

  const handleDropOnWidget = (targetItem: DashboardGridItem) => {
    if (!draggedId || draggedId === targetItem.id) {
      setDraggedId(null);
      setDropTargetId(null);
      return;
    }
    const next = moveGridWidget(gridLayout, draggedId, targetItem.col, targetItem.row, DASHBOARD_GRID_COLS);
    onChangeGridLayout(next);
    setDraggedId(null);
    setDropTargetId(null);
    playSfx('good');
  };

  const handleAdd = (id: DashboardWidgetId) => {
    onChangeGridLayout(addGridWidget(gridLayout, id, DASHBOARD_GRID_COLS));
    playSfx('good');
  };

  const handleRemove = (id: DashboardWidgetId) => {
    onChangeGridLayout(removeGridWidget(gridLayout, id, DASHBOARD_GRID_COLS));
  };

  const handleNudge = (id: DashboardWidgetId, dCol: number, dRow: number) => {
    onChangeGridLayout(nudgeGridWidget(gridLayout, id, dCol, dRow, DASHBOARD_GRID_COLS));
  };

  const handleResize = (id: DashboardWidgetId, dW: number, dH: number) => {
    const cur = gridLayout.find((it) => it.id === id);
    if (!cur) return;
    onChangeGridLayout(
      resizeGridWidget(gridLayout, id, cur.colSpan + dW, cur.rowSpan + dH, DASHBOARD_GRID_COLS),
    );
  };

  // Compute responsive grid container & per-item placement styles cleanly
  const gridContainerStyle: CSSProperties =
    breakpoint === 'desktop'
      ? {
          display: 'grid',
          gridTemplateColumns: `repeat(${DASHBOARD_GRID_COLS}, minmax(0, 1fr))`,
          gridAutoRows: 'minmax(110px, auto)',
          gap: '0.75rem',
        }
      : {
          display: 'grid',
          gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
          gridAutoRows: 'minmax(100px, auto)',
          gap: '0.75rem',
        };

  const getItemPlacementStyle = (item: DashboardGridItem): CSSProperties => {
    if (breakpoint === 'desktop') {
      return {
        gridColumn: `${item.col + 1} / span ${item.colSpan}`,
        gridRow: `${item.row + 1} / span ${item.rowSpan}`,
      };
    }
    // Tablet & Mobile: 1-col KPI tiles sit 2-up cleanly; wider widgets span both columns without overflow
    const spanCols = item.colSpan >= 2 ? 2 : 1;
    return {
      gridColumn: `span ${spanCols} / span ${spanCols}`,
      gridRow: item.rowSpan > 1 ? `span ${item.rowSpan} / span ${item.rowSpan}` : undefined,
    };
  };

  return (
    <section className="mt-4 space-y-3" aria-label={t(uiLang, 'Dashboard widgets', 'Panel widgetları')}>
      {/* Header row — hidden in Immersive Mode */}
      {!immersiveMode && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-base font-extrabold text-slate-900 sm:text-lg dark:text-slate-100">
            <LayoutGrid className="h-4 w-4 va-accent-text" aria-hidden="true" />
            {t(uiLang, 'Your Dashboard', 'Panelin')}
          </h2>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onOpenWidgetStore}
              className="va-btn-secondary inline-flex items-center gap-1.5 px-3 py-1 text-xs font-extrabold cursor-pointer"
            >
              <Sparkles className="h-3.5 w-3.5 va-accent-text" aria-hidden="true" />
              {t(uiLang, 'Widget Store', 'Widget Mağazası')}
            </button>

            <button
              type="button"
              onClick={() => {
                setEditing((prev) => {
                  if (prev) setShowAddPicker(false);
                  return !prev;
                });
              }}
              className={`inline-flex items-center gap-1.5 px-3 py-1 text-xs font-extrabold cursor-pointer ${
                editing ? 'va-btn-primary' : 'va-btn-secondary'
              }`}
            >
              {editing ? (
                <>
                  <Check className="h-3.5 w-3.5" strokeWidth={3} aria-hidden="true" />
                  {t(uiLang, 'Done', 'Bitti')}
                </>
              ) : (
                <>
                  <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                  {t(uiLang, 'Edit Dashboard', 'Paneli Düzenle')}
                </>
              )}
            </button>
          </div>
        </div>
      )}

      {/* Symmetry & Balance Suggestion (when editing an asymmetric row) */}
      {!immersiveMode && editing && symmetry.hasGaps && (
        <div
          role="status"
          className="va-inset flex flex-wrap items-center justify-between gap-2 border border-[var(--va-accent-border)] px-3.5 py-2 text-xs font-bold"
        >
          <span className="flex items-center gap-2">
            <Wand2 className="h-4 w-4 shrink-0 va-accent-text" aria-hidden="true" />
            {t(
              uiLang,
              'Your grid has unused trailing space. Want to snap widgets into a symmetric layout?',
              'Izgarada boş kalan sütunlar var. Widget’ları simetrik ve dengeli bir düzene oturtmak ister misin?',
            )}
          </span>
          <button
            type="button"
            onClick={() => {
              onChangeGridLayout(symmetry.suggested);
              playSfx('good');
            }}
            className="va-btn-primary inline-flex items-center gap-1 px-3 py-1 text-xs font-extrabold cursor-pointer"
          >
            <Wand2 className="h-3 w-3" aria-hidden="true" />
            {t(uiLang, 'Balance Layout', 'Düzeni Dengele')}
          </button>
        </div>
      )}

      {/* Custom layout desktop overflow notice */}
      {!immersiveMode && exceedsDesktopScreen && !isDefaultLayout && !editing && (
        <div
          role="status"
          className="va-inset flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-xs font-bold"
        >
          <span className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0 text-amber-500" aria-hidden="true" />
            {t(
              uiLang,
              'Your custom widget layout extends below the fold and requires vertical scrolling.',
              'Özel widget düzenin tek ekran yüksekliğini aşıyor ve dikey kaydırma gerektiriyor.',
            )}
          </span>
          <button
            type="button"
            onClick={() => {
              onRestoreDefaults();
              playSfx('good');
            }}
            className="text-xs font-extrabold underline underline-offset-2 cursor-pointer"
          >
            {t(uiLang, 'Restore defaults', 'Varsayılana dön')}
          </button>
        </div>
      )}

      {/* Grid Edit Toolbar */}
      <AnimatePresence initial={false}>
        {!immersiveMode && editing && (
          <motion.div
            key="dashboard-edit-toolbar"
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
            className="va-card space-y-3 p-3.5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-bold opacity-75">
                {t(
                  uiLang,
                  'Drag widgets to reposition, use arrows to move horizontally or vertically, and adjust width (W) or height (H).',
                  'Widget’ları sürükleyip bırak, oklarla yatay/dikey taşı ve genişlik (G) veya yükseklik (Y) ayarlarını değiştir.',
                )}
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowAddPicker((s) => !s)}
                  className="va-btn-primary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-extrabold cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" strokeWidth={3} aria-hidden="true" />
                  {t(uiLang, 'Add widget', 'Widget ekle')}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onChangeGridLayout(symmetry.suggested);
                    playSfx('good');
                  }}
                  className="va-btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-extrabold cursor-pointer"
                >
                  <Wand2 className="h-3.5 w-3.5" aria-hidden="true" />
                  {t(uiLang, 'Auto-balance', 'Dengele')}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onRestoreDefaults();
                    playSfx('good');
                  }}
                  className="va-btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-extrabold cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  {t(uiLang, 'Restore defaults', 'Varsayılana dön')}
                </button>
              </div>
            </div>

            {showAddPicker && (
              <div className="va-widget-divider border-t pt-3">
                {addableWidgets.length > 0 ? (
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {addableWidgets.map((w) => (
                      <div key={w.id} className="va-subcard flex flex-col justify-between gap-2.5 p-3">
                        <div className="space-y-2">
                          <WidgetMiniPreview widgetId={w.id} heightClass="h-24" />
                          <div>
                            <div className="flex items-center justify-between gap-1">
                              <p className="text-sm font-extrabold">
                                {uiLang === 'tr' ? w.nameTr : loc(w.nameEn)}
                              </p>
                              <span className="font-mono text-[10px] font-bold opacity-60">
                                {w.defaultColSpan}×{w.defaultRowSpan}
                              </span>
                            </div>
                            <p className="text-[11px] opacity-70">
                              {uiLang === 'tr' ? w.taglineTr : loc(w.taglineEn)}
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleAdd(w.id)}
                          className="va-btn-primary inline-flex w-full items-center justify-center gap-1 px-3 py-1.5 text-xs font-extrabold cursor-pointer"
                        >
                          <Plus className="h-3.5 w-3.5" strokeWidth={3} aria-hidden="true" />
                          {t(uiLang, 'Add to dashboard', 'Panele ekle')}
                        </button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="flex flex-wrap items-center justify-between gap-3 text-xs font-semibold opacity-80">
                    <span>
                      {lockedCount > 0
                        ? t(
                            uiLang,
                            `All unlocked widgets are already on your dashboard. Unlock ${lockedCount} more along the Reward Road.`,
                            `Açık olan tüm widget’lar zaten panelinde. Ödül Yolunda açabileceğin ${lockedCount} widget daha var.`,
                          )
                        : t(uiLang, 'All available widgets are already on your dashboard.', 'Tüm widget’lar zaten panelinde.')}
                    </span>
                    {lockedCount > 0 && (
                      <button
                        type="button"
                        onClick={onOpenWidgetStore}
                        className="va-btn-secondary px-3 py-1.5 text-xs font-extrabold cursor-pointer"
                      >
                        {t(uiLang, 'Open Widget Store', 'Widget Mağazasını Aç')}
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Active 2D Grid Dashboard */}
      {gridLayout.length === 0 ? (
        !immersiveMode ? (
          <div className="va-card flex flex-col items-center gap-3 p-5 text-center">
            <p className="text-sm font-bold opacity-75">
              {t(uiLang, 'No widgets on your dashboard yet.', 'Panelinde henüz widget yok.')}
            </p>
            <div className="flex flex-wrap justify-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setEditing(true);
                  setShowAddPicker(true);
                }}
                className="va-btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-xs font-extrabold cursor-pointer"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                {t(uiLang, 'Add widget', 'Widget ekle')}
              </button>
              <button
                type="button"
                onClick={onRestoreDefaults}
                className="va-btn-secondary inline-flex items-center gap-1.5 px-4 py-2 text-xs font-extrabold cursor-pointer"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                {t(uiLang, 'Restore defaults', 'Varsayılana dön')}
              </button>
            </div>
          </div>
        ) : null
      ) : (
        <div
          style={gridContainerStyle}
          className={editing ? 'rounded-2xl p-1 ring-1 ring-dashed ring-slate-400/40' : ''}
        >
          {gridLayout.map((item) => {
            const meta = getWidgetMeta(item.id);
            const canShrinkW = item.colSpan > meta.minColSpan;
            const canGrowW = item.colSpan < Math.min(meta.maxColSpan, DASHBOARD_GRID_COLS);
            const canShrinkH = item.rowSpan > meta.minRowSpan;
            const canGrowH = item.rowSpan < meta.maxRowSpan;
            const isDragOver = dropTargetId === item.id && draggedId !== item.id;

            return (
              <div
                key={item.id}
                style={getItemPlacementStyle(item)}
                draggable={editing}
                onDragStart={(e) => {
                  if (!editing) return;
                  setDraggedId(item.id);
                  e.dataTransfer.effectAllowed = 'move';
                  e.dataTransfer.setData('text/plain', item.id);
                }}
                onDragOver={(e) => {
                  if (!editing || !draggedId || draggedId === item.id) return;
                  e.preventDefault();
                  e.dataTransfer.dropEffect = 'move';
                  if (dropTargetId !== item.id) setDropTargetId(item.id);
                }}
                onDragLeave={() => {
                  if (dropTargetId === item.id) setDropTargetId(null);
                }}
                onDrop={(e) => {
                  if (!editing) return;
                  e.preventDefault();
                  handleDropOnWidget(item);
                }}
                onDragEnd={() => {
                  setDraggedId(null);
                  setDropTargetId(null);
                }}
                className={`flex min-w-0 flex-col gap-1.5 rounded-2xl transition-all ${
                  isDragOver ? 'ring-2 ring-[var(--va-accent)] scale-[1.01]' : ''
                } ${draggedId === item.id ? 'opacity-60' : ''}`}
              >
                {editing && (
                  <div className="va-inset flex flex-wrap items-center justify-between gap-1 px-2 py-1 text-[11px]">
                    <span className="inline-flex min-w-0 items-center gap-1 font-extrabold">
                      <GripVertical className="h-3.5 w-3.5 shrink-0 opacity-55 cursor-grab" aria-hidden="true" />
                      <span className="truncate">{uiLang === 'tr' ? meta.nameTr : loc(meta.nameEn)}</span>
                      <span className="shrink-0 rounded bg-slate-500/15 px-1 font-mono text-[9px] font-bold">
                        {item.colSpan}×{item.rowSpan}
                      </span>
                    </span>

                    <div className="flex flex-wrap items-center gap-0.5">
                      {/* Directional Move (Horizontal & Vertical) */}
                      <button
                        type="button"
                        disabled={item.col <= 0}
                        onClick={() => handleNudge(item.id, -1, 0)}
                        aria-label={t(uiLang, 'Move left', 'Sola taşı')}
                        title={t(uiLang, 'Move left', 'Sola taşı')}
                        className="rounded p-1 hover:bg-slate-200/70 disabled:opacity-30 dark:hover:bg-slate-700 cursor-pointer"
                      >
                        <ArrowLeft className="h-3 w-3" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        disabled={item.col + item.colSpan >= DASHBOARD_GRID_COLS}
                        onClick={() => handleNudge(item.id, 1, 0)}
                        aria-label={t(uiLang, 'Move right', 'Sağa taşı')}
                        title={t(uiLang, 'Move right', 'Sağa taşı')}
                        className="rounded p-1 hover:bg-slate-200/70 disabled:opacity-30 dark:hover:bg-slate-700 cursor-pointer"
                      >
                        <ArrowRight className="h-3 w-3" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        disabled={item.row <= 0}
                        onClick={() => handleNudge(item.id, 0, -1)}
                        aria-label={t(uiLang, 'Move up', 'Yukarı taşı')}
                        title={t(uiLang, 'Move up', 'Yukarı taşı')}
                        className="rounded p-1 hover:bg-slate-200/70 disabled:opacity-30 dark:hover:bg-slate-700 cursor-pointer"
                      >
                        <ArrowUp className="h-3 w-3" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleNudge(item.id, 0, 1)}
                        aria-label={t(uiLang, 'Move down', 'Aşağı taşı')}
                        title={t(uiLang, 'Move down', 'Aşağı taşı')}
                        className="rounded p-1 hover:bg-slate-200/70 dark:hover:bg-slate-700 cursor-pointer"
                      >
                        <ArrowDown className="h-3 w-3" aria-hidden="true" />
                      </button>

                      {/* Width Resize */}
                      <button
                        type="button"
                        disabled={!canShrinkW}
                        onClick={() => handleResize(item.id, -1, 0)}
                        aria-label={t(uiLang, 'Narrower', 'Daralt')}
                        title={t(uiLang, 'Decrease width', 'Genişliği azalt')}
                        className="rounded px-1 py-0.5 font-mono text-[10px] font-black hover:bg-slate-200/70 disabled:opacity-30 dark:hover:bg-slate-700 cursor-pointer"
                      >
                        W-
                      </button>
                      <button
                        type="button"
                        disabled={!canGrowW}
                        onClick={() => handleResize(item.id, 1, 0)}
                        aria-label={t(uiLang, 'Wider', 'Genişlet')}
                        title={t(uiLang, 'Increase width', 'Genişliği artır')}
                        className="rounded px-1 py-0.5 font-mono text-[10px] font-black hover:bg-slate-200/70 disabled:opacity-30 dark:hover:bg-slate-700 cursor-pointer"
                      >
                        W+
                      </button>

                      {/* Height Resize */}
                      <button
                        type="button"
                        disabled={!canShrinkH}
                        onClick={() => handleResize(item.id, 0, -1)}
                        aria-label={t(uiLang, 'Shorter', 'Kısalt')}
                        title={t(uiLang, 'Decrease height', 'Yüksekliği azalt')}
                        className="rounded p-1 hover:bg-slate-200/70 disabled:opacity-30 dark:hover:bg-slate-700 cursor-pointer"
                      >
                        <Minimize2 className="h-3 w-3" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        disabled={!canGrowH}
                        onClick={() => handleResize(item.id, 0, 1)}
                        aria-label={t(uiLang, 'Taller', 'Uzat')}
                        title={t(uiLang, 'Increase height', 'Yüksekliği artır')}
                        className="rounded p-1 hover:bg-slate-200/70 disabled:opacity-30 dark:hover:bg-slate-700 cursor-pointer"
                      >
                        <Maximize2 className="h-3 w-3" aria-hidden="true" />
                      </button>

                      {/* Remove */}
                      <button
                        type="button"
                        onClick={() => handleRemove(item.id)}
                        aria-label={t(uiLang, 'Remove widget', 'Widget’ı kaldır')}
                        title={t(uiLang, 'Remove widget', 'Widget’ı kaldır')}
                        className="rounded p-1 text-rose-500 hover:bg-rose-500/10 cursor-pointer"
                      >
                        <X className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                )}

                <div className="flex-1 min-h-0">
                  <DashboardWidgetRenderer
                    id={item.id}
                    uiLang={uiLang}
                    dailyStats={dailyStats}
                    hourlyBuckets={hourlyBuckets}
                    dailyBreakdown={dailyBreakdown}
                    srsMap={srsMap}
                    decks={decks}
                    entries={entries}
                    streak={streak}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
