// Real art for props and poses. Empty for now: everything uses emoji / the
// drawn placeholder hobo until an image is added here.
//
// HOW TO ADD ART LATER (one piece at a time is fine):
// 1. Save the PNG named by its data id (see docs/style-guide.md, "Props & poses"):
//      assets/props/<propId>.png          e.g. assets/props/harmonica.png   (idle)
//      assets/props/<propId>_active.png   e.g. assets/props/harmonica_active.png (in use, optional)
//      assets/poses/<pose>.png            e.g. assets/poses/read.png
//    plus the @2x / @3x copies next to them.
// 2. Add ONE line below, for example:
//      harmonica: require('../../assets/props/harmonica.png'),
//      harmonica_active: require('../../assets/props/harmonica_active.png'),
//      read: require('../../assets/poses/read.png'),
// 3. Run the app. Anything without an image keeps its emoji, so nothing breaks.
// Only `require` files that really exist: a missing file stops the app from building.

import type { ImageSourcePropType } from 'react-native';
import type { HoboPose, PropDef } from './types';

/** Key = prop id (idle frame) or `<propId>_active` (in-use frame). */
export const PROP_ART: Partial<Record<string, ImageSourcePropType>> = {};

/** Key = pose. Later this can become per buddy (`<buddyId>_<pose>`). */
export const POSE_ART: Partial<Record<HoboPose, ImageSourcePropType>> = {};

export type PropVisual = { kind: 'image'; source: ImageSourcePropType } | { kind: 'emoji'; emoji: string };

/** The picture for a prop: in-use image, then idle image, then its emoji. */
export function propVisual(prop: PropDef, inUse = false): PropVisual {
  const source = (inUse ? PROP_ART[`${prop.id}_active`] : undefined) ?? PROP_ART[prop.id];
  return source ? { kind: 'image', source } : { kind: 'emoji', emoji: prop.emoji };
}

/** The full-character image for a pose, or undefined (= use the drawn hobo). */
export function poseArt(pose: HoboPose): ImageSourcePropType | undefined {
  return POSE_ART[pose];
}
