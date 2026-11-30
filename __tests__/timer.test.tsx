// Timer engine tests. The engine lives inside React (TimerProvider), so we render it
// with the real providers and drive it with fake timers (which also move Date.now).

import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, renderHook } from '@testing-library/react-native';
import * as Notifications from 'expo-notifications';
import React from 'react';
import { AppState, AppStateStatus } from 'react-native';
import { keepGoingCaps, sessionCaps } from '../src/data/tuning';
import { StoreProvider, initialState, useStore } from '../src/state/store';
import { TimerProvider, useTimer } from '../src/state/timer';

const T0 = new Date(2026, 10, 30, 9, 0, 0).getTime();
const MIN = 60_000;
const STORAGE_KEY = 'hobodoro-state-v1';

let appStateHandler: ((s: AppStateStatus) => void) | null = null;

const wrapper = ({ children }: { children: React.ReactNode }) => (
  <StoreProvider>
    <TimerProvider>{children}</TimerProvider>
  </StoreProvider>
);

/** Renders the engine with some saved data and waits until it has loaded. */
async function setup(saved: Record<string, unknown> = {}) {
  await AsyncStorage.setItem(
    STORAGE_KEY,
    JSON.stringify({ notifAsked: true, ...saved, settings: { ...initialState.settings, ...(saved.settings as object) } }),
  );
  const hook = await renderHook(() => ({ timer: useTimer(), store: useStore() }), { wrapper });
  await flush();
  expect(hook.result.current.store.state.loaded).toBe(true);
  return hook.result;
}

/** Lets pending promises (storage, notification chain) finish. */
async function flush() {
  for (let i = 0; i < 5; i++) await act(async () => {});
}

async function advance(ms: number) {
  await act(async () => {
    jest.advanceTimersByTime(ms);
  });
  await flush();
}

async function appState(st: AppStateStatus) {
  await act(async () => appStateHandler!(st));
  await flush();
}

beforeEach(async () => {
  jest.useFakeTimers({ now: T0 });
  await AsyncStorage.clear();
  jest.clearAllMocks();
  appStateHandler = null;
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, handler) => {
    appStateHandler = handler as (s: AppStateStatus) => void;
    return { remove: jest.fn() } as any;
  });
});

afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

describe('countdown', () => {
  it('finishing a countdown gives a reward with the planned minutes', async () => {
    const r = await setup({ settings: { focusMin: 25 } });
    await act(async () => r.current.timer.startFocus());
    expect(r.current.store.state.active).toMatchObject({ kind: 'focus', mode: 'countdown', minutes: 25 });

    await advance(25 * MIN);
    expect(r.current.store.state.active?.timeUp).toBe(true);

    await act(async () => r.current.timer.done());
    const { reward } = r.current.timer;
    expect(reward).toMatchObject({ success: true, minutes: 25, caps: sessionCaps(25) });
    expect(r.current.store.state.caps).toBe(initialState.caps + 5);
    expect(r.current.store.state.sessions).toHaveLength(1);
    expect(r.current.store.state.active).toBeNull();
  });

  it('tapping Done twice rewards only once', async () => {
    const r = await setup();
    await act(async () => r.current.timer.startFocus());
    await advance(25 * MIN);
    await act(async () => {
      r.current.timer.done();
      r.current.timer.done();
    });
    expect(r.current.store.state.sessions).toHaveLength(1);
    expect(r.current.store.state.caps).toBe(initialState.caps + 5);
  });

  it('giving up gives trash and no caps', async () => {
    const r = await setup();
    await act(async () => r.current.timer.startFocus());
    await advance(3 * MIN);
    await act(async () => r.current.timer.stop());
    expect(r.current.timer.reward).toMatchObject({ success: false, caps: 0, minutes: 3 });
    expect(r.current.store.state.caps).toBe(initialState.caps);
  });
});

describe('count-up', () => {
  it('Done under 10 minutes counts as giving up', async () => {
    const r = await setup({ settings: { timerMode: 'countup' } });
    await act(async () => r.current.timer.startFocus());
    await advance(5 * MIN);
    await act(async () => r.current.timer.done());
    expect(r.current.timer.reward).toMatchObject({ success: false, caps: 0, minutes: 5 });
    expect(r.current.timer.reward?.reason).toMatch(/Under 10 minutes/);
  });

  it('Done over 10 minutes is a success paid by actual minutes', async () => {
    const r = await setup({ settings: { timerMode: 'countup' } });
    await act(async () => r.current.timer.startFocus());
    await advance(12 * MIN);
    await act(async () => r.current.timer.done());
    expect(r.current.timer.reward).toMatchObject({ success: true, minutes: 12, caps: sessionCaps(12) });
  });

  it('auto-finishes as success at 180 minutes', async () => {
    const r = await setup({ settings: { timerMode: 'countup' } });
    await act(async () => r.current.timer.startFocus());
    await advance(180 * MIN + 1000);
    expect(r.current.timer.reward).toMatchObject({ success: true, minutes: 180, caps: sessionCaps(180) });
  });

  it('does not schedule an end notification', async () => {
    // ongoingNotif off: this test is about the time's-up notification only (Phase 3a adds the ongoing one)
    const r = await setup({ settings: { timerMode: 'countup', ongoingNotif: false } });
    await act(async () => r.current.timer.startFocus());
    expect(Notifications.scheduleNotificationAsync).not.toHaveBeenCalled();
  });
});

