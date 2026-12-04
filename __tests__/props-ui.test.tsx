// Interactive props (Phase 2.6): HoboScene, Spot "Props" section, useHoboBehavior hook.
// Fake timers everywhere and explicit unmounts, so animations and timers never leak into other files.

import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, render, renderHook, screen, within } from '@testing-library/react-native';
import React from 'react';
import { Alert, AppState } from 'react-native';
import HoboScene from '../src/components/HoboScene';
import { FOCUS_PROP_GAP_MS, PROPS, findProp } from '../src/data/props';
import { HoboBehaviorInput, useHoboBehavior } from '../src/props/useHoboBehavior';
import ShopScreen from '../src/screens/ShopScreen';
import { playSfx } from '../src/sound/sfx';
import { StoreProvider } from '../src/state/store';

jest.mock('expo-router', () => ({ router: { navigate: jest.fn(), push: jest.fn(), back: jest.fn() } }));
jest.mock('../src/sound/sfx', () => ({ playSfx: jest.fn(), setSfxEnabled: jest.fn() }));
jest.mock('../src/state/timer', () => ({ useReward: () => ({ reward: null }) }));

const FREE = PROPS.find((p) => !p.pro)!;
const LOCKED = PROPS.filter((p) => p.pro);
const T0 = new Date(2026, 10, 30, 9, 0, 0).getTime();
const seed = (data: object) => AsyncStorage.setItem('hobodoro-state-v1', JSON.stringify(data));

async function flush() {
  for (let i = 0; i < 5; i++) await act(async () => {});
}
async function advance(ms: number) {
  await act(async () => {
    jest.advanceTimersByTime(ms);
  });
}

beforeEach(async () => {
  jest.useFakeTimers({ now: T0 });
  await AsyncStorage.clear();
  jest.clearAllMocks();
  jest.spyOn(AppState, 'addEventListener').mockImplementation(() => ({ remove: jest.fn() }) as any);
  Object.defineProperty(AppState, 'currentState', { value: 'active', configurable: true });
});

afterEach(() => {
  jest.clearAllTimers();
  jest.useRealTimers();
  jest.restoreAllMocks();
});

// ---------------------------------------------------------------- HoboScene
describe('HoboScene props', () => {
  it('renders placed props and reports taps by prop id', async () => {
    const onPressProp = jest.fn();
    const harmonica = findProp('harmonica')!;
    const view = await render(
      <HoboScene
        sleeping={false}
        equipped={{}}
        pose="read"
        placedProps={[
          { anchor: 'bench_left', prop: FREE },
          { anchor: 'bench_right', prop: harmonica },
        ]}
        activeProp={{ propId: FREE.id, anim: 'wiggle' }}
        onPressProp={onPressProp}
      />,
    );
    // Props are drawn as art now (no emoji): find them by name, each with its drawing inside
    expect(screen.getByLabelText(FREE.name)).toBeTruthy();
    expect(screen.getByLabelText(harmonica.name)).toBeTruthy();
    expect(screen.queryByText(FREE.emoji)).toBeNull();
    expect(screen.getAllByTestId('svg-art').length).toBeGreaterThanOrEqual(4); // background, bench, hobo, props
    await fireEvent.press(screen.getByLabelText(harmonica.name));
    expect(onPressProp).toHaveBeenCalledWith('harmonica');
    view.unmount();
  });

  it('renders no props when none are placed', async () => {
    const view = await render(<HoboScene sleeping equipped={{}} />);
    expect(screen.queryByLabelText(FREE.name)).toBeNull();
    view.unmount();
  });
});

