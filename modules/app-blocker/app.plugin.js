// Config plugin for the app blocker (Phase 3b, section 5). Runs at prebuild / EAS Build time.
// Adds to AndroidManifest.xml, each only once (running it twice changes nothing):
// - permissions: PACKAGE_USAGE_STATS (special access the user grants in phone Settings),
//   FOREGROUND_SERVICE, FOREGROUND_SERVICE_SPECIAL_USE (Android 14+), POST_NOTIFICATIONS
// - <queries> for the launcher intent, so we can list apps WITHOUT QUERY_ALL_PACKAGES
// - the BlockerService, typed "specialUse" with the required subtype property
// No AccessibilityService, no QUERY_ALL_PACKAGES, no SYSTEM_ALERT_WINDOW.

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
];

const MAIN = 'android.intent.action.MAIN';
const LAUNCHER = 'android.intent.category.LAUNCHER';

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

  // <queries><intent><action MAIN/><category LAUNCHER/></intent></queries>
  manifest.queries = manifest.queries || [];
  if (manifest.queries.length === 0) manifest.queries.push({});
  const hasLauncherQuery = manifest.queries.some((q) =>
    (q.intent || []).some(
      (i) =>
        (i.action || []).some((a) => a.$ && a.$['android:name'] === MAIN) &&
        (i.category || []).some((c) => c.$ && c.$['android:name'] === LAUNCHER),
    ),
  );
  if (!hasLauncherQuery) {
    const q = manifest.queries[0];
    q.intent = q.intent || [];
    q.intent.push({ action: [{ $: { 'android:name': MAIN } }], category: [{ $: { 'android:name': LAUNCHER } }] });
  }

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
