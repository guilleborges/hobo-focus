// Phone "Remove animations / reduce motion": HoboScene must stop every motion loop
// (breathing, body motion, Zzz drift, prop animations) and show still poses instead.

import { act, render, screen } from '@testing-library/react-native';
import React from 'react';
import { AccessibilityInfo, Animated } from 'react-native';
import HoboScene from '../src/components/HoboScene';
import { PROPS } from '../src/data/props';

const FREE = PROPS.find((p) => !p.pro)!;

// Track every Animated.loop: how many are running right now.
let running = 0;
let reduceListener: ((on: boolean) => void) | null = null;
const remove = jest.fn();

function mockReduceMotion(on: boolean) {
  jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(on);
  jest.spyOn(AccessibilityInfo, 'addEventListener').mockImplementation(((event: string, fn: any) => {
    if (event === 'reduceMotionChanged') reduceListener = fn;
    return { remove } as any;
  }) as any);
}

async function flush() {
  for (let i = 0; i < 5; i++) await act(async () => {});
}

beforeEach(() => {
  jest.useFakeTimers();
  running = 0;
  reduceListener = null;
  remove.mockClear();
  jest.spyOn(Animated, 'loop').mockImplementation(() => {
    let on = false;
    return {
      start: () => {
        if (!on) running++;
        on = true;
      },
      stop: () => {
        if (on) running--;
        on = false;
      },
      reset: () => {},
    } as any;
  });
});

afterEach(() => {
  jest.clearAllTimers();
  jest.useRealTimers();
  jest.restoreAllMocks();
});

const scene = (
  <HoboScene
    sleeping
    equipped={{}}
    placedProps={[{ anchor: 'bench_left', prop: FREE }]}
    activeProp={{ propId: FREE.id, anim: 'bounce' }}
  />
);

describe('HoboScene and reduce motion', () => {
  it('animates normally when reduce motion is off', async () => {
    mockReduceMotion(false);
    const view = await render(scene);
    await flush();
    // breathing + Zzz + the bouncing prop
    expect(running).toBeGreaterThanOrEqual(3);
    expect(screen.getByText('Z z z')).toBeTruthy();
    await view.unmount();
    await flush();
    expect(running).toBe(0);
  });

  it('stops all loops and keeps a static Zzz when reduce motion is on', async () => {
    mockReduceMotion(true);
    const view = await render(scene);
    await flush();
    expect(running).toBe(0);
    const zzz = screen.getByText('Z z z');
    expect(zzz).toBeTruthy();
    await view.unmount();
    await flush();
  });

  it('follows the setting live and cleans up its listener', async () => {
    mockReduceMotion(false);
    const view = await render(scene);
    await flush();
    expect(running).toBeGreaterThan(0);
    expect(reduceListener).not.toBeNull();

    await act(async () => reduceListener!(true));
    expect(running).toBe(0);

    await act(async () => reduceListener!(false));
    expect(running).toBeGreaterThan(0);

    await view.unmount();
    await flush();
    expect(remove).toHaveBeenCalled();
  });

  it('also stops body motion loops of awake poses (sway)', async () => {
    mockReduceMotion(true);
    const view = await render(<HoboScene sleeping={false} equipped={{}} pose="sit" />);
    await flush();
    expect(running).toBe(0);
    await view.unmount();
    await flush();
  });
});
