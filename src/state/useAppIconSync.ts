// Keeps the launcher icon in line with the saved choice (Phase 3b, alternate app icons).
// The real switch only happens when the app goes to the background and no focus session runs,
// because some launchers close the app or blink the shortcut while switching.
// Expo Go: appIconsAvailable() is false, so this does nothing.

import { useEffect, useRef } from 'react';
import { AppState, Platform, ToastAndroid } from 'react-native';
import { activeName } from './buddy';
import { appIconsAvailable, applyAppIcon, currentNativeIcon, shownAppIcon } from './appIcon';
import { isPro } from './pro';
import type { State } from './store';

/** Shown once at app start when Pro ended and the icon goes back to Classic. */
export const iconLapseToast = (name: string) => `${name}'s portrait goes back to Classic. Your choice is kept for when you rejoin the Club.`;

export function useAppIconSync(state: State) {
  const latest = useRef(state);
  latest.current = state;

  // App start: tell the user if the icon is about to go back to Classic (Pro ended)
  const checked = useRef(false);
  useEffect(() => {
    if (!state.loaded || checked.current || !appIconsAvailable()) return;
    checked.current = true;
    const now = currentNativeIcon();
    if (now && now !== 'classic' && !isPro(state) && Platform.OS === 'android') {
      ToastAndroid.show(iconLapseToast(activeName(state)), ToastAndroid.LONG);
    }
  }, [state.loaded, state]);

  // Leaving the app: apply the chosen icon (does nothing if the launcher already shows it)
  useEffect(() => {
    if (!appIconsAvailable()) return;
    const sub = AppState.addEventListener('change', (st) => {
      const s = latest.current;
      if (st !== 'background' || !s.loaded || s.active?.kind === 'focus') return;
      applyAppIcon(shownAppIcon(s));
    });
    return () => sub.remove();
  }, []);
}
