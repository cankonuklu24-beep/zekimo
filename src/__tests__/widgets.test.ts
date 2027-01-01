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
  getAnnualCalendarData,
  getKpiMetrics,
  getMonthlyStudyHours,
  getStudyClockData,
  getTodayHourlyActivity,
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

describe('Zekimo Widget Store & Activity Analytics', () => {
  beforeEach(() => {
    mockLocalStorage();
  });

  it('enables two default widgets for new users and preserves custom layouts', () => {
    expect(loadDashboardWidgets('u1')).toEqual(DEFAULT_DASHBOARD_WIDGETS);
    expect(DEFAULT_DASHBOARD_WIDGETS).toEqual(['study-activity', 'study-hours-month']);

    saveDashboardWidgets('u1', ['study-hours-month']);
    expect(loadDashboardWidgets('u1')).toEqual(['study-hours-month']);

    // Empty layout is preserved (not overwritten back to defaults)
    saveDashboardWidgets('u1', []);
    expect(loadDashboardWidgets('u1')).toEqual([]);

    expect(restoreDefaultDashboardWidgets('u1')).toEqual(DEFAULT_DASHBOARD_WIDGETS);
  });

  it('unlocks widgets permanently via cumulative XP without ever spending XP or duplicating events', () => {
    const initial = syncWidgetUnlocksForXp('u1', 0, { celebrate: false });
    expect(initial.unlockedIds).toEqual(['study-activity', 'study-hours-month']);
    expect(isWidgetUnlocked('kpi-summary', initial.unlockedIds)).toBe(false);

    const at500 = syncWidgetUnlocksForXp('u1', WIDGET_UNLOCK_REQUIREMENTS['kpi-summary'], {
      celebrate: true,
    });
    expect(at500.unlockedIds).toContain('kpi-summary');
    expect(at500.newlyUnlocked.map((w) => w.widget.id)).toEqual(['kpi-summary']);

    // Re-syncing never duplicates unlock notifications
    const repeat = syncWidgetUnlocksForXp('u1', WIDGET_UNLOCK_REQUIREMENTS['kpi-summary'], {
      celebrate: true,
    });
    expect(repeat.newlyUnlocked).toEqual([]);

    // XP never decreases
    expect(ensureMonotonicXp('u1', 100)).toBe(500);

    const next = getNextUnlockableWidget(500, at500.unlockedIds);
    expect(next?.entry.widget.id).toBe('activity-heatmap');
    expect(next?.xpRemaining).toBe(500);
  });

  it('tracks real hourly answers and calculates accurate KPI, clock, monthly and calendar summaries', () => {
    const d1 = new Date(2026, 10, 8, 20, 15, 0); // Sun, Nov 8, 2026 20:15
    recordStudyAnswerEvent('u1', 6_000, true, d1);
    const buckets = recordStudyAnswerEvent('u1', 10_000, false, d1);

    const hourly = getTodayHourlyActivity(buckets, undefined, d1);
    expect(hourly.totalCards).toBe(2);
    expect(hourly.firstActiveHour).toBe(20);

    const kpi = getKpiMetrics({}, buckets, {});
    expect(kpi.totalCards).toBe(2);
    expect(kpi.totalDurationMs).toBe(16_000);
    expect(kpi.avgSecondsPerCard).toBe(8);
    expect(kpi.retentionPct).toBe(50);

    const monthly = getMonthlyStudyHours({}, buckets, 2026, 'en-US');
    expect(monthly.busiest?.monthIndex).toBe(10); // November

    const clock = getStudyClockData(buckets);
    expect(clock.busiestHour?.hour).toBe(20);
    expect(clock.busiestDay?.weekday).toBe(0); // Sunday

    const cal = getAnnualCalendarData({}, buckets, 2026, 'en-US');
    expect(cal.months).toHaveLength(12);
    expect(cal.busiestDay?.cards).toBe(2);
    expect(cal.busiestDay?.dateStr).toBe('2026-11-08');
  });
});
