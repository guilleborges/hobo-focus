// Regression tests for bugs found in code review (Phase 2).
// Each test failed before its fix and must keep passing.

import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, render, renderHook, screen } from '@testing-library/react-native';
import * as Notifications from 'expo-notifications';
import React from 'react';
import { Alert, AppState, AppStateStatus } from 'react-native';
import RewardModal from '../src/components/RewardModal';
import { SEASONAL_DECOR } from '../src/data/seasonal';
import { daysLeftInSeason } from '../src/state/decor';
import { StoreProvider, initialState, migrate, reducer, useStore } from '../src/state/store';
import { TimerProvider, useTimer } from '../src/state/timer';

jest.mock('expo-router', () => ({ router: { navigate: jest.fn(), push: jest.fn(), back: jest.fn() } }));
jest.mock('../src/sound/sfx', () => ({ playSfx: jest.fn(), setSfxEnabled: jest.fn() }));
// Lets bug 8 force the "already owned decor" race
const mockRoll = jest.fn();
jest.mock('../src/data/mystery', () => {
  const real = jest.requireActual('../src/data/mystery');
  return { ...real, rollMystery: (...args: unknown[]) => mockRoll(...args) ?? real.rollMystery(...args) };
});

const T0 = new Date(2026, 10, 30, 9, 0, 0).getTime();
const MIN = 60_000;
const KEY = 'hobodoro-state-v1';

let appStateHandler: ((s: AppStateStatus) => void) | null = null;

const wrapper = ({ children }: { children: React.ReactNode }) => (
  <StoreProvider>
    <TimerProvider>{children}</TimerProvider>
  </StoreProvider>
);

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
async function mountEngine() {
  const hook = await renderHook(() => ({ timer: useTimer(), store: useStore() }), { wrapper });
  await flush();
  return hook;
}
async function seed(saved: Record<string, unknown>) {
  await AsyncStorage.setItem(
    KEY,
    JSON.stringify({ notifAsked: true, ...saved, settings: { ...initialState.settings, ...(saved.settings as object) } }),
  );
}

