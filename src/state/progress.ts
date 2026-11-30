// "Reasons to come back": daily/weekly quests, achievements and the monthly goal.
// Pure functions only (no React, no saving), so they are easy to test.
// The numbers (targets, rewards) live in src/data/ (game-developer's files).

import { ACHIEVEMENTS, Achievement } from '../data/achievements';
import { BUDDIES } from '../data/buddies';
import { DECOR, SLOT_LABELS, Slot, findGift } from '../data/catalog';
import { clampMonthlyGoal, monthlyGoalReward, suggestMonthlyGoal } from '../data/goals';
import { DAILY_QUESTS, DAILY_QUEST_COUNT, Quest, QuestPeriod, WEEKLY_QUESTS, WEEKLY_QUEST_COUNT, dayKey, findQuest, pickQuests, weekKey } from '../data/quests';
import { LetterText, WeekStats, writeLetter } from '../data/letters';
import { aggregate, periodRange, periodTitle, sessionsInPeriod, streakDays } from '../stats/aggregate';
import { activeBuddy, activeName } from './buddy';
import type { Session, State } from './store';
import type { Task } from '../tasks/logic';

// ---------------------------------------------------------------------------
// Quests
// ---------------------------------------------------------------------------

/** What happened during one day (or one week). Quests read their progress from here. */
export interface Counters {
  focusMin: number; // successful focus minutes
  sessions: number; // successful sessions
  noPause: number; // successful sessions that never paused
  longest: number; // longest successful session (minutes)
  fails: number; // failed / given-up sessions
  overtime: number; // "Keep going" extra minutes
  tasksDone: number;
  tags: string[]; // different tags focused on
  sold: number; // items sold
  spent: number; // caps spent in the shop
  mystery: number; // mystery boxes opened
  days: string[]; // different days with a successful session
}

export interface QuestSet {
  key: string; // '2026-11-30' (daily) or '2026-W49' (weekly)
  ids: string[]; // the quests drawn for this period
  claimed: string[]; // quests already paid
  c: Counters; // progress, counted only since this set was drawn
}

export interface QuestState {
  daily: QuestSet | null;
  weekly: QuestSet | null;
}

export const emptyCounters = (): Counters => ({
  focusMin: 0,
  sessions: 0,
  noPause: 0,
  longest: 0,
  fails: 0,
  overtime: 0,
  tasksDone: 0,
  tags: [],
  sold: 0,
  spent: 0,
  mystery: 0,
  days: [],
});

const periodKey = (period: QuestPeriod, at: number) => (period === 'daily' ? dayKey(new Date(at)) : weekKey(new Date(at)));

function newSet(period: QuestPeriod, at: number): QuestSet {
  const key = periodKey(period, at);
  const pool = period === 'daily' ? DAILY_QUESTS : WEEKLY_QUESTS;
  const count = period === 'daily' ? DAILY_QUEST_COUNT : WEEKLY_QUEST_COUNT;
  return { key, ids: pickQuests(pool, count, key).map((q) => q.id), claimed: [], c: emptyCounters() };
}

/** Draws new quests if the day or week changed. Returns the SAME object if nothing changed. */
export function rollQuests(q: QuestState, at: number): QuestState {
  const dailyOk = q.daily?.key === periodKey('daily', at);
  const weeklyOk = q.weekly?.key === periodKey('weekly', at);
  if (dailyOk && weeklyOk) return q;
  return {
    daily: dailyOk ? q.daily : newSet('daily', at),
    weekly: weeklyOk ? q.weekly : newSet('weekly', at),
  };
}

/** Records something that happened (in both the daily and weekly counters). */
export function recordEvent(q: QuestState, at: number, change: (c: Counters) => Counters): QuestState {
  const r = rollQuests(q, at);
  return {
    daily: r.daily && { ...r.daily, c: change(r.daily.c) },
    weekly: r.weekly && { ...r.weekly, c: change(r.weekly.c) },
  };
}

const addUnique = (list: string[], v: string | undefined | null) => (v && !list.includes(v) ? [...list, v] : list);

/** Counter changes for a finished focus session. */
export function sessionCounters(
  c: Counters,
  e: { success: boolean; minutes: number; extra: number; paused: boolean; tagId?: string; at: number },
): Counters {
  if (!e.success) return { ...c, fails: c.fails + 1 };
  return {
    ...c,
    focusMin: c.focusMin + e.minutes,
    sessions: c.sessions + 1,
    noPause: c.noPause + (e.paused ? 0 : 1),
    longest: Math.max(c.longest, e.minutes),
    overtime: c.overtime + e.extra,
    tags: addUnique(c.tags, e.tagId),
    days: addUnique(c.days, dayKey(new Date(e.at))),
  };
}

