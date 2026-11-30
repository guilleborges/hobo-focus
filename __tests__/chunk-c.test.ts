// Chunk C ("reasons to come back"): quests, achievements, monthly goal, weekly letter,
// buddies, mystery boxes, seasonal decor and the v3 -> v4 save migration.
import { ACHIEVEMENTS } from '../src/data/achievements';
import { BUDDIES, DEFAULT_BUDDY_ID } from '../src/data/buddies';
import { DECOR } from '../src/data/catalog';
import { DUMPSTER, HAMPER, MysteryResult, rollMystery } from '../src/data/mystery';
import { DAILY_QUESTS, Quest, QuestKind, WEEKLY_QUESTS, dayKey, findQuest, weekKey } from '../src/data/quests';
import { writeLetter } from '../src/data/letters';
import { activeBuddy, activeName } from '../src/state/buddy';
import { findAnyDecor } from '../src/state/decor';
import {
  Counters,
  QuestState,
  checkAchievements,
  emptyCounters,
  emptyLifetime,
  goalStatus,
  maybeWriteLetter,
  questProgress,
  questViews,
  rollQuests,
} from '../src/state/progress';
import { SCHEMA_VERSION, Session, State, initialState, migrate, reducer } from '../src/state/store';

// Local-time dates. Monday 30 Nov 2026 is the start of ISO week 2026-W49.
const at = (y: number, m: number, d: number, h = 10, min = 0) => new Date(y, m - 1, d, h, min).getTime();
const MON = at(2026, 11, 30, 9); // Monday
const loaded: State = { ...initialState, loaded: true };
const sess = (startedAt: number, minutes = 25, success = true, itemId = 'sock', extra: Partial<Session> = {}): Session => ({
  id: String(startedAt),
  startedAt,
  minutes,
  success,
  itemId,
  ...extra,
});
const finishFocus = (s: State, start: number, minutes = 25, success = true, itemId = 'sock') => {
  const started = reducer(s, { type: 'START', timer: { kind: 'focus', startedAt: start, endsAt: start + minutes * 60_000, minutes } });
  return reducer(started, { type: 'FINISH_FOCUS', success, itemId, caps: 0, minutes, at: start + minutes * 60_000 });
};
const questSet = (key: string, ids: string[], c: Partial<Counters> = {}) => ({ key, ids, claimed: [] as string[], c: { ...emptyCounters(), ...c } });

