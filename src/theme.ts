export const C = {
  bg: '#F4ECDD', // old paper
  card: '#FFF8EC',
  ink: '#3B2F25',
  inkSoft: '#7A6A58',
  accent: '#D9663B', // rusty orange
  accentDark: '#A9482A',
  green: '#6B8F5E',
  line: '#E2D5BF',
  cap: '#C9A227',
};

// Color palettes (Phase 3a, Pro). ui-designer adds the colors (PALETTES + usePalette); these are the saved ids.
export const PALETTE_IDS = ['park', 'midnight', 'tearoom', 'monopoly', 'library'] as const;
export type PaletteId = (typeof PALETTE_IDS)[number];
export const isPaletteId = (v: unknown): v is PaletteId => typeof v === 'string' && (PALETTE_IDS as readonly string[]).includes(v);

export const shadow = {
  shadowColor: '#000',
  shadowOpacity: 0.08,
  shadowRadius: 6,
  shadowOffset: { width: 0, height: 2 },
  elevation: 2,
};

// Tag colors for Tasks (8, from docs/style-guide.md). All readable with white text.
export const TAG_COLORS = ['#D9663B', '#C9A227', '#6B8F5E', '#4F9A94', '#3F7CC4', '#7D5BA6', '#C25B7A', '#8A6E52'];
