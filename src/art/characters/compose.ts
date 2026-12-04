// Builds one finished SVG string for a buddy in a pose.
// Pure functions only (no React), so tests and scripts can use them too.
//
// How it works:
// 1. Take the pose drawing from poses.generated.ts.
// 2. Drop in the shared layers (legs, body, face), the beard (or clean-shaven chin)
//    with this pose's mouth, the hat, and the buddy's extras.
// 3. Swap color tokens like %HAT_C% for real colors from the buddy's look.

import type { BuddyLook } from '../../data/buddies';
import type { HoboPose } from '../../props/types';
import { ACCESSORY_SVG, HAT_SVG, MOUTH_SVG, POSE_SVG, SHARED_SVG, SPECIAL_HAT_SVG } from './poses.generated';

/** Ids of special hats that have art (e.g. 'investor_tophat' from the Founder Pack). */
export const SPECIAL_HAT_IDS = Object.keys(SPECIAL_HAT_SVG);

/** Hair color for buddies without a beard (warm chestnut). */
const DEFAULT_HAIR = '#7A4E34';
/** Mixing skin with this gives a friendly round nose and rosy cheeks. */
const ROSY = '#D9604A';

// ---------------------------------------------------------------- color math

function toRgb(hex: string): [number, number, number] {
  let h = hex.replace('#', '');
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  const n = parseInt(h.slice(0, 6), 16);
  if (Number.isNaN(n)) return [128, 128, 128];
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function toHex([r, g, b]: [number, number, number]): string {
  const c = (v: number) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0');
  return `#${c(r)}${c(g)}${c(b)}`;
}

/** Blend two colors. amount 0 = all `a`, 1 = all `b`. */
export function mix(a: string, b: string, amount: number): string {
  const x = toRgb(a);
  const y = toRgb(b);
  return toHex([0, 1, 2].map((i) => x[i] + (y[i] - x[i]) * amount) as [number, number, number]);
}

/** The single shadow tone used on every shape (light comes from the top-left). */
export function shade(color: string): string {
  const [r, g, b] = toRgb(color);
  return toHex([r * 0.83, g * 0.8, b * 0.78]);
}

const isTransparent = (c: string) => !c || c === 'transparent';

/** All the token colors for one buddy look. */
export function paletteFor(look: BuddyLook): Record<string, string> {
  const hasBeard = !isTransparent(look.beardColor);
  const hair = hasBeard ? look.beardColor : DEFAULT_HAIR;
  const hat = isTransparent(look.hatColor) ? '#8E949C' : look.hatColor;
  const nose = mix(look.skinTone, ROSY, 0.35);
  const mus = mix(hair, '#FFFFFF', 0.45);
  return {
    HAT: hat,
    HAT_S: shade(hat),
    COAT: look.coatColor,
    COAT_S: shade(look.coatColor),
    SKIN: look.skinTone,
    SKIN_S: shade(look.skinTone),
    NOSE: nose,
    NOSE_S: shade(nose),
    BLUSH: mix(look.skinTone, ROSY, 0.45),
    BEARD: hair,
    BEARD_S: shade(hair),
    MUS: mus,
    MUS_S: shade(mus),
    HAIR: hair,
    HAIR_S: shade(hair),
  };
}

// ---------------------------------------------------------------- composing

const NO_EXTRAS = { back: '', neck: '', face: '', front: '' };

/**
 * The finished SVG for one buddy in one pose (480 x 600, no bench).
 * `buddyId` adds that buddy's signature extras (Sir Reginald's monocle, Tony's tie...).
 * `hat` = a special hat item id (e.g. 'investor_tophat') worn INSTEAD of the look's own hat.
 * Unknown or missing `hat` = the normal hat, so nothing changes by default.
 */
export function composeHoboSvg(pose: HoboPose, look: BuddyLook, buddyId?: string, hat?: string): string {
  const base = POSE_SVG[pose] ?? POSE_SVG.sit;
  const buddyExtras = buddyId ? ACCESSORY_SVG[buddyId] : undefined;
  const extras = buddyExtras ? { ...buddyExtras.all, ...buddyExtras.poses[pose] } : NO_EXTRAS;
  const palette = paletteFor(look);
  const beard = isTransparent(look.beardColor) ? SHARED_SVG.BEARD_OFF : SHARED_SVG.BEARD_ON;

  const layers: Record<string, string> = {
    LEGS: SHARED_SVG.LEGS,
    BODY: SHARED_SVG.BODY,
    FACE: SHARED_SVG.FACE,
    NOSE: SHARED_SVG.NOSE,
    BEARD: beard.replace('%MOUTH%', MOUTH_SVG[pose] ?? MOUTH_SVG.sit),
    HAT: (hat ? SPECIAL_HAT_SVG[hat] : undefined) ?? HAT_SVG[look.hatStyle] ?? HAT_SVG.none,
    BACK_ACC: extras.back,
    NECK_ACC: extras.neck,
    FACE_ACC: extras.face,
    FRONT_ACC: extras.front,
  };

  // Slots first (they contain color tokens), then colors.
  return base
    .replace(/%(LEGS|BODY|FACE|NOSE|BEARD|HAT|BACK_ACC|NECK_ACC|FACE_ACC|FRONT_ACC)%/g, (_, key: string) => layers[key])
    .replace(/%([A-Z_]+)_C%/g, (match, key: string) => palette[key] ?? match);
}
