// Config plugin: storage permission for "Save wallpaper" (src/state/wallpaper.ts). Runs at prebuild / EAS Build time.
// expo-media-library saves through MediaStore on Android 11+ (no permission needed there), but on
// Android 10 and older it needs WRITE_EXTERNAL_STORAGE. Its plugin and library manifest declare it
// up to Android 12 (maxSdkVersion 32); we only need it up to Android 10 (API 29), so Android 11-12
// users are never asked for storage access. tools:replace makes our value win when Gradle merges
// the library manifests. All READ_* media permissions are blocked in app.json (Photo Picker instead).

const { AndroidConfig, withAndroidManifest } = require('expo/config-plugins');

const WRITE = 'android.permission.WRITE_EXTERNAL_STORAGE';
const MAX_SDK = '29';

function setWriteStorageMaxSdk(manifest) {
  manifest = AndroidConfig.Manifest.ensureToolsAvailable(manifest);
  const list = Array.isArray(manifest.manifest['uses-permission']) ? manifest.manifest['uses-permission'] : [];
  const others = list.filter((p) => p.$['android:name'] !== WRITE);
  others.push({ $: { 'android:name': WRITE, 'android:maxSdkVersion': MAX_SDK, 'tools:replace': 'android:maxSdkVersion' } });
  manifest.manifest['uses-permission'] = others;
  return manifest;
}

const withWallpaperStorage = (config) =>
  withAndroidManifest(config, (c) => {
    c.modResults = setWriteStorageMaxSdk(c.modResults);
    return c;
  });

module.exports = withWallpaperStorage;
module.exports.setWriteStorageMaxSdk = setWriteStorageMaxSdk;