// ---------------------------------------------------------------- Spot: Props section
describe('Spot Props section', () => {
  async function openShop(data: object = {}) {
    await seed(data);
    const view = await render(
      <StoreProvider>
        <ShopScreen />
      </StoreProvider>,
    );
    await flush();
    expect(screen.getByText('Props')).toBeTruthy();
    return view;
  }

  it('lists every prop; Pro props show a Pro badge and no Place button', async () => {
    const view = await openShop();
    for (const p of PROPS) expect(screen.getByText(p.name)).toBeTruthy();
    expect(screen.getAllByText('Pro')).toHaveLength(LOCKED.length);
    expect(screen.getAllByText('Place')).toHaveLength(1); // only the free prop
    view.unmount();
  });

  it('tapping a locked prop opens the Private Club sheet; Maybe later closes it', async () => {
    const view = await openShop();
    await fireEvent.press(screen.getByLabelText(`${LOCKED[0].name}, Pro`));
    expect(screen.getByText("Sir Reginald's Private Club")).toBeTruthy();
    expect(screen.getByText(/doorman, Kevin, is a very strict pigeon/)).toBeTruthy();
    // drawn prop + name (no emoji) in the sheet
    expect(within(screen.getByTestId('club-prop')).getByText(LOCKED[0].name)).toBeTruthy();
    await fireEvent.press(screen.getByText('Maybe later'));
    expect(screen.queryByText(/doorman, Kevin, is a very strict pigeon/)).toBeNull();
    view.unmount();
  });

  it('places the free prop (then it shows In the park + Remove)', async () => {
    const view = await openShop();
    await fireEvent.press(screen.getByText('Place'));
    await flush();
    expect(screen.getByText('In the park')).toBeTruthy();
    expect(screen.getByText('Remove')).toBeTruthy();
    expect(screen.getAllByLabelText(FREE.name)).toHaveLength(2); // Spot row + the prop in the scene preview
    expect(playSfx).toHaveBeenCalledWith('button_tap');
    view.unmount();
  });

  it('a Pro member sees no badges; ex-Pro props show as resting', async () => {
    const view = await openShop({ placedProps: { bench_right: 'harmonica' }, entitlements: { pro: false, source: null } });
    expect(screen.getByText('Resting until you rejoin the Club.')).toBeTruthy();
    view.unmount();
    const v2 = await openShop({ placedProps: { bench_right: 'harmonica' }, entitlements: { pro: true, source: 'dev' } });
    expect(screen.queryByText('Pro')).toBeNull();
    expect(screen.queryByText('Resting until you rejoin the Club.')).toBeNull();
    v2.unmount();
  });

  it('is read-only during focus and never shows the Club sheet', async () => {
    jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    const view = await openShop({ active: { kind: 'focus', startedAt: T0, endsAt: T0 + 25 * 60_000, minutes: 25 } });
    expect(screen.getByText('Shh, focus time. You can move props after the session.')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText(`${LOCKED[0].name}, Pro`));
    expect(screen.queryByText(/doorman, Kevin, is a very strict pigeon/)).toBeNull();
    await fireEvent.press(screen.getByText('Place'));
    await flush();
    expect(screen.queryByText('In the park')).toBeNull();
    view.unmount();
  });
});

