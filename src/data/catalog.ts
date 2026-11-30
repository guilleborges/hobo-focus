// Everything the hobo can find, buy, or decorate his spot with.
// Emoji are placeholder art — swap them for real drawings later.

export type Slot = 'shelter' | 'seat' | 'light' | 'floor' | 'extra';

export const SLOT_LABELS: Record<Slot, string> = {
  shelter: 'Shelter',
  seat: 'Seat',
  light: 'Lighting',
  floor: 'Floor',
  extra: 'Fancy stuff',
};

export interface Decor {
  id: string;
  name: string;
  emoji: string;
  slot: Slot;
  price: number;
  blurb: string;
}

export type Rarity = 'trash' | 'common' | 'rare' | 'legendary';

export interface Gift {
  id: string;
  name: string;
  emoji: string;
  value: number; // bottle caps when sold
  rarity: Rarity;
  blurb: string;
}

export const DECOR: Decor[] = [
  // Shelter
  { id: 'box', name: 'Cardboard Box', emoji: '📦', slot: 'shelter', price: 30, blurb: 'Starter home. Waterproof-ish.' },
  { id: 'tent', name: 'Leaky Tent', emoji: '⛺', slot: 'shelter', price: 120, blurb: 'Two holes. He calls them skylights.' },
  { id: 'mansion', name: 'Cardboard Mansion', emoji: '🏚️', slot: 'shelter', price: 400, blurb: 'Three boxes taped together. A palace.' },
  // Seat
  { id: 'bench', name: 'Park Bench', emoji: '🪑', slot: 'seat', price: 0, blurb: 'His office. His bed. His throne.' },
  { id: 'cart', name: 'Shopping Cart', emoji: '🛒', slot: 'seat', price: 60, blurb: 'Seat, wardrobe and getaway vehicle.' },
  { id: 'armchair', name: 'Curbside Armchair', emoji: '🛋️', slot: 'seat', price: 250, blurb: 'Found it. Finders keepers.' },
  // Lighting
  { id: 'candle', name: 'Candle in a Can', emoji: '🕯️', slot: 'light', price: 25, blurb: 'Romantic. Slightly beans-scented.' },
  { id: 'barrel', name: 'Fire Barrel', emoji: '🔥', slot: 'light', price: 90, blurb: 'The neighborhood social club.' },
  { id: 'lights', name: 'String Lights', emoji: '✨', slot: 'light', price: 200, blurb: 'Borrowed from a Christmas tree. Permanently.' },
  // Floor
  { id: 'newspaper', name: "Yesterday's News", emoji: '📰', slot: 'floor', price: 15, blurb: 'Reads it daily. Same issue. Very thorough.' },
  { id: 'rug', name: 'Welcome Mat', emoji: '🧶', slot: 'floor', price: 70, blurb: 'Says "WELCOME". Means it.' },
  { id: 'persian', name: '"Persian" Rug', emoji: '🟥', slot: 'floor', price: 180, blurb: 'Persian like the cat. It has fur on it.' },
  // Extras
  { id: 'pigeon', name: 'Kevin the Pigeon', emoji: '🐦', slot: 'extra', price: 40, blurb: 'Best friend. Terrible listener.' },
  { id: 'plant', name: 'Potted Plant', emoji: '🪴', slot: 'extra', price: 60, blurb: 'Interior design matters.' },
  { id: 'radio', name: 'Crackly Radio', emoji: '📻', slot: 'extra', price: 100, blurb: 'Only gets one jazz station. Perfect.' },
  { id: 'painting', name: 'Mona Lisa (Unofficial)', emoji: '🖼️', slot: 'extra', price: 300, blurb: 'Painted on a pizza box. Priceless.' },
];

export const GIFTS: Gift[] = [
  // Common
  { id: 'sandwich', name: 'Half a Sandwich', emoji: '🥪', value: 5, rarity: 'common', blurb: 'The better half.' },
  { id: 'sock', name: 'Lucky Sock', emoji: '🧦', value: 4, rarity: 'common', blurb: 'Just one. The lucky one.' },
  { id: 'pizza', name: 'Pizza Crust', emoji: '🍕', value: 6, rarity: 'common', blurb: 'The handle of the pizza.' },
  { id: 'duck', name: 'Rubber Duck', emoji: '🦆', value: 7, rarity: 'common', blurb: 'Squeaks when you sit on it.' },
  { id: 'ticket', name: '1987 Lottery Ticket', emoji: '🎟️', value: 8, rarity: 'common', blurb: 'Could still win. Probably not.' },
  { id: 'umbrella', name: 'Broken Umbrella', emoji: '☂️', value: 6, rarity: 'common', blurb: 'Keeps half of you dry.' },
  // Rare
  { id: 'airpod', name: 'A Single AirPod', emoji: '🎧', value: 35, rarity: 'rare', blurb: 'Mono sound. Very vintage.' },
  { id: 'key', name: 'Mysterious Key', emoji: '🗝️', value: 30, rarity: 'rare', blurb: 'Opens something. Somewhere.' },
  { id: 'ring', name: 'Lost Earring', emoji: '💍', value: 40, rarity: 'rare', blurb: 'He wears it as a pinky ring.' },
  { id: 'trophy', name: 'Bowling Trophy', emoji: '🏆', value: 45, rarity: 'rare', blurb: '"3rd place, 1994". He was there in spirit.' },
  // Legendary
  { id: 'rolex', name: 'A "Rolex"', emoji: '⌚', value: 120, rarity: 'legendary', blurb: 'Spelled R-O-L-E-C-K-S. Still counts.' },
  { id: 'feather', name: 'Golden Pigeon Feather', emoji: '🪶', value: 150, rarity: 'legendary', blurb: 'Kevin will be jealous.' },
];

export const TRASH: Gift[] = [
  { id: 'peel', name: 'Banana Peel', emoji: '🍌', value: 1, rarity: 'trash', blurb: 'You gave up. He slipped on this.' },
  { id: 'wetpaper', name: 'Soggy Newspaper', emoji: '🧻', value: 1, rarity: 'trash', blurb: "Yesterday's news, today's regret." },
  { id: 'rat', name: 'An Angry Rat', emoji: '🐀', value: 0, rarity: 'trash', blurb: 'He did not ask for this rat.' },
  { id: 'gum', name: 'Pre-Chewed Gum', emoji: '🫧', value: 0, rarity: 'trash', blurb: 'Flavor: gone.' },
];

export const ALL_ITEMS: Gift[] = [...GIFTS, ...TRASH];

export const findGift = (id: string) => ALL_ITEMS.find((g) => g.id === id);
export const findDecor = (id: string) => DECOR.find((d) => d.id === id);

const pick = <T,>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)];

/** Longer sessions = better loot. */
export function rollGift(minutes: number): Gift {
  const r = Math.random();
  const legendary = Math.min(0.02 + minutes / 1000, 0.08);
  const rare = Math.min(0.15 + minutes / 200, 0.4);
  if (r < legendary) return pick(GIFTS.filter((g) => g.rarity === 'legendary'));
  if (r < legendary + rare) return pick(GIFTS.filter((g) => g.rarity === 'rare'));
  return pick(GIFTS.filter((g) => g.rarity === 'common'));
}

export const rollTrash = () => pick(TRASH);

export const RARITY_COLORS: Record<Rarity, string> = {
  trash: '#8a8a7a',
  common: '#6b8f5e',
  rare: '#3f7cc4',
  legendary: '#d39a1c',
};
