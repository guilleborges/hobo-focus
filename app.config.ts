// Dynamic app config: everything lives in app.json; this only adds build-time flags.
// Founding Members (closed test): ON only when EXPO_PUBLIC_FOUNDER_PROGRAM=1, which the eas.json
// `closedtest` profile sets. The `production` profile doesn't, so public builds stay off.
// Galaxy Store (eas.json `galaxy` / `galaxytest`, EXPO_PUBLIC_STORE=galaxy): its own package name, so a
// Google Play update never replaces the Galaxy build (spec docs/specs/galaxy-store.md section 1).
// Samsung billing's native code is linked only for Galaxy builds: see react-native.config.js.
import type { ConfigContext, ExpoConfig } from 'expo/config';
// Package names and URL schemes: one shared file (also used by the app)
import { packageFor, schemeFor } from './src/billing/packages';

export default ({ config }: ConfigContext): ExpoConfig => {
  const galaxy = process.env.EXPO_PUBLIC_STORE === 'galaxy';
  const store = galaxy ? 'galaxy' : 'play';
  return {
    ...(config as ExpoConfig),
    scheme: schemeFor(store), // own scheme per store: both versions on one phone don't clash
    android: {
      ...config.android,
      package: packageFor(store),
    },
    extra: {
      ...config.extra,
      store,
      // Galaxy builds never run the Founders' Ledger (it exists for Google Play's tester rule)
      founderProgram: !galaxy && process.env.EXPO_PUBLIC_FOUNDER_PROGRAM === '1',
    },
  };
};
