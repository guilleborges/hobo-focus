import { SfxEvent, playSfx, setSfxEnabled } from '../src/sound/sfx';

const ALL: SfxEvent[] = [
  'session_start',
  'session_complete',
  'session_fail',
  'item_sold',
  'item_bought',
  'quest_complete',
  'achievement_unlocked',
  'button_tap',
  'tick_last_10s',
  'break_end',
  'mystery_box_open',
  'letter_arrived',
];

describe('sfx', () => {
  afterEach(() => setSfxEnabled(true));

  it('every event can be played without throwing', () => {
    ALL.forEach((e) => expect(() => playSfx(e)).not.toThrow());
  });

  it('is still safe when sounds are turned off', () => {
    setSfxEnabled(false);
    ALL.forEach((e) => expect(playSfx(e)).toBeUndefined());
  });
});
