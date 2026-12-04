// Phase 3b app blocker: useBlockerSync lifecycle (with the real timer engine), Settings card,
// disclosure, app picker, blocked screen, strict mode bounce, and the Expo Go guard.
// The native module is faked (our Android build) via the loadAppBlocker mock from jest.setup.js.

import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, render, renderHook, screen } from '@testing-library/react-native';
import { router, useLocalSearchParams } from 'expo-router';
import React from 'react';
import * as RN from 'react-native';
import { AppState, AppStateStatus, ToastAndroid } from 'react-native';

import { loadAppBlocker } from '../modules/app-blocker';
import { _resetBlockerForTests } from '../src/blocker/native';
import { OWN_PACKAGE } from '../src/blocker/rules';
import { useBlockerSync } from '../src/blocker/useBlockerSync';
import BlockedScreen from '../src/screens/BlockedScreen';
import BlockerAppsScreen from '../src/screens/BlockerAppsScreen';
import BlockerDisclosureScreen from '../src/screens/BlockerDisclosureScreen';
import SettingsScreen from '../src/screens/SettingsScreen';
import { State, StoreProvider, initialState, useStore } from '../src/state/store';
import { TimerProvider, useTimer } from '../src/state/timer';

Object.defineProperty(RN.Platform, 'OS', { value: 'android', configurable: true });

jest.mock('expo-router', () => ({
  router: { navigate: jest.fn(), push: jest.fn(), back: jest.fn(), replace: jest.fn(), canGoBack: jest.fn(() => true) },
  useLocalSearchParams: jest.fn(() => ({})),
}));
jest.mock('../src/sound/sfx', () => ({ playSfx: jest.fn(), setSfxEnabled: jest.fn() }));
jest.mock('../src/state/devFlag', () => ({ isDevBuild: () => true }));

const T0 = new Date(2026, 10, 30, 9, 0, 0).getTime();
const MIN = 60_000;
const STORAGE_KEY = 'hobodoro-state-v1';
const IG = 'com.instagram.android';
const YT = 'com.google.android.youtube';
const BLOCKER_ON = { enabled: true, list: [IG], disclosureAccepted: true };
const FOCUS = {
  kind: 'focus', mode: 'countdown', startedAt: T0, endsAt: T0 + 25 * MIN, minutes: 25, runFrom: T0,
  baseMs: 0, pausedAt: null, pauses: 0, timeUp: false, keepGoing: false, long: false,
};

const fake = {
  running: false,
  access: true,
  hasUsageAccess: jest.fn(),
  openUsageAccessSettings: jest.fn(),
  listLaunchableApps: jest.fn(),
  protectedPackages: jest.fn(),
  startBlocking: jest.fn(),
  stopBlocking: jest.fn(),
  isRunning: jest.fn(),
};

let handlers: ((s: AppStateStatus) => void)[] = [];

beforeEach(async () => {
  jest.useFakeTimers({ now: T0 });
  await AsyncStorage.clear();
  jest.clearAllMocks();
  fake.running = false;
  fake.access = true;
  fake.hasUsageAccess.mockImplementation(() => fake.access);
  fake.openUsageAccessSettings.mockImplementation(() => true);
  fake.listLaunchableApps.mockImplementation(async () => [
    { packageName: IG, label: 'Instagram' },
    { packageName: YT, label: 'YouTube' },
    { packageName: OWN_PACKAGE, label: 'Hobodoro' },
    { packageName: 'com.miui.home', label: 'Home' },
  ]);
  fake.protectedPackages.mockImplementation(() => ['com.miui.home']);
  fake.startBlocking.mockImplementation(() => {
    fake.running = true;
    return true;
  });
  fake.stopBlocking.mockImplementation(() => {
    fake.running = false;
    return true;
  });
  fake.isRunning.mockImplementation(() => fake.running);
  (loadAppBlocker as jest.Mock).mockReturnValue(fake);
  _resetBlockerForTests();
  (useLocalSearchParams as jest.Mock).mockReturnValue({});
  handlers = [];
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_t, h) => {
    handlers.push(h as (s: AppStateStatus) => void);
    return { remove: jest.fn() } as any;
  });
  jest.spyOn(ToastAndroid, 'show').mockImplementation(() => {});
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

