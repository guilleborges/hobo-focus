// Timer reward numbers for Phase 2 (count-up, keep going, pause).
// Pure data + pure functions. No React, no side effects.

/** Count-up: below this many minutes, "Done" counts as giving up (trash). */
export const COUNTUP_MIN_SUCCESS_MIN = 10;
/** Count-up / keep going: minutes stop counting here and the session auto-finishes as success. */
export const MAX_COUNTED_MIN = 180;

/** Pause: allowed range and default for settings.maxPauseMin. */
export const PAUSE_MIN_RANGE = { min: 1, max: 10, default: 5 } as const;
/** Pause: how many pauses one focus session may use. */
export const PAUSES_PER_SESSION = 2;

/** Weekly cardboard letter reward: none, it's pure fun. */
export const LETTER_REWARD_CAPS = 0;

/** Normal session caps (same as Phase 1): 1 cap per 5 minutes, at least 1. */
export function sessionCaps(minutes: number): number {
  const m = Math.max(0, Math.min(minutes, MAX_COUNTED_MIN));
  return Math.max(1, Math.round(m / 5));
}

/**
 * Keep going: planned minutes pay as normal, overtime pays 1 cap per 4 minutes
 * ("billed to the city"). Total counted minutes are capped at MAX_COUNTED_MIN.
 * The single gift is rolled with rollGift(planned + extra), capped the same way.
 */
export function keepGoingCaps(plannedMin: number, extraMin: number): number {
  const planned = Math.max(0, Math.min(plannedMin, MAX_COUNTED_MIN));
  const extra = Math.max(0, Math.min(extraMin, MAX_COUNTED_MIN - planned));
  return sessionCaps(planned) + Math.round(extra / 4);
}
