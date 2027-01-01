import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { AlertTriangle, ArrowDown, ArrowUp, Check, LayoutGrid, Pencil, Plus, RotateCcw, Sparkles, X } from 'lucide-react';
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
  DEFAULT_DASHBOARD_WIDGETS,
  getWidgetMeta,
  isWidgetUnlocked,
  type DashboardWidgetId,
} from '../../lib/widgetStore';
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
  activeWidgets: DashboardWidgetId[];
  unlockedWidgetIds: DashboardWidgetId[];
  onChangeWidgets: (next: DashboardWidgetId[]) => void;
  onRestoreDefaults: () => void;
  onOpenWidgetStore: () => void;
  immersiveMode?: boolean;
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
  activeWidgets,
  unlockedWidgetIds,
  onChangeWidgets,
  onRestoreDefaults,
  onOpenWidgetStore,
  immersiveMode = false,
}: DashboardSectionProps) {
  const [editing, setEditing] = useState(false);
  const [showAddPicker, setShowAddPicker] = useState(false);
  const [exceedsDesktopScreen, setExceedsDesktopScreen] = useState(false);

  // Exit edit mode cleanly when Immersive Mode is enabled without altering saved widgets
  useEffect(() => {
    if (immersiveMode) {
      setEditing(false);
      setShowAddPicker(false);
    }
  }, [immersiveMode]);

  const isDefaultLayout =
    activeWidgets.length === DEFAULT_DASHBOARD_WIDGETS.length &&
    activeWidgets.every((id, i) => id === DEFAULT_DASHBOARD_WIDGETS[i]);

  // Detect when a custom dashboard selection exceeds single-screen desktop height
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const check = () => {
      if (window.innerWidth < 1024 || isDefaultLayout) {
        setExceedsDesktopScreen(false);
        return;
      }
      const overflows = document.documentElement.scrollHeight > window.innerHeight + 12;
      setExceedsDesktopScreen(overflows || activeWidgets.length > 2);
    };
    const raf = window.requestAnimationFrame(check);
    window.addEventListener('resize', check);
    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener('resize', check);
    };
  }, [activeWidgets, isDefaultLayout, editing]);

  const addableWidgets = DASHBOARD_WIDGET_CATALOG.filter(
    (w) => isWidgetUnlocked(w.id, unlockedWidgetIds) && !activeWidgets.includes(w.id),
  );
  const lockedCount = DASHBOARD_WIDGET_CATALOG.filter(
    (w) => !isWidgetUnlocked(w.id, unlockedWidgetIds),
  ).length;

  const moveWidget = (idx: number, delta: -1 | 1) => {
    const target = idx + delta;
    if (target < 0 || target >= activeWidgets.length) return;
    const copy = [...activeWidgets];
    [copy[idx], copy[target]] = [copy[target], copy[idx]];
    onChangeWidgets(copy);
  };

  const removeWidget = (id: DashboardWidgetId) => {
    onChangeWidgets(activeWidgets.filter((w) => w !== id));
  };

  const addWidget = (id: DashboardWidgetId) => {
    if (activeWidgets.includes(id)) return;
    onChangeWidgets([...activeWidgets, id]);
    playSfx('good');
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

      {/* Custom layout overflow notice */}
      {!immersiveMode && exceedsDesktopScreen && !isDefaultLayout && (
        <div
          role="status"
          className="va-inset flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-xs font-bold"
        >
          <span className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0 text-amber-500" aria-hidden="true" />
            {t(
              uiLang,
              'Your custom widget selection exceeds single-screen desktop height and requires scrolling.',
              'Özel widget seçimin tek ekran yüksekliğini aşıyor ve aşağı kaydırma gerektiriyor.',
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

      {/* Edit toolbar */}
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
                'Add unlocked widgets, reorder them, or restore the compact default layout.',
                'Açık widget’ları ekle, sırasını değiştir veya kompakt varsayılan düzene dön.',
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
                          <p className="text-sm font-extrabold">
                            {uiLang === 'tr' ? w.nameTr : loc(w.nameEn)}
                          </p>
                          <p className="text-[11px] opacity-70">
                            {uiLang === 'tr' ? w.taglineTr : loc(w.taglineEn)}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => addWidget(w.id)}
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
                          `All unlocked widgets are already on your dashboard. ${lockedCount} more can be unlocked with XP in the Widget Store.`,
                          `Açık olan tüm widget’lar zaten panelinde. Widget Mağazasında XP ile açabileceğin ${lockedCount} widget daha var.`,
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

      {/* Active Widgets */}
      {activeWidgets.length === 0 ? (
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
        <div className="space-y-3">
          {activeWidgets.map((widgetId, idx) => {
            const meta = getWidgetMeta(widgetId);
            return (
              <div key={widgetId} className="space-y-1.5">
                {editing && (
                  <div className="va-inset flex items-center justify-between gap-2 px-3 py-1">
                    <span className="text-xs font-extrabold">
                      {uiLang === 'tr' ? meta.nameTr : loc(meta.nameEn)}
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => moveWidget(idx, -1)}
                        aria-label={t(uiLang, 'Move up', 'Yukarı taşı')}
                        className="rounded-lg p-1 hover:bg-slate-200/70 disabled:opacity-30 dark:hover:bg-slate-700 cursor-pointer"
                      >
                        <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === activeWidgets.length - 1}
                        onClick={() => moveWidget(idx, 1)}
                        aria-label={t(uiLang, 'Move down', 'Aşağı taşı')}
                        className="rounded-lg p-1 hover:bg-slate-200/70 disabled:opacity-30 dark:hover:bg-slate-700 cursor-pointer"
                      >
                        <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => removeWidget(widgetId)}
                        aria-label={t(uiLang, 'Remove widget', 'Widget’ı kaldır')}
                        className="rounded-lg p-1 text-rose-500 hover:bg-rose-500/10 cursor-pointer"
                      >
                        <X className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                )}

                <DashboardWidgetRenderer
                  id={widgetId}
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
            );
          })}
        </div>
      )}
    </section>
  );
}