// ---------------------------------------------------------------- useBlockerSync + real timer
const wrapper = ({ children }: { children: React.ReactNode }) => (
  <StoreProvider>
    <TimerProvider>{children}</TimerProvider>
  </StoreProvider>
);
async function setupEngine(settings: Record<string, any> = {}) {
  await save({ settings: { blocker: BLOCKER_ON, ...settings } });
  const hook = await renderHook(
    () => {
      const store = useStore();
      const timer = useTimer();
      useBlockerSync(store.state);
      return { store, timer };
    },
    { wrapper },
  );
  await flush();
  expect(hook.result.current.store.state.loaded).toBe(true);
  return hook;
}

describe('useBlockerSync: start/stop with the focus session', () => {
  it('on app start (nothing running): stops leftovers once, starts nothing', async () => {
    const h = await setupEngine();
    expect(fake.stopBlocking).toHaveBeenCalledTimes(1);
    expect(fake.startBlocking).not.toHaveBeenCalled();
    h.unmount();
  });

  it('focus start -> startBlocking(list, session end + slack, texts); 500 ms ticks never restart or stop it', async () => {
    const h = await setupEngine();
    const r = h.result;
    fake.stopBlocking.mockClear();
    await act(async () => r.current.timer.startFocus());
    await flush();
    const a = r.current.store.state.active!;
    expect(fake.startBlocking).toHaveBeenCalledTimes(1);
    const [pkgs, endsAt, texts] = fake.startBlocking.mock.calls[0];
    expect(pkgs).toEqual([IG]);
    expect(endsAt).toBe(a.endsAt + 5_000);
    expect(texts).toMatchObject({ ongoingTitle: 'The bench is guarded.' });
    await advance(30_000); // 60 ticks
    expect(fake.startBlocking).toHaveBeenCalledTimes(1);
    expect(fake.stopBlocking).not.toHaveBeenCalled();
    h.unmount();
  });

  it('pause keeps blocking (new end time), resume updates it again; never stopped', async () => {
    const h = await setupEngine({ maxPauseMin: 10 });
    const r = h.result;
    await act(async () => r.current.timer.startFocus());
    await advance(5 * MIN);
    fake.stopBlocking.mockClear();
    fake.startBlocking.mockClear();
    await act(async () => r.current.timer.pause());
    await flush();
    expect(fake.startBlocking).toHaveBeenCalledTimes(1);
    expect(fake.startBlocking.mock.calls[0][1]).toBe(T0 + 5 * MIN + 10 * MIN + 20 * MIN + 5_000);
    await advance(2_000);
    await act(async () => r.current.timer.resume());
    await flush();
    expect(fake.startBlocking).toHaveBeenCalledTimes(2);
    expect(fake.startBlocking.mock.calls[1][1]).toBe(r.current.store.state.active!.endsAt + 5_000);
    expect(fake.stopBlocking).not.toHaveBeenCalled();
    h.unmount();
  });

  it("time's up -> stop; the break never starts blocking", async () => {
    const h = await setupEngine({ focusMin: 25 });
    const r = h.result;
    await act(async () => r.current.timer.startFocus());
    await flush();
    fake.stopBlocking.mockClear();
    await advance(25 * MIN);
    expect(r.current.store.state.active?.timeUp).toBe(true);
    expect(fake.stopBlocking).toHaveBeenCalled();
    expect(fake.running).toBe(false);
    fake.startBlocking.mockClear();
    await act(async () => r.current.timer.done());
    await flush();
    await act(async () => r.current.timer.takeBreak());
    await flush();
    expect(r.current.store.state.active?.kind).toBe('break');
    await advance(MIN);
    expect(fake.startBlocking).not.toHaveBeenCalled();
    h.unmount();
  });

  it('give up -> stop', async () => {
    const h = await setupEngine();
    const r = h.result;
    await act(async () => r.current.timer.startFocus());
    await advance(3 * MIN);
    fake.stopBlocking.mockClear();
    await act(async () => r.current.timer.stop());
    await flush();
    expect(r.current.store.state.active).toBeNull();
    expect(fake.stopBlocking).toHaveBeenCalled();
    h.unmount();
  });

  it('strict mode fail (left > 10 s) -> stop', async () => {
    const h = await setupEngine({ strict: true });
    const r = h.result;
    await act(async () => r.current.timer.startFocus());
    await advance(MIN);
    fake.stopBlocking.mockClear();
    await appState('background');
    await advance(15_000);
    await appState('active');
    expect(r.current.timer.reward?.success).toBe(false);
    expect(fake.stopBlocking).toHaveBeenCalled();
    h.unmount();
  });

  it('strict mode is NOT failed by a quick bounce (blocked app -> back to Hobodoro within 2 s)', async () => {
    const h = await setupEngine({ strict: true });
    const r = h.result;
    await act(async () => r.current.timer.startFocus());
    await advance(MIN);
    fake.stopBlocking.mockClear();
    await appState('background'); // user opens Instagram
    await advance(1_500);
    await appState('active'); // blocker brings Hobodoro (the blocked screen) forward
    expect(r.current.timer.reward).toBeNull();
    expect(r.current.store.state.active).toMatchObject({ kind: 'focus', timeUp: false });
    expect(fake.stopBlocking).not.toHaveBeenCalled();
    h.unmount();
  });

  it('Android refused the start (app in background) -> retried when the app comes back', async () => {
    const h = await setupEngine();
    fake.startBlocking.mockImplementationOnce(() => false);
    await act(async () => h.result.current.timer.startFocus());
    await flush();
    expect(fake.startBlocking).toHaveBeenCalledTimes(1);
    await appState('active');
    expect(fake.startBlocking).toHaveBeenCalledTimes(2);
    expect(fake.running).toBe(true);
    h.unmount();
  });

  it('no Usage access during focus -> nothing started, one gentle note', async () => {
    fake.access = false;
    const desc = Object.getOwnPropertyDescriptor(AppState, 'currentState');
    Object.defineProperty(AppState, 'currentState', { value: 'active', configurable: true, writable: true }); // RN mock has a function here
    const h = await setupEngine();
    await act(async () => h.result.current.timer.startFocus());
    await flush();
    expect(fake.startBlocking).not.toHaveBeenCalled();
    await advance(5_000);
    expect(ToastAndroid.show).toHaveBeenCalledTimes(1);
    expect((ToastAndroid.show as jest.Mock).mock.calls[0][0]).toMatch(/Usage access/);
    h.unmount();
    if (desc) Object.defineProperty(AppState, 'currentState', desc);
  });

  it('empty block list -> service never starts', async () => {
    const h = await setupEngine({ blocker: { ...BLOCKER_ON, list: [] } });
    await act(async () => h.result.current.timer.startFocus());
    await flush();
    expect(fake.startBlocking).not.toHaveBeenCalled();
    h.unmount();
  });

  it('stops the service on unmount', async () => {
    const st: State = { ...initialState, loaded: true, active: FOCUS as any, settings: { ...initialState.settings, blocker: BLOCKER_ON } };
    const h = await renderHook(() => useBlockerSync(st));
    expect(fake.startBlocking).toHaveBeenCalledTimes(1);
    fake.stopBlocking.mockClear();
    await h.unmount(); // RNTL 14: unmount is async, effect cleanups run when it resolves
    expect(fake.stopBlocking).toHaveBeenCalled();
  });
});

