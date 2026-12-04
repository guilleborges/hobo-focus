// App blocker regressions from the owner's phone test (Galaxy S10e, Android 12, dev build):
// Hobodoro did not come to the front (behavior B), only the notification showed, and the
// countdown looked "paused" on the blocked screen.
// 1. "Paused": the timer never pauses on background -> blocked link -> active. Root cause of the
//    report: the blocked screen showed no clock. It now shows the live countdown.
// 2. Repeats: every NEW arrival of a blocked app triggers again (even the same app, even two
//    switches inside one poll), with a short cooldown so it can't loop.
// 3. Behavior A: "Display over other apps" (SYSTEM_ALERT_WINDOW) lets Android 10+ start our
//    activity from the background. Module functions, plugin permission, Settings step.

import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { useLocalSearchParams } from 'expo-router';
import fs from 'fs';
import path from 'path';
import React from 'react';
import * as RN from 'react-native';
import { AppState, AppStateStatus } from 'react-native';

import { loadAppBlocker } from '../modules/app-blocker';
import { _resetBlockerForTests, canDrawOverlays, openOverlaySettings } from '../src/blocker/native';
import BlockedScreen from '../src/screens/BlockedScreen';
import SettingsScreen from '../src/screens/SettingsScreen';
import { State, StoreProvider, initialState, useStore } from '../src/state/store';
import { TimerProvider, useTimer } from '../src/state/timer';

// eslint-disable-next-line @typescript-eslint/no-require-imports
const { addBlockerToManifest } = require('../modules/app-blocker/app.plugin.js') as { addBlockerToManifest: (m: any) => any };

jest.mock('expo-router', () => ({
  router: { navigate: jest.fn(), push: jest.fn(), back: jest.fn(), replace: jest.fn(), canGoBack: jest.fn(() => true) },
  useLocalSearchParams: jest.fn(() => ({})),
}));
jest.mock('../src/sound/sfx', () => ({ playSfx: jest.fn(), setSfxEnabled: jest.fn() }));
jest.mock('../src/state/devFlag', () => ({ isDevBuild: () => true }));

const T0 = new Date(2026, 11, 3, 9, 0, 0).getTime();
const MIN = 60_000;
const STORAGE_KEY = 'hobodoro-state-v1';
const IG = 'com.instagram.android';
const BLOCKER_ON = { enabled: true, list: [IG], disclosureAccepted: true };
const OVERLAY_STEP = /pop up over other apps/;

const fake = {
  overlay: false,
  hasUsageAccess: jest.fn(() => true),
  openUsageAccessSettings: jest.fn(() => true),
  listLaunchableApps: jest.fn(async () => []),
  protectedPackages: jest.fn(() => []),
  startBlocking: jest.fn(() => true),
  stopBlocking: jest.fn(() => true),
  isRunning: jest.fn(() => true),
  canDrawOverlays: jest.fn(),
  openOverlaySettings: jest.fn(() => true),
};

let handlers: ((s: AppStateStatus) => void)[] = [];
let latest: State;
function Probe() {
  latest = useStore().state;
  return null;
}

beforeEach(async () => {
  jest.useFakeTimers({ now: T0 });
  Object.defineProperty(RN.Platform, 'OS', { value: 'android', configurable: true });
  await AsyncStorage.clear();
  jest.clearAllMocks();
  fake.overlay = false;
  fake.canDrawOverlays.mockImplementation(() => fake.overlay);
  (loadAppBlocker as jest.Mock).mockReturnValue(fake);
  _resetBlockerForTests();
  (useLocalSearchParams as jest.Mock).mockReturnValue({ app: IG, label: 'Instagram' });
  handlers = [];
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_t, h) => {
    handlers.push(h as (s: AppStateStatus) => void);
    return { remove: jest.fn() } as any;
  });
});
afterEach(() => {
  jest.clearAllTimers();
  jest.useRealTimers();
  jest.restoreAllMocks();
  (loadAppBlocker as jest.Mock).mockImplementation(() => null);
  _resetBlockerForTests();
});

