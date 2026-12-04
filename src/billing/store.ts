// Which app store this build is for (Galaxy Store or Google Play), and the store-specific bits:
// RevenueCat key, Samsung billing mode, "cancel anytime" text, manage-subscription link.
// Read build flags HERE and nowhere else. Spec: docs/specs/galaxy-store.md section 1 + 2B.
//
// EXPO_PUBLIC_* values are baked into the app when it is built (eas.json profile env), so they must be
// read with the full literal name (process.env.EXPO_PUBLIC_X), never with a computed key.

import Constants, { ExecutionEnvironment } from 'expo-constants';
import { Platform } from 'react-native';

export type StoreId = 'play' | 'galaxy';

import { GALAXY_PACKAGE, PLAY_PACKAGE, schemeFor } from './packages';

/** Investor (Founder) Pack sale window after the store launch (monetization.md: first 90 days). */
export const FOUNDER_PACK_SALE_DAYS = 90;

/** Which store this build talks to. Set by eas.json (`galaxy` / `galaxytest` profiles); anything else is Play. */
export function currentStore(): StoreId {
  const env = process.env.EXPO_PUBLIC_STORE;
  if (env === 'galaxy' || env === 'play') return env;
  return Constants.expoConfig?.extra?.store === 'galaxy' ? 'galaxy' : 'play';
}

/** This build's deep-link scheme ("hobodoro" or "hobodoro-galaxy"; app.config.ts sets the same one). */
export const appScheme = (store: StoreId = currentStore()) => schemeFor(store);

/** A key that is missing or still the eas.json placeholder counts as "no key": billing stays off. */
export function isRealKey(key: string | undefined | null): key is string {
  if (!key) return false;
  const k = key.trim();
  if (k.length < 8) return false;
  return !/^(REPLACE|TODO|PLACEHOLDER|YOUR_|<)/i.test(k) && !k.includes('PLACEHOLDER');
}

/** RevenueCat PUBLIC SDK key for this store (never a secret key), or null when not set yet. */
export function revenueCatKey(store: StoreId = currentStore()): string | null {
  const key = store === 'galaxy' ? process.env.EXPO_PUBLIC_RC_GALAXY_KEY : process.env.EXPO_PUBLIC_RC_GOOGLE_KEY;
  return isRealKey(key) ? key.trim() : null;
}

/** Samsung billing mode: TEST only in the `galaxytest` build (fake purchases); otherwise real ones. */
export function galaxyBillingMode(): 'TEST' | 'PRODUCTION' {
  return process.env.EXPO_PUBLIC_GALAXY_BILLING_MODE === 'TEST' ? 'TEST' : 'PRODUCTION';
}

/** Running inside Expo Go (no native billing code there)? */
export function inExpoGo(): boolean {
  return Constants.executionEnvironment === ExecutionEnvironment.StoreClient;
}

export type BillingOffReason = 'expo_go' | 'no_key' | 'not_android';

/** Can this build take real payments? Null = yes; otherwise why not. */
export function billingOffReason(store: StoreId = currentStore()): BillingOffReason | null {
  if (Platform.OS !== 'android') return 'not_android';
  if (inExpoGo()) return 'expo_go';
  if (!revenueCatKey(store)) return 'no_key';
  return null;
}

/** Store name as users know it. */
export const storeName = (store: StoreId = currentStore()) => (store === 'galaxy' ? 'Galaxy Store' : 'Google Play');

/**
 * The "cancel anytime" line under the prices, with where to find it in the store app.
 * TODO-verify-on-phone: the Galaxy Store menu path (Menu > Subscriptions) on the owner's S10e.
 */
export const cancelText = (store: StoreId = currentStore()) =>
  store === 'galaxy'
    ? 'Cancel anytime in Galaxy Store (Menu > Subscriptions).'
    : 'Cancel anytime in Google Play (Profile > Payments & subscriptions > Subscriptions).';

/**
 * Last day the Investor (Founder) Pack is on sale, as a readable date, or null when unknown.
 * Known only when the build sets EXPO_PUBLIC_STORE_LAUNCH_DATE (YYYY-MM-DD): launch + FOUNDER_PACK_SALE_DAYS.
 */
export function founderPackSaleEnds(): string | null {
  const launch = process.env.EXPO_PUBLIC_STORE_LAUNCH_DATE;
  if (!launch || !/^\d{4}-\d{2}-\d{2}$/.test(launch)) return null;
  const end = new Date(`${launch}T12:00:00Z`);
  if (Number.isNaN(end.getTime())) return null;
  end.setUTCDate(end.getUTCDate() + FOUNDER_PACK_SALE_DAYS);
  return end.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' });
}

/**
 * Where "Manage subscription" goes. RevenueCat's own link (from the store) wins when it has one;
 * otherwise Play's subscriptions page, or this app's page in the Galaxy Store app.
 */
export function manageSubscriptionUrl(fromStore?: string | null, store: StoreId = currentStore()): string {
  if (fromStore) return fromStore;
  if (store === 'galaxy') return `samsungapps://ProductDetail/${GALAXY_PACKAGE}`;
  return `https://play.google.com/store/account/subscriptions?package=${PLAY_PACKAGE}`;
}

/** Website (Terms and Privacy links). Unset until the owner's GitHub Pages site is live: links stay hidden. */
export function websiteUrl(): string | null {
  const url = process.env.EXPO_PUBLIC_WEBSITE_URL;
  return url && /^https:\/\//.test(url) ? url.replace(/\/+$/, '') : null;
}
