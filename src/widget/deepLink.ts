// "Start focus" from the widget opens hobodoro://?start=focus (the Bench).
// The app only starts a focus when it is safe; otherwise it just shows the Bench.

import { globalPopups } from '../state/popups';
import type { State } from '../state/store';

type LinkFields = Pick<State, 'loaded' | 'active' | 'achievementInbox' | 'letters' | 'letterPopup'>;

/**
 * A break whose end time has passed (and isn't paused) is over, even if the app hasn't cleared it yet.
 * Same rule as widgetModel, so when the widget says "Start focus", the tap is allowed.
 */
export function isEndedBreak(a: State['active'], now: number): boolean {
  return !!a && a.kind === 'break' && a.pausedAt === null && now >= a.endsAt;
}

/** Safe = saved data loaded, no session or break running, and no reward / fail / other pop-up open. */
export function canStartFromLink(s: LinkFields, rewardOpen: boolean, now = Date.now()): boolean {
  const busy = !!s.active && !isEndedBreak(s.active, now);
  return s.loaded && !busy && !globalPopups(s, rewardOpen).modalOpen;
}

/** Is this a "start focus" request? (Expo Router may hand us a string or a list.) */
export function wantsStartFocus(param: string | string[] | undefined): boolean {
  return Array.isArray(param) ? param.includes('focus') : param === 'focus';
}
