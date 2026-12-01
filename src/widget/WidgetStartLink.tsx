// Handles the widget's "Start focus" link (hobodoro://?start=focus) on the Bench.
// Starts a focus only when it's safe (spec: phase-3b.md section 3); otherwise the Bench just opens.
// Renders nothing. Kept in its own tiny component because useTimer() changes every tick.

import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef } from 'react';

import { useStore } from '../state/store';
import { useTimer } from '../state/timer';
import { canStartFromLink, isEndedBreak, wantsStartFocus } from './deepLink';

export default function WidgetStartLink() {
  const { start } = useLocalSearchParams<{ start?: string | string[] }>();
  const { state } = useStore();
  const { reward, startFocus } = useTimer();

  // Fresh values for the effect below, without re-running it on every change.
  const latest = useRef({ state, reward, startFocus });
  latest.current = { state, reward, startFocus };

  // This link was already handled; reset once the router has cleared it (so the next tap works).
  const handled = useRef(false);

  useEffect(() => {
    if (!wantsStartFocus(start)) {
      handled.current = false;
      return;
    }
    if (handled.current || !state.loaded) return; // wait for the saved data
    const { state: s, reward: r, startFocus: go } = latest.current;
    // A break that ended while the app was closed is still saved until the timer clears it (a moment
    // after opening). Keep the link and wait: this effect runs again when state.active changes.
    if (isEndedBreak(s.active, Date.now())) return;
    if (canStartFromLink(s, !!r)) go();
    handled.current = true;
    router.setParams({ start: undefined }); // handled: a later tap on the widget works again
  }, [start, state.loaded, state.active]);

  return null;
}