// ---------------------------------------------------------------------------
describe('Quests', () => {
  it('sanity: the data matches the spec (12 daily, 10 weekly)', () => {
    expect(DAILY_QUESTS).toHaveLength(12);
    expect(WEEKLY_QUESTS).toHaveLength(10);
  });

  const progressCases: [QuestKind, Partial<Counters>, number, number][] = [
    // kind, counters, target, expected progress
    ['focus_minutes', { focusMin: 40 }, 50, 40],
    ['sessions', { sessions: 2 }, 3, 2],
    ['sessions_no_pause', { sessions: 3, noPause: 1 }, 2, 1],
    ['long_session', { longest: 44, focusMin: 90 }, 45, 0],
    ['long_session', { longest: 45 }, 45, 45],
    ['no_fail_day', { sessions: 2, fails: 0 }, 2, 2],
    ['no_fail_day', { sessions: 5, fails: 1 }, 2, 0],
    ['keep_going_minutes', { overtime: 7 }, 10, 7],
    ['tasks_done', { tasksDone: 3 }, 3, 3],
    ['distinct_tags', { tags: ['a', 'b'] }, 3, 2],
    ['sell_items', { sold: 4 }, 5, 4],
    ['spend_caps', { spent: 120 }, 150, 120],
    ['open_mystery', { mystery: 1 }, 1, 1],
    ['focus_days', { days: ['2026-11-30', '2026-12-01'] }, 5, 2],
  ];
  it.each(progressCases)('questProgress for %s', (kind, c, target, expected) => {
    const q: Quest = { id: 'x', period: 'daily', kind, target, reward: 1, title: '', description: '' };
    expect(questProgress(q, { ...emptyCounters(), ...c })).toBe(expected);
  });

  it('every quest kind in the pools is handled (progress is a number)', () => {
    for (const q of [...DAILY_QUESTS, ...WEEKLY_QUESTS]) {
      expect(typeof questProgress(q, emptyCounters())).toBe('number');
    }
  });

  it('draws 3 different daily + 3 different weekly quests, deterministically', () => {
    const a = rollQuests({ daily: null, weekly: null }, MON);
    const b = rollQuests({ daily: null, weekly: null }, MON + 3600_000);
    expect(a.daily!.ids).toHaveLength(3);
    expect(a.weekly!.ids).toHaveLength(3);
    expect(new Set(a.daily!.ids).size).toBe(3);
    expect(new Set(a.weekly!.ids).size).toBe(3);
    expect(a.daily!.key).toBe('2026-11-30');
    expect(a.weekly!.key).toBe('2026-W49');
    expect(b).toEqual(a);
  });

  it('same day: rollQuests returns the same object (no redraw)', () => {
    const q = rollQuests({ daily: null, weekly: null }, MON);
    expect(rollQuests(q, at(2026, 11, 30, 23, 59))).toBe(q);
  });

  it('new day redraws daily only; new Monday redraws weekly too', () => {
    const q = rollQuests({ daily: null, weekly: null }, at(2026, 11, 30, 23, 59));
    const withProgress: QuestState = { ...q, daily: { ...q.daily!, c: { ...q.daily!.c, sessions: 5 } } };
    const tue = rollQuests(withProgress, at(2026, 12, 1, 0, 1));
    expect(tue.daily!.key).toBe('2026-12-01');
    expect(tue.daily!.c.sessions).toBe(0); // progress starts over
    expect(tue.weekly).toBe(withProgress.weekly);
    const nextMon = rollQuests(tue, at(2026, 12, 7, 8));
    expect(nextMon.weekly!.key).toBe('2026-W50');
    expect(nextMon.weekly!.c).toEqual(emptyCounters());
  });

  it('TICK on a new day redraws quests through the reducer', () => {
    const s1 = reducer(loaded, { type: 'TICK', at: MON });
    const s2 = reducer(s1, { type: 'TICK', at: at(2026, 12, 1, 9) });
    expect(s1.quests.daily!.key).toBe('2026-11-30');
    expect(s2.quests.daily!.key).toBe('2026-12-01');
  });

  it('reducer events feed quest counters (session, sell, task done)', () => {
    let s = reducer(loaded, { type: 'TICK', at: MON });
    s = finishFocus(s, MON + 60_000, 30);
    s = { ...s, stash: { sock: 3 } };
    s = reducer(s, { type: 'SELL', itemId: 'sock', count: 2, at: MON + 3_600_000 });
    s = reducer(s, { type: 'ADD_TASK', task: { id: 't1', title: 'Polish monocle', tagId: null, due: null, subtasks: [], repeat: 'none', done: false, doneAt: null, createdAt: MON } });
    s = reducer(s, { type: 'TOGGLE_TASK', id: 't1', at: MON + 7_200_000 });
    const c = s.quests.daily!.c;
    expect(c).toMatchObject({ focusMin: 30, sessions: 1, noPause: 1, longest: 30, sold: 2, tasksDone: 1 });
    expect(s.quests.weekly!.c).toMatchObject({ focusMin: 30, sold: 2, tasksDone: 1 });
  });

  it('CLAIM_QUEST pays nothing until complete, then pays exactly once', () => {
    const key = dayKey(new Date(MON));
    const base: State = { ...loaded, caps: 0, quests: { daily: questSet(key, ['d_tasks1', 'd_sell5', 'd_sessions2'], { sold: 4 }), weekly: questSet(weekKey(new Date(MON)), []) } };
    const notYet = reducer(base, { type: 'CLAIM_QUEST', id: 'd_sell5', at: MON });
    expect(notYet.caps).toBe(0);

    const done: State = { ...base, quests: { ...base.quests, daily: { ...base.quests.daily!, c: { ...base.quests.daily!.c, sold: 5 } } } };
    const once = reducer(done, { type: 'CLAIM_QUEST', id: 'd_sell5', at: MON });
    expect(once.caps).toBe(findQuest('d_sell5')!.reward);
    expect(questViews(once.quests.daily).find((v) => v.quest.id === 'd_sell5')!.claimed).toBe(true);
    const twice = reducer(once, { type: 'CLAIM_QUEST', id: 'd_sell5', at: MON });
    expect(twice.caps).toBe(once.caps);
  });

  it('CLAIM_QUEST for a quest not in the current set pays nothing', () => {
    const key = dayKey(new Date(MON));
    const s: State = { ...loaded, caps: 0, quests: { daily: questSet(key, ['d_tasks1'], { sold: 99, tasksDone: 9 }), weekly: questSet(weekKey(new Date(MON)), []) } };
    expect(reducer(s, { type: 'CLAIM_QUEST', id: 'd_sell5', at: MON }).caps).toBe(0);
  });

  it('unclaimed quests are lost when the day ends', () => {
    const key = dayKey(new Date(MON));
    const s: State = { ...loaded, caps: 0, quests: { daily: questSet(key, ['d_tasks1'], { tasksDone: 1 }), weekly: questSet(weekKey(new Date(MON)), []) } };
    const tomorrow = reducer(s, { type: 'CLAIM_QUEST', id: 'd_tasks1', at: at(2026, 12, 1, 9) });
    expect(tomorrow.caps).toBe(0);
    expect(tomorrow.quests.daily!.key).toBe('2026-12-01');
  });
});

