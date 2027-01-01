import { beforeEach, describe, expect, it } from 'vitest';
import {
  DEFAULT_DASHBOARD_WIDGETS,
  WIDGET_UNLOCK_REQUIREMENTS,
  getNextUnlockableWidget,
  isWidgetUnlocked,
  loadDashboardWidgets,
  restoreDefaultDashboardWidgets,
  saveDashboardWidgets,
  syncWidgetUnlocksForXp,
} from '../lib/widgetStore';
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

describe('Zekimo Widget Store, Calendar Alignment & Advanced Analytics', () => {
  beforeEach(() => {
    mockLocalStorage();
  });

  it('uses compact non-scrolling default widgets and preserves custom layouts', () => {
    expect(loadDashboardWidgets('u1')).toEqual(DEFAULT_DASHBOARD_WIDGETS);
    expect(DEFAULT_DASHBOARD_WIDGETS).toEqual(['kpi-summary', 'study-activity']);

    saveDashboardWidgets('u1', ['study-hours-month']);
    expect(loadDashboardWidgets('u1')).toEqual(['study-hours-month']);

    saveDashboardWidgets('u1', []);
    expect(loadDashboardWidgets('u1')).toEqual([]);

    expect(restoreDefaultDashboardWidgets('u1')).toEqual(DEFAULT_DASHBOARD_WIDGETS);
  });

  it('aligns Monday-first calendar dates accurately including leap years and single-character weekday labels', () => {
    // 2024 is a leap year; Feb 29, 2024 is a Thursday (Monday-first index 3)
    expect(mondayWeekdayIndex(new Date(2024, 1, 29))).toBe(3);
    // Jan 1, 2027 is a Friday (Monday-first index 4)
    expect(mondayWeekdayIndex(new Date(2027, 0, 1))).toBe(4);
    // Nov 8, 2026 is a Sunday (Monday-first index 6)
    expect(mondayWeekdayIndex(new Date(2026, 10, 8))).toBe(6);

    const cal2024 = getAnnualCalendarData({}, {}, 2024, 'en-US');
    expect(cal2024.months[1].days).toHaveLength(29);
    expect(cal2024.months[1].leadingEmpty).toBe(3); // Feb 1, 2024 = Thursday

    const cal2026 = getAnnualCalendarData({}, {}, 2026, 'en-US');
    expect(cal2026.months[1].days).toHaveLength(28);
    expect(cal2026.months[1].leadingEmpty).toBe(6); // Feb 1, 2026 = Sunday

    expect(getWeekdayLabels('tr').map((d) => d.short)).toEqual(['P', 'S', 'Ç', 'P', 'C', 'C', 'P']);
    expect(getWeekdayLabels('en').map((d) => d.short)).toEqual(['M', 'T', 'W', 'T', 'F', 'S', 'S']);
  });

  it('unlocks new widgets permanently via XP without ever spending XP or duplicating events', () => {
    const initial = syncWidgetUnlocksForXp('u1', 0, { celebrate: false });
    expect(initial.unlockedIds).toEqual(['kpi-summary', 'study-activity', 'study-hours-month']);
    expect(isWidgetUnlocked('cards-donut', initial.unlockedIds)).toBe(false);

    const at750 = syncWidgetUnlocksForXp('u1', WIDGET_UNLOCK_REQUIREMENTS['cards-donut'], {
      celebrate: true,
    });
    expect(at750.unlockedIds).toContain('cards-donut');
    expect(at750.newlyUnlocked.map((w) => w.widget.id)).toEqual(['cards-donut']);

    // Re-syncing never duplicates unlock notifications
    const repeat = syncWidgetUnlocksForXp('u1', WIDGET_UNLOCK_REQUIREMENTS['cards-donut'], {
      celebrate: true,
    });
    expect(repeat.newlyUnlocked).toEqual([]);

    // XP never decreases
    expect(ensureMonotonicXp('u1', 100)).toBe(750);

    const next = getNextUnlockableWidget(750, at750.unlockedIds);
    expect(next?.entry.widget.id).toBe('activity-heatmap');
    expect(next?.xpRemaining).toBe(250);
  });

  it('tracks real maturity breakdowns for Activity (Widget G) and Retention (Widget I) without fabricating values', () => {
    const d1 = new Date(2026, 10, 8, 20, 15, 0); // Sun, Nov 8, 2026 20:15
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

    // Days with no answers remain null (never invented)
    expect(retention.days[0].maturePct).toBeNull();
    expect(retention.days[0].youngPct).toBeNull();

    const monthly = getMonthlyStudyHours({}, hourly, 2026, 'en-US');
    expect(monthly.busiest?.monthIndex).toBe(10);

    const clock = getStudyClockData(hourly);
    expect(clock.busiestHour?.hour).toBe(20);
    expect(clock.busiestDay?.mondayIdx).toBe(6); // Sunday in Monday-first order
  });
});
