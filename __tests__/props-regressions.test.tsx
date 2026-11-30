// Regression tests for Phase 2.6 (interactive props) code-review findings.
// Each test failed before its fix and must keep passing.

import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, render, renderHook, screen } from '@testing-library/react-native';
import React from 'react';
import { Alert, AppState } from 'react-native';
import { PROPS, findProp } from '../src/data/props';
import { decide } from '../src/props/engine';
import { HoboBehaviorInput, useHoboBehavior } from '../src/props/useHoboBehavior';
import ShopScreen from '../src/screens/ShopScreen';
import { playSfx } from '../src/sound/sfx';
import { globalPopups } from '../src/state/popups';
import { StoreProvider, initialState, migrate, reducer, useStore } from '../src/state/store';

jest.mock('expo-router', () => ({ router: { navigate: jest.fn(), push: jest.fn(), back: jest.fn() } }));
jest.mock('../src/sound/sfx', () => ({ playSfx: jest.fn(), setSfxEnabled: jest.fn() }));
// The hook only needs the reward pop-up state from the timer
jest.mock('../src/state/timer', () => ({ useReward: () => ({ reward: null }) }));
// Lets item 5 pretend to be a release build
let mockDev = true;
jest.mock('../src/state/devFlag', () => ({ isDevBuild: () => mockDev }));

const T0 = new Date(2026, 10, 30, 9, 0, 0).getTime();
const MIN = 60_000;
const KEY = 'hobodoro-state-v1';
const newsSfxCalls = () => (playSfx as jest.Mock).mock.calls.filter((c) => c[0] === 'prop:paper_rustle').length;

async function flush() {
  for (let i = 0; i < 5; i++) await act(async () => {});
}
async function advance(ms: number) {
  await act(async () => {
    jest.advanceTimersByTime(ms);
  });
  await flush();
}

const baseInput = (over: Partial<HoboBehaviorInput> = {}): HoboBehaviorInput => ({
  placed: [findProp('financial_pages')!],
  buddyId: 'reginald',
  focusing: false,
  sleeping: false,
  onBreak: false,
  screenFocused: true,
  onHoboFallback: () => {},
  ...over,
});

afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
  mockDev = true;
});

// ---------------------------------------------------------------------------
describe('hook: idle timer', () => {
  beforeEach(() => {
    jest.useFakeTimers({ now: T0 });
    jest.clearAllMocks();
    jest.spyOn(Math, 'random').mockReturnValue(0); // 20 s idle delay, first line
    Object.defineProperty(AppState, 'currentState', { value: 'active', configurable: true });
  });

  it('item 1: keeps checking after an idle check finds nothing (all on cooldown)', async () => {
    await renderHook((p: HoboBehaviorInput) => useHoboBehavior(p), { initialProps: baseInput() });
    await flush();
    await advance(20_000); // first idle move plays
    expect(newsSfxCalls()).toBe(1);
    // The next checks land inside the 3-minute cooldown. After it ends, idle moves must come back.
    for (let i = 0; i < 30; i++) await advance(20_000);
    expect(newsSfxCalls()).toBeGreaterThanOrEqual(2);
  });

  it('item 3: nothing plays while a global pop-up is open, and it resumes after', async () => {
    const hook = await renderHook((p: HoboBehaviorInput) => useHoboBehavior(p), {
      initialProps: baseInput({ modalOpen: true }),
    });
    await flush();
    await advance(2 * MIN);
    expect(newsSfxCalls()).toBe(0);
    await hook.rerender(baseInput({ modalOpen: false }));
    await flush();
    await advance(20_000);
    expect(newsSfxCalls()).toBe(1);
  });
});

describe('item 3: one signal for "a global pop-up is open"', () => {
  it('achievement inbox or the weekly letter count; nothing pops up during focus', () => {
    const calm = { ...initialState, loaded: true };
    expect(globalPopups(calm, false).modalOpen).toBe(false);
    expect(globalPopups(calm, true).modalOpen).toBe(true); // reward pop-up
    const ach = { ...calm, achievementInbox: ['x'] };
    expect(globalPopups(ach, false)).toMatchObject({ showAchievements: true, modalOpen: true });
    const letter = { id: 'w1' } as any;
    const withLetter = { ...calm, letters: [letter], letterPopup: 'w1' };
    expect(globalPopups(withLetter, false)).toMatchObject({ letter, modalOpen: true });
    const focusing = { ...ach, active: { kind: 'focus' } as any };
    expect(globalPopups(focusing, false).modalOpen).toBe(false);
  });
});

// ---------------------------------------------------------------------------
describe('item 4: focus moves never animate the prop', () => {
  it('during_focus and focus_start decisions use propAnim "none"', () => {
    const focusProps = PROPS.filter((p) => p.interactions.some((ix) => ix.trigger === 'during_focus' && (ix.propAnim ?? 'none') !== 'none'));
    expect(focusProps.length).toBeGreaterThan(0);
    for (const prop of focusProps) {
      for (const trigger of ['during_focus', 'focus_start'] as const) {
        const p = decide({ trigger, placed: [prop], focusing: true, now: T0, lastPlayed: {} }, 'reginald', () => 0);
        if (p) expect(p.anim).toBe('none');
      }
    }
    // Awake moves still animate
    const awake = decide({ trigger: 'idle', placed: [findProp('financial_pages')!], focusing: false, now: T0, lastPlayed: {} }, 'reginald', () => 0);
    expect(awake?.anim).toBe('wiggle');
  });
});

