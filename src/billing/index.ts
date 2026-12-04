// Real-money purchases (Sir Reginald's Private Club) through RevenueCat.
// The ONLY place that talks to RevenueCat: configureBilling, getClubOffer, buyPackage, buyItem,
// restore, refreshEntitlements, onBillingUpdate. Store-specific bits come from ./store.
// Spec: docs/specs/galaxy-store.md 2B-2D, docs/specs/monetization.md.
//
// Billing is OFF (no crash, nothing loaded) in Expo Go, off Android, and when the build has no real key.

// Type-only: teaches TypeScript the Galaxy options of Purchases.configure. Nothing loads at runtime,
// and the add-on's native code is linked only in Galaxy builds (react-native.config.js).
import type {} from 'react-native-purchases-store-galaxy';
import type { PurchasesPackage, PurchasesStoreProduct } from 'react-native-purchases';
import { BillingOffReason, StoreId, billingOffReason, currentStore, galaxyBillingMode, revenueCatKey } from './store';
import { BillingSnapshot, CustomerInfoLike, OFFERING_ID, PRODUCT, isPaidItemId, snapshotFromCustomerInfo } from './products';

export * from './products';
export * from './store';

type PurchasesModule = typeof import('react-native-purchases');
let sdk: PurchasesModule | null = null;
let configured = false;
let lastManageUrl: string | null = null; // the store's "manage subscription" link from the last answer

/** Remembers the manage link, passes the snapshot on. */
function remember(s: BillingSnapshot): BillingSnapshot {
  if (s.manageUrl) lastManageUrl = s.manageUrl;
  return s;
}

/** "Manage subscription" link from the store's last answer (null = use the store's default page). */
export const storeManageUrl = () => lastManageUrl;

/** Loads RevenueCat only when billing is really on (keeps Expo Go and tests away from native code). */
function purchases(): PurchasesModule['default'] {
  if (!sdk) sdk = require('react-native-purchases') as PurchasesModule;
  return sdk.default;
}

/** Why billing is off right now (null = on). */
export function billingOff(): BillingOffReason | null {
  return billingOffReason();
}

/**
 * Connect to the store once, after the save has loaded. Returns true when billing is on.
 * Safe to call again (does nothing the second time). Never throws.
 */
export function configureBilling(store: StoreId = currentStore()): boolean {
  if (configured) return true;
  if (billingOffReason(store)) return false;
  const apiKey = revenueCatKey(store)!;
  try {
    const P = purchases();
    if (store === 'galaxy') {
      P.configure({ apiKey, store: 'GALAXY', galaxyBillingMode: galaxyBillingMode() });
    } else {
      P.configure({ apiKey });
    }
    configured = true;
  } catch {
    configured = false;
  }
  return configured;
}

export const billingReady = () => configured;

// ---------- The Club's offer (prices always from the store) ----------

export type PlanKind = 'monthly' | 'yearly' | 'lifetime';

export interface PlanOffer {
  kind: PlanKind;
  price: string; // localized, e.g. "$14.99" or "UYU 390"
  amount: number; // same price as a number (for comparing plans only, never shown)
  trialDays: number | null; // free trial the store says this user can get (null = none)
}

export interface ClubOffer {
  plans: PlanOffer[]; // yearly first (highlighted), then monthly, lifetime; missing products are left out
  founderPack: { price: string } | null; // null = not on sale / not activated in the store
}

// Package objects from the last getClubOffer, so a buy uses exactly what was shown.
let packages: Partial<Record<PlanKind, PurchasesPackage>> = {};
let items: Record<string, PurchasesStoreProduct> = {};

const DAYS: Record<string, number> = { DAY: 1, WEEK: 7, MONTH: 30, YEAR: 365 };

/** Free trial length in days, if the store offers this user one (Play: free phase; Galaxy: intro price 0). */
export function trialDays(p: Pick<PurchasesStoreProduct, 'introPrice' | 'defaultOption'>): number | null {
  const free = p.defaultOption?.freePhase;
  if (free?.billingPeriod) return free.billingPeriod.value * (DAYS[free.billingPeriod.unit] ?? 1) * Math.max(1, free.billingCycleCount ?? 1);
  const intro = p.introPrice;
  if (intro && intro.price === 0) return intro.periodNumberOfUnits * (DAYS[intro.periodUnit] ?? 1) * Math.max(1, intro.cycles);
  return null;
}