async function flush() {
  for (let i = 0; i < 6; i++) await act(async () => {});
}
async function advance(ms: number) {
  await act(async () => {
    jest.advanceTimersByTime(ms);
  });
  await flush();
}
async function appState(st: AppStateStatus) {
  await act(async () => {
    for (const h of handlers) h(st);
  });
  await flush();
}
async function save(saved: Record<string, any> = {}) {
  await AsyncStorage.setItem(
    STORAGE_KEY,
    JSON.stringify({ notifAsked: true, ...saved, settings: { ...initialState.settings, ...(saved.settings ?? {}) } }),
  );
}

// ---------------------------------------------------------------- 1. "paused"
let timer: ReturnType<typeof useTimer>;
function TimerProbe() {
  timer = useTimer();
  return null;
}
async function renderBlockedWithEngine(settings: Record<string, any> = {}) {
  await save({ settings: { blocker: BLOCKER_ON, focusMin: 25, ...settings } });
  const view = await render(
    <StoreProvider>
      <TimerProvider>
        <TimerProbe />
        <BlockedScreen />
        <Probe />
      </TimerProvider>
    </StoreProvider>,
  );
  await flush();
  expect(latest.loaded).toBe(true);
  return view;
}

describe('1. "The countdown paused" on the blocked screen', () => {
  it('background (blocked app) -> blocked link -> active: the focus is never paused and keeps counting', async () => {
    const view = await renderBlockedWithEngine({ strict: false }); // strict on would (rightly) fail a 30 s visit
    await act(async () => timer.startFocus());
    await advance(MIN);
    await appState('background'); // Instagram opened
    await advance(30_000);
    await appState('active'); // back on the blocked screen (notification tap or manual switch)
    expect(latest.active).toMatchObject({ kind: 'focus', pausedAt: null, pauses: 0, timeUp: false });
    expect(timer.remainingMs).toBe(25 * MIN - 90_000);
    view.unmount();
  });

  it('the blocked screen shows the live countdown, ticking every second', async () => {
    const view = await renderBlockedWithEngine();
    await act(async () => timer.startFocus());
    await advance(MIN);
    expect(screen.getByText('Focus still running: 24:00')).toBeTruthy();
    await advance(1_000);
    expect(screen.getByText('Focus still running: 23:59')).toBeTruthy();
    view.unmount();
  });

  it('paused by the user -> says so (with the time left); no focus -> no clock line', async () => {
    const view = await renderBlockedWithEngine({ maxPauseMin: 10 });
    expect(screen.queryByText(/Focus (still running|paused)/)).toBeNull();
    await act(async () => timer.startFocus());
    await advance(MIN);
    await act(async () => timer.pause());
    await advance(5_000);
    expect(screen.getByText('Focus paused: 24:00 left')).toBeTruthy();
    view.unmount();
  });
});

// ---------------------------------------------------------------- 2. repeats (Kotlin)
const KT_DIR = path.join(__dirname, '../modules/app-blocker/android/src/main/java/expo/modules/appblocker');
const service = fs.readFileSync(path.join(KT_DIR, 'BlockerService.kt'), 'utf8');
const moduleKt = fs.readFileSync(path.join(KT_DIR, 'AppBlockerModule.kt'), 'utf8');