/** How far along a quest is (same unit as quest.target). */
export function questProgress(q: Quest, c: Counters): number {
  switch (q.kind) {
    case 'focus_minutes':
      return c.focusMin;
    case 'sessions':
      return c.sessions;
    case 'sessions_no_pause':
      return c.noPause;
    case 'long_session':
      return c.longest >= q.target ? q.target : 0; // one long session, not a sum
    case 'no_fail_day':
      return c.fails > 0 ? 0 : c.sessions;
    case 'keep_going_minutes':
      return c.overtime;
    case 'tasks_done':
      return c.tasksDone;
    case 'distinct_tags':
      return c.tags.length;
    case 'sell_items':
      return c.sold;
    case 'spend_caps':
      return c.spent;
    case 'open_mystery':
      return c.mystery;
    case 'focus_days':
      return c.days.length;
  }
}

export interface QuestView {
  quest: Quest;
  progress: number; // never above target
  done: boolean;
  claimed: boolean;
}

/** The quests of one set, ready for the screen. */
export function questViews(set: QuestSet | null): QuestView[] {
  if (!set) return [];
  return set.ids
    .map((id) => findQuest(id))
    .filter((q): q is Quest => !!q)
    .map((quest) => {
      const p = questProgress(quest, set.c);
      return { quest, progress: Math.min(quest.target, p), done: p >= quest.target, claimed: set.claimed.includes(quest.id) };
    });
}

/** Ids of quests that are complete right now (claimed or not). */
export function completedQuestIds(q: QuestState): string[] {
  return [...questViews(q.daily), ...questViews(q.weekly)].filter((v) => v.done).map((v) => v.quest.id);
}

/** Quests ready to claim (complete, not yet paid). */
export function claimableCount(q: QuestState): number {
  return [...questViews(q.daily), ...questViews(q.weekly)].filter((v) => v.done && !v.claimed).length;
}

// ---------------------------------------------------------------------------
// Lifetime numbers (for achievements)
// ---------------------------------------------------------------------------

export interface Lifetime {
  sessions: number; // successful sessions ever
  focusMin: number; // successful focus minutes ever
  legendary: number; // legendary gifts received ever
  mystery: number; // mystery boxes opened ever
  tasksDone: number;
  bestOvertime: number; // most "Keep going" minutes in one session
  bestStreak: number; // longest run of days in a row
  startHours: number[]; // local hours (0-23) when successful sessions started
}

export const emptyLifetime = (): Lifetime => ({
  sessions: 0,
  focusMin: 0,
  legendary: 0,
  mystery: 0,
  tasksDone: 0,
  bestOvertime: 0,
  bestStreak: 0,
  startHours: [],
});

export const isLegendary = (itemId: string) => findGift(itemId)?.rarity === 'legendary';

/** Longest run of days in a row with a successful session. */
export function longestStreak(sessions: Pick<Session, 'startedAt' | 'success'>[]): number {
  const days = [...new Set(sessions.filter((s) => s.success).map((s) => dayKey(new Date(s.startedAt))))].sort();
  let best = 0;
  let run = 0;
  let prev: Date | null = null;
  for (const key of days) {
    const [y, m, d] = key.split('-').map(Number);
    const date = new Date(y, m - 1, d);
    if (prev) {
      const next = new Date(prev.getFullYear(), prev.getMonth(), prev.getDate() + 1);
      run = next.getTime() === date.getTime() ? run + 1 : 1;
    } else run = 1;
    best = Math.max(best, run);
    prev = date;
  }
  return best;
}

/** Rebuilds lifetime numbers from old saved data (used once, when an old save is upgraded). */
export function lifetimeFromHistory(sessions: Session[], tasks: Task[]): Lifetime {
  const ok = sessions.filter((s) => s.success);
  return {
    sessions: ok.length,
    focusMin: ok.reduce((sum, s) => sum + Math.max(0, s.minutes || 0), 0),
    legendary: ok.filter((s) => isLegendary(s.itemId)).length,
    mystery: 0,
    tasksDone: tasks.filter((t) => t.done).length,
    bestOvertime: 0,
    bestStreak: longestStreak(sessions),
    startHours: [...new Set(ok.map((s) => new Date(s.startedAt).getHours()))].sort((a, b) => a - b),
  };
}

// ---------------------------------------------------------------------------
// Achievements
// ---------------------------------------------------------------------------

const SLOTS = Object.keys(SLOT_LABELS) as Slot[];

/** Slots where the player owns every normal (non-seasonal) decor. */
export function completeSlots(owned: string[]): number {
  return SLOTS.filter((slot) => {
    const all = DECOR.filter((d) => d.slot === slot);
    return all.length > 0 && all.every((d) => owned.includes(d.id));
  }).length;
}

/** Does the player meet this achievement's condition right now? */
export function achievementMet(a: Achievement, s: State): boolean {
  const L = s.lifetime;
  switch (a.kind) {
    case 'sessions_total':
      return L.sessions >= a.threshold;
    case 'focus_minutes_total':
      return L.focusMin >= a.threshold;
    case 'streak_days':
      return L.bestStreak >= a.threshold;
    case 'legendary_found':
      return L.legendary >= a.threshold;
    case 'slot_complete':
      return completeSlots(s.owned) >= a.threshold;
    case 'buddies_owned':
      return s.ownedBuddies.filter((id) => BUDDIES.some((b) => b.id === id)).length >= a.threshold;
    case 'mystery_opened':
      return L.mystery >= a.threshold;
    case 'tasks_done_total':
      return L.tasksDone >= a.threshold;
    case 'keep_going_extra':
      return L.bestOvertime >= a.threshold;
    case 'session_before_hour':
      return L.startHours.some((h) => h < a.threshold);
    case 'session_after_hour':
      return L.startHours.some((h) => h >= a.threshold);
  }
}