// ---------------------------------------------------------------------------
describe('Achievements', () => {
  const withLifetime = (l: Partial<State['lifetime']>): State => ({ ...loaded, lifetime: { ...emptyLifetime(), ...l } });
  const unlocked = (s: State) => Object.keys(checkAchievements(s, MON).achievements);

  it('there are 17 achievements', () => expect(ACHIEVEMENTS).toHaveLength(17));

  it.each([
    ['sessions_10', { sessions: 9 }, { sessions: 10 }],
    ['hours_10', { focusMin: 599 }, { focusMin: 600 }],
    ['streak_7', { bestStreak: 6 }, { bestStreak: 7 }],
    ['legendary_first', { legendary: 0 }, { legendary: 1 }],
    ['mystery_first', { mystery: 0 }, { mystery: 1 }],
    ['tasks_100', { tasksDone: 99 }, { tasksDone: 100 }],
    ['overtime_60', { bestOvertime: 59 }, { bestOvertime: 60 }],
    ['early_bird', { startHours: [7] }, { startHours: [6] }],
    ['night_owl', { startHours: [22] }, { startHours: [23] }],
  ] as const)('%s unlocks exactly at its threshold', (id, below, atThreshold) => {
    expect(unlocked(withLifetime(below as any))).not.toContain(id);
    expect(unlocked(withLifetime(atThreshold as any))).toContain(id);
  });

  it('buddy_first unlocks when a second buddy is owned', () => {
    expect(unlocked(loaded)).not.toContain('buddy_first');
    expect(unlocked({ ...loaded, ownedBuddies: ['reginald', 'tony'] })).toContain('buddy_first');
  });

  it('slot_complete unlocks when every decor of one slot is owned', () => {
    const floor = DECOR.filter((d) => d.slot === 'floor').map((d) => d.id);
    expect(unlocked({ ...loaded, owned: ['bench', ...floor.slice(1)] })).not.toContain('slot_complete');
    expect(unlocked({ ...loaded, owned: ['bench', ...floor] })).toContain('slot_complete');
  });

  it('first session unlocks, caps are paid on Collect, and only once', () => {
    const s = finishFocus({ ...loaded, caps: 0 }, MON);
    expect(s.achievements.first_session).toBeDefined();
    expect(s.achievementInbox).toEqual(['first_session']);
    expect(s.caps).toBe(0); // not paid until collected
    const collected = reducer(s, { type: 'COLLECT_ACHIEVEMENTS' });
    expect(collected.caps).toBe(10);
    expect(collected.achievementInbox).toEqual([]);
    expect(reducer(collected, { type: 'COLLECT_ACHIEVEMENTS' }).caps).toBe(10);
    // Checking again (TICK, another session) does not unlock it a second time
    const again = finishFocus(reducer(collected, { type: 'TICK', at: MON + 7_200_000 }), MON + 7_200_000);
    expect(again.achievementInbox).not.toContain('first_session');
  });

  it('old save without lifetime: achievements are backfilled from history and paid once', () => {
    // 10 successful sessions over 7 days in a row (Mon 16 - Sun 22 Nov), one at 06:30
    const sessions: Session[] = [];
    for (let d = 16; d <= 22; d++) sessions.push(sess(at(2026, 11, d, 10)));
    sessions.push(sess(at(2026, 11, 22, 6, 30)), sess(at(2026, 11, 22, 14)), sess(at(2026, 11, 22, 15)));
    sessions.push(sess(at(2026, 11, 23, 10), 5, false, 'trash'));
    const s = migrate({ schemaVersion: 3, caps: 0, sessions, tasks: [] });
    expect(s.lifetime).toMatchObject({ sessions: 10, focusMin: 250, bestStreak: 7 });
    expect(s.lifetime.startHours).toContain(6);

    const ticked = reducer(s, { type: 'TICK', at: MON });
    for (const id of ['first_session', 'sessions_10', 'streak_7', 'early_bird']) expect(ticked.achievementInbox).toContain(id);
    expect(ticked.achievementInbox).not.toContain('sessions_100');
    const paid = reducer(ticked, { type: 'COLLECT_ACHIEVEMENTS' });
    expect(paid.caps).toBe(10 + 30 + 70 + 25);
    const again = reducer(reducer(paid, { type: 'TICK', at: MON + 60_000 }), { type: 'COLLECT_ACHIEVEMENTS' });
    expect(again.caps).toBe(paid.caps);
  });
});

