// Shared types for interactive props (spec: docs/specs/interactive-props.md section 3).

import type { PropSound, SfxEvent } from '../sound/sfx';

/** Named spots in the scene. One prop per anchor. */
export type AnchorId =
  | 'ground_left'   // grass in front of the shelter, left of the bench
  | 'ground_right'  // grass right of the bench, in front of the light
  | 'bench_left'    // on the bench seat, left of the hobo
  | 'bench_right'   // on the bench seat, right of the hobo
  | 'sky';          // floating/hanging, top center-left (below the speech bubble area)

export const ANCHORS: AnchorId[] = ['ground_left', 'ground_right', 'bench_left', 'bench_right', 'sky'];

/** When an interaction may play. */
export type Trigger =
  | 'tap_prop'     // user tapped this prop (awake only)
  | 'tap_hobo'     // user tapped the hobo (awake only)
  | 'idle'         // idle timer while awake on the Bench
  | 'focus_start'  // the moment a focus session starts (silent, <= 3000 ms)
  | 'during_focus' // rare, silent, sleep-compatible move while focusing
  | 'break'        // a break starts
  | 'reward'       // reward modal closed after a successful session
  | 'fail';        // fail modal closed after a failed session

/** Body poses. Adding a pose = add it here + one entry in POSES (src/props/poses.ts). */
export type HoboPose =
  | 'sit' | 'sleep' | 'read' | 'play_music' | 'eat' | 'drink' | 'wave' | 'dance'
  | 'stretch' | 'pet' | 'warm_hands' | 'point' | 'celebrate' | 'sulk';

/** Small animation on the prop itself. */
export type PropAnim = 'none' | 'wiggle' | 'bounce' | 'glow' | 'spin' | 'float';

export interface Interaction {
  id: string;            // unique inside the prop, e.g. 'read_headlines'
  trigger: Trigger;
  pose: HoboPose;
  durationMs: number;    // 1500..8000 (focus_start <= 3000)
  lines?: string[];      // first person, <= 70 chars, fits every buddy (no he/she)
  buddyLines?: Partial<Record<string, string[]>>; // buddy id -> lines that replace `lines` for that buddy
  sfx?: SfxEvent | PropSound;
  propAnim?: PropAnim;   // default 'none'
  weight: number;        // > 0, relative chance among eligible interactions
  cooldownMs: number;    // >= 0, this interaction can't play again before this
}

export interface PropDef {
  id: string;            // never reuse a decor id; also the art file key
  name: string;
  emoji: string;         // placeholder art until PROP_ART has an image
  blurb: string;         // <= 60 chars, shown in Spot
  pro: boolean;          // exactly ONE prop in PROPS has pro: false
  anchors: AnchorId[];   // allowed spots, first = preferred
  interactions: Interaction[]; // 2..4, at least one 'tap_prop'
}

/** One entry per pose (src/props/poses.ts, ui-designer). Placeholder look until real art. */
export interface PoseDef {
  awake: boolean;        // false only for 'sleep'
  eyes: 'open' | 'closed';
  badge: string;         // small emoji shown by the hobo, e.g. 'read' -> '📖'
  body: 'none' | 'bob' | 'sway' | 'hop' | 'shake' | 'lean';
}
export type PoseTable = Record<HoboPose, PoseDef>; // TypeScript forces one entry per pose
