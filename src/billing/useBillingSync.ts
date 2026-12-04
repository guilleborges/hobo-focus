// Keeps saved Pro / paid items in step with the store: once the save has loaded, on every return to
// the app, and whenever RevenueCat pushes a change (renewal, refund, a pending purchase finishing).
// No answer (offline, billing off) = nothing changes, so a saved Pro keeps working offline.

import { useEffect } from 'react';
import { AppState } from 'react-native';
import type { StoreAction } from '../state/store';
import { BillingSnapshot, configureBilling, currentStore, onBillingUpdate, refreshEntitlements } from './index';

/** Store answer -> the store action that saves it. */
export const syncAction = (s: BillingSnapshot, at: number = Date.now()): StoreAction => ({
  type: 'BILLING_SYNC',
  pro: s.pro,
  source: s.source,
  store: currentStore(),
  paidItems: s.paidItems,
  at,
});

export function useBillingSync(loaded: boolean, dispatch: (a: StoreAction) => void) {
  useEffect(() => {
    if (!loaded || !configureBilling()) return;
    let alive = true;
    const refresh = () =>
      refreshEntitlements().then((s) => {
        if (alive && s) dispatch(syncAction(s));
      });
    refresh();
    const stopListening = onBillingUpdate((s) => alive && dispatch(syncAction(s)));
    const sub = AppState.addEventListener('change', (st) => st === 'active' && refresh());
    return () => {
      alive = false;
      stopListening();
      sub.remove();
    };
  }, [loaded, dispatch]);
}
