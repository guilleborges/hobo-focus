// App blocker regression from the owner's phone (Galaxy S10e, Android 12, dev build, 2026-12-03):
// focus + blocker running -> "Close all" in recents -> every time Hobodoro is opened it shows the
// Bench for a moment and closes.
//
// Root cause: at cold start useBlockerSync starts the service (session still saved as active) and,
// in the SAME JS frame, the strict-mode startup check fails the session ("you closed the app") ->
// the plan says "stop" -> stopBlocking() -> Context.stopService() before the service's
// onStartCommand ran startForeground(). Android then kills the app ("startForegroundService() did
// not then call startForeground()"), before the debounced save of the failed session, so the
// same thing happens on every open.
//
// Fix (native, one mechanism): BlockerService counts starts still on their way; stop() during a
// pending start becomes "stop right after startForeground()", and the service never stops itself
// while a newer start is queued (stopSelf(lastStartId)). JS just calls stopBlocking() directly.

import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { router, useLocalSearchParams } from 'expo-router';
import fs from 'fs';
import path from 'path';
import React from 'react';
import * as RN from 'react-native';
import { AppState, AppStateStatus, BackHandler } from 'react-native';

import { loadAppBlocker } from '../modules/app-blocker';
import { useBlockerSync } from '../src/blocker/useBlockerSync';
import { _resetBlockerForTests } from '../src/blocker/native';
import BlockedScreen from '../src/screens/BlockedScreen';
import { State, StoreProvider, initialState, useStore } from '../src/state/store';
import { TimerProvider } from '../src/state/timer';

jest.mock('expo-router', () => ({
  router: { navigate: jest.fn(), push: jest.fn(), back: jest.fn(), replace: jest.fn(), canGoBack: jest.fn(() => false) },
  useLocalSearchParams: jest.fn(() => ({})),
}));
jest.mock('../src/sound/sfx', () => ({ playSfx: jest.fn(), setSfxEnabled: jest.fn() }));

const T0 = new Date(2026, 11, 3, 9, 0, 0).getTime();
const MIN = 60_000;
const STORAGE_KEY = 'hobodoro-state-v1';
const IG = 'com.instagram.android';

// A fake native module that behaves like Android + BlockerService.kt: the service only "runs" once
// its onStartCommand has happened (here: 100 ms after startBlocking). Android kills the app if
// stopService() happens before that (counted in `crashes`); the native guard defers such a stop.
const fake: Record<string, any> & { running: boolean; pendingStart: boolean; stopRequested: boolean; pendingStarts: number; crashes: number } = {
  running: false,
  pendingStart: false,
  stopRequested: false,
  pendingStarts: 0,
  crashes: 0,
  hasUsageAccess: jest.fn(() => true),
  openUsageAccessSettings: jest.fn(() => true),
  listLaunchableApps: jest.fn(async () => []),
  protectedPackages: jest.fn(() => []),
  startBlocking: jest.fn(() => {
    fake.stopRequested = false;
    fake.pendingStart = true;
    fake.pendingStarts++;
    setTimeout(() => {
      // onStartCommand: startForeground() first, then honor a stop that came in meanwhile
      // (only once no other start is still on its way, like BlockerService.startArrived()).
      fake.pendingStarts--;
      fake.pendingStart = fake.pendingStarts > 0;
      if (fake.stopRequested && fake.pendingStarts === 0) {
        fake.stopRequested = false;
        fake.running = false;
      } else if (!fake.stopRequested) fake.running = true;
    }, 100);
    return true;
  }),
  stopBlocking: jest.fn(() => {
    fake.running = false; // isRunning is false as soon as a stop is asked
    if (fake.pendingStart) {
      fake.stopRequested = true; // native guard: stop right after startForeground()
      return true;
    }
    return true; // real stopService(): only ever reached with no start pending (else `crashes` would count)
  }),
  isRunning: jest.fn((): boolean => fake.running),
  canDrawOverlays: jest.fn(() => true),
  openOverlaySettings: jest.fn(() => true),
};

