import type { DailyStat, SrsStateRecord, UiLanguage } from '../types/vocab';
import { dateKey } from '../services/vocabStore';

export const ACTIVITY_LOG_KEY = 'osmo_activity_events_v1';
export const DAILY_BREAKDOWN_KEY = 'osmo_daily_breakdown_v1';

export interface HourlyActivityBucket {
  cards: number;
  correct: number;
  durationMs: number;
}

/** Per-day breakdown by card maturity & outcome, powering Activity (Widget G) and Retention (Widget I). */
export interface DailyBreakdownBucket {
  matureCards: number;
  matureCorrect: number;
  youngCards: number;
  youngCorrect: number;
  newCards: number;
  newCorrect: number;
  relearnCards: number;
  durationMs: number;
}

/** Map of `"YYYY-MM-DD|HH"` (local timezone) → aggregated study metrics for that hour. */
export type UserHourlyActivityMap = Record<string, HourlyActivityBucket>;

/** Map of `"YYYY-MM-DD"` (local timezone) → daily card maturity & retention counters. */
export type UserDailyBreakdownMap = Record<string, DailyBreakdownBucket>;

export type CardMaturityBucket = 'new' | 'young' | 'mature';

const MIN_ANSWER_MS = 500;
const MAX_ANSWER_MS = 60_000;
/** Fallback duration per card for historical daily stats recorded before duration tracking existed. */
const FALLBACK_MS_PER_CARD = 8_000;

/** Returns 0 for Monday, 1 for Tuesday, ..., 6 for Sunday (consistent ISO week-start alignment). */
export function mondayWeekdayIndex(d: Date): number {
  return (d.getDay() + 6) % 7;
}

/** Single-character Monday-first weekday labels with full accessible names. */
export function getWeekdayLabels(uiLang: UiLanguage): Array<{ short: string; full: string }> {
  if (uiLang === 'tr') {
    return [
      { short: 'P', full: 'Pazartesi' },
      { short: 'S', full: 'Salı' },
      { short: 'Ç', full: 'Çarşamba' },
      { short: 'P', full: 'Perşembe' },
      { short: 'C', full: 'Cuma' },
      { short: 'C', full: 'Cumartesi' },
      { short: 'P', full: 'Pazar' },
    ];
  }
  return [
    { short: 'M', full: 'Monday' },
    { short: 'T', full: 'Tuesday' },
    { short: 'W', full: 'Wednesday' },
    { short: 'T', full: 'Thursday' },
    { short: 'F', full: 'Friday' },
    { short: 'S', full: 'Saturday' },
    { short: 'S', full: 'Sunday' },
  ];
}