/** Prices and plans to show in the Club. Null = billing off or the store didn't answer (offline). */
export async function getClubOffer(): Promise<ClubOffer | null> {
  if (!configured) return null;
  try {
    const P = purchases();
    const offerings = await P.getOfferings();
    const o = offerings.all?.[OFFERING_ID] ?? offerings.current;
    const found: Partial<Record<PlanKind, PurchasesPackage | null | undefined>> = {
      yearly: o?.annual,
      monthly: o?.monthly,
      lifetime: o?.lifetime,
    };
    packages = {};
    const plans: PlanOffer[] = [];
    for (const kind of ['yearly', 'monthly', 'lifetime'] as PlanKind[]) {
      const pkg = found[kind];
      if (!pkg) continue;
      packages[kind] = pkg;
      plans.push({ kind, price: pkg.product.priceString, amount: pkg.product.price, trialDays: kind === 'yearly' ? trialDays(pkg.product) : null });
    }
    let founderPack: ClubOffer['founderPack'] = null;
    try {
      const [fp] = await P.getProducts([PRODUCT.founderPack], P.PRODUCT_CATEGORY.NON_SUBSCRIPTION);
      if (fp) {
        items[fp.identifier] = fp;
        founderPack = { price: fp.priceString };
      }
    } catch {
      // not activated in the store: no Founder Pack card
    }
    return { plans, founderPack };
  } catch {
    return null;
  }
}

// ---------- Buying ----------

export type PurchaseOutcome =
  | { status: 'success'; snapshot: BillingSnapshot }
  | { status: 'cancelled' }
  | { status: 'pending' } // e.g. paying cash at a shop: granted later by the update listener
  | { status: 'error'; message: string };

const CANCELLED = '1';
const PENDING = '20';

function outcomeFromError(e: any): PurchaseOutcome {
  if (e?.userCancelled === true || e?.code === CANCELLED) return { status: 'cancelled' };
  if (e?.code === PENDING) return { status: 'pending' };
  return { status: 'error', message: typeof e?.message === 'string' ? e.message : 'Unknown error' };
}

const notReady = (): PurchaseOutcome => ({ status: 'error', message: 'Billing is not available in this build.' });

/** Buy a Pro plan shown by getClubOffer. */
export async function buyPackage(kind: PlanKind): Promise<PurchaseOutcome> {
  const pkg = packages[kind];
  if (!configured || !pkg) return notReady();
  try {
    const res = await purchases().purchasePackage(pkg);
    return { status: 'success', snapshot: remember(snapshotFromCustomerInfo(res.customerInfo as CustomerInfoLike)) };
  } catch (e) {
    return outcomeFromError(e);
  }
}

/** Buy a one-time item (Founder Pack; later buddy_* / deluxe_*). */
export async function buyItem(id: string): Promise<PurchaseOutcome> {
  if (!configured || !isPaidItemId(id)) return notReady();
  try {
    const P = purchases();
    let product = items[id];
    if (!product) {
      [product] = await P.getProducts([id], P.PRODUCT_CATEGORY.NON_SUBSCRIPTION);
      if (!product) return { status: 'error', message: 'That item is not in the shop right now.' };
      items[id] = product;
    }
    const res = await P.purchaseStoreProduct(product);
    return { status: 'success', snapshot: remember(snapshotFromCustomerInfo(res.customerInfo as CustomerInfoLike)) };
  } catch (e) {
    return outcomeFromError(e);
  }
}

/** "Restore purchases": asks the store again for everything this account bought. Null = failed / off. */
export async function restore(): Promise<BillingSnapshot | null> {
  if (!configured) return null;
  try {
    return remember(snapshotFromCustomerInfo((await purchases().restorePurchases()) as CustomerInfoLike));
  } catch {
    return null;
  }
}

/** Latest status (RevenueCat answers from its cache when offline). Null = no answer: keep what's saved. */
export async function refreshEntitlements(): Promise<BillingSnapshot | null> {
  if (!configured) return null;
  try {
    return remember(snapshotFromCustomerInfo((await purchases().getCustomerInfo()) as CustomerInfoLike));
  } catch {
    return null;
  }
}

/** Store changes pushed by RevenueCat (renewal, refund, pending purchase finished). Returns "stop listening". */
export function onBillingUpdate(fn: (s: BillingSnapshot) => void): () => void {
  if (!configured) return () => {};
  const P = purchases();
  const listener = (info: unknown) => fn(remember(snapshotFromCustomerInfo(info as CustomerInfoLike)));
  P.addCustomerInfoUpdateListener(listener as any);
  return () => {
    P.removeCustomerInfoUpdateListener(listener as any);
  };
}

/** Tests only: forget the connection and cached offers. */
export function _resetBillingForTests() {
  configured = false;
  sdk = null;
  lastManageUrl = null;
  packages = {};
  items = {};
}
