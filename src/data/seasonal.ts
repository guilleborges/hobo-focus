// Seasonal decor: buyable only in certain months, kept forever once owned.
// Same shape as catalog Decor, plus `months` (1 = January ... 12 = December).

import { Decor } from './catalog';

export interface SeasonalDecor extends Decor {
  months: number[];
}

export const SEASONAL_DECOR: SeasonalDecor[] = [
  // December: Holiday Collection (total 1430 ≈ 2 weeks for a daily player)
  { id: 's_tinsel', name: 'Tinsel Scarf', emoji: '🎄', slot: 'extra', price: 80, months: [12], blurb: 'Festive AND aerodynamic.' },
  { id: 's_chestnuts', name: 'Fire Barrel Chestnuts', emoji: '🌰', slot: 'light', price: 150, months: [12], blurb: 'Roasting on an open barrel. Gourmet.' },
  { id: 's_snowman', name: 'Snowman Butler', emoji: '⛄', slot: 'extra', price: 250, months: [12], blurb: 'Very loyal. Refuses to work near the fire barrel.' },
  { id: 's_furcoat', name: 'Fake Fur Coat', emoji: '🧥', slot: 'extra', price: 350, months: [12], blurb: 'Very real-looking. The tag says "Mink-ish".' },
  { id: 's_giftmansion', name: 'Gift-Wrapped Box Mansion', emoji: '🎁', slot: 'shelter', price: 600, months: [12], blurb: 'Three boxes, one big bow. Do not open.' },
  // October: Halloween
  { id: 's_pumpkin', name: 'Jack-o\'-Lantern', emoji: '🎃', slot: 'light', price: 120, months: [10], blurb: 'Carved to look like Sir Reginald. Flattering.' },
  { id: 's_castle', name: 'Haunted Cardboard Castle', emoji: '🏰', slot: 'shelter', price: 450, months: [10], blurb: 'The ghost pays rent. In spooky caps.' },
  // January–February: Summer
  { id: 's_parasol', name: 'Deluxe Beach Parasol', emoji: '⛱️', slot: 'extra', price: 140, months: [1, 2], blurb: 'Private beach. The beach is the sandbox.' },
  { id: 's_flamingo', name: 'Inflatable Flamingo Throne', emoji: '🦩', slot: 'seat', price: 300, months: [1, 2], blurb: 'Royalty, but buoyant.' },
];

/** True if the item can be BOUGHT on this date (local month). Owned items stay usable all year. */
export function isAvailable(item: SeasonalDecor, date: Date): boolean {
  return item.months.includes(date.getMonth() + 1);
}

/** Shop banner name and emoji for each season's collection, by month (1-12). */
const COLLECTIONS: { months: number[]; name: string; emoji: string }[] = [
  { months: [12], name: 'Holiday Collection', emoji: '🎁' },
  { months: [10], name: 'Halloween Collection', emoji: '🎃' },
  { months: [1, 2], name: 'Summer Collection', emoji: '⛱️' },
];

/** The collection in the shop on this date (local month), or null if none. */
export function currentCollection(date: Date): { name: string; emoji: string } | null {
  const m = date.getMonth() + 1;
  const c = COLLECTIONS.find((x) => x.months.includes(m));
  return c ? { name: c.name, emoji: c.emoji } : null;
}

export const findSeasonalDecor = (id: string) => SEASONAL_DECOR.find((d) => d.id === id);
