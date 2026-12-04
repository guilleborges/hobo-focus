// Where a saved Pro membership may come from in a release build. Kept apart from devFlag.ts so tests can mock that file alone.
/**
 * Pro sources a release build trusts: real store purchases only. Empty until Phase 4 adds
 * Google Play Billing (then add e.g. 'play' here, together with real purchase checks).
 */
export const STORE_PRO_SOURCES: readonly string[] = [];

/** Does this saved Pro come from a real store purchase? ('dev' never does.) */
export function isStoreProSource(source: unknown): boolean {
  return typeof source === 'string' && STORE_PRO_SOURCES.includes(source);
}
