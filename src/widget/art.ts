// The widget picture: the park bench with the active buddy on it, as ONE SVG string.
// Same art as the app (composeHoboSvg + the bench), so the widget needs no extra image files.

import { composeHoboSvg } from '../art/characters/compose';
import { BENCH_SVG } from '../art/scene/scene.generated';
import { BUDDIES, findBuddy } from '../data/buddies';
import type { HoboPose } from '../props/types';

/** Width / height of the art (the shared 480 x 600 character frame). */
export const WIDGET_ART_RATIO = 480 / 600;

export function widgetArtSvg(pose: HoboPose, buddyId: string, hat?: string): string {
  const buddy = findBuddy(buddyId) ?? BUDDIES[0];
  const hobo = composeHoboSvg(pose, buddy.look, buddy.id, hat);
  // Bench first, buddy on top: both use the same 480 x 600 frame, so they line up like in the app.
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 600" width="480" height="600">${BENCH_SVG}${hobo}</svg>`;
}