// ---------------------------------------------------------------------------
describe('Monthly goal', () => {
  const dec = (d: number) => at(2026, 12, d, 10);
  const monthWith = (minutes: number): Session[] => [sess(dec(2), minutes)];

  it('default target 1200 with no history; progress counts this month only', () => {
    const g = goalStatus({ sessions: [sess(at(2026, 11, 29), 500), ...monthWith(300)], goal: { minutes: 1200, claimed: [] } }, dec(10));
    expect(g).toMatchObject({ month: '2026-12', target: 1200, minutes: 300, reached: false, claimed: false, reward: 200 });
    expect(goalStatus({ sessions: [], goal: { minutes: null, claimed: [] } }, dec(10)).target).toBe(1200);
  });

  it('CLAIM_GOAL pays only when reached, and only once per month', () => {
    const notYet: State = { ...loaded, caps: 0, sessions: monthWith(1199), goal: { minutes: 1200, claimed: [] } };
    expect(reducer(notYet, { type: 'CLAIM_GOAL', at: dec(10) }).caps).toBe(0);

    const reached: State = { ...notYet, sessions: monthWith(1200) };
    const paid = reducer(reached, { type: 'CLAIM_GOAL', at: dec(10) });
    expect(paid.caps).toBe(200);
    expect(paid.goal.claimed).toEqual(['2026-12']);
    expect(reducer(paid, { type: 'CLAIM_GOAL', at: dec(11) }).caps).toBe(200);
  });

  it('changing the goal after claiming does not pay again', () => {
    const paid = reducer({ ...loaded, caps: 0, sessions: monthWith(1200), goal: { minutes: 1200, claimed: [] } }, { type: 'CLAIM_GOAL', at: dec(10) });
    const lowered = reducer(paid, { type: 'SET_GOAL', minutes: 300 });
    expect(reducer(lowered, { type: 'CLAIM_GOAL', at: dec(10) }).caps).toBe(200);
  });

  it('a new month starts from zero and can be claimed again', () => {
    const paid = reducer({ ...loaded, caps: 0, sessions: monthWith(1200), goal: { minutes: 1200, claimed: [] } }, { type: 'CLAIM_GOAL', at: dec(10) });
    const jan = at(2027, 1, 1, 0, 5);
    expect(goalStatus(paid, jan)).toMatchObject({ month: '2027-01', minutes: 0, reached: false, claimed: false });
    expect(reducer(paid, { type: 'CLAIM_GOAL', at: jan }).caps).toBe(200);
    const janDone = { ...paid, sessions: [sess(at(2027, 1, 5), 1200), ...paid.sessions] };
    expect(reducer(janDone, { type: 'CLAIM_GOAL', at: at(2027, 1, 6) }).caps).toBe(400);
  });
});

