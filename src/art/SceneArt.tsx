// Provisional scene art (everything except the characters), drawn as SVG.
// The drawings live in ./scene/scene.generated.ts (made by scripts/art/gen_scene.py).
// Each component falls back to the item's emoji if a drawing is missing, so nothing breaks.

import React, { memo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { SvgXml } from 'react-native-svg';
import { findMysteryBox } from '../data/mystery';
import { findProp } from '../data/props';
import { findAnyDecor } from '../state/decor';
import {
  BACKGROUND_SVG,
  BENCH_SVG,
  DECOR_FRAME,
  DECOR_SVG,
  MYSTERY_SVG,
  PROP_SVG,
  type TimeOfDay,
} from './scene/scene.generated';

export type { TimeOfDay };
export { BACKGROUND_VIEWBOX, BENCH_PLACEMENT } from './scene/scene.generated';

/** Same hours as the scene sky: day 6-17h, sunset 17-20h, night otherwise. */
export function timeOfDay(hour: number): TimeOfDay {
  if (hour >= 6 && hour < 17) return 'day';
  if (hour >= 17 && hour < 20) return 'sunset';
  return 'night';
}

/** The emoji placeholder, sized to the box the art would have used. */
function Fallback({ emoji, width, height, label }: { emoji?: string; width: number; height: number; label?: string }) {
  return (
    <View style={[styles.center, { width, height }]} accessibilityLabel={label}>
      <Text style={{ fontSize: Math.round(Math.min(width, height) * 0.62) }}>{emoji ?? '❔'}</Text>
    </View>
  );
}

/** Park background (sky, skyline, trees, lamp, grass, path). Fills its parent, cropping the sides/top. */
export const Background = memo(function Background({
  time,
  width = '100%',
  height = '100%',
}: {
  time: TimeOfDay;
  width?: number | string;
  height?: number | string;
}) {
  return <SvgXml xml={BACKGROUND_SVG[time]} width={width} height={height} preserveAspectRatio="xMidYMax slice" />;
});

/** The park bench, in the shared 480x600 character frame (seat top at y≈400). */
export const Bench = memo(function Bench({ width = 240 }: { width?: number }) {
  return <SvgXml xml={BENCH_SVG} width={width} height={(width * 600) / 480} />;
});

/**
 * A decor item. `size` = the box height in dp.
 * Seat items (bench, cart, armchair, flamingo) use the 480x600 character frame, so they are 0.8 x size wide;
 * everything else is square.
 */
export const DecorArt = memo(function DecorArt({ id, size = 64 }: { id: string; size?: number }) {
  const xml = DECOR_SVG[id];
  const width = DECOR_FRAME[id] === 'seat' ? size * 0.8 : size;
  if (!xml) {
    const d = findAnyDecor(id);
    return <Fallback emoji={d?.emoji} width={width} height={size} label={d?.name} />;
  }
  return <SvgXml xml={xml} width={width} height={size} />;
});

/** An interactive prop; `active` = the "in use" drawing (music notes, steam, flames...). */
export const PropArt = memo(function PropArt({ id, active = false, size = 48 }: { id: string; active?: boolean; size?: number }) {
  const art = PROP_SVG[id];
  if (!art) {
    const p = findProp(id);
    return <Fallback emoji={p?.emoji} width={size} height={size} label={p?.name} />;
  }
  return <SvgXml xml={active ? art.active : art.idle} width={size} height={size} />;
});

/** A mystery box (closed). */
export const MysteryArt = memo(function MysteryArt({ id, size = 64 }: { id: string; size?: number }) {
  const xml = MYSTERY_SVG[id];
  if (!xml) {
    const b = findMysteryBox(id);
    return <Fallback emoji={b?.emoji} width={size} height={size} label={b?.name} />;
  }
  return <SvgXml xml={xml} width={size} height={size} />;
});

const styles = StyleSheet.create({
  center: { alignItems: 'center', justifyContent: 'center' },
});
