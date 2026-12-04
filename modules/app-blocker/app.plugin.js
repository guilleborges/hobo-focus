// Config plugin for the app blocker (Phase 3b, section 5). Runs at prebuild / EAS Build time.
// Adds to AndroidManifest.xml, each only once (running it twice changes nothing):
// - permissions: PACKAGE_USAGE_STATS (special access the user grants in phone Settings),
//   FOREGROUND_SERVICE, FOREGROUND_SERVICE_SPECIAL_USE (Android 14+), POST_NOTIFICATIONS,
//   SYSTEM_ALERT_WINDOW ("Display over other apps": optional, the user grants it in phone Settings;
//   it is what lets Android 10+ bring Hobodoro to the front from the background. Declared here so
//   release builds have it too, not only the debug manifest Expo adds for the dev menu.)
// - <queries> for the launcher, home and Settings intents, so we can list apps and find the
//   phone's launcher/Settings WITHOUT QUERY_ALL_PACKAGES
// - the BlockerService, typed "specialUse" with the required subtype property
// No AccessibilityService, no QUERY_ALL_PACKAGES. We never draw an overlay window ourselves.

const { withAndroidManifest } = require('expo/config-plugins');

const SERVICE_NAME = 'expo.modules.appblocker.BlockerService';
const SUBTYPE_PROPERTY = 'android.app.PROPERTY_SPECIAL_USE_FGS_SUBTYPE';
const SUBTYPE_VALUE =
  'Focus session app blocking: while the user runs a focus timer they started, checks which app is in the foreground and sends them back to the timer if it is on their own block list. Stops when the session ends.';

const PERMISSIONS = [
  { name: 'android.permission.PACKAGE_USAGE_STATS', ignoreProtected: true },
  { name: 'android.permission.FOREGROUND_SERVICE' },
  { name: 'android.permission.FOREGROUND_SERVICE_SPECIAL_USE' },
  { name: 'android.permission.POST_NOTIFICATIONS' },
  { name: 'android.permission.SYSTEM_ALERT_WINDOW' },
];

const MAIN = 'android.intent.action.MAIN';
const LAUNCHER = 'android.intent.category.LAUNCHER';
const HOME = 'android.intent.category.HOME';
const SETTINGS = 'android.settings.SETTINGS';
const QUERY_INTENTS = [
  { action: MAIN, category: LAUNCHER },
  { action: MAIN, category: HOME },
  { action: SETTINGS, category: null },
];

/** Adds <intent><action/><category/></intent> to <queries> unless an intent with exactly that action+category is there. */
function addQueryIntent(queries, action, category) {
  const exists = queries.some((q) =>
    (q.intent || []).some((i) => {
      const cats = (i.category || []).map((c) => c.$ && c.$['android:name']);
      return (
        (i.action || []).some((a) => a.$ && a.$['android:name'] === action) &&
        (category ? cats.includes(category) : cats.length === 0)
      );
    }),
  );
  if (exists) return;
  const q = queries[0];
  q.intent = q.intent || [];
  const intent = { action: [{ $: { 'android:name': action } }] };
  if (category) intent.category = [{ $: { 'android:name': category } }];
  q.intent.push(intent);
}

/** Pure transform on the manifest JSON (xml2js shape used by @expo/config-plugins). Exported for tests. */
function addBlockerToManifest(androidManifest) {
  const manifest = androidManifest.manifest;
  manifest.$ = manifest.$ || {};
  manifest.$['xmlns:tools'] = manifest.$['xmlns:tools'] || 'http://schemas.android.com/tools';

  // Permissions
  manifest['uses-permission'] = manifest['uses-permission'] || [];
  for (const p of PERMISSIONS) {
    let entry = manifest['uses-permission'].find((x) => x.$ && x.$['android:name'] === p.name);
    if (!entry) {
      entry = { $: { 'android:name': p.name } };
      manifest['uses-permission'].push(entry);
    }
    if (p.ignoreProtected) entry.$['tools:ignore'] = 'ProtectedPermissions';
  }

  // <queries>: on Android 11+ the app can only "see" apps matching these intents (no QUERY_ALL_PACKAGES).
  // LAUNCHER: list apps to block. HOME + SETTINGS: find the phone's launcher and Settings app so
  // protectedPackages() can keep them off the block list.
  manifest.queries = manifest.queries || [];
  if (manifest.queries.length === 0) manifest.queries.push({});
  for (const q of QUERY_INTENTS) addQueryIntent(manifest.queries, q.action, q.category);

  // The service
  const app = (manifest.application || [])[0];
  if (!app) throw new Error('app-blocker plugin: AndroidManifest has no <application>');
  app.service = app.service || [];
  app.service = app.service.filter((s) => !(s.$ && s.$['android:name'] === SERVICE_NAME));
  app.service.push({
    $: {
      'android:name': SERVICE_NAME,
      'android:exported': 'false',
      'android:foregroundServiceType': 'specialUse',
      'android:stopWithTask': 'true',
    },
    property: [{ $: { 'android:name': SUBTYPE_PROPERTY, 'android:value': SUBTYPE_VALUE } }],
  });

  return androidManifest;
}

function withAppBlocker(config) {
  return withAndroidManifest(config, (cfg) => {
    cfg.modResults = addBlockerToManifest(cfg.modResults);
    return cfg;
  });
}

module.exports = withAppBlocker;
module.exports.addBlockerToManifest = addBlockerToManifest;
module.exports.SERVICE_NAME = SERVICE_NAME;