let latest: State;
function Shell() {
  // Same place as the real app: inside TimerProvider (src/app/_layout.tsx Shell).
  const { state } = useStore();
  latest = state;
  useBlockerSync(state);
  return null;
}

let handlers: ((s: AppStateStatus) => void)[] = [];

beforeEach(async () => {
  jest.useFakeTimers({ now: T0 });
  Object.defineProperty(RN.Platform, 'OS', { value: 'android', configurable: true });
  await AsyncStorage.clear();
  jest.clearAllMocks();
  fake.running = false;
  fake.pendingStart = false;
  fake.stopRequested = false;
  fake.pendingStarts = 0;
  fake.crashes = 0;
  (loadAppBlocker as jest.Mock).mockReturnValue(fake);
  _resetBlockerForTests();
  handlers = [];
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_t, h) => {
    handlers.push(h as (s: AppStateStatus) => void);
    return { remove: jest.fn() } as any;
  });
});
let views: { unmount: () => void }[] = [];
afterEach(async () => {
  // Unmount every tree first, so an old tree's debounced save can't leak into the next test.
  for (const v of views) {
    try {
      await act(async () => v.unmount());
    } catch {
      // already unmounted
    }
  }
  views = [];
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

/** The save left behind by "Close all": focus running, blocker on, left the app 5 minutes ago. */
async function saveKilledSession(strict: boolean) {
  const startedAt = T0 - 10 * MIN;
  await AsyncStorage.setItem(
    STORAGE_KEY,
    JSON.stringify({
      notifAsked: true,
      settings: { ...initialState.settings, strict, blocker: { enabled: true, list: [IG], disclosureAccepted: true } },
      active: {
        kind: 'focus',
        mode: 'countdown',
        startedAt,
        endsAt: startedAt + 25 * MIN,
        minutes: 25,
        runFrom: startedAt,
        baseMs: 0,
        pausedAt: null,
        pauses: 0,
        timeUp: false,
        keepGoing: false,
        long: false,
        leftAt: T0 - 5 * MIN,
      },
    }),
  );
}

async function coldStart() {
  const view = await render(
    <StoreProvider>
      <TimerProvider>
        <Shell />
      </TimerProvider>
    </StoreProvider>,
  );
  views.push(view);
  await flush();
  return view;
}

describe('reopening after "Close all" during a blocked focus session', () => {
  it('strict mode fails the session at start-up WITHOUT stopping the service before it started (no crash)', async () => {
    await saveKilledSession(true);
    await coldStart();

    // The startup check did its job: the session failed (strict, away 5 minutes)...
    expect(latest.active).toBeNull();
    // ...and the service was started first (the saved session still looked active).
    expect(fake.startBlocking).toHaveBeenCalled();
    // The bug: stopService() right after startForegroundService() = Android kills the app.
    expect(fake.crashes).toBe(0);

    // The stop still happens, once the service is up.
    await advance(3000);
    expect(fake.crashes).toBe(0);
    expect(fake.stopBlocking).toHaveBeenCalled();
    expect(fake.running).toBe(false);
  });

  it('the failed session is saved, so the next open is calm', async () => {
    await saveKilledSession(true);
    await coldStart();
    await advance(3000);
    const saved = JSON.parse((await AsyncStorage.getItem(STORAGE_KEY)) as string);
    expect(saved.active ?? null).toBeNull();
  });

  it('non-strict: the session keeps running and the service keeps guarding (no stop)', async () => {
    await saveKilledSession(false);
    await coldStart();
    await advance(3000);
    expect(latest.active?.kind).toBe('focus');
    expect(fake.running).toBe(true);
    expect(fake.stopBlocking).not.toHaveBeenCalled();
    expect(fake.crashes).toBe(0);
  });

  it('closing the app while a start is pending still stops the service, safely', async () => {
    await saveKilledSession(false);
    const view = await coldStart();
    fake.startBlocking(); // a start still on its way (onStartCommand hasn't run yet)
    views = views.filter((v) => v !== view);
    await act(async () => view.unmount());
    // Unmount calls stopBlocking() directly; the native guard turns it into a deferred stop.
    expect(fake.stopBlocking).toHaveBeenCalled();
    expect(fake.running).toBe(false);
    expect(fake.crashes).toBe(0);
    await advance(3000);
    expect(fake.crashes).toBe(0);
    expect(fake.running).toBe(false);
  });
});

describe('the blocked screen at cold start never closes the app', () => {
  it('hobodoro://blocked as the first screen: rendering and "Back to the bench" never exit', async () => {
    const exit = jest.spyOn(BackHandler, 'exitApp').mockImplementation(() => {});
    (useLocalSearchParams as jest.Mock).mockReturnValue({ app: IG, label: 'Instagram' });
    await saveKilledSession(false);
    await render(
      <StoreProvider>
        <TimerProvider>
          <BlockedScreen />
        </TimerProvider>
      </StoreProvider>,
    );
    await flush();
    fireEvent.press(screen.getByLabelText('Back to the bench'));
    expect(router.navigate).toHaveBeenCalledWith('/');
    expect(router.back).not.toHaveBeenCalled();
    expect(exit).not.toHaveBeenCalled();
  });

  it('no app code calls exitApp or finishes the activity', () => {
    const root = path.join(__dirname, '..', 'src');
    const files: string[] = [];
    const walk = (d: string) =>
      fs.readdirSync(d, { withFileTypes: true }).forEach((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : files.push(path.join(d, e.name))));
    walk(root);
    for (const f of files) expect(fs.readFileSync(f, 'utf8')).not.toMatch(/exitApp\s*\(/);
  });
});

describe('BlockerService.kt guards (source checks: Kotlin is compiled only in EAS)', () => {
  const kt = fs.readFileSync(
    path.join(__dirname, '..', 'modules/app-blocker/android/src/main/java/expo/modules/appblocker/BlockerService.kt'),
    'utf8',
  );
  it('a stop during a pending start waits for startForeground() instead of stopService()', () => {
    expect(kt).toMatch(/pendingStarts/);
    expect(kt).toMatch(/stopRequested/);
  });
  it('never stops itself while a newer start is queued (stopSelf(lastStartId), pending check)', () => {
    expect(kt).toMatch(/lastStartId = startId/);
    expect(kt).toMatch(/stopSelf\(lastStartId\)/);
    expect(kt).not.toMatch(/stopSelf\(\)/);
    const finish = kt.slice(kt.indexOf('private fun finish()'), kt.indexOf('private val tick'));
    expect(finish).toMatch(/synchronized\(lock\)[\s\S]*if \(startPending\(\)\) return[\s\S]*stopSelf\(lastStartId\)/);
  });
  it('stopService() happens inside the lock, and isRunning goes false as soon as a stop is asked', () => {
    const stop = kt.slice(kt.indexOf('fun stop(ctx: Context)'), kt.indexOf('private val handler'));
    expect(stop.indexOf('running = false')).toBeLessThan(stop.indexOf('synchronized(lock)'));
    expect(stop.indexOf('synchronized(lock)')).toBeLessThan(stop.indexOf('stopService'));
  });
  it('every exit in onStartCommand comes after startForeground()', () => {
    const osc = kt.slice(kt.indexOf('override fun onStartCommand'), kt.indexOf('override fun onDestroy'));
    const firstFg = osc.indexOf('startForeground(ONGOING_ID');
    expect(firstFg).toBeGreaterThan(0);
    expect(osc.indexOf('finish()')).toBeGreaterThan(firstFg);
    expect(osc.indexOf('return ')).toBeGreaterThan(firstFg);
  });
  it('ignores usage events from before the service started', () => {
    expect(kt).toMatch(/lastEventAt = startedAt/);
  });
  it('never treats Hobodoro, the home screen or the system UI as blocked', () => {
    expect(kt).toMatch(/protectedPackages\(this\)/);
    expect(kt).toMatch(/com\.android\.systemui/);
  });
  it('has a loop guard: too many bounces in 10 s -> notification only', () => {
    expect(kt).toMatch(/MAX_BOUNCES/);
    expect(kt).toMatch(/BOUNCE_WINDOW_MS = 10_?000L/);
  });
});
