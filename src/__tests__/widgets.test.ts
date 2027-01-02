import { beforeEach, describe, expect, it } from 'vitest';
import {
  DEFAULT_DASHBOARD_WIDGETS,
  WIDGET_UNLOCK_REQUIREMENTS,
  getNextUnlockableWidget,
  isWidgetUnlocked,
  loadDashboardWidgets,
  migrateLegacyWidgetIds,
  restoreDefaultDashboardWidgets,
  saveDashboardWidgets,
  syncWidgetUnlocksForXp,
} from '../lib/widgetStore';
import {
  addGridWidget,
  analyzeGridSymmetry,
  getDefaultDashboardGrid,
  loadDashboardGridLayout,
  moveGridWidget,
  parseDashboardGridLayout,
  removeGridWidget,
  resizeGridWidget,
  resolveGridLayout,
  saveDashboardGridLayout,
} from '../lib/dashboardGrid';
import {
  getActivityComboSeries,
  getAnnualCalendarData,
  getKpiMetrics,
  getMonthlyStudyHours,
  getRetentionSeries,
  getStudyClockData,
  getTodayHourlyActivity,
  getWeekdayLabels,
  mondayWeekdayIndex,
  recordStudyAnswerEvent,
} from '../lib/activityLog';
import { ensureMonotonicXp } from '../lib/themeStore';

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

