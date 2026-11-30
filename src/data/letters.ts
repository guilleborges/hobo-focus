// Weekly cardboard letter: templates in each buddy's voice.
// Pure text building, no network, no randomness (same week = same letter).
// Rule: never guilt-trip. A quiet week is fine; an empty week gets a kind note.

import { seededRng } from './quests';

/** Last week's numbers, already turned into plain values. */
/** How many letters we keep (newest first): two years of Mondays. */
export const MAX_LETTERS = 104;

export interface WeekStats {
  minutes: number;
  sessions: number;
  bestDay: string | null; // e.g. 'Wednesday'
  topTag: string | null; // tag name
  bestItem: string | null; // best gift found, e.g. 'A "Rolex"'
  prevMinutes: number; // the week before last week
}

export interface LetterText {
  greeting: string;
  lines: string[];
  ps: string;
  signOff: string;
}

export type LetterTone = 'great' | 'ok' | 'quiet' | 'empty';

interface Voice {
  greeting: string;
  signOff: string;
  cheer: Record<LetterTone, string>;
  ps: string[];
}

const VOICES: Record<string, Voice> = {
  reginald: {
    greeting: 'My dear associate,',
    signOff: 'Yours in commerce,',
    cheer: {
      great: 'The board (Kevin) is speechless. Kevin is always speechless, but this time it felt personal.',
      ok: 'Steady growth. Like a fine investment, or a sandwich left in the sun.',
      quiet: 'A gentle week. Every empire starts with a single cardboard box.',
      empty: 'I held the bench for you and kept it warm. Strictly business.',
    },
    ps: [
      'P.S. I have invested your bottle caps in a promising rubber duck venture.',
      'P.S. Kevin sends his regards. Kevin does not know what regards are.',
      'P.S. The bench has been polished. By me, sitting on it.',
    ],
  },
  tony: {
    greeting: 'Hey, partner!',
    signOff: 'Stay hungry for deals,',
    cheer: {
      great: 'Numbers like that? I put them on a business card. Twice.',
      ok: 'Solid week. Small steps, big pivots. That is my motto now.',
      quiet: 'Quiet week? Classic stealth mode. The competition never saw it coming.',
      empty: 'No sessions, no problem. I used the time to network with a lamppost.',
    },
    ps: [
      'P.S. I printed new business cards. They just say "Tony". Iconic.',
      'P.S. The pigeon in the tie got promoted. Don\'t ask.',
    ],
  },
  doug: {
    greeting: 'Ahoy, first mate!',
    signOff: 'Fair winds,',
    cheer: {
      great: 'Full speed ahead all week! The cart has never sailed so proudly.',
      ok: 'Steady as she goes. A fine week on calm waters.',
      quiet: 'A calm week at sea. Even captains drop anchor sometimes.',
      empty: 'We stayed in port this week. I swabbed the bench. It is very clean.',
    },
    ps: [
      'P.S. The cart\'s left wheel still squeaks. We sail anyway.',
      'P.S. I spotted land. It was the fountain. Again.',
    ],
  },
  gus: {
    greeting: 'Dear colleague,',
    signOff: 'With rigorous regards,',
    cheer: {
      great: 'My data suggests you are, scientifically speaking, a powerhouse.',
      ok: 'A statistically delightful week. I drew a graph. It went up-ish.',
      quiet: 'A small sample size, but a promising one. Further research is needed.',
      empty: 'No sessions recorded. My theory: you were gathering energy. Peer-reviewed by me.',
    },
    ps: [
      'P.S. New theory: Mondays are just Sundays that tried harder.',
      'P.S. Peer review of this letter: excellent. I reviewed it myself.',
    ],
  },
  marmalade: {
    greeting: 'Darling!',
    signOff: 'Kisses from the stage,',
    cheer: {
      great: 'Bravo! Bravissimo! I sang an aria in your honor. The pigeons wept.',
      ok: 'A lovely performance, darling. Not a single note out of place.',
      quiet: 'A quiet act, darling. Every great show needs an intermission.',
      empty: 'The stage was empty this week, so I filled it. Four encores. You\'re welcome.',
    },
    ps: [
      'P.S. I gave an encore for the pigeons. They left. Basically a standing ovation.',
      'P.S. Please hold your applause until the next letter.',
    ],
  },
  fifi: {
    greeting: 'Dearest,',
    signOff: 'With exquisite regards,',
    cheer: {
      great: 'Simply exquisite. I have ordered the good tap water to celebrate.',
      ok: 'A tasteful week. Understated, refined, like my crystal can.',
      quiet: 'A delicate week. Elegance is knowing when to lounge.',
      empty: 'A week of rest. Very aristocratic of you. I approve.',
    },
    ps: [
      'P.S. I had the fountain water decanted. It was the same water. It was divine.',
      'P.S. The curb has been informed of my arrival.',
    ],
  },
};

const voiceFor = (buddyId: string) => VOICES[buddyId] ?? VOICES.reginald;

/** Great week = 300+ minutes, ok = 100+, quiet = anything above 0. */
export function letterTone(w: WeekStats): LetterTone {
  if (w.sessions === 0 || w.minutes <= 0) return 'empty';
  if (w.minutes >= 300) return 'great';
  if (w.minutes >= 100) return 'ok';
  return 'quiet';
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

/** Builds the letter text. `seed` (the week key) picks the P.S., so it never changes. */
export function writeLetter(buddyId: string, w: WeekStats, seed: string): LetterText {
  const v = voiceFor(buddyId);
  const tone = letterTone(w);
  const rng = seededRng(`${seed}-${buddyId}`);
  const ps = v.ps[Math.floor(rng() * v.ps.length)];

  if (tone === 'empty') {
    return {
      greeting: v.greeting,
      lines: ['No focus sessions last week, and that is perfectly fine.', v.cheer.empty, 'Whenever you are ready, the office is open.'],
      ps,
      signOff: v.signOff,
    };
  }

  const lines = [`Last week you focused for ${plural(w.minutes, 'minute')} across ${plural(w.sessions, 'session')}.`, v.cheer[tone]];
  if (w.bestDay) lines.push(`Your finest day was ${w.bestDay}. I have had it framed.`);
  if (w.topTag) lines.push(`Most of it went to "${w.topTag}". A focused portfolio!`);
  if (w.bestItem) lines.push(`Best find of the week: ${w.bestItem}. It is now the centerpiece of my collection.`);
  const diff = w.minutes - w.prevMinutes;
  if (w.prevMinutes > 0) {
    if (diff > 0) lines.push(`That is ${plural(diff, 'minute')} more than the week before. Growth!`);
    else if (diff < 0) lines.push(`That is ${plural(-diff, 'minute')} fewer than the week before. A strategic breather.`);
    else lines.push('Exactly the same as the week before. Consistency is a luxury brand.');
  }
  return { greeting: v.greeting, lines, ps, signOff: v.signOff };
}
