// Where a saved Pro membership may come from in a release build. Kept apart from devFlag.ts so tests can mock that file alone.

/** Every Pro source: 'dev' = the "Pro (testing)" switch (dev builds only); the rest = real store purchases. */
export type ProSource = 'dev' | 'monthly' | 'yearly' | 'trial' | 'lifetime';

/**
 * Pro sources a release build trusts: real store purchases only (Galaxy Store or Google Play,
 * confirmed by RevenueCat, see src/billing/). Never 'dev'.
 */
export const STORE_PRO_SOURCES: readonly ProSource[] = ['monthly', 'yearly', 'trial', 'lifetime'];

/** Does this saved Pro come from a real store purchase? ('dev' never does.) */
export function isStoreProSource(source: unknown): source is ProSource {
  return typeof source === 'string' && (STORE_PRO_SOURCES as readonly string[]).includes(source);
}

/** Any known source (store or dev). */
export function isProSource(source: unknown): source is ProSource {
  return source === 'dev' || isStoreProSource(source);
}

/** Saved Pro status (state.entitlements). `store`/`checkedAt` = last real check with the store. */
export interface Entitlements {
  pro: boolean;
  source: ProSource | null;
  store?: 'galaxy' | 'play';
  checkedAt?: number;
}