// ---------------------------------------------------------------- useHoboBehavior
describe('useHoboBehavior', () => {
  const base: HoboBehaviorInput = {
    placed: [FREE],
    buddyId: 'reginald',
    focusing: false,
    sleeping: false,
    onBreak: false,
    screenFocused: true,
    onHoboFallback: jest.fn(),
  };
  const tapRead = FREE.interactions.find((i) => i.trigger === 'tap_prop')!;
  const idleRead = FREE.interactions.find((i) => i.trigger === 'idle')!;

  async function setup(input: Partial<HoboBehaviorInput> = {}) {
    const hook = await renderHook((p: HoboBehaviorInput) => useHoboBehavior(p), { initialProps: { ...base, ...input } });
    await flush();
    return hook;
  }

  it('tap_prop plays pose, line, sound and anim, then returns to the base pose', async () => {
    const { result, unmount } = await setup();
    expect(result.current.pose).toBe('sit');
    await act(async () => result.current.onPressProp(FREE.id));
    expect(result.current.pose).toBe(tapRead.pose);
    expect(tapRead.lines).toContain(result.current.speech);
    expect(result.current.activeProp).toEqual({ propId: FREE.id, anim: tapRead.propAnim ?? 'none' });
    expect(playSfx).toHaveBeenCalledWith(tapRead.sfx);

    await advance(tapRead.durationMs);
    expect(result.current.pose).toBe('sit');
    expect(result.current.speech).toBeUndefined();
    expect(result.current.activeProp).toBeUndefined();
    unmount();
  });

  it('taps always respond (no cooldown) but never interrupt a playing one', async () => {
    const { result, unmount } = await setup();
    await act(async () => result.current.onPressProp(FREE.id));
    await act(async () => result.current.onPressProp(FREE.id));
    expect(playSfx).toHaveBeenCalledTimes(1);
    await advance(tapRead.durationMs);
    await act(async () => result.current.onPressProp(FREE.id));
    expect(playSfx).toHaveBeenCalledTimes(2);
    unmount();
  });

  it('an idle interaction plays within 40 s on the Bench', async () => {
    const { result, unmount } = await setup();
    let seen: { pose: string; speech?: string } | null = null;
    for (let t = 0; t < 40 && !seen; t++) {
      await advance(1000);
      if (result.current.activeProp) seen = { pose: result.current.pose, speech: result.current.speech };
    }
    expect(seen?.pose).toBe(idleRead.pose);
    expect(idleRead.lines).toContain(seen?.speech);
    unmount();
  });

  it('no idle interaction when the Bench is not on screen', async () => {
    const { result, unmount } = await setup({ screenFocused: false });
    await advance(60_000);
    expect(result.current.pose).toBe('sit');
    expect(playSfx).not.toHaveBeenCalled();
    unmount();
  });

  it('during focus: tap is a silent wiggle, no speech; sleep moves are silent and gapped', async () => {
    const { result, unmount } = await setup({ focusing: true, sleeping: true });
    expect(result.current.pose).toBe('sleep');

    await act(async () => result.current.onPressProp(FREE.id));
    expect(result.current.pose).toBe('sleep');
    expect(result.current.speech).toBeUndefined();
    expect(result.current.activeProp?.anim).toBe('wiggle');
    await advance(1000);
    expect(result.current.activeProp).toBeUndefined();

    // Tap on the hobo while focusing never plays a prop line
    await act(async () => result.current.onPressHobo());
    expect(result.current.speech).toBeUndefined();

    // Walk through 10 minutes in 1 s steps and count during_focus moves
    let moves = 0;
    for (let t = 0; t < 10 * 60; t++) {
      await advance(1000);
      if (result.current.activeProp) moves++;
      expect(result.current.speech).toBeUndefined();
      expect(result.current.pose).toBe('sleep');
    }
    expect(playSfx).not.toHaveBeenCalled();
    const focusIx = FREE.interactions.find((i) => i.trigger === 'during_focus');
    if (focusIx) {
      // each move lasts durationMs; at most one every 3 min
      const maxMoves = Math.ceil((10 * 60_000) / FOCUS_PROP_GAP_MS) * Math.ceil(focusIx.durationMs / 1000);
      expect(moves).toBeGreaterThan(0);
      expect(moves).toBeLessThanOrEqual(maxMoves);
    }
    unmount();
  });

  it('starting focus stops an awake interaction', async () => {
    const hook = await setup();
    await act(async () => hook.result.current.onPressProp(FREE.id));
    expect(hook.result.current.speech).toBeTruthy();
    await act(async () => hook.rerender({ ...base, focusing: true, sleeping: true }));
    expect(hook.result.current.speech).toBeUndefined();
    expect(hook.result.current.pose).toBe('sleep');
    hook.unmount();
  });

  it('removing the prop mid-interaction stops it', async () => {
    const hook = await setup();
    await act(async () => hook.result.current.onPressProp(FREE.id));
    await act(async () => hook.rerender({ ...base, placed: [] }));
    expect(hook.result.current.activeProp).toBeUndefined();
    expect(hook.result.current.pose).toBe('sit');
    hook.unmount();
  });

  it('tapping the hobo with no tap_hobo interaction shows the usual quote', async () => {
    const onHoboFallback = jest.fn();
    const { result, unmount } = await setup({ onHoboFallback });
    await act(async () => result.current.onPressHobo());
    expect(onHoboFallback).toHaveBeenCalledTimes(1);
    unmount();
  });
});