// ---------------------------------------------------------------------------
describe('Weekly letter', () => {
  const veteran: State = { ...loaded, firstOpenedAt: at(2026, 10, 1), letterWeek: '2026-W48' };

  it('normal week: one letter about last week, with its numbers', () => {
    const wed = at(2026, 11, 25, 10); // Wednesday of W48
    const s: State = { ...veteran, sessions: [sess(wed, 25), sess(wed + 3_600_000, 25), sess(wed + 7_200_000, 25), sess(wed + 10_800_000, 25)] };
    const out = reducer(s, { type: 'TICK', at: MON });
    expect(out.letters).toHaveLength(1);
    const l = out.letters[0];
    expect(l.id).toBe('2026-W48');
    expect(out.letterPopup).toBe('2026-W48');
    expect(l.read).toBe(false);
    expect(l.signature).toBe('Sir Reginald');
    expect(l.lines[0]).toBe('Last week you focused for 100 minutes across 4 sessions.');
    expect(l.lines.join(' ')).toContain('Wednesday');
    // Opening again the same week does not write another one
    const again = reducer(out, { type: 'TICK', at: MON + 86_400_000 });
    expect(again.letters).toHaveLength(1);
    // Reading clears the pop-up
    const read = reducer(again, { type: 'READ_LETTER', id: '2026-W48' });
    expect(read.letters[0].read).toBe(true);
    expect(read.letterPopup).toBeNull();
  });

  it('zero-session week: only the kind "held the bench" note, never shaming', () => {
    const out = maybeWriteLetter(veteran, MON);
    // Spec allows either no letter or a short kind note; current choice: the note.
    if (out.letters.length > 0) {
      expect(out.letters[0].lines[0]).toMatch(/perfectly fine/);
      expect(out.letters[0].lines.join(' ')).not.toMatch(/minutes across/);
    }
    expect(out.letters.length).toBeLessThanOrEqual(1);
  });

  it('brand-new user gets no letter in the first week, and one the next Monday', () => {
    const first = reducer(loaded, { type: 'TICK', at: at(2026, 12, 1, 9) }); // Tuesday
    expect(first.letters).toHaveLength(0);
    expect(first.firstOpenedAt).toBe(at(2026, 12, 1, 9));
    const mon = reducer(first, { type: 'TICK', at: at(2026, 12, 7, 9) });
    expect(mon.letters.map((l) => l.id)).toEqual(['2026-W49']);
  });

  it('new user who started on Monday itself gets no letter that day', () => {
    expect(reducer(loaded, { type: 'TICK', at: MON }).letters).toHaveLength(0);
  });

  it('skipped weeks: only the most recent week gets a letter', () => {
    const s: State = {
      ...veteran,
      letterWeek: '2026-W45',
      sessions: [sess(at(2026, 11, 10)), sess(at(2026, 11, 17)), sess(at(2026, 11, 24))],
    };
    const out = reducer(s, { type: 'TICK', at: MON });
    expect(out.letters.map((l) => l.id)).toEqual(['2026-W48']);
  });

  it('letter text is deterministic for the same week and buddy', () => {
    const w = { minutes: 320, sessions: 12, bestDay: 'Friday', topTag: 'Work', bestItem: 'A "Rolex"', prevMinutes: 200 };
    expect(writeLetter('reginald', w, '2026-W48')).toEqual(writeLetter('reginald', w, '2026-W48'));
    const s: State = { ...veteran, sessions: [sess(at(2026, 11, 25))] };
    const a = maybeWriteLetter(s, MON).letters[0];
    const b = maybeWriteLetter(s, MON + 5_000).letters[0];
    expect({ ...a, createdAt: 0 }).toEqual({ ...b, createdAt: 0 });
  });

  it('signature follows the active buddy and Sir Reginald\'s custom name', () => {
    const s: State = { ...veteran, hoboName: 'Lord Bob', sessions: [sess(at(2026, 11, 25))] };
    expect(maybeWriteLetter(s, MON).letters[0].signature).toBe('Lord Bob');
    const tony: State = { ...s, ownedBuddies: ['reginald', 'tony'], activeBuddy: 'tony' };
    const l = maybeWriteLetter(tony, MON).letters[0];
    expect(l.signature).toBe('Little Tony');
    expect(l.greeting).toBe('Hey, partner!');
  });
});

