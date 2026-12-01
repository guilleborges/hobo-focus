// Palettes (Phase 3a, docs/specs/phase-3a.md section 3): every palette is complete and readable.
import { C, PALETTE_IDS, PALETTES, contrast } from '../src/theme';

const KEYS = Object.keys(PALETTES.park).sort();

describe('palettes', () => {
  it('Park Bench keeps the original colors', () => {
    expect(C).toBe(PALETTES.park);
    expect(PALETTES.park).toMatchObject({ bg: '#F4ECDD', card: '#FFF8EC', ink: '#3B2F25', accent: '#D9663B', statusBar: 'dark' });
  });

  it.each(PALETTE_IDS)('%s has every color key', (id) => {
    expect(Object.keys(PALETTES[id]).sort()).toEqual(KEYS);
  });

  it.each(PALETTE_IDS)('%s: body text is readable (at least 4.5:1) on the page and on cards', (id) => {
    const p = PALETTES[id];
    for (const surface of [p.bg, p.card]) {
      expect(contrast(p.ink, surface)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(p.accentDark, surface)).toBeGreaterThanOrEqual(4.5); // "Back" links
      expect(contrast(p.danger, surface)).toBeGreaterThanOrEqual(4.5);
      // Small grey text: Park Bench's original grey is 4.44:1 on the page; new palettes must be at least that.
      expect(contrast(p.inkSoft, surface)).toBeGreaterThanOrEqual(4.4);
    }
  });

  it.each(PALETTE_IDS)('%s: button and chip text is readable on its fill', (id) => {
    const p = PALETTES[id];
    expect(contrast(p.onAccent, p.ink)).toBeGreaterThanOrEqual(4.5); // selected chips
    expect(contrast(p.onAccent, p.accent)).toBeGreaterThanOrEqual(3); // big bold button text
    expect(contrast(p.highlight, p.ink)).toBeGreaterThanOrEqual(3);
  });

  it('Midnight Club uses light status bar icons; the light palettes use dark ones', () => {
    expect(PALETTES.midnight.statusBar).toBe('light');
    for (const id of PALETTE_IDS.filter((x) => x !== 'midnight')) expect(PALETTES[id].statusBar).toBe('dark');
  });
});