describe('keep going', () => {
  it('pays planned + overtime minutes with keepGoingCaps', async () => {
    const r = await setup();
    await act(async () => r.current.timer.startFocus());
    await advance(25 * MIN);
    await act(async () => r.current.timer.keepGoing());
    expect(r.current.store.state.active).toMatchObject({ keepGoing: true, mode: 'countup' });
    await advance(20 * MIN);
    expect(Math.floor(r.current.timer.elapsedMs / MIN)).toBe(45);
    await act(async () => r.current.timer.done());
    expect(r.current.timer.reward).toMatchObject({ success: true, minutes: 45, caps: keepGoingCaps(25, 20) });
    expect(r.current.store.state.sessions).toHaveLength(1);
  });

  it('giving up during overtime is still a success', async () => {
    const r = await setup();
    await act(async () => r.current.timer.startFocus());
    await advance(25 * MIN);
    await act(async () => r.current.timer.keepGoing());
    await advance(8 * MIN);
    await act(async () => r.current.timer.stop());
    expect(r.current.timer.reward).toMatchObject({ success: true, minutes: 33, caps: keepGoingCaps(25, 8) });
  });
});

describe('pause', () => {
  it('a pause longer than the max fails the session', async () => {
    const r = await setup({ settings: { maxPauseMin: 5 } });
    await act(async () => r.current.timer.startFocus());
    await advance(MIN);
    await act(async () => r.current.timer.pause());
    expect(r.current.timer.pauseLeftMs).toBe(5 * MIN);
    await advance(5 * MIN + 1000);
    expect(r.current.timer.reward?.success).toBe(false);
    expect(r.current.timer.reward?.reason).toMatch(/punctual gentleman/);
  });

  it('a short pause freezes the countdown and resume continues it', async () => {
    const r = await setup();
    await act(async () => r.current.timer.startFocus());
    await advance(MIN);
    await act(async () => r.current.timer.pause());
    const frozen = r.current.timer.remainingMs;
    await advance(2 * MIN);
    expect(r.current.timer.remainingMs).toBe(frozen);
    await act(async () => r.current.timer.resume());
    expect(r.current.timer.remainingMs).toBe(frozen);
    expect(r.current.timer.reward).toBeNull();
  });

  it('only 2 pauses per focus session', async () => {
    const r = await setup();
    await act(async () => r.current.timer.startFocus());
    for (let i = 0; i < 2; i++) {
      await act(async () => r.current.timer.pause());
      await act(async () => r.current.timer.resume());
    }
    expect(r.current.timer.canPause).toBe(false);
    await act(async () => r.current.timer.pause());
    expect(r.current.store.state.active?.pausedAt).toBeNull();
  });
});

describe('long breaks', () => {
  it('every Nth successful session earns a long break', async () => {
    const r = await setup({ settings: { focusMin: 10, breakMin: 5, longBreakMin: 15, sessionsBeforeLongBreak: 2 } });
    for (let i = 1; i <= 2; i++) {
      await act(async () => r.current.timer.startFocus());
      await advance(10 * MIN);
      await act(async () => r.current.timer.done());
      expect(r.current.store.state.cycle).toBe(i);
      if (i === 1) {
        expect(r.current.timer.nextBreakLong).toBe(false);
        expect(r.current.timer.nextBreakMin).toBe(5);
      }
    }
    expect(r.current.timer.nextBreakLong).toBe(true);
    expect(r.current.timer.nextBreakMin).toBe(15);
    await act(async () => r.current.timer.takeBreak());
    expect(r.current.store.state.active).toMatchObject({ kind: 'break', long: true, minutes: 15 });
  });

  it('a failed session resets the cycle', async () => {
    const r = await setup({ cycle: 3 });
    await act(async () => r.current.timer.startFocus());
    await act(async () => r.current.timer.stop());
    expect(r.current.store.state.cycle).toBe(0);
  });
});