describe('Zekimo Independent KPI Widgets, 2D Grid Engine, Calendar Alignment & Analytics', () => {
  beforeEach(() => {
    mockLocalStorage();
  });

  it('splits KPI into 4 independent widgets and migrates legacy kpi-summary seamlessly', () => {
    expect(DEFAULT_DASHBOARD_WIDGETS).toEqual([
      'kpi-studied',
      'kpi-time',
      'kpi-pace',
      'kpi-retention',
      'study-activity',
    ]);
    expect(loadDashboardWidgets('u1')).toEqual(DEFAULT_DASHBOARD_WIDGETS);
    expect(migrateLegacyWidgetIds(['kpi-summary', 'study-activity'])).toEqual([
      'kpi-studied',
      'kpi-time',
      'kpi-pace',
      'kpi-retention',
      'study-activity',
    ]);

    saveDashboardWidgets('u1', ['kpi-studied', 'study-hours-month']);
    expect(loadDashboardWidgets('u1')).toEqual(['kpi-studied', 'study-hours-month']);

    expect(restoreDefaultDashboardWidgets('u1')).toEqual(DEFAULT_DASHBOARD_WIDGETS);
  });

  it('resolves 2D grid overlaps, supports horizontal/vertical moves & resizing, and suggests balanced layouts', () => {
    const def = getDefaultDashboardGrid();
    expect(def.slice(0, 4).map((i) => ({ id: i.id, col: i.col, row: i.row, w: i.colSpan, h: i.rowSpan }))).toEqual([
      { id: 'kpi-studied', col: 0, row: 0, w: 1, h: 1 },
      { id: 'kpi-time', col: 1, row: 0, w: 1, h: 1 },
      { id: 'kpi-pace', col: 2, row: 0, w: 1, h: 1 },
      { id: 'kpi-retention', col: 3, row: 0, w: 1, h: 1 },
    ]);

    // Swap two KPI widgets horizontally
    const swapped = moveGridWidget(def, 'kpi-studied', 1, 0);
    expect(swapped.find((i) => i.id === 'kpi-studied')?.col).toBe(1);
    expect(swapped.find((i) => i.id === 'kpi-time')?.col).toBe(0);

    // Resize width & height without overlaps
    const resized = resizeGridWidget(def, 'kpi-studied', 2, 2);
    const studied = resized.find((i) => i.id === 'kpi-studied')!;
    expect(studied.colSpan).toBe(2);
    expect(studied.rowSpan).toBe(2);

    // Verify zero pairwise overlap
    for (let a = 0; a < resized.length; a++) {
      for (let b = a + 1; b < resized.length; b++) {
        const A = resized[a];
        const B = resized[b];
        const overlaps =
          A.col < B.col + B.colSpan &&
          A.col + A.colSpan > B.col &&
          A.row < B.row + B.rowSpan &&
          A.row + A.rowSpan > B.row;
        expect(overlaps).toBe(false);
      }
    }

    // Remove and re-add an independent KPI widget
    const removed = removeGridWidget(def, 'kpi-pace');
    expect(removed.some((i) => i.id === 'kpi-pace')).toBe(false);
    const sym = analyzeGridSymmetry(removed);
    expect(sym.hasGaps).toBe(true);
    expect(sym.suggested.length).toBe(removed.length);

    const readded = addGridWidget(removed, 'kpi-pace');
    expect(readded.some((i) => i.id === 'kpi-pace')).toBe(true);

    // Persist and parse cloud/local JSON cleanly
    saveDashboardGridLayout('u-grid', resized);
    expect(loadDashboardGridLayout('u-grid')).toEqual(resolveGridLayout(resized));
    const parsedLegacy = parseDashboardGridLayout([{ id: 'kpi-summary', col: 0, row: 0, colSpan: 4, rowSpan: 1 }]);
    expect(parsedLegacy?.map((i) => i.id)).toEqual([
      'kpi-studied',
      'kpi-time',
      'kpi-pace',
      'kpi-retention',
    ]);
  });

  it('aligns Monday-first calendar dates accurately including leap years and single-character weekday labels', () => {
    expect(mondayWeekdayIndex(new Date(2024, 1, 29))).toBe(3);
    expect(mondayWeekdayIndex(new Date(2027, 0, 1))).toBe(4);
    expect(mondayWeekdayIndex(new Date(2026, 10, 8))).toBe(6);

    const cal2024 = getAnnualCalendarData({}, {}, 2024, 'en-US');
    expect(cal2024.months[1].days).toHaveLength(29);
    expect(cal2024.months[1].leadingEmpty).toBe(3);

    const cal2026 = getAnnualCalendarData({}, {}, 2026, 'en-US');
    expect(cal2026.months[1].days).toHaveLength(28);
    expect(cal2026.months[1].leadingEmpty).toBe(6);

    expect(getWeekdayLabels('tr').map((d) => d.short)).toEqual(['P', 'S', 'Ç', 'P', 'C', 'C', 'P']);
    expect(getWeekdayLabels('en').map((d) => d.short)).toEqual(['M', 'T', 'W', 'T', 'F', 'S', 'S']);
  });

  it('unlocks universal widgets permanently via XP without ever spending XP or duplicating events', () => {
    const initial = syncWidgetUnlocksForXp('u1', 0, { celebrate: false });
    expect(initial.unlockedIds).toEqual([
      'kpi-studied',
      'kpi-time',
      'kpi-pace',
      'kpi-retention',
      'study-activity',
      'study-hours-month',
    ]);
    expect(isWidgetUnlocked('cards-donut', initial.unlockedIds)).toBe(false);

    const at750 = syncWidgetUnlocksForXp('u1', WIDGET_UNLOCK_REQUIREMENTS['cards-donut'], {
      celebrate: true,
    });
    expect(at750.unlockedIds).toContain('cards-donut');
    expect(at750.newlyUnlocked.map((w) => w.widget.id)).toEqual(['cards-donut']);

    const repeat = syncWidgetUnlocksForXp('u1', WIDGET_UNLOCK_REQUIREMENTS['cards-donut'], {
      celebrate: true,
    });
    expect(repeat.newlyUnlocked).toEqual([]);
    expect(ensureMonotonicXp('u1', 100)).toBe(750);

    const next = getNextUnlockableWidget(750, at750.unlockedIds);
    expect(next?.entry.widget.id).toBe('activity-heatmap');
    expect(next?.xpRemaining).toBe(250);
  });

  it('tracks real maturity breakdowns for Activity and Retention without fabricating values', () => {
    const d1 = new Date(2026, 10, 8, 20, 15, 0);
    recordStudyAnswerEvent('u1', 6_000, true, d1, 'mature');
    recordStudyAnswerEvent('u1', 8_000, true, d1, 'young');
    const { hourly, breakdown } = recordStudyAnswerEvent('u1', 10_000, false, d1, 'young');

    const hourlySummary = getTodayHourlyActivity(hourly, undefined, d1);
    expect(hourlySummary.totalCards).toBe(3);
    expect(hourlySummary.firstActiveHour).toBe(20);

    const kpi = getKpiMetrics({}, hourly, {});
    expect(kpi.totalCards).toBe(3);
    expect(kpi.avgSecondsPerCard).toBe(8);

    const combo = getActivityComboSeries({}, hourly, breakdown, '7d', d1);
    expect(combo.totalCards).toBe(3);
    const lastDay = combo.days[combo.days.length - 1];
    expect(lastDay.mature).toBe(1);
    expect(lastDay.relearn).toBe(1);
    expect(lastDay.learningNew).toBe(1);

    const retention = getRetentionSeries({}, breakdown, '7d', d1);
    expect(retention.hasAnyData).toBe(true);
    expect(retention.avgMature).toBe(100);
    expect(retention.avgYoung).toBe(50);
    expect(retention.avgTrue).toBe(67);
    expect(retention.days[0].maturePct).toBeNull();
    expect(retention.days[0].youngPct).toBeNull();

    const monthly = getMonthlyStudyHours({}, hourly, 2026, 'en-US');
    expect(monthly.busiest?.monthIndex).toBe(10);

    const clock = getStudyClockData(hourly);
    expect(clock.busiestHour?.hour).toBe(20);
    expect(clock.busiestDay?.mondayIdx).toBe(6);
  });
});
