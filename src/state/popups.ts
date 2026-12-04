// Which global pop-up (from app/_layout.tsx) shows right now. One place for the rule, so the
// Bench can pause the hobo's moves while any pop-up covers the screen.
// One pop-up at a time: reward first, then the Founding Members welcome letter (idle Bench only),
// then achievements, then the weekly letter. Nothing pops up in the middle of a focus session.

import type { FounderState } from './founder';
import { welcomePending } from './founder';
import type { Letter } from './progress';
import type { State } from './store';

export interface GlobalPopups {
  welcome: boolean; // Founding Members welcome letter (once)
  showAchievements: boolean;
  letter: Letter | null;
  modalOpen: boolean; // any global pop-up (reward, welcome, achievement, letter) is on screen
}

type PopupFields = Pick<State, 'loaded' | 'active' | 'achievementInbox' | 'letters' | 'letterPopup'> & { founder?: FounderState };

/** `onBench`: the Bench tab is the screen on top (the welcome letter waits for an idle Bench). */
export function globalPopups(state: PopupFields, rewardOpen: boolean, onBench = true): GlobalPopups {
  const calm = state.loaded && !rewardOpen && state.active?.kind !== 'focus';
  // Welcome letter: idle Bench only (no focus, break or countdown), before every other pop-up but the reward
  const welcome = calm && onBench && !state.active && !!state.founder && welcomePending(state.founder);
  const showAchievements = calm && !welcome && state.achievementInbox.length > 0;
  const letter = calm && !welcome && !showAchievements ? (state.letters.find((l) => l.id === state.letterPopup) ?? null) : null;
  return { welcome, showAchievements, letter, modalOpen: rewardOpen || welcome || showAchievements || !!letter };
}
