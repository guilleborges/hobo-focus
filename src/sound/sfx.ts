// Sound effects: the ONE place where sounds will be played.
// Right now it is silent. In Phase 2.5 we add expo-audio here and
// every feature that already calls playSfx() starts making noise.

/** Prop sounds, e.g. 'prop:harmonica'. Real audio files come in Phase 2.5. */
export type PropSound = `prop:${string}`;

export type SfxEvent =
  | 'session_start'
  | 'session_complete'
  | 'session_fail'
  | 'item_sold'
  | 'item_bought'
  | 'quest_complete'
  | 'achievement_unlocked'
  | 'button_tap'
  | 'tick_last_10s'
  | 'break_end'
  | 'mystery_box_open'
  | 'letter_arrived'
  | 'task_done'
  | 'tag_created';

// Mirrors settings.sfx. The store keeps it in sync (see StoreProvider).
// Starts as true so calls made before the save data loads are safe.
let enabled = true;

export function setSfxEnabled(on: boolean) {
  enabled = on;
}

export function playSfx(event: SfxEvent | PropSound): void {
  try {
    if (!enabled) return;
    // Phase 2.5: play the sound file for `event` here.
    void event;
  } catch {
    // A sound must never crash the app.
  }
}
