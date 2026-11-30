// Stats math for the Log screen. Pure functions only (no React, no saving),
// so they are easy to test. All dates use the phone's local time zone.
// Weeks start on Monday. A session counts on the day (and hour) it started.

import { MONTHS } from '../tasks/logic';

export type Period = 'day' | 'week' | 'month' | 'year';

/** The few session fields stats need. */
export interface StatSession {
  startedAt: number;
  minutes: number;
  success: boolean;
  tagId?: string | null;
}

export interface Bar {
  label: string; // short label under the bar ('' = no label, keeps the axis tidy)
  minutes: number;
}

export interface TagSlice {
  tagId: string | null; // null = "Untagged"
  minutes: number;
  pct: number; // 0-100, rounded
}

export interface PeriodStats {
  start: number; // first millisecond of the period
  end: number; // first millisecond AFTER the period
  bars: Bar[];
  bestIndex: number; // bar with the most minutes, -1 if all empty
  totalMinutes: number; // successful sessions only
  successCount: number;
  failCount: number;
  successRate: number; // 0-100, rounded
  byTag: TagSlice[]; // biggest first
}

/** Start and end of the period that contains `anchor`. */
export function periodRange(period: Period, anchor: number): { start: number; end: number } {
  const a = new Date(anchor);
  let s: Date;
  let e: Date;
  if (period === 'day') {
    s = new Date(a.getFullYear(), a.getMonth(), a.getDate());
    e = new Date(a.getFullYear(), a.getMonth(), a.getDate() + 1);
  } else if (period === 'week') {
    const back = (a.getDay() + 6) % 7; // days since Monday
    s = new Date(a.getFullYear(), a.getMonth(), a.getDate() - back);
    e = new Date(a.getFullYear(), a.getMonth(), a.getDate() - back + 7);
  } else if (period === 'month') {
    s = new Date(a.getFullYear(), a.getMonth(), 1);
    e = new Date(a.getFullYear(), a.getMonth() + 1, 1);
  } else {
    s = new Date(a.getFullYear(), 0, 1);
    e = new Date(a.getFullYear() + 1, 0, 1);
  }
  return { start: s.getTime(), end: e.getTime() };
}

/** Moves the anchor one period back (-1) or forward (+1). */
export function shiftAnchor(period: Period, anchor: number, delta: number): number {
  const a = new Date(periodRange(period, anchor).start);
  if (period === 'day') a.setDate(a.getDate() + delta);
  else if (period === 'week') a.setDate(a.getDate() + 7 * delta);
  else if (period === 'month') a.setMonth(a.getMonth() + delta);
  else a.setFullYear(a.getFullYear() + delta);
  return a.getTime();
}

/** True if the period containing `anchor` also contains `now` (so "next" is not allowed). */
export function isCurrentPeriod(period: Period, anchor: number, now: number): boolean {
  const { start, end } = periodRange(period, anchor);
  return now >= start && now < end;
}

/** Human title for a period, e.g. "Mon 3 Dec 2026", "1 Dec - 7 Dec 2026", "December 2026", "2026". */
export function periodTitle(period: Period, anchor: number): string {
  const { start, end } = periodRange(period, anchor);
  const s = new Date(start);
  if (period === 'day') {
    const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    return `${days[s.getDay()]} ${s.getDate()} ${MONTHS[s.getMonth()]} ${s.getFullYear()}`;
  }
  if (period === 'week') {
    const last = new Date(end - 1);
    return `${s.getDate()} ${MONTHS[s.getMonth()]} - ${last.getDate()} ${MONTHS[last.getMonth()]} ${last.getFullYear()}`;
  }
  if (period === 'month') return `${FULL_MONTHS[s.getMonth()]} ${s.getFullYear()}`;
  return String(s.getFullYear());
}

const FULL_MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/** Empty bars for a period, with labels. */
function emptyBars(period: Period, start: number): Bar[] {
  if (period === 'day') return Array.from({ length: 24 }, (_, h) => ({ label: h % 6 === 0 ? String(h) : '', minutes: 0 }));
  if (period === 'week') return ['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((label) => ({ label, minutes: 0 }));
  if (period === 'year') return MONTHS.map((m) => ({ label: m[0], minutes: 0 }));
  const s = new Date(start);
  const days = new Date(s.getFullYear(), s.getMonth() + 1, 0).getDate(); // 28-31
  return Array.from({ length: days }, (_, i) => ({ label: i === 0 || (i + 1) % 5 === 0 ? String(i + 1) : '', minutes: 0 }));
}

/** Which bar a session start time falls in. */
function barIndex(period: Period, t: number): number {
  const d = new Date(t);
  if (period === 'day') return d.getHours();
  if (period === 'week') return (d.getDay() + 6) % 7;
  if (period === 'month') return d.getDate() - 1;
  return d.getMonth();
}

/** Sessions that started inside the period containing `anchor`. */
export function sessionsInPeriod<T extends StatSession>(sessions: T[], period: Period, anchor: number): T[] {
  const { start, end } = periodRange(period, anchor);
  return sessions.filter((s) => s.startedAt >= start && s.startedAt < end);
}

/**
 * All the numbers for one period.
 * `knownTagIds`: tags that still exist. Sessions with a deleted tag go to "Untagged" (null).
 */
export function aggregate(sessions: StatSession[], period: Period, anchor: number, knownTagIds?: string[]): PeriodStats {
  const { start, end } = periodRange(period, anchor);
  const bars = emptyBars(period, start);
  const known = knownTagIds ? new Set(knownTagIds) : null;
  const tagMinutes = new Map<string | null, number>();
  let totalMinutes = 0;
  let successCount = 0;
  let failCount = 0;

  for (const s of sessions) {
    if (s.startedAt < start || s.startedAt >= end) continue;
    if (!s.success) {
      failCount++;
      continue;
    }
    const min = Math.max(0, s.minutes || 0);
    successCount++;
    totalMinutes += min;
    const i = barIndex(period, s.startedAt);
    if (bars[i]) bars[i].minutes += min;
    let tag = s.tagId ?? null;
    if (tag && known && !known.has(tag)) tag = null;
    tagMinutes.set(tag, (tagMinutes.get(tag) ?? 0) + min);
  }

  let bestIndex = -1;
  bars.forEach((b, i) => {
    if (b.minutes > 0 && (bestIndex < 0 || b.minutes > bars[bestIndex].minutes)) bestIndex = i;
  });

  const byTag: TagSlice[] = [...tagMinutes.entries()]
    .map(([tagId, minutes]) => ({ tagId, minutes, pct: totalMinutes ? Math.round((minutes / totalMinutes) * 100) : 0 }))
    .sort((a, b) => b.minutes - a.minutes);

  const count = successCount + failCount;
  return {
    start,
    end,
    bars,
    bestIndex,
    totalMinutes,
    successCount,
    failCount,
    successRate: count ? Math.round((successCount / count) * 100) : 0,
    byTag,
  };
}

/** Days in a row (ending today, or yesterday if today has nothing yet) with a successful session. */
export function streakDays(sessions: StatSession[], now: number): number {
  const key = (t: number) => new Date(t).toDateString();
  const days = new Set(sessions.filter((s) => s.success).map((s) => key(s.startedAt)));
  const d = new Date(now);
  if (!days.has(d.toDateString())) d.setDate(d.getDate() - 1);
  let streak = 0;
  while (days.has(d.toDateString())) {
    streak++;
    d.setDate(d.getDate() - 1);
  }
  return streak;
}
