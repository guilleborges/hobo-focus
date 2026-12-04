// Dynamic app config: everything lives in app.json; this only adds build-time flags to `extra`.
// Founding Members (closed test): ON only when EXPO_PUBLIC_FOUNDER_PROGRAM=1, which the eas.json
// `closedtest` profile sets. The `production` profile doesn't, so public builds stay off.
import type { ConfigContext, ExpoConfig } from 'expo/config';

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...(config as ExpoConfig),
  extra: {
    ...config.extra,
    founderProgram: process.env.EXPO_PUBLIC_FOUNDER_PROGRAM === '1',
  },
});
