// The hand-drawn hobo character (any buddy, any pose), drawn with SVG.
// It draws NO bench: place it over the scene so the seat lines up (seat top at 2/3 of the height).
//
// Usage:
//   <HoboArt pose="sit" look={buddy.look} buddyId={buddy.id} width={240} />

import { memo, useMemo } from 'react';
import { SvgXml } from 'react-native-svg';

import type { BuddyLook } from '../data/buddies';
import type { HoboPose } from '../props/types';
import { composeHoboSvg } from './characters/compose';

/** The art is drawn on a 480 x 600 canvas. */
export const HOBO_ART_RATIO = 600 / 480;

type Props = {
  pose: HoboPose;
  look: BuddyLook;
  /** Adds the buddy's signature extras (monocle, tie, glasses...). Optional. */
  buddyId?: string;
  /** Width in dp. Height follows the 480 x 600 canvas. */
  width: number;
};

function HoboArt({ pose, look, buddyId, width }: Props) {
  // Build the SVG text only when the pose or the look actually changes.
  const xml = useMemo(
    () => composeHoboSvg(pose, look, buddyId),
    // List the look fields one by one, so a new-but-equal look object doesn't rebuild.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [pose, buddyId, look.hatStyle, look.hatColor, look.coatColor, look.beardColor, look.skinTone],
  );
  return <SvgXml xml={xml} width={width} height={width * HOBO_ART_RATIO} />;
}

export default memo(HoboArt);
