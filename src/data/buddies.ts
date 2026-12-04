// Collectible hobo buddies. Pure data, no side effects.
// Prices assume ~110 caps/day for a 3-sessions-a-day player (sessions + quests).

import { findFounderBuddy } from './founders';

export type HatStyle = 'beanie' | 'tophat' | 'cap' | 'none';

export interface BuddyLook {
  emoji: string; // placeholder until real art
  hatStyle: HatStyle;
  hatColor: string;
  coatColor: string;
  beardColor: string; // 'transparent' = no beard
  skinTone: string;
}

export interface Buddy {
  id: string;
  name: string; // default name; the user may rename
  price: number; // bottle caps; 0 = owned from the start
  pronoun: 'he' | 'she';
  personality: string;
  look: BuddyLook;
  lines: string[]; // personal idle lines; fall back to shared quotes
}

export const DEFAULT_BUDDY_ID = 'reginald';

export const BUDDIES: Buddy[] = [
  {
    id: 'reginald',
    name: 'Sir Reginald',
    price: 0,
    pronoun: 'he',
    personality: 'A gentleman of leisure with big plans and a secret taste for caviar.',
    // Keeps the red beanie he has always worn in the app (owner decision).
    look: { emoji: '🧶', hatStyle: 'beanie', hatColor: '#c44536', coatColor: '#6b5440', beardColor: '#9a9184', skinTone: '#e9b98f' },
    lines: [
      'I am not napping. I am strategizing horizontally.',
      'One day this bench will have a gift shop.',
      'Kevin, take a memo. Kevin? Kevin, come back.',
      'I prefer my sandwiches like my investments: halved.',
      'Ah, focus. The caviar of the mind.',
    ],
  },
  {
    id: 'tony',
    name: 'Little Tony',
    price: 600, // ~5–6 days
    pronoun: 'he',
    personality: 'Tiny, ambitious, always in a tie. Has a five-year plan for every five minutes.',
    look: { emoji: '👔', hatStyle: 'cap', hatColor: '#c0392b', coatColor: '#2c3e50', beardColor: 'transparent', skinTone: '#c68642' },
    lines: [
      'I just made partner. Of what? Don\'t worry about it.',
      'Small man, big pivots.',
      'I put a tie on this pigeon. Now he works for me.',
      'Networking is just talking to benches with confidence.',
    ],
  },
  {
    id: 'doug',
    name: 'Captain Doug',
    price: 1200, // ~11 days
    pronoun: 'he',
    personality: 'Sails a shopping cart across the park and calls every puddle an ocean.',
    look: { emoji: '⚓', hatStyle: 'cap', hatColor: '#f5f5f5', coatColor: '#1f4e79', beardColor: '#d9d9d9', skinTone: '#f1c27d' },
    lines: [
      'Land ho! Oh. It\'s just the fountain again.',
      'A captain never abandons his cart. Unless it squeaks.',
      'The seas are calm. The pigeons are not.',
      'I charted this park in 1998. Nobody has updated the map since.',
      'Full speed ahead! Mind the left wheel.',
    ],
  },
  {
    id: 'gus',
    name: 'Professor Gus',
    price: 1600, // ~2 weeks (the "mid" buddy)
    pronoun: 'he',
    personality: 'Has a theory about everything, and a chalkboard made from a pizza box.',
    look: { emoji: '🧪', hatStyle: 'none', hatColor: 'transparent', coatColor: '#7f8c5a', beardColor: '#f0f0f0', skinTone: '#8d5524' },
    lines: [
      'My theory: pigeons are just very confident doves.',
      'I have peer-reviewed this bench. It holds up.',
      'Gravity is a suggestion. I am choosing to accept it today.',
      'Fascinating. Please do not interrupt my thinking face.',
      'I wrote a paper on focus. Then I sat on it.',
    ],
  },
  {
    id: 'marmalade',
    name: 'Lady Marmalade Pemberton',
    price: 3000, // ~4 weeks
    pronoun: 'she',
    personality: 'A retired "opera star" who performs encores nobody asked for.',
    look: { emoji: '🎭', hatStyle: 'beanie', hatColor: '#8e44ad', coatColor: '#d35400', beardColor: 'transparent', skinTone: '#ffdbac' },
    lines: [
      'Darling, I once sang for a duke. He was asleep, but still.',
      'Hold all applause until I have finished being magnificent.',
      'This bench has wonderful acoustics. Listen. LA-LA-LAAA.',
      'My agent says I am "between engagements" since 1983.',
    ],
  },
  {
    id: 'fifi',
    name: 'Duchess Fifi',
    price: 5000, // ~6–7 weeks (the most expensive)
    pronoun: 'she',
    personality: 'Only drinks tap water "from a crystal can" and expects a red carpet on every curb.',
    look: { emoji: '💎', hatStyle: 'tophat', hatColor: '#f8c8dc', coatColor: '#ecf0f1', beardColor: 'transparent', skinTone: '#e0ac69' },
    lines: [
      'Tap water, please. Vintage. From the left fountain.',
      'I do not sit on benches. Benches are honored to hold me.',
      'Kevin, fetch my good newspaper. The Sunday edition.',
      'One must suffer for fashion. One has chosen not to.',
      'Is this cardboard imported? I only lounge on imported.',
    ],
  },
];

/** Pronoun words for a buddy, so text fits whoever is on the bench. */
export function pronouns(b: Pick<Buddy, 'pronoun'>) {
  const she = b.pronoun === 'she';
  return {
    he: she ? 'she' : 'he',
    him: she ? 'her' : 'him',
    his: she ? 'her' : 'his',
    He: she ? 'She' : 'He',
    His: she ? 'Her' : 'His',
    man: she ? 'woman' : 'man',
    gentleman: she ? 'lady' : 'gentleman',
  };
}

// Founder-only buddies (Chairman Pemberton) live in founders.ts, never in BUDDIES; lookups find them too.
export const findBuddy = (id: string): Buddy | undefined => BUDDIES.find((b) => b.id === id) ?? findFounderBuddy(id);
