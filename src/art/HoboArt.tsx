// The hand-drawn hobo character (any buddy, any pose), drawn with SVG.
// It draws NO bench: place it over the scene so the seat lines up (seat top at 2/3 of the height).
//
// Usage:
//   <HoboArt pose="sit" look={buddy.look} buddyId={buddy.id} width={240} />
//   <HoboArt pose="sit" look={buddy.look} buddyId={buddy.id} hat="investor_tophat" width={240} />

import { memo, useMemo } from 'react';

import type { BuddyLook } from '../data/buddies';
import type { HoboPose } from '../props/types';
import { composeHoboSvg } from './characters/compose';
import { SvgArt } from './SvgArt';

/** The art is drawn on a 480 x 600 canvas. */
export const HOBO_ART_RATIO = 600 / 480;

type Props = {
  pose: HoboPose;
  look: BuddyLook;
  /** Adds the buddy's signature extras (monocle, tie, glasses...). Optional. */
  buddyId?: string;
  /** Special hat item id worn instead of the buddy's own hat (e.g. 'investor_tophat'). Optional. */
  hat?: string;
  /** Width in dp. Height follows the 480 x 600 canvas. */
  width: number;
};

// Built SVG strings, so switching poses back and forth doesn't rebuild them.
// Small and bounded: when full, the oldest entry is dropped.
const CACHE_MAX = 120;
const svgCache = new Map<string, string>();

function cachedHoboSvg(pose: HoboPose, look: BuddyLook, buddyId?: string, hat?: string): string {
  const key = [pose, buddyId ?? '', hat ?? '', look.hatStyle, look.hatColor, look.coatColor, look.beardColor, look.skinTone].join('|');
  let xml = svgCache.get(key);
  if (xml === undefined) {
    xml = composeHoboSvg(pose, look, buddyId, hat);
    if (svgCache.size >= CACHE_MAX) svgCache.delete(svgCache.keys().next().value as string);
    svgCache.set(key, xml);
  }
  return xml;
}

function HoboArt({ pose, look, buddyId, hat, width }: Props) {
  // Build the SVG text only when the pose or the look actually changes.
  const xml = useMemo(
    () => cachedHoboSvg(pose, look, buddyId, hat),
    // List the look fields one by one, so a new-but-equal look object doesn't rebuild.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [pose, buddyId, hat, look.hatStyle, look.hatColor, look.coatColor, look.beardColor, look.skinTone],
  );
  return <SvgArt xml={xml} width={width} height={width * HOBO_ART_RATIO} />;
}

export default memo(HoboArt);