// ---------------------------------------------------------------- Settings card
let latest: State;
function Probe() {
  latest = useStore().state;
  return null;
}
async function renderWith(el: React.ReactElement, saved: Record<string, any> = {}) {
  await save(saved);
  const view = await render(
    <StoreProvider>
      {el}
      <Probe />
    </StoreProvider>,
  );
  await flush();
  expect(latest.loaded).toBe(true);
  return view;
}

describe('Settings > App blocker card', () => {
  it('turning it on before the disclosure opens the disclosure, NOT Usage access', async () => {
    fake.access = false;
    const view = await renderWith(<SettingsScreen />);
    expect(screen.getByText('App blocker')).toBeTruthy();
    await fireEvent(screen.getByLabelText('Block apps while focusing'), 'valueChange', true);
    await flush();
    expect(router.push).toHaveBeenCalledWith('/blocker-setup');
    expect(fake.openUsageAccessSettings).not.toHaveBeenCalled();
    expect(latest.settings.blocker.enabled).toBe(false);
    view.unmount();
  });

  it('enabled but Usage access missing -> setup prompt; tapping it opens Usage access', async () => {
    fake.access = false;
    const view = await renderWith(<SettingsScreen />, { settings: { blocker: BLOCKER_ON } });
    expect(screen.getByText(/Usage access is off/)).toBeTruthy();
    expect(screen.getByText('1 chosen.')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Turn on Usage access'));
    expect(fake.openUsageAccessSettings).toHaveBeenCalledTimes(1);
    view.unmount();
  });

  it('with Usage access: no prompt', async () => {
    const view = await renderWith(<SettingsScreen />, { settings: { blocker: BLOCKER_ON } });
    expect(screen.queryByText(/Usage access is off/)).toBeNull();
    view.unmount();
  });

  it('locked during focus: switch disabled, toggling changes nothing', async () => {
    const view = await renderWith(<SettingsScreen />, { active: FOCUS, settings: { blocker: BLOCKER_ON } });
    expect(screen.getByText(/Blocker settings are locked/)).toBeTruthy();
    const sw = screen.getByLabelText('Block apps while focusing');
    expect(sw).toBeDisabled();
    await fireEvent(sw, 'valueChange', false);
    await flush();
    expect(latest.settings.blocker).toEqual(BLOCKER_ON);
    view.unmount();
  });
});

// ---------------------------------------------------------------- disclosure
describe('Disclosure screen', () => {
  it('shows what is read and that nothing leaves the phone; opens nothing by itself', async () => {
    fake.access = false;
    const view = await renderWith(<BlockerDisclosureScreen />);
    expect(screen.getByText(/Nothing leaves your phone/)).toBeTruthy();
    expect(screen.getByText(/only during a focus session/)).toBeTruthy();
    expect(fake.openUsageAccessSettings).not.toHaveBeenCalled();
    expect(fake.listLaunchableApps).not.toHaveBeenCalled();
    view.unmount();
  });

  it('"Not now" changes nothing', async () => {
    const view = await renderWith(<BlockerDisclosureScreen />);
    await fireEvent.press(screen.getByLabelText('Not now'));
    await flush();
    expect(latest.settings.blocker).toEqual({ enabled: false, list: [], disclosureAccepted: false });
    expect(fake.openUsageAccessSettings).not.toHaveBeenCalled();
    expect(router.back).toHaveBeenCalled();
    view.unmount();
  });

  it('only an explicit "I agree" tap accepts, then opens Usage access and the app picker', async () => {
    fake.access = false;
    const view = await renderWith(<BlockerDisclosureScreen />);
    expect(fake.openUsageAccessSettings).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByLabelText('I agree, set it up'));
    await flush();
    expect(latest.settings.blocker).toMatchObject({ disclosureAccepted: true, enabled: true });
    expect(fake.openUsageAccessSettings).toHaveBeenCalledTimes(1);
    expect(router.replace).toHaveBeenCalledWith('/blocker-apps');
    view.unmount();
  });

  it('during focus "I agree" does nothing', async () => {
    const view = await renderWith(<BlockerDisclosureScreen />, { active: FOCUS });
    await fireEvent.press(screen.getByLabelText('I agree, set it up'));
    await flush();
    expect(latest.settings.blocker.disclosureAccepted).toBe(false);
    expect(fake.openUsageAccessSettings).not.toHaveBeenCalled();
    view.unmount();
  });
});

