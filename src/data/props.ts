// Interactive props: objects placed in the park that the hobo (or active buddy) uses.
// Spec: docs/specs/interactive-props.md (sections 3, 4 and 7).
//
// To add a prop: copy one entry below, give it a NEW id (never a decor id from
// catalog.ts / seasonal.ts), set pro: true, write 2-4 interactions. Then run
// `npm test` and `npm run typecheck`.
//
// Rules of thumb used here:
// - Lines: first person, <= 70 chars, no he/she, so every buddy can say them.
// - 'idle' interactions have cooldowns of 2+ minutes so they don't repeat too often.
// - 'during_focus' is always pose 'sleep' with no lines and no sound (focus is sacred).
// - 'focus_start' is 3000 ms or less and silent.
//
// Sound keys used (prop:*), for the Phase 2.5 sound map in src/sound/sfx.ts:
//   prop:paper_rustle, prop:harmonica, prop:harmonica_fanfare, prop:pigeon_coo,
//   prop:chess_clack, prop:radio_jingle, prop:radio_sad_trombone, prop:teacup_clink,
//   prop:branch_creak, prop:fire_crackle
// Keys without a sound file are silent (never a crash).

import type { PropDef } from '../props/types';
import { findFounderProp } from './founders';

/** Most props a user can have in the scene at once. */
export const MAX_PLACED_PROPS = 3;

/** At most one 'during_focus' interaction every 3 minutes. */
export const FOCUS_PROP_GAP_MS = 180_000;

const MIN = 60_000;

