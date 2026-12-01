// Colors for the app chrome (cards, text, buttons). The scene art and TAG_COLORS never change with the palette.
// Palettes (Phase 3a, Pro): docs/specs/phase-3a.md section 3. Park Bench = the default, free for everyone.
// Screens read the shown palette with useTheme() and build styles with useThemedStyles(makeStyles).

import { createContext, createElement, ReactNode, useContext, useMemo } from 'react';

export interface Palette {
  bg: string; // screen background
  card: string; // cards, sheets, tab bar
  ink: string; // body text, selected chips
  inkSoft: string; // secondary text
  accent: string; // main buttons
  accentDark: string; // pressed buttons, "Back" links (readable on bg)
  green: string; // success, breaks
  line: string; // borders, tracks
  cap: string; // bottle caps, Pro badge
  onAccent: string; // text on accent / green / ink fills
  danger: string; // warnings, give up
  field: string; // text inputs, calendar box
  highlight: string; // small gold text on an ink fill (sell price)
  statusBar: 'dark' | 'light'; // phone status bar icons
}

// Color palettes (Phase 3a, Pro). These are the saved ids.
export const PALETTE_IDS = ['park', 'midnight', 'tearoom', 'monopoly', 'library'] as const;
export type PaletteId = (typeof PALETTE_IDS)[number];
export const isPaletteId = (v: unknown): v is PaletteId => typeof v === 'string' && (PALETTE_IDS as readonly string[]).includes(v);

export const PALETTES: Record<PaletteId, Palette> = {
  // Today's colors, unchanged: old paper, rusty orange.
  park: {
    bg: '#F4ECDD',
    card: '#FFF8EC',
    ink: '#3B2F25',
    inkSoft: '#7A6A58',
    accent: '#D9663B',
    accentDark: '#A9482A',
    green: '#6B8F5E',
    line: '#E2D5BF',
    cap: '#C9A227',
    onAccent: '#FFFFFF',
    danger: '#B0413E',
    field: '#FFFFFF',
    highlight: '#F4D06F',
    statusBar: 'dark',
  },
  // Dark navy and brass, light text. "Accent dark" is the brighter brass here (links on a dark page).
  midnight: {
    bg: '#141B2E',
    card: '#1F2842',
    ink: '#F2E8D0',
    inkSoft: '#B3AD98',
    accent: '#D2A84E',
    accentDark: '#E8C878',
    green: '#8CC09A',
    line: '#34405F',
    cap: '#D9B44A',
    onAccent: '#141B2E',
    danger: '#F08A7E',
    field: '#141B2E',
    highlight: '#8A6A1E',
    statusBar: 'light',
  },
  // Cream, rose and sage.
  tearoom: {
    bg: '#F7EEE8',
    card: '#FFFAF6',
    ink: '#4A2D36',
    inkSoft: '#7D5F69',
    accent: '#B85A70',
    accentDark: '#8F3F55',
    green: '#5F8460',
    line: '#EBD9D2',
    cap: '#C9A227',
    onAccent: '#FFFFFF',
    danger: '#A63A3A',
    field: '#FFFFFF',
    highlight: '#F2C9D3',
    statusBar: 'dark',
  },
  // Mint green and gold.
  monopoly: {
    bg: '#E4F0E2',
    card: '#F4FAF2',
    ink: '#1E3A2B',
    inkSoft: '#4F6B5B',
    accent: '#2E7D50',
    accentDark: '#1F5E3B',
    green: '#3C8A5A',
    line: '#C9DEC5',
    cap: '#D4A62A',
    onAccent: '#FFFFFF',
    danger: '#A63A3A',
    field: '#FFFFFF',
    highlight: '#F2D36B',
    statusBar: 'dark',
  },
  // Leather brown, deep green and parchment.
  library: {
    bg: '#EEE3CB',
    card: '#F8F0DE',
    ink: '#2E2318',
    inkSoft: '#66553F',
    accent: '#7B4A2B',
    accentDark: '#5A3419',
    green: '#2F5D45',
    line: '#DCCBA8',
    cap: '#B8902F',
    onAccent: '#FFFFFF',
    danger: '#9E3B32',
    field: '#FFFCF4',
    highlight: '#E8C66A',
    statusBar: 'dark',
  },
};

/** Names and a one-line flavor for the Settings picker. */
export const PALETTE_INFO: Record<PaletteId, { name: string }> = {
  park: { name: 'Park Bench' },
  midnight: { name: 'Midnight Club' },
  tearoom: { name: 'Tea Room' },
  monopoly: { name: 'Monopoly Money' },
  library: { name: 'Library' },
};

/** The default (Park Bench) colors. Kept for code that runs outside React or isn't themed yet. */
export const C = PALETTES.park;

const ThemeContext = createContext<Palette>(PALETTES.park);

/** Shows one palette to everything inside it (set up in src/app/_layout.tsx from shownPalette()). */
export function ThemeProvider({ id, children }: { id: PaletteId; children?: ReactNode }) {
  return createElement(ThemeContext.Provider, { value: PALETTES[id] ?? PALETTES.park }, children);
}

/** The palette on screen right now (Park Bench outside a ThemeProvider, e.g. in tests). */
export const useTheme = (): Palette => useContext(ThemeContext);
export const usePalette = useTheme; // the name used in the spec

/** Builds a screen's styles from the palette, once per palette (keeps StyleSheet speed). Define `make` outside the component. */
export function useThemedStyles<T>(make: (c: Palette) => T): T {
  const c = useTheme();
  return useMemo(() => make(c), [c, make]);
}

/** WCAG contrast ratio between two #RRGGBB colors (1 to 21). Used by the palette test. */
export function contrast(a: string, b: string): number {
  const lum = (hex: string) => {
    const n = parseInt(hex.slice(1), 16);
    const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => {
      const s = v / 255;
      return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2];
  };
  const [lo, hi] = [lum(a), lum(b)].sort((x, y) => x - y);
  return (hi + 0.05) / (lo + 0.05);
}

export const shadow = {
  shadowColor: '#000',
  shadowOpacity: 0.08,
  shadowRadius: 6,
  shadowOffset: { width: 0, height: 2 },
  elevation: 2,
};

// Tag colors for Tasks (8, from docs/style-guide.md). All readable with white text.
export const TAG_COLORS = ['#D9663B', '#C9A227', '#6B8F5E', '#4F9A94', '#3F7CC4', '#7D5BA6', '#C25B7A', '#8A6E52'];
