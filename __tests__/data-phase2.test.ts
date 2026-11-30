import { ACHIEVEMENTS } from '../src/data/achievements';
import { BUDDIES, DEFAULT_BUDDY_ID, findBuddy } from '../src/data/buddies';
import { DECOR, GIFTS } from '../src/data/catalog';
import { MONTHLY_GOAL_RANGE, clampMonthlyGoal, monthlyGoalReward, suggestMonthlyGoal } from '../src/data/goals';
import { DUMPSTER, HAMPER, MYSTERY_BOXES, rollMystery } from '../src/data/mystery';
import { DAILY_QUESTS, DAILY_QUEST_COUNT, WEEKLY_QUESTS, ALL_QUESTS, dayKey, pickQuests, seededRng, weekKey } from '../src/data/quests';
import { SEASONAL_DECOR, isAvailable } from '../src/data/seasonal';
import { MAX_COUNTED_MIN, keepGoingCaps, sessionCaps } from '../src/data/tuning';

const unique = (ids: string[]) => new Set(ids).size === ids.length;

describe('quests', () => {
  it('pools have the spec sizes and unique ids', () => {
    expect(DAILY_QUESTS).toHaveLength(12);
    expect(WEEKLY_QUESTS).toHaveLength(10);
    expect(unique(ALL_QUESTS.map((q) => q.id))).toBe(true);
  });

  it('pickQuests is deterministic for the same seed', () => {
    const a = pickQuests(DAILY_QUESTS, 3, '2026-11-30').map((q) => q.id);
    const b = pickQuests(DAILY_QUESTS, 3, '2026-11-30').map((q) => q.id);
    expect(a).toEqual(b);
  });

  it('pickQuests returns the right count with no duplicates, for many seeds', () => {
    for (let d = 1; d <= 60; d++) {
      const seed = `2026-W${d}`;
      const set = pickQuests(DAILY_QUESTS, DAILY_QUEST_COUNT, seed);
      expect(set).toHaveLength(DAILY_QUEST_COUNT);
      expect(unique(set.map((q) => q.id))).toBe(true);
      set.forEach((q) => expect(DAILY_QUESTS).toContain(q));
    }
  });

  it('different seeds give different sets (at least sometimes)', () => {
    const sets = new Set<string>();
    for (let d = 1; d <= 20; d++) sets.add(pickQuests(DAILY_QUESTS, 3, `day-${d}`).map((q) => q.id).join());
    expect(sets.size).toBeGreaterThan(1);
  });

  it('pickQuests clamps count to the pool size and never mutates the pool', () => {
    const copy = [...WEEKLY_QUESTS];
    expect(pickQuests(WEEKLY_QUESTS, 99, 'x')).toHaveLength(WEEKLY_QUESTS.length);
    expect(pickQuests(WEEKLY_QUESTS, -1, 'x')).toHaveLength(0);
    expect(WEEKLY_QUESTS).toEqual(copy);
  });

  it('seededRng stays in [0, 1)', () => {
    const rng = seededRng('abc');
    for (let i = 0; i < 1000; i++) {
      const v = rng();
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });

  it('dayKey and weekKey format local dates', () => {
    expect(dayKey(new Date(2026, 10, 30))).toBe('2026-11-30');
    expect(weekKey(new Date(2026, 10, 30))).toBe('2026-W49'); // Monday
    expect(weekKey(new Date(2026, 11, 6))).toBe('2026-W49'); // Sunday, same week
    expect(weekKey(new Date(2027, 0, 1))).toBe('2026-W53'); // Friday Jan 1 belongs to the old year
  });
});

describe('achievements', () => {
  it('have unique ids and sane numbers', () => {
    expect(ACHIEVEMENTS.length).toBeGreaterThan(0);
    expect(unique(ACHIEVEMENTS.map((a) => a.id))).toBe(true);
    ACHIEVEMENTS.forEach((a) => {
      expect(a.threshold).toBeGreaterThanOrEqual(0);
      expect(a.reward).toBeGreaterThanOrEqual(0);
    });
  });
});

describe('buddies', () => {
  it('have unique ids and the default buddy is free', () => {
    expect(unique(BUDDIES.map((b) => b.id))).toBe(true);
    expect(findBuddy(DEFAULT_BUDDY_ID)?.price).toBe(0);
  });
});

describe('mystery boxes', () => {
  // Simple seeded rng for repeatable tests
  const lcg = (seed: number) => () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };

  it('every gift and decor id in a box exists in the catalog', () => {
    for (const box of MYSTERY_BOXES) {
      box.gifts.forEach((g) => expect(GIFTS.map((x) => x.id)).toContain(g.giftId));
      box.decorPool.forEach((id) => expect(DECOR.map((d) => d.id)).toContain(id));
    }
  });

  it('never gives decor the player already owns', () => {
    const rng = lcg(42);
    const owned = ['newspaper', 'candle', 'box'];
    for (let i = 0; i < 2000; i++) {
      const r = rollMystery(DUMPSTER, owned, rng);
      if (r.kind === 'decor') expect(owned).not.toContain(r.decorId);
      expect(r.kind).not.toBe('refund');
    }
  });

  it('refunds half the price when the whole pool is owned', () => {
    // rng 0.999 forces the decor outcome (it is the last slice of the weights)
    const r = rollMystery(HAMPER, [...HAMPER.decorPool], () => 0.999);
    expect(r.kind).toBe('refund');
    if (r.kind === 'refund') {
      const price = DECOR.find((d) => d.id === r.decorId)!.price;
      expect(r.caps).toBe(Math.round(price * HAMPER.refundRate));
    }
  });

  it('rng 0 gives the first gift', () => {
    expect(rollMystery(DUMPSTER, [], () => 0)).toEqual({ kind: 'gift', giftId: DUMPSTER.gifts[0].giftId });
  });

  it('outcome distribution roughly matches the weights', () => {
    for (const box of MYSTERY_BOXES) {
      const rng = lcg(7);
      const N = 20000;
      let decor = 0;
      const giftCounts: Record<string, number> = {};
      for (let i = 0; i < N; i++) {
        const r = rollMystery(box, [], rng);
        if (r.kind === 'decor') decor++;
        else if (r.kind === 'gift') giftCounts[r.giftId] = (giftCounts[r.giftId] ?? 0) + 1;
      }
      const giftTotal = box.gifts.reduce((s, g) => s + g.weight, 0);
      const total = giftTotal + box.decorWeight;
      expect(Math.abs(decor / N - box.decorWeight / total)).toBeLessThan(0.02);
      for (const g of box.gifts) {
        expect(Math.abs((giftCounts[g.giftId] ?? 0) / N - g.weight / total)).toBeLessThan(0.015);
      }
    }
  });
});

