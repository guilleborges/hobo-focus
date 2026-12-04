// Starts and stops the app-blocking service with the focus session (Phase 3b, section 5).
// Runs during focus (also while paused); stops on time's up, success, fail, give up and breaks.
// The native service also stops by itself at the session's end time, so a sleeping app can't leave
// it running. Expo Go: blockerAvailable() is false, so this does nothing.

import { useEffect, useRef, useState } from 'react';
import { AppState, Platform, ToastAndroid } from 'react-native';

import { activeName } from '../state/buddy';
import type { State } from '../state/store';
import { BlockerTexts, blockerAvailable, hasUsageAccess, isBlockingRunning, protectedPackages, startBlocking, stopBlocking } from './native';
import { blockerPlan, sessionWantsBlocking } from './rules';

/** Texts the native side shows. `{app}` becomes the blocked app's name. Draft copy (ux-microcopy-reviewer polishes). */
export function blockerTexts(s: Pick<State, 'activeBuddy' | 'hoboName'>): BlockerTexts {
  const name = activeName(s);
  return {
    ongoingTitle: 'The bench is guarded.',
    ongoingBody: `${name} is keeping your distractions outside until the session ends.`,
    alertTitle: '{app} is off-limits during focus',
    alertBody: `${name} has escorted you back to the bench. {app} will keep.`,
    ongoingChannel: 'App blocker',
    alertChannel: 'Blocked app alerts',
  };
}

/** Shown when Usage access was turned off while the blocker is on. */
export const accessLostNote = (s: Pick<State, 'activeBuddy' | 'hoboName'>) =>
  `${activeName(s)} lost the view of the park gate, so apps aren't blocked this session. Turn Usage access back on in Settings after you finish.`;

/**
 * How long after startBlocking() a stop must wait for the service to be really up.
 * Android kills the WHOLE APP if stopService() comes after startForegroundService() but before
 * the service called startForeground() (owner's phone, 2026-12-03: reopening after "Close all"
 * during a blocked session closed the app every time, because the strict-mode startup check
 * ended the session in the same instant the service was being started).
 */
export const START_SETTLE_MS = 2000;
const STOP_RETRY_MS = 200;

export function useBlockerSync(state: State): void {
  const lastKey = useRef<string | null>(null); // which plan the service is running (null = stopped)
  const startedAt = useRef<number | null>(null); // last startBlocking() call (null = none pending)
  const stopTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Stop the service, but never while a start is still on its way (see START_SETTLE_MS).
  // Uses refs only, so any render's copy does the same thing (also from the unmount cleanup).
  const cancelStop = () => {
    if (stopTimer.current) clearTimeout(stopTimer.current);
    stopTimer.current = null;
  };
  const stopSafely = () => {
    cancelStop();
    const since = startedAt.current;
    if (since !== null && !isBlockingRunning() && Date.now() - since < START_SETTLE_MS) {
      stopTimer.current = setTimeout(stopSafely, STOP_RETRY_MS); // try again once it is up
      return;
    }
    startedAt.current = null;
    stopBlocking();
  };
  const cleaned = useRef(false);
  const notedFor = useRef<number | null>(null); // session we already showed the "access lost" note for
  const [frontTick, setFrontTick] = useState(0);

  // Coming back to the app: Usage access may have changed, or Android refused a start while in the background.
  useEffect(() => {
    if (!blockerAvailable()) return;
    const sub = AppState.addEventListener('change', (st) => {
      if (st === 'active') setFrontTick((n) => n + 1);
    });
    return () => sub.remove();
  }, []);

  // Leaving (root layout unmounted, e.g. app reload): never leave the service guarding with nobody listening.
  useEffect(
    () => () => {
      if (!blockerAvailable()) return;
      if (lastKey.current !== null || stopTimer.current !== null || isBlockingRunning()) stopSafely();
      lastKey.current = null;
    },
    [],
  );

  const { loaded, active, activeBuddy, hoboName } = state;
  const { blocker, maxPauseMin } = state.settings;
  useEffect(() => {
    if (!loaded || !blockerAvailable()) return;
    const access = hasUsageAccess();
    const plan = blockerPlan(
      { blocker, active, maxPauseMs: maxPauseMin * 60_000, hasAccess: access, protectedPkgs: protectedPackages() },
      Date.now(),
    );

    if (!plan.run) {
      // First run after app start: stop anything a killed session may have left behind.
      if (lastKey.current !== null || !cleaned.current) stopSafely();
      lastKey.current = null;
    } else if (plan.key !== lastKey.current || !isBlockingRunning()) {
      cancelStop(); // guarding again: a stop that was waiting is no longer wanted
      const ok = startBlocking(plan.packages, plan.endsAt, blockerTexts({ activeBuddy, hoboName }));
      if (ok) startedAt.current = Date.now();
      lastKey.current = ok ? plan.key : null; // refused (app in background): retried when the app is back in front
    }
    cleaned.current = true;

    // Gentle note: blocker on, focusing, but Usage access is off (once per session).
    if (blocker.enabled && blocker.disclosureAccepted && blocker.list.length > 0 && !access && active && sessionWantsBlocking(active)) {
      if (notedFor.current !== active.startedAt && AppState.currentState === 'active') {
        notedFor.current = active.startedAt;
        if (Platform.OS === 'android') ToastAndroid.show(accessLostNote({ activeBuddy, hoboName }), ToastAndroid.LONG);
      }
    }
  }, [loaded, active, blocker, maxPauseMin, activeBuddy, hoboName, frontTick]);
}