// ---------------------------------------------------------------------------
describe('Buddies', () => {
  const rich: State = { ...loaded, caps: 1000 };

  it('cannot buy with too few caps', () => {
    const poor = { ...loaded, caps: 599 };
    expect(reducer(poor, { type: 'BUY_BUDDY', id: 'tony', at: MON })).toBe(poor);
  });

  it('buying charges the price, adds the buddy and seats him', () => {
    const s = reducer(rich, { type: 'BUY_BUDDY', id: 'tony', at: MON });
    expect(s.caps).toBe(400);
    expect(s.ownedBuddies).toEqual(['reginald', 'tony']);
    expect(s.activeBuddy).toBe('tony');
  });

  it('an already owned buddy cannot be bought twice', () => {
    const s = reducer(rich, { type: 'BUY_BUDDY', id: 'tony', at: MON });
    const again = reducer(s, { type: 'BUY_BUDDY', id: 'tony', at: MON });
    expect(again.caps).toBe(400);
    expect(again.ownedBuddies).toEqual(['reginald', 'tony']);
    expect(reducer(rich, { type: 'BUY_BUDDY', id: 'reginald', at: MON }).caps).toBe(1000);
    expect(reducer(rich, { type: 'BUY_BUDDY', id: 'nobody', at: MON }).caps).toBe(1000);
  });

  it('SET_BUDDY: only owned buddies, never while focusing', () => {
    const owned: State = { ...loaded, ownedBuddies: ['reginald', 'tony'] };
    expect(reducer(owned, { type: 'SET_BUDDY', id: 'fifi' }).activeBuddy).toBe('reginald');
    expect(reducer(owned, { type: 'SET_BUDDY', id: 'tony' }).activeBuddy).toBe('tony');
    const focusing = reducer(owned, { type: 'START', timer: { kind: 'focus', startedAt: MON, endsAt: MON + 1_500_000, minutes: 25 } });
    expect(reducer(focusing, { type: 'SET_BUDDY', id: 'tony' }).activeBuddy).toBe('reginald');
  });

  it('name rules: custom name only for Sir Reginald, empty name falls back', () => {
    expect(activeName({ activeBuddy: 'reginald', hoboName: 'Lord Bob' })).toBe('Lord Bob');
    expect(activeName({ activeBuddy: 'reginald', hoboName: '   ' })).toBe('Sir Reginald');
    expect(activeName({ activeBuddy: 'tony', hoboName: 'Lord Bob' })).toBe('Little Tony');
    expect(activeName({ activeBuddy: 'ghost', hoboName: 'Lord Bob' })).toBe('Lord Bob'); // removed buddy -> Reginald
    expect(activeBuddy({ activeBuddy: 'ghost', hoboName: '' }).id).toBe(DEFAULT_BUDDY_ID);
  });

  it('renaming while Tony sits does not rename Tony', () => {
    const tony: State = { ...loaded, ownedBuddies: ['reginald', 'tony'], activeBuddy: 'tony' };
    const renamed = reducer(tony, { type: 'RENAME', name: 'Big T' });
    expect(activeName(renamed)).toBe('Little Tony');
  });

  it('all 6 buddies exist with the spec prices', () => {
    expect(Object.fromEntries(BUDDIES.map((b) => [b.id, b.price]))).toEqual({ reginald: 0, tony: 600, doug: 1200, gus: 1600, marmalade: 3000, fifi: 5000 });
  });
});

