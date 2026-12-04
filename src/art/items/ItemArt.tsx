// Item art: gifts / trash and achievement medals, in the app's hand-drawn style.
// Drawings live in ./items.generated.ts (made by scripts/art/gen_items.py; never edit it by hand).
// If a drawing is missing (e.g. a new item added before re-running the generator), the emoji shows instead.
// On dark palettes (Midnight) a cream rim is drawn under the art so the ink outline stays visible.
//
// `label`: what a screen reader says. Leave it out to use the item / title name;
// pass null when the name is already printed right next to the drawing (then the drawing is decorative).

import React, { memo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../../theme';
import { SvgArt } from '../SvgArt';
import { findGift } from '../../data/catalog';
import { findAchievement } from '../../data/achievements';
import { ACHIEVEMENT_SVG, GIFT_HALO_SVG, GIFT_SVG, MEDAL_HALO_SVG } from './items.generated';

/** A label makes the drawing one accessible image; null hides it from screen readers (decorative). */
function a11y(label: string | null) {
  return label === null
    ? ({ accessible: false, importantForAccessibility: 'no-hide-descendants' } as const)
    : ({ accessible: true, accessibilityRole: 'image', accessibilityLabel: label } as const);
}

function Art({ xml, halo, size, label }: { xml: string; halo?: string; size: number; label: string | null }) {
  const dark = useTheme().statusBar === 'light';
  return (
    <View {...a11y(label)} style={{ width: size, height: size }}>
      {dark && halo ? (
        <View style={StyleSheet.absoluteFill}>
          <SvgArt xml={halo} width={size} height={size} />
        </View>
      ) : null}
      <SvgArt xml={xml} width={size} height={size} />
    </View>
  );
}

function Fallback({ emoji, size, label, faded }: { emoji: string; size: number; label: string | null; faded?: boolean }) {
  return (
    <View {...a11y(label)} style={[styles.center, { width: size, height: size }]}>
      <Text style={{ fontSize: Math.round(size * 0.66), opacity: faded ? 0.35 : 1 }}>{emoji}</Text>
    </View>
  );
}

/** A gift or trash item (catalog.ts GIFTS + TRASH), drawn in a `size` x `size` box. */
export const GiftArt = memo(function GiftArt({ id, size = 48, label }: { id: string; size?: number; label?: string | null }) {
  const xml = GIFT_SVG[id];
  const g = findGift(id);
  const name = label === undefined ? (g?.name ?? 'Unknown item') : label;
  if (!xml) return <Fallback emoji={g?.emoji ?? '❔'} size={size} label={name} />;
  return <Art xml={xml} halo={GIFT_HALO_SVG[id]} size={size} label={name} />;
});

/** An achievement medal. Locked = grey medal with a silhouette in the middle. */
export const AchievementArt = memo(function AchievementArt({
  id,
  unlocked,
  size = 48,
  label,
}: {
  id: string;
  unlocked: boolean;
  size?: number;
  label?: string | null;
}) {
  const art = ACHIEVEMENT_SVG[id];
  const a = findAchievement(id);
  const name = label === undefined ? `${a?.title ?? 'Honorary title'}${unlocked ? '' : ' (locked)'}` : label;
  if (!art) return <Fallback emoji={unlocked ? (a?.emoji ?? '❔') : '🔒'} size={size} label={name} faded={!unlocked} />;
  return <Art xml={unlocked ? art.unlocked : art.locked} halo={MEDAL_HALO_SVG} size={size} label={name} />;
});

const styles = StyleSheet.create({
  center: { alignItems: 'center', justifyContent: 'center' },
});
