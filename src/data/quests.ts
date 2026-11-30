// Daily and weekly quests ("Today's Business Plan").
// Pure data + a deterministic picker. No React, no side effects.

export type QuestKind =
  | 'focus_minutes' // successful focus minutes in the period >= target
  | 'sessions' // successful sessions in the period >= target
  | 'sessions_no_pause' // successful sessions that never paused >= target
  | 'long_session' // one successful session of at least `target` minutes
  | 'no_fail_day' // >= target successful sessions today AND zero failed sessions today
  | 'keep_going_minutes' // overtime minutes from "Keep going" in the period >= target
  | 'tasks_done' // tasks marked done in the period >= target
  | 'distinct_tags' // successful sessions on >= target different tags
  | 'sell_items' // items sold in the period >= target
  | 'spend_caps' // caps spent in the shop (decor, buddies, boxes) >= target
  | 'open_mystery' // mystery boxes opened >= target
  | 'focus_days'; // different days this week with >= 1 successful session >= target

export type QuestPeriod = 'daily' | 'weekly';

export interface Quest {
  id: string;
  period: QuestPeriod;
  title: string;
  description: string;
  kind: QuestKind;
  target: number;
  reward: number; // bottle caps, paid when the user taps Claim
}

/** How many quests are drawn per period. */
export const DAILY_QUEST_COUNT = 3;
export const WEEKLY_QUEST_COUNT = 3;

// Daily rewards 5–12 caps (avg ~8). 3 quests ≈ 25 caps/day ≈ 33% of a 3-session day.
export const DAILY_QUESTS: Quest[] = [
  { id: 'd_focus50', period: 'daily', kind: 'focus_minutes', target: 50, reward: 8, title: 'Board Meeting', description: 'Focus 50 minutes today. The bench demands results.' },
  { id: 'd_focus75', period: 'daily', kind: 'focus_minutes', target: 75, reward: 12, title: 'Executive Hours', description: 'Focus 75 minutes today. Very senior. Very important.' },
  { id: 'd_sessions2', period: 'daily', kind: 'sessions', target: 2, reward: 7, title: 'Double Shift', description: 'Finish 2 focus sessions today.' },
  { id: 'd_sessions3', period: 'daily', kind: 'sessions', target: 3, reward: 10, title: 'Hat Trick of Industry', description: 'Finish 3 focus sessions today.' },
  { id: 'd_nopause2', period: 'daily', kind: 'sessions_no_pause', target: 2, reward: 8, title: 'No Calls, Please', description: 'Finish 2 sessions without pausing. The pigeon can wait.' },
  { id: 'd_long45', period: 'daily', kind: 'long_session', target: 45, reward: 10, title: 'The Long Con', description: 'Finish one session of 45 minutes or more.' },
  { id: 'd_nofail2', period: 'daily', kind: 'no_fail_day', target: 2, reward: 10, title: 'Spotless Record', description: 'Finish 2 sessions today and give up on none.' },
  { id: 'd_overtime10', period: 'daily', kind: 'keep_going_minutes', target: 10, reward: 8, title: 'Bill the City', description: 'Keep going for 10 extra minutes after a timer ends.' },
  { id: 'd_tasks1', period: 'daily', kind: 'tasks_done', target: 1, reward: 5, title: 'Delegate Nothing', description: 'Complete 1 task today.' },
  { id: 'd_tasks3', period: 'daily', kind: 'tasks_done', target: 3, reward: 8, title: 'Synergy', description: 'Complete 3 tasks today. He read about synergy once.' },
  { id: 'd_tags2', period: 'daily', kind: 'distinct_tags', target: 2, reward: 8, title: 'Diversify the Portfolio', description: 'Focus on 2 different tags today.' },
  { id: 'd_sell5', period: 'daily', kind: 'sell_items', target: 5, reward: 6, title: 'Corner the Sandwich Market', description: 'Sell 5 items from the stash.' },
];

// Weekly rewards 20–45 caps (avg ~30). 3 quests ≈ 90 caps/week ≈ 13 caps/day.
export const WEEKLY_QUESTS: Quest[] = [
  { id: 'w_focus300', period: 'weekly', kind: 'focus_minutes', target: 300, reward: 30, title: 'Quarterly Targets', description: 'Focus 300 minutes this week.' },
  { id: 'w_focus500', period: 'weekly', kind: 'focus_minutes', target: 500, reward: 45, title: 'Hostile Takeover', description: 'Focus 500 minutes this week. Ruthless.' },
  { id: 'w_sessions12', period: 'weekly', kind: 'sessions', target: 12, reward: 35, title: 'Employee of the Week', description: 'Finish 12 focus sessions this week. He is also the employer.' },
  { id: 'w_days5', period: 'weekly', kind: 'focus_days', target: 5, reward: 40, title: 'Regular Office Hours', description: 'Focus on 5 different days this week.' },
  { id: 'w_long60', period: 'weekly', kind: 'long_session', target: 60, reward: 30, title: 'The Grand Scheme', description: 'Finish one session of 60 minutes or more.' },
  { id: 'w_tasks10', period: 'weekly', kind: 'tasks_done', target: 10, reward: 30, title: 'Middle Management', description: 'Complete 10 tasks this week.' },
  { id: 'w_tags3', period: 'weekly', kind: 'distinct_tags', target: 3, reward: 25, title: 'Conglomerate', description: 'Focus on 3 different tags this week.' },
  { id: 'w_sell20', period: 'weekly', kind: 'sell_items', target: 20, reward: 20, title: 'Liquidate the Assets', description: 'Sell 20 items this week.' },
  { id: 'w_spend150', period: 'weekly', kind: 'spend_caps', target: 150, reward: 20, title: 'Invest in the Brand', description: 'Spend 150 caps in the shop this week.' },
  { id: 'w_mystery1', period: 'weekly', kind: 'open_mystery', target: 1, reward: 20, title: 'Venture Capital', description: 'Open a mystery box. High risk, high squeak.' },
];

export const ALL_QUESTS: Quest[] = [...DAILY_QUESTS, ...WEEKLY_QUESTS];
export const findQuest = (id: string) => ALL_QUESTS.find((q) => q.id === id);

// ---------- deterministic picker ----------

/** FNV-1a string hash -> 32-bit unsigned int. */
function hashString(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** mulberry32: tiny seeded random generator, returns numbers in [0, 1). */
export function seededRng(seed: string): () => number {
  let a = hashString(seed);
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Picks `count` different quests from `pool`. Same pool + seed => same result, always.
 * Seed is a day key ('2026-11-30') or ISO week key ('2026-W49').
 */
export function pickQuests(pool: Quest[], count: number, seed: string): Quest[] {
  const rng = seededRng(seed);
  const arr = [...pool];
  const n = Math.max(0, Math.min(count, arr.length));
  for (let i = 0; i < n; i++) {
    const j = i + Math.floor(rng() * (arr.length - i));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr.slice(0, n);
}

const pad = (n: number) => String(n).padStart(2, '0');

/** Local-time day key, e.g. '2026-11-30'. */
export function dayKey(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** Local-time ISO week key (weeks start Monday), e.g. '2026-W49'. */
export function weekKey(date: Date): string {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dow = d.getUTCDay() || 7; // Mon=1 .. Sun=7
  d.setUTCDate(d.getUTCDate() + 4 - dow); // Thursday of this week decides the year
  const yearStart = Date.UTC(d.getUTCFullYear(), 0, 1);
  const week = Math.ceil(((d.getTime() - yearStart) / 86400000 + 1) / 7);
  return `${d.getUTCFullYear()}-W${pad(week)}`;
}
