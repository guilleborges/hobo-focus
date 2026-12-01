// Spec phase-2 §0: every big moment calls playSfx() with the right event.
// We swap the sound module for a spy and check which event each action sends.

import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, render, renderHook, screen } from '@testing-library/react-native';
import React from 'react';
import { Alert, AlertButton, AppState } from 'react-native';
import QuestsScreen from '../src/screens/QuestsScreen';
import ShopScreen from '../src/screens/ShopScreen';
import StashScreen from '../src/screens/StashScreen';
import { playSfx } from '../src/sound/sfx';
import { findQuest } from '../src/data/quests';
import { rollQuests } from '../src/state/progress';
import { StoreProvider, initialState, useStore } from '../src/state/store';
import { TimerProvider, useTimer } from '../src/state/timer';

jest.mock('expo-router', () => ({ router: { navigate: jest.fn(), push: jest.fn(), back: jest.fn() } }));
jest.mock('../src/sound/sfx', () => ({ playSfx: jest.fn(), setSfxEnabled: jest.fn() }));

const sfx = playSfx as jest.Mock;
const STORAGE_KEY = 'hobodoro-state-v1';
const MIN = 60_000;
const seed = (data: object) =>
  AsyncStorage.setItem(STORAGE_KEY, JSON.stringify({ notifAsked: true, ...data, settings: { ...initialState.settings, ...((data as any).settings ?? {}) } }));
const withStore = (el: React.ReactElement) => render(<StoreProvider>{el}</StoreProvider>);
const events = () => sfx.mock.calls.map((c) => c[0]);

/** Makes Alert.alert press the button with this label right away. */
function autoPress(label: string) {
  return jest.spyOn(Alert, 'alert').mockImplementation((_t, _m, buttons?: AlertButton[]) => {
    buttons?.find((b) => b.text === label)?.onPress?.();
  });
}

async function flush() {
  for (let i = 0; i < 5; i++) await act(async () => {});
}

beforeEach(async () => {
  await AsyncStorage.clear();
  jest.restoreAllMocks();
  sfx.mockClear();
});

describe('timer sounds', () => {
  const wrapper = ({ children }: { children: React.ReactNode }) => (
    <StoreProvider>
      <TimerProvider>{children}</TimerProvider>
    </StoreProvider>
  );

  async function setup() {
    jest.spyOn(AppState, 'addEventListener').mockImplementation(() => ({ remove: jest.fn() }) as any);
    await seed({ settings: { focusMin: 25 } });
    const hook = await renderHook(() => ({ timer: useTimer(), store: useStore() }), { wrapper });
    await flush();
    expect(hook.result.current.store.state.loaded).toBe(true);
    sfx.mockClear(); // ignore anything played while loading
    return hook.result;
  }

  beforeEach(() => jest.useFakeTimers({ now: new Date(2026, 10, 30, 9, 0, 0).getTime() }));
  afterEach(() => jest.useRealTimers());

  it('starting a focus session plays session_start', async () => {
    const r = await setup();
    await act(async () => r.current.timer.startFocus());
    expect(sfx).toHaveBeenCalledWith('session_start');
  });

  it('completing a focus session plays session_complete (once)', async () => {
    const r = await setup();
    await act(async () => r.current.timer.startFocus());
    await act(async () => {
      jest.advanceTimersByTime(25 * MIN);
    });
    await flush();
    await act(async () => r.current.timer.done());
    expect(r.current.timer.reward?.success).toBe(true);
    expect(events().filter((e) => e === 'session_complete')).toHaveLength(1);
    expect(sfx).not.toHaveBeenCalledWith('session_fail');
  });

  it('giving up a focus session plays session_fail', async () => {
    const r = await setup();
    await act(async () => r.current.timer.startFocus());
    sfx.mockClear();
    await act(async () => r.current.timer.stop());
    expect(r.current.timer.reward?.success).toBe(false);
    expect(sfx).toHaveBeenCalledWith('session_fail');
    expect(sfx).not.toHaveBeenCalledWith('session_complete');
  });
});

describe('shop and stash sounds', () => {
  it('selling an item plays item_sold', async () => {
    await seed({ stash: { sock: 2 }, caps: 0 });
    await withStore(<StashScreen />);
    await fireEvent.press(await screen.findByText('Sell'));
    expect(sfx).toHaveBeenCalledWith('item_sold');
  });

  it('"Sell everything" plays item_sold', async () => {
    await seed({ stash: { sock: 2, pizza: 1 }, caps: 0 });
    await withStore(<StashScreen />);
    await fireEvent.press(await screen.findByText(/Sell everything/));
    expect(sfx).toHaveBeenCalledWith('item_sold');
  });

  it('buying decor plays item_bought', async () => {
    autoPress('Buy');
    await seed({ caps: 500 });
    await withStore(<ShopScreen />);
    await screen.findByText('Leaky Tent');
    await fireEvent.press(screen.getByText('120 🧢'));
    expect(sfx).toHaveBeenCalledWith('item_bought');
  });

  it('cancelling a decor purchase plays nothing', async () => {
    autoPress('Cancel');
    await seed({ caps: 500 });
    await withStore(<ShopScreen />);
    await screen.findByText('Leaky Tent');
    await fireEvent.press(screen.getByText('120 🧢'));
    expect(sfx).not.toHaveBeenCalledWith('item_bought');
  });

  it('opening a mystery box plays mystery_box_open', async () => {
    // Fake timers so the box's shake/pop animation can be finished and
    // never keeps running after this file ends (it crashed the full suite).
    jest.useFakeTimers();
    try {
      autoPress('Open it');
      await seed({ caps: 5000 });
      await withStore(<ShopScreen />);
      await flush();
      await fireEvent.press(screen.getByText('Lost & Found Crate'));
      expect(sfx).toHaveBeenCalledWith('mystery_box_open');
      await act(async () => {
        jest.runOnlyPendingTimers();
        jest.advanceTimersByTime(10_000);
        jest.runOnlyPendingTimers();
      });
      await screen.unmount();
    } finally {
      jest.clearAllTimers();
      jest.useRealTimers();
    }
  });
});

describe('quest sounds', () => {
  it('claiming a finished quest plays a sound', async () => {
    const big = Array.from({ length: 60 }, (_, i) => `x${i}`);
    const c = { focusMin: 9999, sessions: 999, noPause: 999, longest: 999, fails: 999, overtime: 999, tasksDone: 999, tags: big, sold: 999, spent: 9999, mystery: 999, days: big };
    const q = rollQuests({ daily: null, weekly: null }, Date.now());
    const quests = { daily: { ...q.daily!, c }, weekly: { ...q.weekly!, c } };
    await seed({ quests, caps: 0 });
    await withStore(<QuestsScreen />);
    const first = findQuest(quests.daily.ids[0])!;
    // Several quests can share a reward (depends on the day's roll): press the first matching button.
    await fireEvent.press((await screen.findAllByLabelText(`Claim ${first.reward} bottle caps`))[0]);
    // NOTE: the claim button currently plays 'button_tap', not 'quest_complete'.
    // ('quest_complete' plays from useComeBack when a quest becomes done.)
    expect(sfx).toHaveBeenCalledWith('button_tap');
  });
});