beforeEach(async () => {
  jest.useFakeTimers({ now: T0 });
  await AsyncStorage.clear();
  jest.clearAllMocks();
  mockRoll.mockReset();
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

// ---------------------------------------------------------------------------
describe('Bug 1: a failed storage read never overwrites the real save', () => {
  it('read fails twice: defaults in memory, nothing is ever saved', async () => {
    await seed({ caps: 999 });
    // (AsyncStorage is already a jest mock: use "Once" so other tests keep the real fake storage)
    const getItem = AsyncStorage.getItem as jest.Mock;
    getItem.mockRejectedValueOnce(new Error('disk busy')).mockRejectedValueOnce(new Error('disk busy'));
    const setItem = AsyncStorage.setItem as jest.Mock;
    getItem.mockClear();
    setItem.mockClear();
    const { result } = await mountEngine();
    expect(getItem).toHaveBeenCalledTimes(2); // retried once
    expect(result.current.store.state.loaded).toBe(true);
    await act(async () => result.current.store.dispatch({ type: 'RENAME', name: 'Bob' }));
    await advance(2000);
    expect(setItem.mock.calls.filter(([k]) => k === KEY)).toHaveLength(0);
    expect(JSON.parse((await AsyncStorage.getItem(KEY))!).caps).toBe(999);
  });

  it('read fails once, then works: the real save is loaded', async () => {
    await seed({ caps: 999 });
    (AsyncStorage.getItem as jest.Mock).mockRejectedValueOnce(new Error('disk busy'));
    const { result } = await mountEngine();
    expect(result.current.store.state.caps).toBe(999);
  });
});

// ---------------------------------------------------------------------------
describe('Bug 2: strict mode, app killed near the end of a countdown', () => {
  it('left within 10 s of the end, killed, reopened later: time is up (collect), not failed', async () => {
    await seed({ settings: { strict: true, focusMin: 25 } });
    const first = await mountEngine();
    await act(async () => first.result.current.timer.startFocus());
    await advance(25 * MIN - 3000);
    await appState('background');
    await advance(1000); // autosave
    await first.unmount(); // Android kills the app
    await advance(10 * MIN);

    const second = await mountEngine(); // user taps "come collect it"
    expect(second.result.current.store.state.sessions).toHaveLength(0);
    expect(second.result.current.store.state.active?.timeUp).toBe(true);
    expect(second.result.current.timer.reward).toBeNull();
  });

  it('left long before the end, killed: still fails (strict)', async () => {
    await seed({ settings: { strict: true, focusMin: 25 } });
    const first = await mountEngine();
    await act(async () => first.result.current.timer.startFocus());
    await advance(5 * MIN);
    await appState('background');
    await advance(1000);
    await first.unmount();
    await advance(30 * MIN);
    const second = await mountEngine();
    expect(second.result.current.timer.reward).toMatchObject({ success: false, minutes: 5 });
  });
});

// ---------------------------------------------------------------------------
describe('Bug 3: killed during "Keep going" overtime', () => {
  it('closed hours are not paid as overtime', async () => {
    await seed({ settings: { strict: true, focusMin: 25 } });
    const first = await mountEngine();
    await act(async () => first.result.current.timer.startFocus());
    await advance(25 * MIN);
    await act(async () => first.result.current.timer.keepGoing());
    await advance(5 * MIN);
    await appState('background');
    await advance(1000);
    await first.unmount();
    await advance(60 * MIN);
    const second = await mountEngine();
    expect(second.result.current.timer.reward).toMatchObject({ success: true, minutes: 30 });
  });
});

// ---------------------------------------------------------------------------
describe('Bug 4: "come back" reminder scheduled after the user already returned', () => {
  it('is cancelled, and the next absence still gets a reminder', async () => {
    await seed({ settings: { strict: true } });
    const { result } = await mountEngine();
    await act(async () => result.current.timer.startFocus());
    await advance(1000);
    const schedule = Notifications.scheduleNotificationAsync as jest.Mock;
    let resolveLate: (id: string) => void = () => {};
    schedule.mockImplementationOnce(() => new Promise<string>((res) => (resolveLate = res)));
    const before = schedule.mock.calls.length;

    await act(async () => appStateHandler!('background'));
    await act(async () => appStateHandler!('active')); // back before scheduling finished
    await act(async () => resolveLate('late-id'));
    await flush();
    expect(Notifications.cancelScheduledNotificationAsync).toHaveBeenCalledWith('late-id');

    await appState('background');
    expect(schedule.mock.calls.length).toBe(before + 2); // second reminder not blocked
    await appState('active');
  });
});

// ---------------------------------------------------------------------------
describe('Bug 5: reward quote stays the same on re-render', () => {
  it('quote is picked once and kept on the reward', async () => {
    await seed({});
    const ui = await renderHook(() => ({ timer: useTimer(), store: useStore() }), {
      wrapper: ({ children }: { children: React.ReactNode }) => wrapper({ children: <>{children}<RewardModal /></> }),
    });
    await flush();
    const r = ui.result;
    await act(async () => r.current.timer.startFocus());
    await advance(2 * MIN);
    await act(async () => r.current.timer.stop());
    const quote = r.current.timer.reward?.quote;
    expect(typeof quote).toBe('string');
    const shown = () => screen.getByText(/^Sir Reginald: /).props.children.join('');
    const first = shown();
    expect(first).toContain(quote);
    const rand = jest.spyOn(Math, 'random');
    for (const v of [0, 0.5, 0.99]) {
      rand.mockReturnValue(v);
      await act(async () => r.current.store.dispatch({ type: 'SETTINGS', settings: { focusMin: 20 + v } }));
      expect(shown()).toBe(first);
    }
  });
});

// ---------------------------------------------------------------------------
describe('Bug 6: broken session entries in a save', () => {
  it('migrate drops null / garbage sessions instead of crashing', () => {
    const good = { id: '1', startedAt: T0, minutes: 25, success: true, itemId: 'sock' };
    const s = migrate({ sessions: [null, 7, 'x', { startedAt: 'nope' }, good] });
    expect(s.sessions).toEqual([good]);
  });
});

// ---------------------------------------------------------------------------
describe('Bug 7: seasonal item available all year', () => {
  it('daysLeftInSeason finishes', () => {
    const allYear = { ...SEASONAL_DECOR[0], months: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12] };
    const days = daysLeftInSeason(allYear, T0);
    expect(days).toBeGreaterThan(0);
    expect(days).toBeLessThanOrEqual(366);
  });
});

// ---------------------------------------------------------------------------
describe('Bug 8: mystery box reveal only when the purchase happened', () => {
  it('owned decor in the reducer: no charge', () => {
    const s = { ...migrate({}), caps: 300, owned: ['bench', 'radio'] };
    const next = reducer(s, { type: 'OPEN_MYSTERY', boxId: 'hamper', result: { kind: 'decor', decorId: 'radio' }, at: T0 });
    expect(next.caps).toBe(300);
  });

  async function openHamper(owned: string[]) {
    const ShopScreen = require('../src/screens/ShopScreen').default;
    await AsyncStorage.setItem(KEY, JSON.stringify({ caps: 500, owned }));
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    let caps = -1;
    const Probe = () => {
      caps = useStore().state.caps;
      return null;
    };
    await render(
      <StoreProvider>
        <ShopScreen />
        <Probe />
      </StoreProvider>,
    );
    await fireEvent.press(await screen.findByText('Fancy Hamper'));
    const buttons = alert.mock.calls[0][2] as { text: string; onPress?: () => void }[];
    await act(async () => buttons.find((b) => b.text === 'Open it')!.onPress!());
    return () => caps;
  }

  it('refused purchase (rolled decor already owned): no charge, no reveal', async () => {
    mockRoll.mockReturnValue({ kind: 'decor', decorId: 'radio' }); // stale owned list (race)
    const caps = await openHamper(['bench', 'radio']);
    expect(caps()).toBe(500);
    expect(screen.queryByText('Opening...')).toBeNull();
  });

  it('a real purchase still shows the reveal', async () => {
    mockRoll.mockReturnValue({ kind: 'decor', decorId: 'radio' });
    const caps = await openHamper(['bench']);
    expect(caps()).toBe(390);
    expect(screen.getByText('Opening...')).toBeTruthy();
    await advance(3000); // let the shake animation finish inside the test
    expect(screen.getByText('Splendid')).toBeTruthy();
  });
});

// ---------------------------------------------------------------------------
describe('B1: auto-started focus must never trap the user away from the Bench', () => {
  it('auto-start after a break sends the user to the Bench', async () => {
    const { router } = jest.requireMock('expo-router');
    await seed({ settings: { autoStartFocus: true, breakMin: 5 } });
    const hook = await mountEngine();
    await act(async () => hook.result.current.timer.startBreak());
    expect(router.navigate).not.toHaveBeenCalled();
    await advance(5 * MIN + 1000);
    expect(hook.result.current.store.state.active?.kind).toBe('focus');
    expect(router.navigate).toHaveBeenCalledWith('/');
  });

  it('tab lock blocks other tabs while focusing but always allows the Bench', () => {
    const { blocksTab } = require('../src/state/focusLock');
    expect(blocksTab('index', true)).toBe(false);
    expect(blocksTab('tasks', true)).toBe(true);
    expect(blocksTab('log', true)).toBe(true);
    expect(blocksTab('tasks', false)).toBe(false);
  });

  it('seasonal blurbs never mention a month the item is not sold in', () => {
    const snowman = SEASONAL_DECOR.find((d) => d.id === 's_snowman')!;
    expect(snowman.blurb).not.toMatch(/march/i);
  });
});