// ---------------------------------------------------------------------------
describe('item 5: the dev-only Pro toggle never sticks in a release build', () => {
  it('release build: SET_PRO on is refused and a saved dev Pro is stripped', () => {
    mockDev = false;
    expect(reducer(initialState, { type: 'SET_PRO', on: true })).toBe(initialState);
    const loaded = migrate({ entitlements: { pro: true, source: 'dev' }, placedProps: { bench_right: 'harmonica' } });
    expect(loaded.entitlements).toEqual({ pro: false, source: null });
    expect(loaded.placedProps).toEqual({ bench_right: 'harmonica' }); // hidden, not deleted
  });
  it('dev build: toggle and saved dev Pro still work', () => {
    mockDev = true;
    expect(reducer(initialState, { type: 'SET_PRO', on: true }).entitlements).toEqual({ pro: true, source: 'dev' });
    expect(migrate({ entitlements: { pro: true, source: 'dev' } }).entitlements).toEqual({ pro: true, source: 'dev' });
  });
});

// ---------------------------------------------------------------------------
describe('Spot screen sheets', () => {
  let store: ReturnType<typeof useStore> | null = null;
  function Grab() {
    store = useStore();
    return null;
  }
  const seed = (data: object) => AsyncStorage.setItem(KEY, JSON.stringify({ notifAsked: true, ...data }));

  beforeEach(async () => {
    await AsyncStorage.clear();
    jest.clearAllMocks();
    store = null;
  });

  it('item 2: the Private Club sheet does not pop back after a focus session', async () => {
    await seed({ caps: 0 });
    await render(
      <StoreProvider>
        <Grab />
        <ShopScreen />
      </StoreProvider>,
    );
    await flush();
    await fireEvent.press(screen.getByLabelText('Gold-Plated Harmonica, Pro'));
    expect(screen.getByText(/'s Private Club$/)).toBeTruthy();
    const now = Date.now();
    await act(async () => store!.dispatch({ type: 'START', timer: { kind: 'focus', startedAt: now, endsAt: now + 25 * MIN, minutes: 25 } }));
    expect(screen.queryByText(/'s Private Club$/)).toBeNull();
    await act(async () => store!.dispatch({ type: 'FINISH_FOCUS', success: false, itemId: 'trash', caps: 0 }));
    expect(screen.queryByText(/'s Private Club$/)).toBeNull();
  });

  it('item 6: "park is full" never offers spots held by resting ex-Pro props', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    // Not Pro; the free prop's three spots are all held by resting Pro props
    await seed({ placedProps: { bench_left: 'harmonica', bench_right: 'tea_set', ground_left: 'branch_gym' } });
    await render(
      <StoreProvider>
        <ShopScreen />
      </StoreProvider>,
    );
    await flush();
    await fireEvent.press(screen.getByText('Place'));
    expect(screen.queryByText('The park is full')).toBeNull();
    expect(alert).toHaveBeenCalledWith('No room in the park', expect.any(String));
  });
});

describe('prop limit after Pro comes back', () => {
  it('never shows more than MAX_PLACED_PROPS: free prop first, extra Pro props rest', async () => {
    mockDev = true;
    const { MAX_PLACED_PROPS } = require('../src/data/props');
    const { visibleProps, isResting } = require('../src/state/pro');
    let s = reducer({ ...initialState, loaded: true }, { type: 'SET_PRO', on: true });
    for (const id of ['harmonica', 'pigeon_bistro', 'branch_gym']) s = reducer(s, { type: 'PLACE_PROP', propId: id });
    s = reducer(s, { type: 'SET_PRO', on: false });
    s = reducer(s, { type: 'PLACE_PROP', propId: 'financial_pages' }); // ex-Pro user places the free prop
    s = reducer(s, { type: 'SET_PRO', on: true });
    expect(Object.keys(s.placedProps)).toHaveLength(4); // all placements remembered
    const shown = visibleProps(s).map((v: { prop: { id: string } }) => v.prop.id);
    expect(shown).toHaveLength(MAX_PLACED_PROPS);
    expect(shown).toEqual(['pigeon_bistro', 'financial_pages', 'harmonica']); // anchor order; sky (branch_gym) rests
    expect(isResting(s, 'branch_gym')).toBe(true);
    // The Spot screen shows it as resting, not "In the park"
    await AsyncStorage.setItem(KEY, JSON.stringify({ notifAsked: true, placedProps: s.placedProps, entitlements: s.entitlements }));
    await render(
      <StoreProvider>
        <ShopScreen />
      </StoreProvider>,
    );
    await flush();
    expect(screen.getAllByText('In the park')).toHaveLength(MAX_PLACED_PROPS);
    expect(screen.getByText(/Resting: the park fits/)).toBeTruthy();
  });
});
