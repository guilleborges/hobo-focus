// Founding Members program: the 14-day Founders' Ledger and the founder-only items.
// Spec: docs/specs/founding-members.md (sections 3 and 4). Pure data, no side effects.
//
// EXCLUSIVE: nothing here is in DECOR, SEASONAL_DECOR, PROPS, BUDDIES, GIFTS or
// mystery box pools, on purpose. Those arrays feed the shop, gifts, boxes and the
// "own every decor in a slot" achievement, and founder items must never appear there.
// Builders: look founder items up with the find* helpers at the bottom
// (e.g. findAnyDecor -> also try findFounderDecor; findProp -> findFounderProp;
// findBuddy -> findFounderBuddy), and only for members who own them.
//
// Economy check (normal play ~110 caps/day for 3 sessions + quests; a 25-min
// session pays 5 caps + a gift): the ledger pays 310 caps + one free Lost & Found
// Crate (25-cap value) = ~335 caps over 14 claims, about 3 days of normal play.
// A daily 20 caps is roughly 2 extra sessions: nice, not economy-breaking.

import type { Decor } from './catalog';
import type { Buddy } from './buddies';
import type { PropDef } from '../props/types';

/** Claim #1: welcome bonus. */
export const FOUNDER_WELCOME_CAPS = 50;
/** Every plain claim day (2, 4, 5, 7, 8, 10, 11, 13). */
export const FOUNDER_DAILY_CAPS = 20;
/** Extra caps on claim #14, on top of Chairman Pemberton + title. */
export const FOUNDER_DAY14_BONUS_CAPS = 100;
/** Claim #7 (midway, a plain day) also gives one free mystery box of this id. */
export const FOUNDER_FREE_BOX_DAY = 7;
export const FOUNDER_FREE_BOX_ID = 'dumpster'; // Lost & Found Crate (25 caps), see mystery.ts
/** Number of ledger days. */
export const FOUNDER_LEDGER_DAYS = 14;
/** Free title shown under the hobo name. NOT the paid Founder Pack's "Founding Investor". */
export const FOUNDER_TITLE = 'Founding Member';

// ---------- Items ----------

export interface FounderDecor extends Decor {
  founder: true;
}
export interface FounderProp extends PropDef {
  founder: true;
}
export interface FounderBuddy extends Buddy {
  founder: true;
}

// price: 0 = never sold (they are not in DECOR, so the shop never lists them anyway).
export const FOUNDER_DECOR: FounderDecor[] = [
  { id: 'founders_certificate', name: 'Founding Shareholder Certificate', emoji: '📜', slot: 'extra', price: 0, founder: true, blurb: 'Certifies one share of the bench. The bench was not consulted.' },
  { id: 'founders_lamp', name: 'The Boardroom Lamp', emoji: '💡', slot: 'light', price: 0, founder: true, blurb: 'A desk lamp with no desk and no plug. Pure executive ambiance.' },
  { id: 'founders_pavilion', name: "The Founders' Pavilion", emoji: '🎪', slot: 'shelter', price: 0, founder: true, blurb: 'Cardboard, gold tape, a velvet rope. Members only. Kevin is the bouncer.' },
];

const MIN = 60_000;

// pro: false on purpose: members place it without Pro (canPlace must check ownership).
export const FOUNDER_PROPS: FounderProp[] = [
  {
    id: 'founders_scissors',
    name: 'Ribbon-Cutting Scissors',
    emoji: '✂️',
    blurb: 'Opens the same bench every morning. With ceremony.',
    pro: false,
    founder: true,
    anchors: ['bench_right', 'bench_left', 'ground_right'],
    interactions: [
      {
        id: 'tap_cut',
        trigger: 'tap_prop',
        pose: 'cut_ribbon',
        durationMs: 4000,
        lines: [
          'I declare this bench... open. Again.',
          'Snip! Another grand opening. The press is a pigeon.',
          'Hold your applause. No, really, hold it. Nobody is clapping.',
        ],
        buddyLines: {
          pemberton: ['The Board votes to open the bench. Motion carried. Snip.'],
          fifi: ['I only cut velvet ribbons. This one is string. Fine.'],
        },
        propAnim: 'wiggle',
        weight: 1,
        cooldownMs: 0,
      },
      {
        id: 'idle_ceremony',
        trigger: 'idle',
        pose: 'point',
        durationMs: 5000,
        lines: [
          'Today I shall open the left half of the bench.',
          'A ribbon-cutting a day keeps the bankruptcy away.',
          'This patch of grass needs a grand opening. Ahem.',
        ],
        propAnim: 'bounce',
        weight: 3,
        cooldownMs: 3 * MIN,
      },
      {
        id: 'reward_open',
        trigger: 'reward',
        pose: 'cut_ribbon',
        durationMs: 3500,
        lines: ['A new venture! Somebody fetch a ribbon.', 'Officially opened. By me. Officially.'],
        propAnim: 'spin',
        weight: 2,
        cooldownMs: 0,
      },
      {
        id: 'focus_nap',
        trigger: 'during_focus',
        pose: 'sleep',
        durationMs: 5000,
        propAnim: 'float',
        weight: 1,
        cooldownMs: 6 * MIN,
      },
    ],
  },
];

