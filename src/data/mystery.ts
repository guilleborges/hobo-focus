// Mystery boxes: pay caps, get a surprise. Pure data + pure roll function.
// Boxes are a mild caps sink: expected value is ~75–85% of price, with a decor jackpot.

import { DECOR, GIFTS } from './catalog';

export interface MysteryBox {
  id: string;
  name: string;
  emoji: string;
  price: number;
  blurb: string;
  /** Weights per gift id from catalog GIFTS. */
  gifts: { giftId: string; weight: number }[];
  /** Weight of the "decor" outcome, on the same scale as gift weights. */
  decorWeight: number;
  /** Decor ids this box can give. */
  decorPool: string[];
  /** Share of a decor's price refunded if every decor in the pool is already owned. */
  refundRate: number;
}

export type MysteryResult =
  | { kind: 'gift'; giftId: string }
  | { kind: 'decor'; decorId: string }
  | { kind: 'refund'; decorId: string; caps: number };

// Lost & Found Crate, 25 caps (id stays 'dumpster': saves reference it). Gifts 90%, decor 10%. EV ≈ 20 caps (~82%).
export const DUMPSTER: MysteryBox = {
  id: 'dumpster',
  name: 'Lost & Found Crate',
  emoji: '🗑️',
  price: 25,
  blurb: "Hand-picked from the city's finest lost-and-found bins.",
  gifts: [
    { giftId: 'sandwich', weight: 11 },
    { giftId: 'sock', weight: 11 },
    { giftId: 'pizza', weight: 11 },
    { giftId: 'duck', weight: 11 },
    { giftId: 'ticket', weight: 10 },
    { giftId: 'umbrella', weight: 11 }, // commons: 65
    { giftId: 'airpod', weight: 5 },
    { giftId: 'key', weight: 6 },
    { giftId: 'ring', weight: 6 },
    { giftId: 'trophy', weight: 5 }, // rares: 22
    { giftId: 'rolex', weight: 2 },
    { giftId: 'feather', weight: 1 }, // legendaries: 3
  ],
  decorWeight: 10,
  decorPool: ['newspaper', 'candle', 'box', 'pigeon', 'cart', 'plant', 'rug'],
  refundRate: 0.5,
};

// Fancy Hamper, 110 caps. Gifts 75%, decor 25%. EV ≈ 88 caps (~80%) while decor is unowned.
export const HAMPER: MysteryBox = {
  id: 'hamper',
  name: 'Fancy Hamper',
  emoji: '🧺',
  price: 110,
  blurb: 'Wicker basket. Silk ribbon. Contents "lightly pre-owned".',
  gifts: [
    { giftId: 'sandwich', weight: 3 },
    { giftId: 'sock', weight: 3 },
    { giftId: 'pizza', weight: 3 },
    { giftId: 'duck', weight: 4 },
    { giftId: 'ticket', weight: 4 },
    { giftId: 'umbrella', weight: 3 }, // commons: 20
    { giftId: 'airpod', weight: 10 },
    { giftId: 'key', weight: 10 },
    { giftId: 'ring', weight: 10 },
    { giftId: 'trophy', weight: 10 }, // rares: 40
    { giftId: 'rolex', weight: 8 },
    { giftId: 'feather', weight: 7 }, // legendaries: 15
  ],
  decorWeight: 25,
  decorPool: ['barrel', 'radio', 'tent', 'persian', 'lights', 'armchair', 'painting', 'mansion'],
  refundRate: 0.5,
};

export const MYSTERY_BOXES: MysteryBox[] = [DUMPSTER, HAMPER];
export const findMysteryBox = (id: string) => MYSTERY_BOXES.find((b) => b.id === id);

/**
 * Opens a box. Decor outcome gives a random UNOWNED decor from the pool.
 * If the whole pool is already owned, picks a pool decor and refunds
 * round(price * refundRate) caps instead — never a wasted roll.
 * Pass your own `rng` in tests to control the result.
 */
export function rollMystery(
  box: MysteryBox,
  ownedDecorIds: string[],
  rng: () => number = Math.random,
): MysteryResult {
  const giftTotal = box.gifts.reduce((s, g) => s + g.weight, 0);
  let r = rng() * (giftTotal + box.decorWeight);

  if (r >= giftTotal) {
    const owned = new Set(ownedDecorIds);
    const pool = box.decorPool.filter((id) => DECOR.some((d) => d.id === id));
    const unowned = pool.filter((id) => !owned.has(id));
    if (unowned.length > 0) {
      return { kind: 'decor', decorId: unowned[Math.floor(rng() * unowned.length)] };
    }
    if (pool.length > 0) {
      const decorId = pool[Math.floor(rng() * pool.length)];
      const price = DECOR.find((d) => d.id === decorId)?.price ?? 0;
      return { kind: 'refund', decorId, caps: Math.round(price * box.refundRate) };
    }
    r = rng() * giftTotal; // no valid decor at all: fall back to a gift
  }

  for (const g of box.gifts) {
    if (r < g.weight) return { kind: 'gift', giftId: g.giftId };
    r -= g.weight;
  }
  // Floating-point safety net.
  const last = box.gifts[box.gifts.length - 1];
  return { kind: 'gift', giftId: last ? last.giftId : GIFTS[0].id };
}
