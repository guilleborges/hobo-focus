// One place to look up ANY decoration: normal catalog decor, seasonal decor or founder decor.
// Use findAnyDecor() everywhere instead of findDecor(), so seasonal items
// (Tinsel Scarf, Snowman Butler...) show up in the scene and the shop all year once owned.

import { DECOR, Decor } from '../data/catalog';
import { SEASONAL_DECOR, SeasonalDecor, findSeasonalDecor, isAvailable } from '../data/seasonal';
import { MONTH_NAMES } from '../utils/dates';
import { findFounderDecor } from '../data/founders';
import { findInvestorDecor } from '../data/founderPack';

export const ALL_DECOR: Decor[] = [...DECOR, ...SEASONAL_DECOR];

// Also finds founder-only decor (Founding Members ledger) and Founder Pack decor (paid),
// which are never in ALL_DECOR / the cap shop.
export const findAnyDecor = (id: string): Decor | SeasonalDecor | undefined =>
  DECOR.find((d) => d.id === id) ?? findSeasonalDecor(id) ?? findFounderDecor(id) ?? findInvestorDecor(id);

/** True if this decor is a seasonal one. */
export const isSeasonal = (d: Decor): d is SeasonalDecor => Array.isArray((d as SeasonalDecor).months);

/** Can this decor be bought on this date? Normal decor: always. Seasonal: only in its months. */
export function canBuyNow(d: Decor, at: number): boolean {
  return isSeasonal(d) ? isAvailable(d, new Date(at)) : true;
}

/** Badge text, e.g. "Limited: December" or "Limited: January/February". */
export function limitedLabel(d: SeasonalDecor): string {
  return `Limited: ${d.months.map((m) => MONTH_NAMES[m - 1]).join('/')}`;
}

/** "Leaves today" / "Leaves tomorrow" / "Leaves in N days", from daysLeftInSeason(). */
export function leavesLabel(days: number): string {
  if (days <= 1) return 'Leaves today';
  if (days === 2) return 'Leaves tomorrow';
  return `Leaves in ${days} days`;
}

/** Whole days left before a seasonal item leaves the shop (counting today). */
export function daysLeftInSeason(d: SeasonalDecor, at: number): number {
  const now = new Date(at);
  const end = new Date(now.getFullYear(), now.getMonth(), 1);
  // Walk forward while the next month is still in season (at most a year: some items may be in season all year)
  for (let i = 0; i < 12 && d.months.includes(end.getMonth() + 1); i++) end.setMonth(end.getMonth() + 1);
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.max(1, Math.round((end.getTime() - today.getTime()) / 86_400_000));
}