function readJsonMap<T>(key: string): Record<string, T> {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, T>;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function writeJsonMap<T>(key: string, map: Record<string, T>) {
  try {
    localStorage.setItem(key, JSON.stringify(map));
  } catch {
    // storage unavailable
  }
}

export function loadUserActivityLog(userId: string): UserHourlyActivityMap {
  return readJsonMap<UserHourlyActivityMap>(ACTIVITY_LOG_KEY)[userId] ?? {};
}

export function loadUserDailyBreakdown(userId: string): UserDailyBreakdownMap {
  return readJsonMap<UserDailyBreakdownMap>(DAILY_BREAKDOWN_KEY)[userId] ?? {};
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

/** Classifies a card's maturity BEFORE the current answer is applied. */
export function classifyCardMaturity(prevSrs?: SrsStateRecord): CardMaturityBucket {
  if (!prevSrs || prevSrs.reps <= 0) return 'new';
  if (prevSrs.scheduled_days >= 7 || prevSrs.reps >= 3) return 'mature';
  return 'young';
}

/**
 * Records a single evaluated study answer into both the hourly log and daily maturity breakdown.
 * Clamps duration to [0.5s, 60s] so idle tabs never skew study time statistics.
 */
export function recordStudyAnswerEvent(
  userId: string,
  responseMs: number,
  isCorrect: boolean,
  now: Date = new Date(),
  maturity: CardMaturityBucket = 'new',
): { hourly: UserHourlyActivityMap; breakdown: UserDailyBreakdownMap } {
  const clampedMs = Math.min(
    MAX_ANSWER_MS,
    Math.max(MIN_ANSWER_MS, Math.round(Number.isFinite(responseMs) ? responseMs : 4000)),
  );

  // 1. Hourly bucket
  const allHourly = readJsonMap<UserHourlyActivityMap>(ACTIVITY_LOG_KEY);
  const userHourly: UserHourlyActivityMap = { ...(allHourly[userId] ?? {}) };
  const hKey = makeHourKey(now);
  const prevH = userHourly[hKey] ?? { cards: 0, correct: 0, durationMs: 0 };
  userHourly[hKey] = {
    cards: prevH.cards + 1,
    correct: prevH.correct + (isCorrect ? 1 : 0),
    durationMs: prevH.durationMs + clampedMs,
  };
  allHourly[userId] = userHourly;
  writeJsonMap(ACTIVITY_LOG_KEY, allHourly);

  // 2. Daily maturity / retention breakdown
  const allBreak = readJsonMap<UserDailyBreakdownMap>(DAILY_BREAKDOWN_KEY);
  const userBreak: UserDailyBreakdownMap = { ...(allBreak[userId] ?? {}) };
  const dKey = dateKey(now);
  const prevB: DailyBreakdownBucket = userBreak[dKey] ?? {
    matureCards: 0,
    matureCorrect: 0,
    youngCards: 0,
    youngCorrect: 0,
    newCards: 0,
    newCorrect: 0,
    relearnCards: 0,
    durationMs: 0,
  };
  const nextB: DailyBreakdownBucket = {
    ...prevB,
    durationMs: prevB.durationMs + clampedMs,
    relearnCards: prevB.relearnCards + (isCorrect ? 0 : 1),
  };
  if (maturity === 'mature') {
    nextB.matureCards += 1;
    if (isCorrect) nextB.matureCorrect += 1;
  } else if (maturity === 'young') {
    nextB.youngCards += 1;
    if (isCorrect) nextB.youngCorrect += 1;
  } else {
    nextB.newCards += 1;
    if (isCorrect) nextB.newCorrect += 1;
  }
  userBreak[dKey] = nextB;
  allBreak[userId] = userBreak;
  writeJsonMap(DAILY_BREAKDOWN_KEY, allBreak);

  return { hourly: userHourly, breakdown: userBreak };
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
  const byDate = new Map<string, { cards: number; durationMs: number }>();

  for (const [key, bucket] of Object.entries(hourlyBuckets)) {
    const parsed = parseHourKey(key);
    if (!parsed) continue;
    const prev = byDate.get(parsed.dateStr) ?? { cards: 0, durationMs: 0 };
    prev.cards += bucket.cards;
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
      const lowLapseShare =
        reviewed.filter((s) => s.lapses <= Math.max(1, Math.floor(s.reps / 3))).length / reviewed.length;
      retentionPct = Math.round((accuracy * 0.7 + lowLapseShare * 0.3) * 100);
    } else {
      retentionPct = Math.round(accuracy * 100);
    }
    retentionPct = Math.min(100, Math.max(0, retentionPct));
  }

  const starRating =
    retentionPct === null ? 0 : Math.max(1, Math.min(5, Math.round((retentionPct / 100) * 5)));

  return {
    totalCards,
    totalDurationMs,
    avgSecondsPerCard,
    retentionPct,
    starRating,
  };
}

export interface MonthlyHoursRecord {
  monthIndex: number;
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
  /** matrix[mondayWeekday 0=Mon..6=Sun][hour 0..23] = durationMs */
  matrix: number[][];
  maxCellMs: number;
  busiestHour: { hour: number; durationMs: number } | null;
  busiestDay: { mondayIdx: number; durationMs: number } | null;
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
    const mondayIdx = mondayWeekdayIndex(new Date(y, m - 1, d));
    matrix[mondayIdx][parsed.hour] += bucket.durationMs;
    byHour[parsed.hour] += bucket.durationMs;
    byDay[mondayIdx] += bucket.durationMs;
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

  let busiestDay: { mondayIdx: number; durationMs: number } | null = null;
  for (let d = 0; d < 7; d++) {
    if (byDay[d] > (busiestDay?.durationMs ?? 0)) {
      busiestDay = { mondayIdx: d, durationMs: byDay[d] };
    }
  }

  return { matrix, maxCellMs, busiestHour, busiestDay };
}

export interface CalendarMonthBlock {
  monthIndex: number;
  label: string;
  /** Number of empty leading cells before day 1 under Monday-first week alignment (Mon=0..Sun=6). */
  leadingEmpty: number;
  days: Array<{
    day: number;
    dateStr: string;
    weekdayIdx: number;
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
        weekdayIdx: mondayWeekdayIndex(d),
        cards,
        durationMs: hit?.durationMs ?? 0,
        level: intensityLevel(cards, maxCards),
      };
    });
    return {
      monthIndex: m,
      label,
      leadingEmpty: mondayWeekdayIndex(firstDay),
      days,
    };
  });

  return { months, busiestDay: busiest };
}