// ---------------------------------------------------------------------------
describe('Mystery boxes', () => {
  const giftTotal = DUMPSTER.gifts.reduce((s, g) => s + g.weight, 0);
  const seq = (...vals: number[]) => {
    let i = 0;
    return () => vals[Math.min(i++, vals.length - 1)];
  };

  it('rollMystery: low roll gives a gift, high roll gives an unowned decor', () => {
    expect(rollMystery(DUMPSTER, [], seq(0))).toEqual({ kind: 'gift', giftId: 'sandwich' });
    const r = rollMystery(DUMPSTER, ['newspaper', 'candle'], seq(0.999, 0));
    expect(r.kind).toBe('decor');
    expect(['newspaper', 'candle']).not.toContain((r as any).decorId);
    expect(DUMPSTER.decorPool).toContain((r as any).decorId);
  });

  it('rollMystery: whole pool owned -> 50% refund, never a wasted roll', () => {
    const r = rollMystery(DUMPSTER, DUMPSTER.decorPool, seq(giftTotal / (giftTotal + DUMPSTER.decorWeight), 0));
    expect(r.kind).toBe('refund');
    const price = DECOR.find((d) => d.id === (r as any).decorId)!.price;
    expect((r as any).caps).toBe(Math.round(price * 0.5));
  });

  it('OPEN_MYSTERY applies a gift result', () => {
    const s = reducer({ ...loaded, caps: 30 }, { type: 'OPEN_MYSTERY', boxId: 'dumpster', result: { kind: 'gift', giftId: 'duck' }, at: MON });
    expect(s.caps).toBe(5);
    expect(s.stash.duck).toBe(1);
    expect(s.lifetime.mystery).toBe(1);
    expect(s.quests.weekly!.c).toMatchObject({ mystery: 1, spent: 25 });
    expect(s.achievementInbox).toContain('mystery_first');
  });

  it('OPEN_MYSTERY applies a decor result (owned + equipped)', () => {
    const s = reducer({ ...loaded, caps: 200 }, { type: 'OPEN_MYSTERY', boxId: 'hamper', result: { kind: 'decor', decorId: 'radio' }, at: MON });
    expect(s.caps).toBe(90);
    expect(s.owned).toContain('radio');
    expect(s.equipped[findAnyDecor('radio')!.slot]).toBe('radio');
  });

  it('OPEN_MYSTERY applies a refund result', () => {
    const s = reducer({ ...loaded, caps: 25 }, { type: 'OPEN_MYSTERY', boxId: 'dumpster', result: { kind: 'refund', decorId: 'rug', caps: 35 }, at: MON });
    expect(s.caps).toBe(35);
  });

  it('OPEN_MYSTERY with too few caps or an unknown box does nothing', () => {
    const poor = { ...loaded, caps: 24 };
    const r: MysteryResult = { kind: 'gift', giftId: 'duck' };
    expect(reducer(poor, { type: 'OPEN_MYSTERY', boxId: 'dumpster', result: r, at: MON })).toBe(poor);
    expect(reducer({ ...loaded, caps: 999 }, { type: 'OPEN_MYSTERY', boxId: 'nope', result: r, at: MON }).caps).toBe(999);
    expect(reducer({ ...loaded, caps: 999 }, { type: 'OPEN_MYSTERY', boxId: 'hamper', result: { kind: 'gift', giftId: 'fake' }, at: MON }).caps).toBe(999);
    expect(HAMPER.price).toBe(110);
  });

  it('a repeated decor result (double dispatch) never charges for nothing', () => {
    const result: MysteryResult = { kind: 'decor', decorId: 'radio' };
    const once = reducer({ ...loaded, caps: 300 }, { type: 'OPEN_MYSTERY', boxId: 'hamper', result, at: MON });
    const twice = reducer(once, { type: 'OPEN_MYSTERY', boxId: 'hamper', result, at: MON });
    // Either blocked, or the player gets something back for the caps
    const gotSomething = twice.caps === once.caps || twice.caps > once.caps - HAMPER.price;
    expect(gotSomething).toBe(true);
  });
});