describe('seasonal', () => {
  it('ids are unique and do not clash with normal decor', () => {
    const ids = [...DECOR, ...SEASONAL_DECOR].map((d) => d.id);
    expect(unique(ids)).toBe(true);
  });

  it('December items are available in December only', () => {
    const tinsel = SEASONAL_DECOR.find((d) => d.id === 's_tinsel')!;
    expect(isAvailable(tinsel, new Date(2026, 11, 1))).toBe(true);
    expect(isAvailable(tinsel, new Date(2026, 11, 31, 23, 59))).toBe(true);
    expect(isAvailable(tinsel, new Date(2026, 10, 30))).toBe(false);
    expect(isAvailable(tinsel, new Date(2027, 0, 1))).toBe(false);
  });

  it('October items follow their month', () => {
    const pumpkin = SEASONAL_DECOR.find((d) => d.id === 's_pumpkin')!;
    expect(isAvailable(pumpkin, new Date(2026, 9, 15))).toBe(true);
    expect(isAvailable(pumpkin, new Date(2026, 11, 15))).toBe(false);
  });

  it('every item has valid months 1-12', () => {
    SEASONAL_DECOR.forEach((d) => {
      expect(d.months.length).toBeGreaterThan(0);
      d.months.forEach((m) => expect(m >= 1 && m <= 12).toBe(true));
    });
  });
});

describe('goals', () => {
  it('monthlyGoalReward stays between 50 and 500', () => {
    expect(monthlyGoalReward(1200)).toBe(200);
    expect(monthlyGoalReward(0)).toBe(50);
    expect(monthlyGoalReward(-100)).toBe(50);
    expect(monthlyGoalReward(1_000_000)).toBe(500);
    expect(monthlyGoalReward(NaN)).toBe(200);
  });

  it('clampMonthlyGoal rounds to the step and stays in range', () => {
    expect(clampMonthlyGoal(1234)).toBe(1200);
    expect(clampMonthlyGoal(10)).toBe(MONTHLY_GOAL_RANGE.min);
    expect(clampMonthlyGoal(99999)).toBe(MONTHLY_GOAL_RANGE.max);
    expect(clampMonthlyGoal(Infinity)).toBe(1200);
  });

  it('suggestMonthlyGoal adds 10% or uses the default', () => {
    expect(suggestMonthlyGoal()).toBe(1200);
    expect(suggestMonthlyGoal(0)).toBe(1200);
    expect(suggestMonthlyGoal(1000)).toBe(1100);
  });
});

describe('tuning', () => {
  it('sessionCaps: 1 per 5 min, at least 1, capped at 180 min', () => {
    expect(sessionCaps(25)).toBe(5);
    expect(sessionCaps(0)).toBe(1);
    expect(sessionCaps(-5)).toBe(1);
    expect(sessionCaps(MAX_COUNTED_MIN)).toBe(36);
    expect(sessionCaps(1000)).toBe(36);
  });

  it('keepGoingCaps: planned 1/5 min plus overtime 1/4 min, total capped', () => {
    expect(keepGoingCaps(25, 0)).toBe(5);
    expect(keepGoingCaps(25, 20)).toBe(10);
    expect(keepGoingCaps(25, -10)).toBe(5);
    // 25 planned + 155 extra max = 180 counted minutes
    expect(keepGoingCaps(25, 1000)).toBe(5 + Math.round(155 / 4));
  });
});
