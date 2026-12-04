// PAID Founder Pack ($4.99, one-time, product id `founder_pack`, first 90 days only).
// Spec: docs/specs/monetization.md sections 2, 3 and 5. Pure data, no side effects.
//
// NOT the free closed-tester "Founding Member" program (src/data/founders.ts):
// different items, different title, different ids (`investor_*` vs `founders_*`).
//
// Contents, exactly as promised: the "Founding Investor" top hat, a gold-plated
// bench plaque, and the title "Founding Investor". NO bottle caps: the spec promises
// none, and paid items must not change the caps economy (monetization.md section 5).
//
// EXCLUSIVE: nothing here is in DECOR, SEASONAL_DECOR, PROPS, BUDDIES, GIFTS or
// mystery box pools, on purpose. Never sold for caps, never sellable, never drops
// from boxes or rollGift, never counts for "own every decor in a slot".
// Ownership: ownsPaid(state, FOUNDER_PACK_ID) in src/state/pro.ts unlocks all of it.

import type { Decor } from './catalog';
import type { HatStyle } from './buddies';
import { FOUNDER_PACK_ID } from '../billing/products';

export { FOUNDER_PACK_ID };

/** Paid title shown under the hobo name. NOT the free ledger's "Founding Member". */
export const INVESTOR_TITLE = 'Founding Investor';

export interface InvestorDecor extends Decor {
  investor: true;
}

/** A hat the hobo can wear instead of his own (overrides look.hatStyle / hatColor). */
export interface InvestorHat {
  id: string;
  name: string;
  emoji: string; // placeholder until real art
  hatStyle: HatStyle;
  hatColor: string;
  /** Band color around the hat (art detail). */
  bandColor: string;
  investor: true;
  blurb: string;
}

// price: 0 = never sold for caps (not in DECOR, so the shop never lists it anyway).
export const INVESTOR_DECOR: InvestorDecor[] = [
  {
    id: 'investor_plaque',
    name: 'Gold-Plated Bench Plaque',
    emoji: '🏅',
    slot: 'extra',
    price: 0,
    investor: true,
    blurb: '"This bench made possible by a Founding Investor." The gold is mostly confidence.',
  },
];

export const INVESTOR_HATS: InvestorHat[] = [
  {
    id: 'investor_tophat',
    name: 'Founding Investor Top Hat',
    emoji: '🎩',
    hatStyle: 'tophat',
    hatColor: '#1c1c1c',
    bandColor: '#d39a1c',
    investor: true,
    blurb: 'Tall, black, gold band. Adds three inches and an unmistakable air of old money.',
  },
];

export const findInvestorDecor = (id: string) => INVESTOR_DECOR.find((d) => d.id === id);
export const findInvestorHat = (id: string) => INVESTOR_HATS.find((h) => h.id === id);

/** Every Founder Pack item id. Use to exclude them from shop/gifts/boxes/achievements. */
export const INVESTOR_ITEM_IDS: string[] = [...INVESTOR_DECOR.map((d) => d.id), ...INVESTOR_HATS.map((h) => h.id)];
export const isInvestorItem = (id: string) => INVESTOR_ITEM_IDS.includes(id);
