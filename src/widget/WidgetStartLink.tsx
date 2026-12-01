// Handles the widget's "Start focus" link (hobodoro://?start=focus) on the Bench.
// Starts a focus only when it's safe (spec: phase-3b.md section 3); otherwise the Bench just opens.
// Renders nothing. Kept in its own tiny component because useTimer() changes every tick.

import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef } from 'react';

import { useStore } from '../state/store';
import { useTimer } from '../state/timer';
import { canStartFromLink, wantsStartFocus } from './deepLink';

export default function WidgetStartLink() {
  const { start } = useLocalSearchParams<{ start?: string | string[] }>();
  const { state } = useStore();
  const { reward, startFocus } = useTimer();

  // Fresh values for the effect below, without re-running it on every change.
  const latest = useRef({ state, reward, startFocus });
  latest.current = { state, reward, startFocus };

  useEffect(() => {
    if (!wantsStartFocus(start) || !state.loaded) return; // wait for the saved data
    const { state: s, reward: r, startFocus: go } = latest.current;
    if (canStartFromLink(s, !!r)) go();
    router.setParams({ start: undefined }); // handled: a later tap on the widget works again
  }, [start, state.loaded]);

  return null;
}