export const PROPS: PropDef[] = [
  // ---------- Free teaser ----------
  {
    id: 'financial_pages',
    name: 'The Financial Pages',
    emoji: '📰',
    blurb: 'Serious reading for a serious investor.',
    pro: false,
    anchors: ['bench_left', 'bench_right', 'ground_left'],
    interactions: [
      {
        id: 'tap_read',
        trigger: 'tap_prop',
        pose: 'read',
        durationMs: 4000,
        lines: [
          'Stocks are up. Mine. Metaphorically.',
          'I own shares in this bench. Emotionally.',
          'Do not disturb. I am reading the boring bits on purpose.',
        ],
        buddyLines: {
          fifi: ['The Sunday edition. Ironed, as I requested.'],
          tony: ['My portfolio is diverse. Two buttons and a plan.'],
        },
        sfx: 'prop:paper_rustle',
        propAnim: 'wiggle',
        weight: 1,
        cooldownMs: 0,
      },
      {
        id: 'idle_headlines',
        trigger: 'idle',
        pose: 'read',
        durationMs: 5000,
        lines: [
          'Big merger announced. I was not consulted. Rude.',
          'Interest rates are rising. I have never been more interested.',
          'Gold is up. I shall wear my gold-colored socks.',
        ],
        buddyLines: {
          gus: ['My theory: the market is just pigeons with opinions.'],
        },
        sfx: 'prop:paper_rustle',
        propAnim: 'wiggle',
        weight: 3,
        cooldownMs: 3 * MIN,
      },
      {
        id: 'reward_invest',
        trigger: 'reward',
        pose: 'point',
        durationMs: 3500,
        lines: [
          'As predicted. I am a genius of finance.',
          'Put it all in bottle caps. Trust me.',
        ],
        propAnim: 'bounce',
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

  // ---------- Pro ----------
  {
    id: 'harmonica',
    name: 'Gold-Plated Harmonica',
    emoji: '🎵',
    blurb: 'Plated in genuine gold-colored paint.',
    pro: true,
    anchors: ['bench_right', 'bench_left'],
    interactions: [
      {
        id: 'tap_tune',
        trigger: 'tap_prop',
        pose: 'play_music',
        durationMs: 4500,
        lines: [
          'A little number I call "Opus Bench, in C Minor."',
          'Requests cost one cap. Silence costs two.',
        ],
        buddyLines: {
          marmalade: ['An encore? Darling, you only had to ask. Twice.'],
          doug: ['A sea shanty. The sea is that puddle.'],
        },
        sfx: 'prop:harmonica',
        propAnim: 'bounce',
        weight: 1,
        cooldownMs: 0,
      },
      {
        id: 'idle_jam',
        trigger: 'idle',
        pose: 'play_music',
        durationMs: 6000,
        lines: [
          'Rehearsing for my world tour. First stop: that fountain.',
          'The pigeons say I have range. I believe them.',
        ],
        sfx: 'prop:harmonica',
        propAnim: 'bounce',
        weight: 2,
        cooldownMs: 3 * MIN,
      },
      {
        id: 'reward_fanfare',
        trigger: 'reward',
        pose: 'celebrate',
        durationMs: 4000,
        lines: ['A fanfare! For me! Composed by me!', 'Victory in the key of me.'],
        sfx: 'prop:harmonica_fanfare',
        propAnim: 'spin',
        weight: 3,
        cooldownMs: 0,
      },
    ],
  },
  {
    id: 'pigeon_bistro',
    name: "Kevin's Bistro",
    emoji: '🐦',
    blurb: 'A fine dining feeder. Reservations required.',
    pro: true,
    anchors: ['ground_right', 'ground_left'],
    interactions: [
      {
        id: 'tap_serve',
        trigger: 'tap_prop',
        pose: 'pet',
        durationMs: 4000,
        lines: [
          'Kevin, the tasting menu. Seven crumbs, one sauce.',
          'Table for one pigeon. The good corner.',
        ],
        buddyLines: {
          tony: ['Kevin, you are promoted to Head of Crumbs.'],
        },
        sfx: 'prop:pigeon_coo',
        propAnim: 'bounce',
        weight: 1,
        cooldownMs: 0,
      },
      {
        id: 'idle_critic',
        trigger: 'idle',
        pose: 'pet',
        durationMs: 5000,
        lines: [
          'Kevin gives the bistro four stars. Kevin is biased.',
          'Business is booming. Mostly pigeons, but booming.',
        ],
        sfx: 'prop:pigeon_coo',
        propAnim: 'wiggle',
        weight: 2,
        cooldownMs: 3 * MIN,
      },
      {
        id: 'break_wave',
        trigger: 'break',
        pose: 'wave',
        durationMs: 3000,
        lines: ['Lunch rush! Everyone, stay calm and coo.'],
        sfx: 'prop:pigeon_coo',
        propAnim: 'bounce',
        weight: 2,
        cooldownMs: 0,
      },
      {
        id: 'focus_perch',
        trigger: 'during_focus',
        pose: 'sleep',
        durationMs: 4000,
        propAnim: 'wiggle',
        weight: 1,
        cooldownMs: 6 * MIN,
      },
    ],
  },
  {
    id: 'chess_board',
    name: 'Chess Against Myself',
    emoji: '♟️',
    blurb: 'The only opponent worthy of me.',
    pro: true,
    anchors: ['bench_left', 'bench_right'],
    interactions: [
      {
        id: 'tap_move',
        trigger: 'tap_prop',
        pose: 'point',
        durationMs: 3500,
        lines: [
          'Checkmate. I let me win.',
          'Bold move, me. Bold move.',
          'Knight to bench three. Nobody saw that coming.',
        ],
        buddyLines: {
          gus: ['My theory: the knight is just a horse with a plan.'],
        },
        sfx: 'prop:chess_clack',
        propAnim: 'wiggle',
        weight: 1,
        cooldownMs: 0,
      },
      {
        id: 'idle_ponder',
        trigger: 'idle',
        pose: 'point',
        durationMs: 5000,
        lines: [
          'Hmm. I am thinking eleven moves ahead. Maybe twelve.',
          'Both of me are very good at this.',
        ],
        sfx: 'prop:chess_clack',
        propAnim: 'none',
        weight: 2,
        cooldownMs: 3 * MIN,
      },
      {
        id: 'fail_flip',
        trigger: 'fail',
        pose: 'sulk',
        durationMs: 3500,
        lines: ['I demand a rematch. Against myself. Immediately.'],
        propAnim: 'spin',
        weight: 2,
        cooldownMs: 0,
      },
    ],
  },
  {
    id: 'ticker_radio',
    name: 'Stock Ticker Radio',
    emoji: '📻',
    blurb: 'Live market news. Possibly made up.',
    pro: true,
    anchors: ['ground_right', 'bench_right', 'ground_left'],
    interactions: [
      {
        id: 'tap_tune_in',
        trigger: 'tap_prop',
        pose: 'dance',
        durationMs: 4000,
        lines: [
          'Markets are dancing. So am I. Solidarity.',
          'Breaking news: I look fantastic today.',
        ],
        sfx: 'prop:radio_jingle',
        propAnim: 'bounce',
        weight: 1,
        cooldownMs: 0,
      },
      {
        id: 'reward_boom',
        trigger: 'reward',
        pose: 'dance',
        durationMs: 4500,
        lines: ['Bull market! I knew it! I am the bull!', 'My shares just doubled. All three of them.'],
        sfx: 'prop:radio_jingle',
        propAnim: 'bounce',
        weight: 3,
        cooldownMs: 0,
      },
      {
        id: 'fail_dip',
        trigger: 'fail',
        pose: 'sulk',
        durationMs: 3500,
        lines: ['Markets dipped. Not my fault.', 'A small correction. I meant to do that.'],
        sfx: 'prop:radio_sad_trombone',
        propAnim: 'wiggle',
        weight: 3,
        cooldownMs: 0,
      },
      {
        id: 'hobo_tap_tip',
        trigger: 'tap_hobo',
        pose: 'point',
        durationMs: 3000,
        lines: ['Psst. Insider tip: buy low, nap high.'],
        propAnim: 'glow',
        weight: 1,
        cooldownMs: 2 * MIN,
      },
    ],
  },
  {
    id: 'tea_set',
    name: 'Tiny Tea Set',
    emoji: '🫖',
    blurb: 'Fine china. Very fine. Extremely small.',
    pro: true,
    anchors: ['bench_right', 'bench_left'],
    interactions: [
      {
        id: 'tap_sip',
        trigger: 'tap_prop',
        pose: 'drink',
        durationMs: 3500,
        lines: [
          'Pinky up. Always pinky up.',
          'A cheeky little Earl Grey. Very exclusive.',
        ],
        buddyLines: {
          fifi: ['Pinky up, darling. Higher. Higher. Perfect.'],
        },
        sfx: 'prop:teacup_clink',
        propAnim: 'wiggle',
        weight: 1,
        cooldownMs: 0,
      },
      {
        id: 'break_teatime',
        trigger: 'break',
        pose: 'drink',
        durationMs: 4500,
        lines: [
          'Tea break. Civilization depends on it.',
          'One lump or two? I will have both. And the bowl.',
        ],
        sfx: 'prop:teacup_clink',
        propAnim: 'glow',
        weight: 3,
        cooldownMs: 0,
      },
      {
        id: 'idle_lemonade',
        trigger: 'idle',
        pose: 'drink',
        durationMs: 4000,
        lines: ['This Earl Grey has notes of bergamot and ambition.'],
        sfx: 'prop:teacup_clink',
        propAnim: 'none',
        weight: 2,
        cooldownMs: 3 * MIN,
      },
    ],
  },
  {
    id: 'branch_gym',
    name: 'Branch Gym',
    emoji: '🌿',
    blurb: 'Exclusive members-only fitness club. One member.',
    pro: true,
    anchors: ['sky', 'ground_left'],
    interactions: [
      {
        id: 'tap_pullup',
        trigger: 'tap_prop',
        pose: 'stretch',
        durationMs: 3500,
        lines: [
          'Membership: free. Results: priceless.',
          'One pull-up. Personal record. Again.',
        ],
        buddyLines: {
          doug: ['Hoisting the mainsail! The mainsail is me.'],
        },
        sfx: 'prop:branch_creak',
        propAnim: 'wiggle',
        weight: 1,
        cooldownMs: 0,
      },
      {
        id: 'break_stretch',
        trigger: 'break',
        pose: 'stretch',
        durationMs: 4000,
        lines: ['Stretch break. My personal trainer is a branch.'],
        sfx: 'prop:branch_creak',
        propAnim: 'wiggle',
        weight: 3,
        cooldownMs: 0,
      },
      {
        id: 'focus_warmup',
        trigger: 'focus_start',
        pose: 'stretch',
        durationMs: 2000,
        propAnim: 'wiggle',
        weight: 1,
        cooldownMs: 0,
      },
      {
        id: 'idle_flex',
        trigger: 'idle',
        pose: 'stretch',
        durationMs: 4000,
        lines: ['Abs of steel. Well, abs of aluminum foil.'],
        sfx: 'prop:branch_creak',
        propAnim: 'wiggle',
        weight: 2,
        cooldownMs: 4 * MIN,
      },
    ],
  },
  {
    id: 'marshmallow_pit',
    name: 'Marshmallow Fire Pit',
    emoji: '🔥',
    blurb: 'For fireside chats with very important people.',
    pro: true,
    anchors: ['ground_left', 'ground_right'],
    interactions: [
      {
        id: 'tap_toast',
        trigger: 'tap_prop',
        pose: 'warm_hands',
        durationMs: 4000,
        lines: [
          'Golden brown. Like my future.',
          'A fireside chat. With myself. Very productive.',
        ],
        buddyLines: {
          marmalade: ['Toasted to perfection, darling. Like my career.'],
        },
        sfx: 'prop:fire_crackle',
        propAnim: 'glow',
        weight: 1,
        cooldownMs: 0,
      },
      {
        id: 'reward_smore',
        trigger: 'reward',
        pose: 'eat',
        durationMs: 3500,
        lines: ['A victory marshmallow. Gourmet. Slightly on fire.'],
        sfx: 'prop:fire_crackle',
        propAnim: 'glow',
        weight: 2,
        cooldownMs: 0,
      },
      {
        id: 'idle_cozy',
        trigger: 'idle',
        pose: 'warm_hands',
        durationMs: 5000,
        lines: ['Ah, ambiance. My cozy little five-star retreat.'],
        sfx: 'prop:fire_crackle',
        propAnim: 'glow',
        weight: 2,
        cooldownMs: 3 * MIN,
      },
      {
        id: 'focus_glow',
        trigger: 'during_focus',
        pose: 'sleep',
        durationMs: 5000,
        propAnim: 'glow',
        weight: 1,
        cooldownMs: 6 * MIN,
      },
    ],
  },
];

// Founder-only props (Ribbon-Cutting Scissors) live in founders.ts, never in PROPS; lookups find them too.
export const findProp = (id: string): PropDef | undefined => PROPS.find((p) => p.id === id) ?? findFounderProp(id);