// ---------------------------------------------------------------- app picker
describe('App picker', () => {
  it('before the disclosure: does not read the app list', async () => {
    const view = await renderWith(<BlockerAppsScreen />);
    expect(fake.listLaunchableApps).not.toHaveBeenCalled();
    expect(screen.getByText('Read how it works first')).toBeTruthy();
    view.unmount();
  });

  it('lists apps (never Hobodoro or protected ones) and saves the selection', async () => {
    const view = await renderWith(<BlockerAppsScreen />, { settings: { blocker: { enabled: true, list: [], disclosureAccepted: true } } });
    expect(screen.getByText('Instagram')).toBeTruthy();
    expect(screen.getByText('YouTube')).toBeTruthy();
    expect(screen.queryByText('Hobodoro')).toBeNull();
    expect(screen.queryByText('Home')).toBeNull();
    await fireEvent(screen.getByLabelText('Block YouTube'), 'valueChange', true);
    await flush();
    expect(latest.settings.blocker.list).toEqual([YT]);
    await fireEvent(screen.getByLabelText('Block Instagram'), 'valueChange', true);
    await fireEvent(screen.getByLabelText('Block YouTube'), 'valueChange', false);
    await flush();
    expect(latest.settings.blocker.list).toEqual([IG]);
    view.unmount();
  });

  it('uninstalled apps drop off the saved list', async () => {
    const view = await renderWith(<BlockerAppsScreen />, {
      settings: { blocker: { enabled: true, list: [IG, 'com.zhiliaoapp.musically'], disclosureAccepted: true } },
    });
    expect(latest.settings.blocker.list).toEqual([IG]);
    view.unmount();
  });

  it('locked during focus: switches disabled, nothing saved', async () => {
    const view = await renderWith(<BlockerAppsScreen />, { active: FOCUS, settings: { blocker: BLOCKER_ON } });
    expect(screen.getByText(/locked until the session ends/)).toBeTruthy();
    const sw = screen.getByLabelText('Block YouTube');
    expect(sw).toBeDisabled();
    await fireEvent(sw, 'valueChange', true);
    await flush();
    expect(latest.settings.blocker.list).toEqual([IG]);
    view.unmount();
  });
});