describe('2. BlockerService triggers on every new arrival of a blocked app', () => {
  it('has a short cooldown between bounces (1.5-2 s)', () => {
    const m = service.match(/COOLDOWN_MS\s*=\s*(\d+)L/);
    expect(m).toBeTruthy();
    const ms = Number(m![1]);
    expect(ms).toBeGreaterThanOrEqual(1500);
    expect(ms).toBeLessThanOrEqual(2000);
  });
  it('counts arrivals per usage event (same app again, or two switches inside one poll)', () => {
    // updateForeground reports a fresh arrival of a blocked app instead of only the last package
    expect(service).toMatch(/private fun updateForeground\(now: Long\): Boolean/);
    expect(service).toMatch(/pkg != foreground && pkg in blocked/);
  });
  it('a waiting arrival is kept through the cooldown, and leaving a blocked app clears it', () => {
    expect(service).toMatch(/pendingArrival = true/);
    expect(service).toMatch(/now - lastTriggerAt >= COOLDOWN_MS/);
  });
  it('re-posts the alert (cancel, then notify) so a repeat heads-up shows again', () => {
    expect(service).toMatch(/cancel\(ALERT_ID\)[\s\S]{0,80}notify\(ALERT_ID/);
  });
});

// ---------------------------------------------------------------- 3. overlay permission
describe('3. "Display over other apps": native door', () => {
  it('AppBlockerModule.kt exposes canDrawOverlays and openOverlaySettings', () => {
    expect(moduleKt).toMatch(/Function\("canDrawOverlays"\)/);
    expect(moduleKt).toMatch(/Settings\.canDrawOverlays\(/);
    expect(moduleKt).toMatch(/Function\("openOverlaySettings"\)/);
    expect(moduleKt).toMatch(/ACTION_MANAGE_OVERLAY_PERMISSION/);
    expect(moduleKt).toMatch(/Uri\.parse\("package:"/);
    expect(moduleKt).toMatch(/import android\.net\.Uri/);
  });
  it('the service uses startActivity and reports success only when Android allows it', () => {
    expect(service).toMatch(/startActivity\(openIntent\(pkg\)\)/);
    expect(service).toMatch(/Build\.VERSION_CODES\.Q \|\| canDrawOverlays\(this\)/);
  });
  it('JS wrappers: real values from the module, false when the module is missing', () => {
    fake.overlay = true;
    expect(canDrawOverlays()).toBe(true);
    expect(openOverlaySettings()).toBe(true);
    expect(fake.openOverlaySettings).toHaveBeenCalledTimes(1);
    (loadAppBlocker as jest.Mock).mockReturnValue(null);
    _resetBlockerForTests();
    expect(canDrawOverlays()).toBe(false);
    expect(openOverlaySettings()).toBe(false);
  });
  it('an old module without the functions -> false, never throws', () => {
    const { canDrawOverlays: _a, openOverlaySettings: _b, ...old } = fake;
    (loadAppBlocker as jest.Mock).mockReturnValue(old);
    _resetBlockerForTests();
    expect(canDrawOverlays()).toBe(false);
    expect(openOverlaySettings()).toBe(false);
  });
  it('the plugin declares SYSTEM_ALERT_WINDOW in the main (release) manifest, once', () => {
    const sample = () => ({
      manifest: { $: {}, application: [{ $: { 'android:name': '.MainApplication' } }] },
    });
    const m = addBlockerToManifest(addBlockerToManifest(sample()));
    const p = (m.manifest['uses-permission'] ?? []).map((x: any) => x.$['android:name']);
    expect(p.filter((x: string) => x === 'android.permission.SYSTEM_ALERT_WINDOW')).toHaveLength(1);
  });
});

async function renderSettings(blocker: Record<string, any> = BLOCKER_ON, extra: Record<string, any> = {}) {
  await save({ settings: { blocker }, ...extra });
  const view = await render(
    <StoreProvider>
      <SettingsScreen />
      <Probe />
    </StoreProvider>,
  );
  await flush();
  expect(latest.loaded).toBe(true);
  return view;
}

describe('3. Settings > App blocker: optional overlay step', () => {
  it('blocker on: shows the step with a reason; the button opens the overlay settings', async () => {
    const view = await renderSettings();
    expect(screen.getByText("Let Sir Reginald pop up over other apps")).toBeTruthy();
    expect(screen.getByText(/closed for you, not just a notification/)).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Allow display over other apps'));
    expect(fake.openOverlaySettings).toHaveBeenCalledTimes(1);
    view.unmount();
  });

  it('re-checks on return to the app and shows the "Pop-up allowed" tick when granted', async () => {
    const view = await renderSettings();
    expect(screen.queryByLabelText('Pop-up allowed')).toBeNull();
    fake.overlay = true; // granted in phone Settings
    await appState('active');
    expect(screen.getByLabelText('Pop-up allowed')).toBeTruthy();
    expect(screen.queryByLabelText('Allow display over other apps')).toBeNull();
    view.unmount();
  });

  it('blocker off -> no overlay step', async () => {
    const view = await renderSettings({ ...BLOCKER_ON, enabled: false });
    expect(screen.queryByText(OVERLAY_STEP)).toBeNull();
    view.unmount();
  });
});
