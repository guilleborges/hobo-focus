// Founder Pack (paid, product `founder_pack`): who owns it and what it shows.
// Data: src/data/founderPack.ts. Ownership comes ONLY from the store (state.paidItems via src/billing/),
// so it survives "Reset all progress" and a refund takes it away on the next store check.
// Pure helpers: no React, no store import.

import { DEFAULT_BUDDY_ID } from '../data/buddies';
import { FOUNDER_PACK_ID, findInvestorHat, isInvestorItem } from '../data/founderPack';
import { ownsPaid } from './pro';

export type HatChoice = 'classic' | 'investor_tophat';
export const isHatChoice = (v: unknown): v is HatChoice => v === 'classic' || (typeof v === 'string' && !!findInvestorHat(v));

/** Bought the Founder Pack? */
export const ownsFounderPack = (s: { paidItems?: readonly string[] }) => ownsPaid(s, FOUNDER_PACK_ID);

/** Owns this decor? Founder Pack decor: from the purchase; everything else: bought / earned (state.owned). */
export function ownsDecorItem(s: { owned: readonly string[]; paidItems?: readonly string[] }, id: string): boolean {
  return isInvestorItem(id) ? ownsFounderPack(s) : s.owned.includes(id);
}

/** "Founding Investor" title (Settings, Honorary Titles). */
export const hasInvestorTitle = ownsFounderPack;

/**
 * The special hat to draw on this buddy, or undefined (their own hat).
 * Only Sir Reginald wears it, only when chosen in the Wardrobe and the pack is owned.
 */
export function hatFor(s: { settings?: { hat?: string }; paidItems?: readonly string[] }, buddyId: string | undefined): string | undefined {
  const hat = s.settings?.hat;
  if (buddyId !== DEFAULT_BUDDY_ID || !hat || hat === 'classic' || !ownsFounderPack(s)) return undefined;
  return findInvestorHat(hat) ? hat : undefined;
}