// ---------------------------------------------------------------- blocked screen
describe('Blocked screen', () => {
  it('shows the app label from the deep link; "Back to the bench" returns to the Bench', async () => {
    (useLocalSearchParams as jest.Mock).mockReturnValue({ app: IG, label: 'Instagram' });
    const view = await renderWith(<BlockedScreen />, { active: FOCUS });
    expect(screen.getByText("Not on Sir Reginald's watch.")).toBeTruthy();
    expect(screen.getByText(/has reviewed Instagram and found it beneath you/)).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Back to the bench'));
    expect(router.navigate).toHaveBeenCalledWith('/');
    expect(latest.active).toMatchObject({ kind: 'focus' }); // session keeps running
    view.unmount();
  });

  it('no label in the link -> package name', async () => {
    (useLocalSearchParams as jest.Mock).mockReturnValue({ app: YT });
    const view = await renderWith(<BlockedScreen />);
    expect(screen.getByText(new RegExp(`reviewed ${YT.replace(/\./g, '\\.')}`))).toBeTruthy();
    view.unmount();
  });
});

// ---------------------------------------------------------------- Expo Go guard
describe('Expo Go (module missing)', () => {
  beforeEach(() => {
    (loadAppBlocker as jest.Mock).mockReturnValue(null);
    _resetBlockerForTests();
  });

  it('Settings card shows "Available in your Hobodoro app" and no blocker controls', async () => {
    const view = await renderWith(<SettingsScreen />, { settings: { blocker: BLOCKER_ON } });
    expect(screen.getByText(/Available in your Hobodoro app/)).toBeTruthy();
    expect(screen.queryByLabelText('Block apps while focusing')).toBeNull();
    expect(screen.queryByLabelText('Choose apps to block')).toBeNull();
    view.unmount();
  });

  it('useBlockerSync during focus calls nothing native and does not listen to AppState', async () => {
    const st: State = { ...initialState, loaded: true, active: FOCUS as any, settings: { ...initialState.settings, blocker: BLOCKER_ON } };
    const h = await renderHook(() => useBlockerSync(st));
    expect(handlers).toHaveLength(0);
    for (const fn of [fake.startBlocking, fake.stopBlocking, fake.hasUsageAccess, fake.isRunning, fake.protectedPackages]) {
      expect(fn).not.toHaveBeenCalled();
    }
    h.unmount();
  });
});
