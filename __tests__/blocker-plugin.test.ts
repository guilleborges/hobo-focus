// Phase 3b app blocker: the config plugin's pure manifest transform (spec section 0.2 + section 5).
// Runs on a sample AndroidManifest JSON (xml2js shape), no prebuild.

import fs from 'fs';
import path from 'path';

// eslint-disable-next-line @typescript-eslint/no-require-imports
const plugin = require('../modules/app-blocker/app.plugin.js');
const { addBlockerToManifest, SERVICE_NAME } = plugin as { addBlockerToManifest: (m: any) => any; SERVICE_NAME: string };

const SUBTYPE = 'android.app.PROPERTY_SPECIAL_USE_FGS_SUBTYPE';

function sample(): any {
  return {
    manifest: {
      $: { 'xmlns:android': 'http://schemas.android.com/apk/res/android', package: 'com.guilleborges.hobodoro' },
      'uses-permission': [{ $: { 'android:name': 'android.permission.INTERNET' } }],
      application: [{ $: { 'android:name': '.MainApplication' }, activity: [{ $: { 'android:name': '.MainActivity' } }] }],
    },
  };
}

const perms = (m: any): string[] => (m.manifest['uses-permission'] ?? []).map((p: any) => p.$['android:name']);
const perm = (m: any, name: string) => m.manifest['uses-permission'].find((p: any) => p.$['android:name'] === name);
const services = (m: any) => (m.manifest.application[0].service ?? []).filter((s: any) => s.$['android:name'] === SERVICE_NAME);
const launcherIntents = (m: any) =>
  (m.manifest.queries ?? []).flatMap((q: any) => q.intent ?? []).filter(
    (i: any) =>
      (i.action ?? []).some((a: any) => a.$['android:name'] === 'android.intent.action.MAIN') &&
      (i.category ?? []).some((c: any) => c.$['android:name'] === 'android.intent.category.LAUNCHER'),
  );

describe('app-blocker config plugin: addBlockerToManifest', () => {
  it('adds PACKAGE_USAGE_STATS with tools:ignore (and the tools namespace)', () => {
    const m = addBlockerToManifest(sample());
    const p = perm(m, 'android.permission.PACKAGE_USAGE_STATS');
    expect(p).toBeTruthy();
    expect(p.$['tools:ignore']).toBe('ProtectedPermissions');
    expect(m.manifest.$['xmlns:tools']).toBe('http://schemas.android.com/tools');
  });

  it('adds FOREGROUND_SERVICE, FOREGROUND_SERVICE_SPECIAL_USE and POST_NOTIFICATIONS; keeps existing ones', () => {
    const p = perms(addBlockerToManifest(sample()));
    expect(p).toEqual(
      expect.arrayContaining([
        'android.permission.INTERNET',
        'android.permission.FOREGROUND_SERVICE',
        'android.permission.FOREGROUND_SERVICE_SPECIAL_USE',
        'android.permission.POST_NOTIFICATIONS',
      ]),
    );
  });

  it('adds a MAIN/LAUNCHER <queries> intent', () => {
    expect(launcherIntents(addBlockerToManifest(sample()))).toHaveLength(1);
  });

  it('adds the service: not exported, foregroundServiceType specialUse, with the subtype property', () => {
    const [svc] = services(addBlockerToManifest(sample()));
    expect(svc).toBeTruthy();
    expect(svc.$['android:foregroundServiceType']).toBe('specialUse');
    expect(svc.$['android:exported']).toBe('false');
    const prop = (svc.property ?? []).find((x: any) => x.$['android:name'] === SUBTYPE);
    expect(prop).toBeTruthy();
    expect(String(prop.$['android:value']).length).toBeGreaterThan(20);
  });

  // SYSTEM_ALERT_WINDOW is now declared on purpose (optional "Display over other apps" step after the
  // phone test showed Android 12 refuses background starts without it): see blocker-phone-regressions.
  it('never adds QUERY_ALL_PACKAGES or an AccessibilityService', () => {
    const m = addBlockerToManifest(sample());
    const p = perms(m);
    expect(p).not.toContain('android.permission.QUERY_ALL_PACKAGES');
    expect(p).not.toContain('android.permission.BIND_ACCESSIBILITY_SERVICE');
    expect(JSON.stringify(m)).not.toMatch(/AccessibilityService|QUERY_ALL_PACKAGES/);
  });

  it('is idempotent: running it twice adds nothing twice', () => {
    const once = addBlockerToManifest(sample());
    const snapshot = JSON.stringify(once);
    const twice = addBlockerToManifest(JSON.parse(snapshot));
    expect(JSON.stringify(twice)).toBe(snapshot);
    const p = perms(twice);
    expect(p.length).toBe(new Set(p).size);
    expect(services(twice)).toHaveLength(1);
    expect(launcherIntents(twice)).toHaveLength(1);
  });

  it('does not duplicate a launcher query or permission that is already there', () => {
    const m = sample();
    m.manifest['uses-permission'].push({ $: { 'android:name': 'android.permission.POST_NOTIFICATIONS' } });
    m.manifest.queries = [
      { intent: [{ action: [{ $: { 'android:name': 'android.intent.action.MAIN' } }], category: [{ $: { 'android:name': 'android.intent.category.LAUNCHER' } }] }] },
    ];
    const out = addBlockerToManifest(m);
    expect(perms(out).filter((x) => x === 'android.permission.POST_NOTIFICATIONS')).toHaveLength(1);
    expect(launcherIntents(out)).toHaveLength(1);
  });

  it('is registered in app.json', () => {
    const app = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'app.json'), 'utf8'));
    expect(app.expo.plugins).toContain('./modules/app-blocker/app.plugin.js');
  });
});