/**
 * Unlocks every achievement that is now earned. New ones go into the "inbox":
 * their caps are paid when the player taps Collect (so nothing is paid twice).
 * Returns the SAME state if nothing changed.
 */
export function checkAchievements(s: State, at: number): State {
  const streak = Math.max(s.lifetime.bestStreak, streakDays(s.sessions, at));
  const base = streak !== s.lifetime.bestStreak ? { ...s, lifetime: { ...s.lifetime, bestStreak: streak } } : s;
  const fresh = ACHIEVEMENTS.filter((a) => base.achievements[a.id] === undefined && achievementMet(a, base));
  if (fresh.length === 0) return base;
  const achievements = { ...base.achievements };
  fresh.forEach((a) => (achievements[a.id] = at));
  return { ...base, achievements, achievementInbox: [...base.achievementInbox, ...fresh.map((a) => a.id)] };
}

// ---------------------------------------------------------------------------
// Monthly goal
// ---------------------------------------------------------------------------

/** '2026-11' for any moment in November 2026 (local time). */
export const monthKey = (at: number) => {
  const d = new Date(at);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
};

export interface GoalStatus {
  month: string;
  target: number; // minutes
  minutes: number; // focused this month
  reached: boolean;
  claimed: boolean;
  reward: number; // caps
}

export function goalStatus(s: Pick<State, 'sessions' | 'goal'>, at: number): GoalStatus {
  const minutes = aggregate(s.sessions, 'month', at).totalMinutes;
  const lastMonth = aggregate(s.sessions, 'month', periodRange('month', at).start - 1).totalMinutes;
  const target = s.goal.minutes !== null ? clampMonthlyGoal(s.goal.minutes) : suggestMonthlyGoal(lastMonth);
  const month = monthKey(at);
  return {
    month,
    target,
    minutes,
    reached: minutes >= target,
    claimed: s.goal.claimed.includes(month),
    reward: monthlyGoalReward(target),
  };
}

// ---------------------------------------------------------------------------
// Weekly cardboard letter
// ---------------------------------------------------------------------------

export interface Letter extends LetterText {
  id: string; // week key of the week the letter is about, e.g. '2026-W48'
  weekTitle: string; // '23 Nov - 29 Nov 2026'
  createdAt: number;
  buddyId: string;
  signature: string; // the writer's name
  read: boolean;
}

const DAY_NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

/** Numbers for the week that contains `anchor`. */
export function weekStats(s: Pick<State, 'sessions' | 'tags'>, anchor: number): WeekStats {
  const st = aggregate(s.sessions, 'week', anchor, s.tags.map((t) => t.id));
  const prevAnchor = periodRange('week', anchor).start - 1;
  const top = st.byTag.find((x) => x.tagId !== null);
  let bestItem: { name: string; value: number } | null = null;
  for (const x of sessionsInPeriod(s.sessions, 'week', anchor)) {
    const g = x.success ? findGift(x.itemId) : undefined;
    if (g && (!bestItem || g.value > bestItem.value)) bestItem = g;
  }
  return {
    minutes: st.totalMinutes,
    sessions: st.successCount,
    bestDay: st.bestIndex >= 0 ? DAY_NAMES[st.bestIndex] : null,
    topTag: top ? (s.tags.find((t) => t.id === top.tagId)?.name ?? null) : null,
    bestItem: bestItem?.name ?? null,
    prevMinutes: aggregate(s.sessions, 'week', prevAnchor).totalMinutes,
  };
}

/**
 * On the first open of a new week, writes ONE letter about last week
 * (missed weeks don't pile up). A brand-new user gets no letter in their first week.
 * Returns the SAME state if nothing changed.
 */
export function maybeWriteLetter(s: State, at: number): State {
  const thisWeek = weekKey(new Date(at));
  if (s.letterWeek === thisWeek) return s;
  const weekStart = periodRange('week', at).start;
  const first = s.firstOpenedAt ?? at;
  const next: State = { ...s, letterWeek: thisWeek, firstOpenedAt: first };
  if (first >= weekStart) return next; // started using the app this week
  const lastWeek = weekStart - 1; // any moment of last week
  const id = weekKey(new Date(lastWeek));
  if (s.letters.some((l) => l.id === id)) return next;
  const buddy = activeBuddy(s);
  const letter: Letter = {
    id,
    weekTitle: periodTitle('week', lastWeek),
    createdAt: at,
    buddyId: buddy.id,
    signature: activeName(s),
    read: false,
    ...writeLetter(buddy.id, weekStats(s, lastWeek), id),
  };
  return { ...next, letters: [letter, ...s.letters].slice(0, 104), letterPopup: id };
}
