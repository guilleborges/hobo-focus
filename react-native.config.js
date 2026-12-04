// Native linking rules (read by Expo autolinking when EAS builds the Android app).
// Samsung billing (RevenueCat's Galaxy add-on) is linked ONLY in Galaxy Store builds
// (eas.json profiles `galaxy` / `galaxytest` set EXPO_PUBLIC_STORE=galaxy).
// Play builds never contain Samsung's in-app purchase library. Spec: docs/specs/galaxy-store.md 2B.
const galaxy = process.env.EXPO_PUBLIC_STORE === 'galaxy';

module.exports = {
  dependencies: galaxy
    ? {}
    : {
        'react-native-purchases-store-galaxy': { platforms: { android: null, ios: null } },
      },
};
