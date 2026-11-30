// Which picture each prop (and pose) uses. Order of preference:
//   1. a PNG listed below (final, hand-made art),
//   2. the provisional SVG drawing (src/art/scene/scene.generated.ts, drawn by <PropArt>),
//   3. the prop's emoji (if there is no drawing at all).
// The character itself is drawn by <HoboArt> (src/art/HoboArt.tsx) unless a pose PNG is listed.
//
// HOW REAL ART REPLACES THE PROVISIONAL ART (one piece at a time is fine):
// Option A, keep it SVG: edit the drawing in scripts/art/gen_scene.py (props, decor, boxes)
//   or scripts/art/gen_characters.py (hobo poses), then regenerate:
//      python3 -I scripts/art/gen_scene.py
//      python3 -I scripts/art/gen_characters.py
//   Or paste a finished SVG (same viewBox) into the generated file under the same id.
// Option B, use a PNG:
//   1. Save it named by its data id (see docs/style-guide.md, "Props & poses"):
//        assets/props/<propId>.png          e.g. assets/props/harmonica.png   (idle)
//        assets/props/<propId>_active.png   e.g. assets/props/harmonica_active.png (in use, optional)
//        assets/poses/<pose>.png            e.g. assets/poses/read.png
//      plus the @2x / @3x copies next to them.
//   2. Add ONE line below, for example:
//        harmonica: require('../../assets/props/harmonica.png'),
//        read: require('../../assets/poses/read.png'),
//   Only `require` files that really exist: a missing file stops the app from building.

import type { ImageSourcePropType } from 'react-native';
import { PROP_SVG } from '../art/scene/scene.generated';
import type { HoboPose, PropDef } from './types';

/** Key = prop id (idle frame) or `<propId>_active` (in-use frame). */
export const PROP_ART: Partial<Record<string, ImageSourcePropType>> = {};

/** Key = pose. Later this can become per buddy (`<buddyId>_<pose>`). */
export const POSE_ART: Partial<Record<HoboPose, ImageSourcePropType>> = {};

export type PropVisual =
  | { kind: 'image'; source: ImageSourcePropType }
  | { kind: 'svg'; id: string; active: boolean } // draw with <PropArt id active />
  | { kind: 'emoji'; emoji: string };

/** The picture for a prop: PNG (in-use, then idle), then the SVG drawing, then its emoji. */
export function propVisual(prop: PropDef, inUse = false): PropVisual {
  const source = (inUse ? PROP_ART[`${prop.id}_active`] : undefined) ?? PROP_ART[prop.id];
  if (source) return { kind: 'image', source };
  if (PROP_SVG[prop.id]) return { kind: 'svg', id: prop.id, active: inUse };
  return { kind: 'emoji', emoji: prop.emoji };
}

/** A full-character PNG for a pose, or undefined (= use the SVG <HoboArt>). */
export function poseArt(pose: HoboPose): ImageSourcePropType | undefined {
  return POSE_ART[pose];
}
