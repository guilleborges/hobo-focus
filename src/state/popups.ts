// Which global pop-up (from app/_layout.tsx) shows right now. One place for the rule, so the
// Bench can pause the hobo's moves while any pop-up covers the screen.
// One pop-up at a time: reward first, then achievements, then the weekly letter.
// Nothing pops up in the middle of a focus session.

import type { Letter } from './progress';
import type { State } from './store';

export interface GlobalPopups {
  showAchievements: boolean;
  letter: Letter | null;
  modalOpen: boolean; // any global pop-up (reward, achievement, letter) is on screen
}

export function globalPopups(state: Pick<State, 'loaded' | 'active' | 'achievementInbox' | 'letters' | 'letterPopup'>, rewardOpen: boolean): GlobalPopups {
  const calm = state.loaded && !rewardOpen && state.active?.kind !== 'focus';
  const showAchievements = calm && state.achievementInbox.length > 0;
  const letter = calm && !showAchievements ? (state.letters.find((l) => l.id === state.letterPopup) ?? null) : null;
  return { showAchievements, letter, modalOpen: rewardOpen || showAchievements || !!letter };
}
