// Phase 3b home screen widget with React: the widget layout, the "Start focus" deep link on the Bench
// (WidgetStartLink), and useWidgetSync (widget redraw requests follow real session changes, not ticks).

import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, render, renderHook } from '@testing-library/react-native';
import React from 'react';
import { AppState, AppStateStatus } from 'react-native';
import { State, StoreProvider, initialState, useStore } from '../src/state/store';
import { TimerProvider, useTimer } from '../src/state/timer';
import { HoboWidget } from '../src/widget/HoboWidget';
import { OPEN_BENCH_URI, START_FOCUS_URI, widgetModel } from '../src/widget/model';
import { updateWidgets } from '../src/widget/native';
import { useWidgetSync } from '../src/widget/useWidgetSync';
import WidgetStartLink from '../src/widget/WidgetStartLink';

let mockParams: { start?: string | string[] } = {};
const mockSetParams = jest.fn();
jest.mock('expo-router', () => ({
  router: { navigate: jest.fn(), push: jest.fn(), back: jest.fn(), setParams: (...a: unknown[]) => mockSetParams(...a) },
  useLocalSearchParams: () => mockParams,
}));
jest.mock('../src/sound/sfx', () => ({ playSfx: jest.fn(), setSfxEnabled: jest.fn() }));
jest.mock('../src/widget/native', () => ({ updateWidgets: jest.fn(), widgetsAvailable: () => false, registerWidgetHandler: jest.fn() }));

const T0 = new Date(2026, 10, 30, 14, 10, 0).getTime();
const MIN = 60_000;
const STORAGE_KEY = 'hobodoro-state-v1';
const updates = updateWidgets as jest.Mock;

async function seed(saved: Record<string, any> = {}) {
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify({ notifAsked: true, firstOpenedAt: T0, ...saved }));
}
async function flush() {
  for (let i = 0; i < 6; i++) await act(async () => {});
}
async function advance(ms: number) {
  await act(async () => {
    jest.advanceTimersByTime(ms);
  });
  await flush();
}

beforeEach(async () => {
  jest.useFakeTimers({ now: T0 });
  await AsyncStorage.clear();
  jest.clearAllMocks();
  mockParams = {};
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_t, _h: (s: AppStateStatus) => void) => ({ remove: jest.fn() }) as any);
  Object.defineProperty(AppState, 'currentState', { value: 'active', configurable: true });
});
afterEach(() => {
  jest.clearAllTimers();
  jest.useRealTimers();
  jest.restoreAllMocks();
});

// ---------------------------------------------------------------- widget layout
describe('HoboWidget layout', () => {
  type El = React.ReactElement<any>;
  const kids = (el: El): El[] => React.Children.toArray(el.props.children).filter(React.isValidElement) as El[];
  const all = (el: El): El[] => [el, ...kids(el).flatMap(all)];
  const draw = (s: State) => HoboWidget({ model: widgetModel(s, T0), width: 320, height: 160 }) as El;

  it('idle: card opens the Bench, button starts focus, art + title present', () => {
    const tree = all(draw({ ...initialState, loaded: true }));
    expect(tree[0].props.clickActionData).toEqual({ uri: OPEN_BENCH_URI });
    const uris = tree.map((e) => e.props.clickActionData?.uri).filter(Boolean);
    expect(uris).toContain(START_FOCUS_URI);
    const texts = tree.map((e) => e.props.text).filter(Boolean);
    expect(texts).toEqual(['Sir Reginald is free for a meeting.', 'Start focus']);
    const art = tree.find((e) => typeof e.props.svg === 'string');
    expect(art?.props.svg).toMatch(/^<svg/);
    expect(art?.props.style.width).toBeGreaterThan(0);
  });

  it('focusing: no button, only the card link', () => {
    const s = { ...initialState, loaded: true, active: { kind: 'focus', mode: 'countdown', startedAt: T0, endsAt: T0 + 25 * MIN, minutes: 25, runFrom: T0, baseMs: 0, pausedAt: null, pauses: 0, timeUp: false, keepGoing: false, long: false } } as State;
    const tree = all(draw(s));
    expect(tree.map((e) => e.props.clickActionData?.uri).filter(Boolean)).toEqual([OPEN_BENCH_URI]);
    expect(tree.map((e) => e.props.text).filter(Boolean)).toHaveLength(1);
  });
});

