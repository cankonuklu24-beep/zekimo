import type { DailyStat, SrsStateRecord, UiLanguage } from '../types/vocab';
import { dateKey } from '../services/vocabStore';

export const ACTIVITY_LOG_KEY = 'osmo_activity_events_v1';

export interface HourlyActivityBucket {
  cards: number;
  correct: number;
  durationMs: number;
}

/** Map of `"YYYY-MM-DD|HH"` (local timezone) → aggregated study metrics for that hour. */
export type UserHourlyActivityMap = Record<string, HourlyActivityBucket>;

const MIN_ANSWER_MS = 500;
const MAX_ANSWER_MS = 60_000;
/** Fallback duration per card for historical daily stats recorded before duration tracking existed. */
const FALLBACK_MS_PER_CARD = 8_000;

function readAllLogs(): Record<string, UserHourlyActivityMap> {
  try {
    const raw = localStorage.getItem(ACTIVITY_LOG_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, UserHourlyActivityMap>;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function writeAllLogs(all: Record<string, UserHourlyActivityMap>) {
  try {
    localStorage.setItem(ACTIVITY_LOG_KEY, JSON.stringify(all));
  } catch {
    // storage unavailable
  }
}

export function loadUserActivityLog(userId: string): UserHourlyActivityMap {
  return readAllLogs()[userId] ?? {};
}

export function makeHourKey(d: Date): string {
  const hh = String(d.getHours()).padStart(2, '0');
  return `${dateKey(d)}|${hh}`;
}

export function parseHourKey(key: string): { dateStr: string; hour: number } | null {
  const [dateStr, hh] = key.split('|');
  const hour = Number(hh);
  if (!dateStr || !Number.isInteger(hour) || hour < 0 || hour > 23) return null;
  return { dateStr, hour };
}

/**
 * Records a single evaluated study answer into the user's local-time hourly bucket.
 * Clamps duration to [0.5s, 60s] so idle tabs never skew study time statistics.
 */
export function recordStudyAnswerEvent(
  userId: string,
  responseMs: number,
  isCorrect: boolean,
  now: Date = new Date(),
): UserHourlyActivityMap {
  const clampedMs = Math.min(MAX_ANSWER_MS, Math.max(MIN_ANSWER_MS, Math.round(Number.isFinite(responseMs) ? responseMs : 4000)));
  const all = readAllLogs();
  const userMap: UserHourlyActivityMap = { ...(all[userId] ?? {}) };
  const key = makeHourKey(now);
  const prev = userMap[key] ?? { cards: 0, correct: 0, durationMs: 0 };
  userMap[key] = {
    cards: prev.cards + 1,
    correct: prev.correct + (isCorrect ? 1 : 0),
    durationMs: prev.durationMs + clampedMs,
  };
  all[userId] = userMap;
  writeAllLogs(all);
  return userMap;
}

export interface DayActivityPoint {
  dateStr: string;
  cards: number;
  durationMs: number;
}

/**
 * Merges historical `dailyStats` with granular `hourlyBuckets` without double-counting.
 * Preserves all past days from `dailyStats` while using exact tracked durations wherever recorded.
 */
export function getMergedDailyActivity(
  dailyStats: Record<string, DailyStat>,
  hourlyBuckets: UserHourlyActivityMap,
): Map<string, DayActivityPoint> {
  const byDate = new Map<string, { cards: number; durationMs: number; trackedCards: number }>();

  for (const [key, bucket] of Object.entries(hourlyBuckets)) {
    const parsed = parseHourKey(key);
    if (!parsed) continue;
    const prev = byDate.get(parsed.dateStr) ?? { cards: 0, durationMs: 0, trackedCards: 0 };
    prev.cards += bucket.cards;
    prev.trackedCards += bucket.cards;
    prev.durationMs += bucket.durationMs;
    byDate.set(parsed.dateStr, prev);
  }

  for (const [dateStr, stat] of Object.entries(dailyStats)) {
    const statCards = Math.max(stat.words_studied, stat.total_answers);
    if (statCards <= 0) continue;
    const existing = byDate.get(dateStr);
    if (!existing) {
      byDate.set(dateStr, {
        cards: statCards,
        durationMs: statCards * FALLBACK_MS_PER_CARD,
        trackedCards: 0,
      });
    } else if (statCards > existing.cards) {
      const extra = statCards - existing.cards;
      existing.cards = statCards;
      existing.durationMs += extra * FALLBACK_MS_PER_CARD;
    }
  }

  const out = new Map<string, DayActivityPoint>();
  for (const [dateStr, val] of byDate.entries()) {
    out.set(dateStr, { dateStr, cards: val.cards, durationMs: val.durationMs });
  }
  return out;
}

/** Quantizes an activity value into 0..4 intensity levels relative to `maxVal`. */
export function intensityLevel(value: number, maxVal: number): 0 | 1 | 2 | 3 | 4 {
  if (value <= 0) return 0;
  if (maxVal <= 1) return 4;
  const ratio = value / maxVal;
  if (ratio <= 0.25) return 1;
  if (ratio <= 0.5) return 2;
  if (ratio <= 0.78) return 3;
  return 4;
}

export interface TodayHourlySummary {
  hours: Array<{ hour: number; cards: number; durationMs: number }>;
  totalCards: number;
  totalMinutes: number;
  firstActiveHour: number | null;
  currentHour: number;
  maxCards: number;
}

export function getTodayHourlyActivity(
  hourlyBuckets: UserHourlyActivityMap,
  todayStat?: DailyStat,
  now: Date = new Date(),
): TodayHourlySummary {
  const today = dateKey(now);
  const currentHour = now.getHours();
  const hours = Array.from({ length: 24 }, (_, hour) => {
    const key = `${today}|${String(hour).padStart(2, '0')}`;
    const b = hourlyBuckets[key];
    return {
      hour,
      cards: b?.cards ?? 0,
      durationMs: b?.durationMs ?? 0,
    };
  });

  let bucketCards = 0;
  let bucketMs = 0;
  let firstActiveHour: number | null = null;
  let maxCards = 0;

  for (const h of hours) {
    if (h.cards > 0) {
      if (firstActiveHour === null) firstActiveHour = h.hour;
      bucketCards += h.cards;
      bucketMs += h.durationMs;
      if (h.cards > maxCards) maxCards = h.cards;
    }
  }

  // If today has cards in dailyStat from before hourly tracking existed, keep totals accurate
  const statCards = todayStat ? Math.max(todayStat.words_studied, todayStat.total_answers) : 0;
  const totalCards = Math.max(bucketCards, statCards);
  const totalMs =
    bucketCards >= statCards
      ? bucketMs
      : bucketMs + (statCards - bucketCards) * FALLBACK_MS_PER_CARD;

  return {
    hours,
    totalCards,
    totalMinutes: Math.round(totalMs / 60_000),
    firstActiveHour,
    currentHour,
    maxCards,
  };
}

export interface KpiMetrics {
  totalCards: number;
  totalDurationMs: number;
  avgSecondsPerCard: number | null;
  retentionPct: number | null;
  starRating: number;
}

export function getKpiMetrics(
  dailyStats: Record<string, DailyStat>,
  hourlyBuckets: UserHourlyActivityMap,
  srsMap: Record<string, SrsStateRecord>,
): KpiMetrics {
  const merged = getMergedDailyActivity(dailyStats, hourlyBuckets);
  let totalCards = 0;
  let totalDurationMs = 0;
  for (const day of merged.values()) {
    totalCards += day.cards;
    totalDurationMs += day.durationMs;
  }

  let correctAnswers = 0;
  let totalAnswers = 0;
  for (const stat of Object.values(dailyStats)) {
    correctAnswers += stat.correct_answers;
    totalAnswers += stat.total_answers;
  }
  if (totalAnswers === 0) {
    for (const b of Object.values(hourlyBuckets)) {
      correctAnswers += b.correct;
      totalAnswers += b.cards;
    }
  }

  const avgSecondsPerCard = totalCards > 0 ? totalDurationMs / 1000 / totalCards : null;

  let retentionPct: number | null = null;
  if (totalAnswers > 0) {
    const accuracy = correctAnswers / totalAnswers;
    const srsValues = Object.values(srsMap);
    const reviewed = srsValues.filter((s) => s.reps > 0);
    if (reviewed.length >= 5) {
      const lowLapseShare = reviewed.filter((s) => s.lapses <= Math.max(1, Math.floor(s.reps / 3))).length / reviewed.length;
      retentionPct = Math.round((accuracy * 0.7 + lowLapseShare * 0.3) * 100);
    } else {
      retentionPct = Math.round(accuracy * 100);
    }
    retentionPct = Math.min(100, Math.max(0, retentionPct));
  }

  const starRating =
    retentionPct === null
      ? 0
      : Math.max(1, Math.min(5, Math.round((retentionPct / 100) * 5)));

  return {
    totalCards,
    totalDurationMs,
    avgSecondsPerCard,
    retentionPct,
    starRating,
  };
}

export interface MonthlyHoursRecord {
  monthIndex: number; // 0..11
  shortLabel: string;
  longLabel: string;
  year: number;
  durationMs: number;
  cards: number;
}

export function getMonthlyStudyHours(
  dailyStats: Record<string, DailyStat>,
  hourlyBuckets: UserHourlyActivityMap,
  year: number,
  localeTag: string,
): { months: MonthlyHoursRecord[]; busiest: MonthlyHoursRecord | null; maxDurationMs: number } {
  const merged = getMergedDailyActivity(dailyStats, hourlyBuckets);
  const months: MonthlyHoursRecord[] = Array.from({ length: 12 }, (_, m) => {
    const sample = new Date(year, m, 15);
    return {
      monthIndex: m,
      shortLabel: sample.toLocaleDateString(localeTag, { month: 'short' }),
      longLabel: sample.toLocaleDateString(localeTag, { month: 'long' }),
      year,
      durationMs: 0,
      cards: 0,
    };
  });

  const prefix = `${year}-`;
  for (const day of merged.values()) {
    if (!day.dateStr.startsWith(prefix)) continue;
    const monthNum = Number(day.dateStr.slice(5, 7)) - 1;
    if (monthNum >= 0 && monthNum < 12) {
      months[monthNum].durationMs += day.durationMs;
      months[monthNum].cards += day.cards;
    }
  }

  let busiest: MonthlyHoursRecord | null = null;
  let maxDurationMs = 0;
  for (const rec of months) {
    if (rec.durationMs > maxDurationMs) {
      maxDurationMs = rec.durationMs;
      busiest = rec;
    }
  }

  return { months, busiest, maxDurationMs };
}

export interface StudyClockData {
  /** matrix[weekday 0=Sun..6=Sat][hour 0..23] = durationMs */
  matrix: number[][];
  maxCellMs: number;
  busiestHour: { hour: number; durationMs: number } | null;
  busiestDay: { weekday: number; durationMs: number } | null;
}

export function getStudyClockData(hourlyBuckets: UserHourlyActivityMap): StudyClockData {
  const matrix = Array.from({ length: 7 }, () => Array.from({ length: 24 }, () => 0));
  const byHour = Array.from({ length: 24 }, () => 0);
  const byDay = Array.from({ length: 7 }, () => 0);

  for (const [key, bucket] of Object.entries(hourlyBuckets)) {
    if (bucket.durationMs <= 0) continue;
    const parsed = parseHourKey(key);
    if (!parsed) continue;
    const [y, m, d] = parsed.dateStr.split('-').map(Number);
    if (!y || !m || !d) continue;
    const weekday = new Date(y, m - 1, d).getDay(); // 0=Sun..6=Sat
    matrix[weekday][parsed.hour] += bucket.durationMs;
    byHour[parsed.hour] += bucket.durationMs;
    byDay[weekday] += bucket.durationMs;
  }

  let maxCellMs = 0;
  for (let d = 0; d < 7; d++) {
    for (let h = 0; h < 24; h++) {
      if (matrix[d][h] > maxCellMs) maxCellMs = matrix[d][h];
    }
  }

  let busiestHour: { hour: number; durationMs: number } | null = null;
  for (let h = 0; h < 24; h++) {
    if (byHour[h] > (busiestHour?.durationMs ?? 0)) {
      busiestHour = { hour: h, durationMs: byHour[h] };
    }
  }

  let busiestDay: { weekday: number; durationMs: number } | null = null;
  for (let d = 0; d < 7; d++) {
    if (byDay[d] > (busiestDay?.durationMs ?? 0)) {
      busiestDay = { weekday: d, durationMs: byDay[d] };
    }
  }

  return { matrix, maxCellMs, busiestHour, busiestDay };
}

export interface CalendarMonthBlock {
  monthIndex: number;
  label: string;
  /** Number of empty cells before day 1 (Sunday=0 .. Saturday=6). */
  leadingEmpty: number;
  days: Array<{
    day: number;
    dateStr: string;
    cards: number;
    durationMs: number;
    level: 0 | 1 | 2 | 3 | 4;
  }>;
}

export function getAnnualCalendarData(
  dailyStats: Record<string, DailyStat>,
  hourlyBuckets: UserHourlyActivityMap,
  year: number,
  localeTag: string,
): {
  months: CalendarMonthBlock[];
  busiestDay: { date: Date; dateStr: string; cards: number; durationMs: number } | null;
} {
  const merged = getMergedDailyActivity(dailyStats, hourlyBuckets);
  const prefix = `${year}-`;
  let maxCards = 0;
  let busiest: { date: Date; dateStr: string; cards: number; durationMs: number } | null = null;

  for (const day of merged.values()) {
    if (!day.dateStr.startsWith(prefix)) continue;
    if (day.cards > maxCards) {
      maxCards = day.cards;
      const [y, m, d] = day.dateStr.split('-').map(Number);
      busiest = {
        date: new Date(y, m - 1, d),
        dateStr: day.dateStr,
        cards: day.cards,
        durationMs: day.durationMs,
      };
    }
  }

  const months: CalendarMonthBlock[] = Array.from({ length: 12 }, (_, m) => {
    const firstDay = new Date(year, m, 1);
    const daysInMonth = new Date(year, m + 1, 0).getDate();
    const label = firstDay.toLocaleDateString(localeTag, { month: 'short' });
    const days = Array.from({ length: daysInMonth }, (_, i) => {
      const dayNum = i + 1;
      const d = new Date(year, m, dayNum);
      const ds = dateKey(d);
      const hit = merged.get(ds);
      const cards = hit?.cards ?? 0;
      return {
        day: dayNum,
        dateStr: ds,
        cards,
        durationMs: hit?.durationMs ?? 0,
        level: intensityLevel(cards, maxCards),
      };
    });
    return {
      monthIndex: m,
      label,
      leadingEmpty: firstDay.getDay(),
      days,
    };
  });

  return { months, busiestDay: busiest };
}

export function formatDurationReadable(ms: number, uiLang: UiLanguage): string {
  if (ms <= 0) return uiLang === 'tr' ? '0 dk' : '0m';
  const totalMin = Math.round(ms / 60_000);
  if (totalMin < 1) {
    const sec = Math.max(1, Math.round(ms / 1000));
    return uiLang === 'tr' ? `${sec} sn` : `${sec}s`;
  }
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  if (h === 0) return uiLang === 'tr' ? `${m} dk` : `${m}m`;
  if (m === 0) return uiLang === 'tr' ? `${h} sa` : `${h}h`;
  return uiLang === 'tr' ? `${h} sa ${m} dk` : `${h}h ${m}m`;
}

export function formatHoursBadge(ms: number, uiLang: UiLanguage): string {
  if (ms <= 0) return '';
  const totalMin = Math.round(ms / 60_000);
  if (totalMin < 60) {
    const mins = Math.max(1, totalMin);
    return uiLang === 'tr' ? `${mins}dk` : `${mins}m`;
  }
  const hours = Math.round(ms / 3_600_000);
  return uiLang === 'tr' ? `${Math.max(1, hours)}sa` : `${Math.max(1, hours)}h`;
}