// ---------------------------------------------------------------------------
describe('Seasonal decor', () => {
  it('buyable only in season, checked at purchase time', () => {
    const s: State = { ...loaded, caps: 1000 };
    expect(reducer(s, { type: 'BUY', decorId: 's_tinsel', at: at(2026, 11, 30, 23, 59) }).owned).not.toContain('s_tinsel');
    expect(reducer(s, { type: 'BUY', decorId: 's_tinsel', at: at(2026, 12, 1, 0, 0) }).owned).toContain('s_tinsel');
    expect(reducer(s, { type: 'BUY', decorId: 's_tinsel', at: at(2026, 12, 31, 23, 59) }).owned).toContain('s_tinsel');
    expect(reducer(s, { type: 'BUY', decorId: 's_tinsel', at: at(2027, 1, 1, 0, 0) }).caps).toBe(1000);
    expect(reducer(s, { type: 'BUY', decorId: 's_parasol', at: at(2027, 2, 10) }).owned).toContain('s_parasol');
  });

  it('owned seasonal decor stays usable out of season', () => {
    const bought = reducer({ ...loaded, caps: 1000 }, { type: 'BUY', decorId: 's_snowman', at: at(2026, 12, 5) });
    expect(bought.caps).toBe(750);
    const unequipped = reducer(bought, { type: 'EQUIP', slot: 'extra', decorId: null });
    const july = reducer(unequipped, { type: 'EQUIP', slot: 'extra', decorId: 's_snowman' });
    expect(july.equipped.extra).toBe('s_snowman');
    expect(findAnyDecor('s_snowman')?.name).toBe('Snowman Butler');
    // Survives a save/load in another month
    expect(migrate(JSON.parse(JSON.stringify(july))).equipped.extra).toBe('s_snowman');
  });
});

// ---------------------------------------------------------------------------
describe('migrate v3 -> v4', () => {
  const v3 = {
    schemaVersion: 3,
    hoboName: 'Lord Bob',
    caps: 321,
    owned: ['bench', 'box'],
    sessions: [sess(at(2026, 11, 20), 25), sess(at(2026, 11, 10), 30), sess(at(2026, 11, 11), 5, false, 'trash')],
    tasks: [{ id: 't1', title: 'A', done: true }, { id: 't2', title: 'B', done: false }],
    tags: [{ id: 'w', name: 'Work', color: '#123' }],
  };

  it('adds every chunk C field with safe defaults and keeps old data', () => {
    const s = migrate(v3);
    expect(s.schemaVersion).toBe(SCHEMA_VERSION);
    expect(SCHEMA_VERSION).toBeGreaterThanOrEqual(4); // bumped to 5 by interactive props
    expect(s).toMatchObject({ hoboName: 'Lord Bob', caps: 321, owned: ['bench', 'box'] });
    expect(s.quests).toEqual({ daily: null, weekly: null });
    expect(s.lifetime).toMatchObject({ sessions: 2, focusMin: 55, tasksDone: 1, mystery: 0 });
    expect(s.achievements).toEqual({});
    expect(s.achievementInbox).toEqual([]);
    expect(s.goal).toEqual({ minutes: null, claimed: [] });
    expect(s.letters).toEqual([]);
    expect(s.firstOpenedAt).toBe(at(2026, 11, 10)); // oldest session
    expect(s.ownedBuddies).toEqual(['reginald']);
    expect(s.activeBuddy).toBe('reginald');
    expect(activeName(s)).toBe('Lord Bob'); // old hoboName becomes Sir Reginald's name
  });

  it('bad buddy data falls back to Sir Reginald', () => {
    expect(migrate({ ...v3, ownedBuddies: ['tony'], activeBuddy: 'ghost' })).toMatchObject({ ownedBuddies: ['reginald', 'tony'], activeBuddy: 'reginald' });
    expect(migrate({ ...v3, ownedBuddies: ['reginald'], activeBuddy: 'tony' }).activeBuddy).toBe('reginald');
  });

  it('a v4 save round-trips without losing chunk C data', () => {
    let s = reducer(migrate(v3), { type: 'TICK', at: MON });
    s = reducer({ ...s, caps: 1000 }, { type: 'BUY_BUDDY', id: 'tony', at: MON });
    const back = migrate(JSON.parse(JSON.stringify(s)));
    expect(back.quests).toEqual(s.quests);
    expect(back.lifetime).toEqual(s.lifetime);
    expect(back.achievements).toEqual(s.achievements);
    expect(back.letters).toEqual(s.letters);
    expect(back.activeBuddy).toBe('tony');
  });
});