// ---------------------------------------------------------------- "Start focus" deep link
describe('WidgetStartLink (hobodoro://?start=focus)', () => {
  let store: { state: State } | null = null;
  function Probe() {
    store = useStore();
    useTimer();
    return null;
  }
  const ui = () => (
    <StoreProvider>
      <TimerProvider>
        <Probe />
        <WidgetStartLink />
      </TimerProvider>
    </StoreProvider>
  );

  it('waits for the save to load, then starts a focus and clears the link', async () => {
    await seed();
    mockParams = { start: 'focus' };
    await render(ui());
    await flush();
    expect(store!.state.loaded).toBe(true);
    expect(store!.state.active?.kind).toBe('focus');
    expect(mockSetParams).toHaveBeenCalledWith({ start: undefined });
  });

  it('no link -> nothing starts', async () => {
    await seed();
    await render(ui());
    await flush();
    expect(store!.state.active).toBeNull();
    expect(mockSetParams).not.toHaveBeenCalled();
  });

  it('session already running -> just opens the Bench (session untouched), link still cleared', async () => {
    const running = { kind: 'focus', startedAt: T0 - 5 * MIN, endsAt: T0 + 20 * MIN, minutes: 25, runFrom: T0 - 5 * MIN, leftAt: T0 - 1000 }; // just left via home screen
    await seed({ active: running });
    mockParams = { start: 'focus' };
    await render(ui());
    await flush();
    expect(store!.state.active?.startedAt).toBe(T0 - 5 * MIN);
    expect(mockSetParams).toHaveBeenCalledWith({ start: undefined });
  });

  it('pop-up open (achievement waiting) -> no start', async () => {
    await seed({ achievementInbox: ['first-nap'] });
    mockParams = { start: 'focus' };
    await render(ui());
    await flush();
    expect(store!.state.active).toBeNull();
    expect(mockSetParams).toHaveBeenCalledWith({ start: undefined });
  });

  it('after the link is cleared, a second widget tap works again', async () => {
    // First tap lands during a break (not allowed); the break ends; the user taps again.
    await seed({ active: { kind: 'break', startedAt: T0 - 4 * MIN, endsAt: T0 + MIN, minutes: 5, runFrom: T0 - 4 * MIN } });
    mockParams = { start: 'focus' };
    const r = await render(ui());
    await flush();
    expect(store!.state.active?.kind).toBe('break');
    expect(mockSetParams).toHaveBeenCalledTimes(1);

    mockParams = {}; // what router.setParams({ start: undefined }) does on a phone
    await r.rerender(ui());
    await advance(2 * MIN);
    expect(store!.state.active).toBeNull();

    mockParams = { start: 'focus' };
    await r.rerender(ui());
    await flush();
    expect(store!.state.active?.kind).toBe('focus');
    expect(mockSetParams).toHaveBeenCalledTimes(2);
  });
});

// ---------------------------------------------------------------- useWidgetSync
describe('useWidgetSync', () => {
  const wrapper = ({ children }: { children: React.ReactNode }) => (
    <StoreProvider>
      <TimerProvider>{children}</TimerProvider>
    </StoreProvider>
  );
  async function setup() {
    await seed({ settings: { ...initialState.settings, focusMin: 25, breakMin: 5 }, ownedBuddies: ['reginald', 'tony'] });
    const hook = await renderHook(
      () => {
        const store = useStore();
        const timer = useTimer();
        useWidgetSync(store.state);
        return { store, timer };
      },
      { wrapper },
    );
    await flush();
    return hook.result;
  }
  const lastActive = () => updates.mock.calls.at(-1)?.[0].active;

  it('nothing before the save loads; one update once loaded', async () => {
    await setup();
    expect(updates).toHaveBeenCalledTimes(1);
    expect(lastActive()).toBeNull();
  });

  it('start / pause / resume / give up each request an update; 500 ms ticks do not', async () => {
    const r = await setup();
    updates.mockClear();
    await act(async () => r.current.timer.startFocus());
    await flush();
    expect(updates).toHaveBeenCalledTimes(1);
    expect(lastActive()?.kind).toBe('focus');

    await advance(5000); // ~10 timer ticks
    expect(updates).toHaveBeenCalledTimes(1);

    await act(async () => r.current.timer.pause());
    await flush();
    expect(updates).toHaveBeenCalledTimes(2);
    expect(lastActive()?.pausedAt).not.toBeNull();

    await advance(3000);
    expect(updates).toHaveBeenCalledTimes(2);

    await act(async () => r.current.timer.resume());
    await flush();
    expect(updates).toHaveBeenCalledTimes(3);

    await act(async () => r.current.timer.stop());
    await flush();
    expect(updates).toHaveBeenCalledTimes(4);
    expect(lastActive()).toBeNull();
  });

  it('countdown reaching zero (time up) requests an update', async () => {
    const r = await setup();
    await act(async () => r.current.timer.startFocus());
    await flush();
    updates.mockClear();
    await advance(25 * MIN + 1000);
    expect(updates.mock.calls.some((c) => c[0].active?.timeUp === true || c[0].active === null)).toBe(true);
    expect(updates.mock.calls.length).toBeLessThan(5); // not one per tick over 25 minutes
  });

  it('buddy change and rename request an update', async () => {
    const r = await setup();
    updates.mockClear();
    await act(async () => r.current.store.dispatch({ type: 'SET_BUDDY', id: 'tony' }));
    await flush();
    expect(updates).toHaveBeenCalledTimes(1);
    expect(updates.mock.calls[0][0].activeBuddy).toBe('tony');
    await act(async () => r.current.store.dispatch({ type: 'RENAME', name: 'Lord Bob' }));
    await flush();
    expect(updates).toHaveBeenCalledTimes(2);
    expect(updates.mock.calls[1][0].hoboName).toBe('Lord Bob');
  });
});