export type DateRangePreset = '7d' | '30d' | '90d' | '365d';

export function daysForRange(range: DateRangePreset): number {
  switch (range) {
    case '7d':
      return 7;
    case '30d':
      return 30;
    case '90d':
      return 90;
    case '365d':
      return 365;
  }
}

export interface ActivityComboDay {
  date: Date;
  dateStr: string;
  mature: number;
  relearn: number;
  learningNew: number;
  totalCards: number;
  minutes: number;
  cumulativeCards: number;
  cumulativeMinutes: number;
}

/**
 * Builds daily stacked-category + cumulative series for Widget G (ACTIVITY).
 * Uses real `dailyBreakdown` wherever available and seamlessly incorporates historical `dailyStats`.
 */
export function getActivityComboSeries(
  dailyStats: Record<string, DailyStat>,
  hourlyBuckets: UserHourlyActivityMap,
  dailyBreakdown: UserDailyBreakdownMap,
  range: DateRangePreset,
  now: Date = new Date(),
): {
  days: ActivityComboDay[];
  avgCards: number;
  avgMinutes: number;
  maxDailyCards: number;
  maxDailyMinutes: number;
  totalCards: number;
  totalMinutes: number;
} {
  const count = daysForRange(range);
  const merged = getMergedDailyActivity(dailyStats, hourlyBuckets);
  const end = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  const days: ActivityComboDay[] = [];
  let cumCards = 0;
  let cumMinutes = 0;
  let maxDailyCards = 0;
  let maxDailyMinutes = 0;

  for (let i = count - 1; i >= 0; i--) {
    const d = new Date(end);
    d.setDate(end.getDate() - i);
    const ds = dateKey(d);
    const br = dailyBreakdown[ds];
    const stat = dailyStats[ds];
    const m = merged.get(ds);

    let mature = 0;
    let relearn = 0;
    let learningNew = 0;
    let minutes = 0;

    if (br) {
      mature = br.matureCorrect;
      relearn = br.relearnCards;
      learningNew = br.youngCorrect + br.newCorrect;
      minutes = br.durationMs / 60_000;
    } else if (stat && Math.max(stat.words_studied, stat.total_answers) > 0) {
      const total = Math.max(stat.words_studied, stat.total_answers);
      relearn = Math.max(0, stat.total_answers - stat.correct_answers);
      learningNew = Math.max(0, total - relearn);
      minutes = (m?.durationMs ?? total * FALLBACK_MS_PER_CARD) / 60_000;
    } else if (m && m.cards > 0) {
      learningNew = m.cards;
      minutes = m.durationMs / 60_000;
    }

    const totalCards = mature + relearn + learningNew;
    cumCards += totalCards;
    cumMinutes += minutes;
    if (totalCards > maxDailyCards) maxDailyCards = totalCards;
    if (minutes > maxDailyMinutes) maxDailyMinutes = minutes;

    days.push({
      date: d,
      dateStr: ds,
      mature,
      relearn,
      learningNew,
      totalCards,
      minutes,
      cumulativeCards: cumCards,
      cumulativeMinutes: cumMinutes,
    });
  }

  return {
    days,
    avgCards: count > 0 ? cumCards / count : 0,
    avgMinutes: count > 0 ? cumMinutes / count : 0,
    maxDailyCards,
    maxDailyMinutes,
    totalCards: cumCards,
    totalMinutes: cumMinutes,
  };
}

