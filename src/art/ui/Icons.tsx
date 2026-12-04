// Small UI icons in the app's hand-drawn style: tab icons, the bottle-cap coin and the Pro monocle.
// Drawings live in ./icons.generated.ts (made by scripts/art/gen_icons_ui.py; never edit it by hand).
// On dark palettes (Midnight) every icon uses its "halo" version: a cream rim so the ink outline stays visible.

import React, { memo } from 'react';
import { StyleProp, View, ViewStyle } from 'react-native';
import { useTheme } from '../../theme';
import { SvgArt } from '../SvgArt';
import { CAP_SVG, PRO_SVG, TAB_ICON_SVG, type TabIconName } from './icons.generated';

export type { TabIconName };

const useDark = () => useTheme().statusBar === 'light';

/**
 * A bottom-tab icon. Active = full color on a soft pill in the active tab tint (the theme accent);
 * inactive = greyed drawing, a little faded.
 */
export const TabIcon = memo(function TabIcon({
  name,
  focused,
  size = 26,
}: {
  name: TabIconName;
  focused: boolean;
  size?: number;
}) {
  const C = useTheme();
  const dark = C.statusBar === 'light';
  const set = TAB_ICON_SVG[name];
  const xml = focused ? (dark ? set.activeHalo : set.active) : dark ? set.inactiveHalo : set.inactive;
  return (
    <View
      style={{
        width: size + 22,
        height: size + 4,
        borderRadius: (size + 4) / 2,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: focused ? `${C.accent}33` : 'transparent', // same tint as tabBarActiveTintColor
      }}
    >
      <View style={{ opacity: focused ? 1 : 0.85 }}>
        <SvgArt xml={xml} width={size} height={size} />
      </View>
    </View>
  );
});

type InlineProps = { size?: number; style?: StyleProp<ViewStyle> };

// Inline icons sit inside a <Text>: they rest on the baseline, so nudge them down to line up with the digits.
const inline = (size: number) => ({ width: size, height: size, transform: [{ translateY: Math.round(size * 0.16) }] });

/** The bottle-cap coin, inline with text (prices, rewards, top bar). */
export const CapIcon = memo(function CapIcon({ size = 16, style }: InlineProps) {
  const dark = useDark();
  return (
    <View accessible accessibilityLabel="bottle caps" style={[inline(size), style]}>
      <SvgArt xml={dark ? CAP_SVG.halo : CAP_SVG.base} width={size} height={size} />
    </View>
  );
});

/** The Pro badge: a gold monocle on a chain. `onColor` = drawn on an accent/colored chip (no halo needed). */
export const ProBadge = memo(function ProBadge({ size = 16, style, onColor = false }: InlineProps & { onColor?: boolean }) {
  const dark = useDark();
  return (
    <View accessible accessibilityLabel="Pro" style={[inline(size), style]}>
      <SvgArt xml={dark && !onColor ? PRO_SVG.halo : PRO_SVG.base} width={size} height={size} />
    </View>
  );
});