export const FOUNDER_BUDDIES: FounderBuddy[] = [
  {
    id: 'pemberton',
    name: 'Chairman Pemberton',
    price: 0, // never sold: only from ledger claim #14
    pronoun: 'he',
    founder: true,
    personality: 'Founded the Board. Is the Board. No relation to Lady Marmalade, says the Board.',
    look: { emoji: '🎩', hatStyle: 'tophat', hatColor: '#1c1c1c', coatColor: '#5b2333', beardColor: '#e8e2d0', skinTone: '#d7a07a' },
    lines: [
      'All in favor? Me. Motion carried.',
      'The Board has reviewed this nap and approves it.',
      'Minutes of the meeting: I sat. It went well.',
      'Kevin, you are promoted to Vice Pigeon.',
      'Lady Marmalade claims we are cousins. The Board has tabled the motion.',
      'Our quarterly results are in. They are a sandwich.',
    ],
  },
];

// ---------- The Ledger ----------

/** One ledger day. `day` = claim number (1-14), NOT calendar day: specials unlock by claim count. */
export interface LedgerDay {
  day: number;
  caps: number;
  /** Free mystery box id, opened with the normal box flow. */
  boxId?: string;
  decorId?: string;
  propId?: string;
  buddyId?: string;
  /** Title unlocked by this claim (day 14 only). */
  title?: string;
  /** Shows the item silhouette in advance in the ledger. */
  special: boolean;
  blurb: string;
}

const DIVIDEND = 'Your daily dividend. The Board is generous today. And every day.';
const plain = (day: number): LedgerDay => ({ day, caps: FOUNDER_DAILY_CAPS, special: false, blurb: DIVIDEND });

export const FOUNDER_LEDGER: LedgerDay[] = [
  { day: 1, caps: FOUNDER_WELCOME_CAPS, special: false, blurb: 'Seed funding. Do not spend it all on sandwiches.' },
  plain(2),
  { day: 3, caps: 0, decorId: 'founders_certificate', special: true, blurb: 'Certifies one share of the bench. The bench was not consulted.' },
  plain(4),
  plain(5),
  { day: 6, caps: 0, propId: 'founders_scissors', special: true, blurb: 'Opens the same bench every morning. With ceremony.' },
  { ...plain(FOUNDER_FREE_BOX_DAY), boxId: FOUNDER_FREE_BOX_ID, blurb: 'Dividend plus a crate "found" in the boardroom. Open it.' },
  plain(8),
  { day: 9, caps: 0, decorId: 'founders_lamp', special: true, blurb: 'A desk lamp with no desk and no plug. Pure executive ambiance.' },
  plain(10),
  plain(11),
  { day: 12, caps: 0, decorId: 'founders_pavilion', special: true, blurb: 'Cardboard, gold tape, a velvet rope. Members only. Kevin is the bouncer.' },
  plain(13),
  {
    day: 14,
    caps: FOUNDER_DAY14_BONUS_CAPS,
    buddyId: 'pemberton',
    title: FOUNDER_TITLE,
    special: true,
    blurb: 'Founded the Board. Is the Board. No relation to Lady Marmalade, says the Board.',
  },
];

/** Total caps over all 14 claims (310). The free crate is extra. */
export const FOUNDER_TOTAL_CAPS = FOUNDER_LEDGER.reduce((s, d) => s + d.caps, 0);

/** Reward for claim number n (1-14), or undefined if out of range. */
export const ledgerDay = (n: number): LedgerDay | undefined => FOUNDER_LEDGER.find((d) => d.day === n);

// ---------- Lookups (founder items only) ----------

export const findFounderDecor = (id: string) => FOUNDER_DECOR.find((d) => d.id === id);
export const findFounderProp = (id: string) => FOUNDER_PROPS.find((p) => p.id === id);
export const findFounderBuddy = (id: string) => FOUNDER_BUDDIES.find((b) => b.id === id);

/** Every founder item id (decor, prop, buddy). Use to exclude them from shop/gifts/boxes/achievements. */
export const FOUNDER_ITEM_IDS: string[] = [
  ...FOUNDER_DECOR.map((d) => d.id),
  ...FOUNDER_PROPS.map((p) => p.id),
  ...FOUNDER_BUDDIES.map((b) => b.id),
];
export const isFounderItem = (id: string) => FOUNDER_ITEM_IDS.includes(id);