export interface RetentionDayPoint {
  date: Date;
  dateStr: string;
  volume: number;
  allPct: number | null;
  youngPct: number | null;
  maturePct: number | null;
  truePct: number | null;
}

/**
 * Builds real retention percentages over `range` for Widget I (RETENTION).
 * Returns `null` on days with zero answers for a given cohort — never fabricates percentages.
 */
export function getRetentionSeries(
  dailyStats: Record<string, DailyStat>,
  dailyBreakdown: UserDailyBreakdownMap,
  range: DateRangePreset,
  now: Date = new Date(),
): {
  days: RetentionDayPoint[];
  maxVolume: number;
  avgAll: number | null;
  avgYoung: number | null;
  avgMature: number | null;
  avgTrue: number | null;
  hasAnyData: boolean;
} {
  const count = daysForRange(range);
  const end = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const days: RetentionDayPoint[] = [];

  let maxVolume = 0;
  let allNum = 0;
  let allDen = 0;
  let youngNum = 0;
  let youngDen = 0;
  let matureNum = 0;
  let matureDen = 0;
  let trueNum = 0;
  let trueDen = 0;

  for (let i = count - 1; i >= 0; i--) {
    const d = new Date(end);
    d.setDate(end.getDate() - i);
    const ds = dateKey(d);
    const br = dailyBreakdown[ds];
    const stat = dailyStats[ds];

    let volume = 0;
    let allPct: number | null = null;
    let youngPct: number | null = null;
    let maturePct: number | null = null;
    let truePct: number | null = null;

    if (br) {
      const total = br.matureCards + br.youngCards + br.newCards;
      const totalCorrect = br.matureCorrect + br.youngCorrect + br.newCorrect;
      volume = total;
      if (total > 0) {
        allPct = Math.round((totalCorrect / total) * 100);
        allNum += totalCorrect;
        allDen += total;
      }
      if (br.youngCards > 0) {
        youngPct = Math.round((br.youngCorrect / br.youngCards) * 100);
        youngNum += br.youngCorrect;
        youngDen += br.youngCards;
      }
      if (br.matureCards > 0) {
        maturePct = Math.round((br.matureCorrect / br.matureCards) * 100);
        matureNum += br.matureCorrect;
        matureDen += br.matureCards;
      }
      const reviewDen = br.youngCards + br.matureCards;
      if (reviewDen > 0) {
        const reviewNum = br.youngCorrect + br.matureCorrect;
        truePct = Math.round((reviewNum / reviewDen) * 100);
        trueNum += reviewNum;
        trueDen += reviewDen;
      }
    } else if (stat && stat.total_answers > 0) {
      volume = stat.total_answers;
      allPct = Math.round((stat.correct_answers / stat.total_answers) * 100);
      allNum += stat.correct_answers;
      allDen += stat.total_answers;
    }

    if (volume > maxVolume) maxVolume = volume;
    days.push({ date: d, dateStr: ds, volume, allPct, youngPct, maturePct, truePct });
  }

  return {
    days,
    maxVolume,
    avgAll: allDen > 0 ? Math.round((allNum / allDen) * 100) : null,
    avgYoung: youngDen > 0 ? Math.round((youngNum / youngDen) * 100) : null,
    avgMature: matureDen > 0 ? Math.round((matureNum / matureDen) * 100) : null,
    avgTrue: trueDen > 0 ? Math.round((trueNum / trueDen) * 100) : null,
    hasAnyData: allDen > 0,
  };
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
