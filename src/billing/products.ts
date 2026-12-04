// Product IDs and the pure "what does the store say the user owns?" rules.
// No native code here, so the store (migrate) and tests can import it anywhere.
// IDs: docs/specs/galaxy-store.md section 1 (copy, never retype). Same IDs on Galaxy Store and Google Play.

import type { ProSource } from '../state/proSource';

export const ENTITLEMENT_PRO = 'pro';
export const OFFERING_ID = 'default';

export const PRODUCT = {
  monthly: 'pro_monthly',
  yearly: 'pro_yearly',
  lifetime: 'pro_lifetime',
  founderPack: 'founder_pack',
} as const;

/** One-time purchases that are NOT Pro (they go to state.paidItems). buddy_* / deluxe_* come later. */
export const FOUNDER_PACK_ID = PRODUCT.founderPack;
const PAID_ITEM_RE = /^(founder_pack|buddy_[a-z0-9_]+|deluxe_[a-z0-9_]+)$/;

export const isPaidItemId = (id: unknown): id is string => typeof id === 'string' && PAID_ITEM_RE.test(id);

/** Saved paidItems (any shape) -> known ids, no repeats, sorted (stable for comparing). */
export function cleanPaidItems(v: unknown): string[] {
  if (!Array.isArray(v)) return [];
  return [...new Set(v.filter(isPaidItemId))].sort();
}

/** Play subscription ids can look like "pro_yearly:base-plan"; Galaxy ids are plain. */
const baseId = (productId: string) => productId.split(':')[0];

/** The bits of a RevenueCat entitlement we read (kept small so tests can build them by hand). */
export interface ProEntitlementInfo {
  productIdentifier: string;
  periodType?: string; // 'NORMAL' | 'INTRO' | 'TRIAL' | 'PREPAID'
}

/** Which kind of membership an active "pro" entitlement is. Unknown products count as monthly. */
export function sourceFromEntitlement(e: ProEntitlementInfo): ProSource {
  const id = baseId(e.productIdentifier);
  if (id === PRODUCT.lifetime) return 'lifetime';
  if (e.periodType === 'TRIAL') return 'trial';
  if (id === PRODUCT.yearly) return 'yearly';
  return 'monthly';
}

/** The bits of RevenueCat's CustomerInfo we read. */
export interface CustomerInfoLike {
  entitlements: { active: Record<string, ProEntitlementInfo | undefined> };
  nonSubscriptionTransactions?: { productIdentifier: string }[];
  managementURL?: string | null;
}

export interface BillingSnapshot {
  pro: boolean;
  source: ProSource | null;
  paidItems: string[];
  manageUrl: string | null;
}

/** Store answer -> what the app saves. */
export function snapshotFromCustomerInfo(info: CustomerInfoLike): BillingSnapshot {
  const ent = info.entitlements?.active?.[ENTITLEMENT_PRO];
  // One-time purchases RevenueCat still counts (a refunded one drops out on the next check)
  const bought = (info.nonSubscriptionTransactions ?? []).map((t) => baseId(t.productIdentifier));
  return {
    pro: !!ent,
    source: ent ? sourceFromEntitlement(ent) : null,
    paidItems: cleanPaidItems(bought),
    manageUrl: info.managementURL ?? null,
  };
}
