// Keeps the home screen widget in step with the app: session start / pause / resume / end,
// breaks, time up, and buddy or name changes. Does nothing in Expo Go (no widget there).

import { useEffect } from 'react';

import type { State } from '../state/store';
import { updateWidgets } from './native';

export function useWidgetSync(state: State): void {
  const { loaded, active, activeBuddy, hoboName } = state;
  useEffect(() => {
    if (!loaded) return;
    updateWidgets({ active, activeBuddy, hoboName });
  }, [loaded, active, activeBuddy, hoboName]);
}
