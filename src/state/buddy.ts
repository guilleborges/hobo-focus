// Small helpers about the active hobo buddy (who sits on the bench).

import { BUDDIES, Buddy, DEFAULT_BUDDY_ID, findBuddy, pronouns } from '../data/buddies';
import { IDLE_LINES } from '../data/quotes';

/** The few state fields these helpers need. */
interface BuddyFields {
  activeBuddy: string;
  hoboName: string; // custom name, only for Sir Reginald
}

/** The active buddy. If the saved id no longer exists, Sir Reginald takes the bench. */
export function activeBuddy(s: BuddyFields): Buddy {
  return findBuddy(s.activeBuddy) ?? findBuddy(DEFAULT_BUDDY_ID) ?? BUDDIES[0];
}

/** Name shown everywhere. The custom rename only applies to Sir Reginald. */
export function activeName(s: BuddyFields): string {
  const b = activeBuddy(s);
  if (b.id === DEFAULT_BUDDY_ID) return s.hoboName.trim() || b.name;
  return b.name;
}

/** Pronoun words (he/she, his/her...) for the active buddy. */
export function activePronouns(s: BuddyFields) {
  return pronouns(activeBuddy(s));
}

/** Swaps gendered words in a shared line so it fits the active buddy ("I'm a gentleman" -> "I'm a lady"). */
export function fitLine(line: string, s: BuddyFields): string {
  if (activeBuddy(s).pronoun !== 'she') return line;
  return line.replace(/\bgentleman\b/g, 'lady').replace(/\bGentleman\b/g, 'Lady');
}

/** Lines for the speech bubble while idle. Sir Reginald also keeps the classic shared lines. */
export function idleLines(b: Buddy): string[] {
  if (b.id === DEFAULT_BUDDY_ID) return [...b.lines, ...IDLE_LINES];
  return b.lines.length > 0 ? b.lines : IDLE_LINES;
}