describe('strict mode', () => {
  it('leaving the app for more than 10 s fails the session', async () => {
    const r = await setup({ settings: { strict: true } });
    await act(async () => r.current.timer.startFocus());
    await advance(MIN);
    await appState('background');
    await advance(15_000);
    await appState('active');
    expect(r.current.timer.reward?.success).toBe(false);
    expect(r.current.timer.reward?.reason).toMatch(/more punctual gentleman/);
  });

  it('coming back within 10 s is fine', async () => {
    const r = await setup({ settings: { strict: true } });
    await act(async () => r.current.timer.startFocus());
    await advance(MIN);
    await appState('background');
    await advance(5_000);
    await appState('active');
    expect(r.current.timer.reward).toBeNull();
    expect(r.current.store.state.active).not.toBeNull();
  });

  it('leaving while paused does not fail', async () => {
    const r = await setup({ settings: { strict: true } });
    await act(async () => r.current.timer.startFocus());
    await act(async () => r.current.timer.pause());
    await appState('background');
    await advance(60_000);
    await appState('active');
    expect(r.current.timer.reward).toBeNull();
  });

  it('strict off: leaving is allowed', async () => {
    const r = await setup({ settings: { strict: false } });
    await act(async () => r.current.timer.startFocus());
    await appState('background');
    await advance(5 * MIN);
    await appState('active');
    expect(r.current.timer.reward).toBeNull();
  });
});

describe('reopening the app', () => {
  const pausedFocus = (pausedAt: number) => ({
    kind: 'focus', mode: 'countdown', startedAt: T0 - 10 * MIN, endsAt: T0 + 15 * MIN, minutes: 25,
    runFrom: T0 - 10 * MIN, baseMs: 0, pausedAt, pauses: 1, timeUp: false, keepGoing: false, long: false,
  });

  it('paused session whose pause ran out while closed fails', async () => {
    const r = await setup({ active: pausedFocus(T0 - 6 * MIN), settings: { maxPauseMin: 5 } });
    expect(r.current.timer.reward?.success).toBe(false);
    expect(r.current.store.state.active).toBeNull();
  });

  it('paused session still within the pause stays paused', async () => {
    const r = await setup({ active: pausedFocus(T0 - 2 * MIN), settings: { maxPauseMin: 5 } });
    expect(r.current.timer.reward).toBeNull();
    expect(r.current.store.state.active?.pausedAt).toBe(T0 - 2 * MIN);
  });

  it('Phase 1 running timer with strict off keeps counting down', async () => {
    const r = await setup({
      active: { kind: 'focus', startedAt: T0 - 5 * MIN, endsAt: T0 + 20 * MIN, minutes: 25 },
      settings: { strict: false },
    });
    expect(r.current.store.state.active?.mode).toBe('countdown');
    expect(r.current.timer.remainingMs).toBe(20 * MIN);
  });
});

describe('notifications', () => {
  it('schedules one at the end time on start and cancels it on stop', async () => {
    const r = await setup({ settings: { focusMin: 25, ongoingNotif: false } }); // time's-up notification only
    await act(async () => r.current.timer.startFocus());
    await flush();
    expect(Notifications.scheduleNotificationAsync).toHaveBeenCalledTimes(1);
    const arg = (Notifications.scheduleNotificationAsync as jest.Mock).mock.calls[0][0];
    expect(arg.trigger.date).toBe(T0 + 25 * MIN);
    expect(r.current.store.state.notif?.id).toBe('notif-id');

    await act(async () => r.current.timer.stop());
    await flush();
    expect(Notifications.cancelScheduledNotificationAsync).toHaveBeenCalledWith('notif-id');
    expect(r.current.store.state.notif).toBeNull();
  });

  it('pause cancels, resume reschedules for the new end time', async () => {
    const r = await setup({ settings: { ongoingNotif: false } }); // time's-up notification only
    await act(async () => r.current.timer.startFocus());
    await flush();
    await advance(MIN);
    await act(async () => r.current.timer.pause());
    await flush();
    expect(Notifications.cancelScheduledNotificationAsync).toHaveBeenCalledTimes(1);
    await advance(2 * MIN);
    await act(async () => r.current.timer.resume());
    await flush();
    const calls = (Notifications.scheduleNotificationAsync as jest.Mock).mock.calls;
    expect(calls).toHaveLength(2);
    expect(calls[1][0].trigger.date).toBe(T0 + 27 * MIN);
  });

  it('nothing is scheduled when notifications are off', async () => {
    const r = await setup({ settings: { notifications: false } });
    await act(async () => r.current.timer.startFocus());
    await flush();
    expect(Notifications.scheduleNotificationAsync).not.toHaveBeenCalled();
  });

  it('cleans up leftover notifications on startup when nothing is running', async () => {
    await setup();
    expect(Notifications.cancelAllScheduledNotificationsAsync).toHaveBeenCalled();
  });
});
