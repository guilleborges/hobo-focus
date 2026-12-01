// Regressions found in code review of the Phase 3b home screen widget.
// 1) A break that ended while the app was closed: the widget says "Start focus", so the tap must start one.
// 2) native.ts: a drawing error inside the widget library must not escape, and the next update must retry.

import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, render } from '@testing-library/react-native';
import React from 'react';
import { AppState, AppStateStatus } from 'react-native';
import { ActiveTimer, State, StoreProvider, fillActive, initialState, useStore } from '../src/state/store';
import { TimerProvider, useTimer } from '../src/state/timer';
import { canStartFromLink } from '../src/widget/deepLink';
import { widgetModel } from '../src/widget/model';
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

async function flush() {
  for (let i = 0; i < 6; i++) await act(async () => {});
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

const oldBreak = { kind: 'break', startedAt: T0 - 30 * MIN, endsAt: T0 - 25 * MIN, minutes: 5, runFrom: T0 - 30 * MIN };

describe('canStartFromLink follows the widget for a break that already ended', () => {
  const st = (active: Partial<ActiveTimer>): State => ({
    ...initialState,
    loaded: true,
    active: fillActive({ startedAt: T0, endsAt: T0 + 25 * MIN, minutes: 25, ...active } as ActiveTimer),
  });

  it('ended break: widget shows idle + "Start focus", and the link agrees it may start', () => {
    const s = st(oldBreak as Partial<ActiveTimer>);
    expect(widgetModel(s, T0).state).toBe('idle');
    expect(canStartFromLink(s, false, T0)).toBe(true);
  });

  it('break still running: not allowed', () => {
    const s = st({ kind: 'break', endsAt: T0 + MIN });
    expect(canStartFromLink(s, false, T0)).toBe(false);
  });

  it('paused break (even past its end): not allowed, the widget shows "paused" too', () => {
    const s = st({ ...(oldBreak as Partial<ActiveTimer>), pausedAt: T0 - 26 * MIN });
    expect(widgetModel(s, T0).state).toBe('paused');
    expect(canStartFromLink(s, false, T0)).toBe(false);
  });
});

describe('WidgetStartLink with a break that ended while the app was closed', () => {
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

  it('tapping "Start focus" starts a focus', async () => {
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify({ notifAsked: true, firstOpenedAt: T0, active: oldBreak }));
    mockParams = { start: 'focus' };
    await render(ui());
    await flush();
    await act(async () => {
      jest.advanceTimersByTime(2000);
    });
    await flush();
    expect(store!.state.active?.kind).toBe('focus');
    expect(mockSetParams).toHaveBeenCalledWith({ start: undefined });
  });
});

// ---------------------------------------------------------------- native.ts: drawing errors
describe('native.ts: an error while drawing the widget', () => {
  type NativeMod = typeof import('../src/widget/native');
  const st = (): State => ({ ...initialState, loaded: true, active: null });

  let attempts = 0;
  const unhandled: unknown[] = [];
  const onUnhandled = (e: unknown) => unhandled.push(e);

  /** Fresh native.ts + a library double that behaves like the real 0.26.0 code but whose drawing step throws. */
  function load(): NativeMod {
    jest.resetModules();
    const RN = require('react-native');
    Object.defineProperty(RN.Platform, 'OS', { value: 'android', configurable: true });
    jest.spyOn(RN.TurboModuleRegistry, 'get').mockImplementation(() => null);
    RN.NativeModules.AndroidWidget = {};
    const lib = require('react-native-android-widget');
    const draw = async (renderWidget: (i: any) => any, info: any) => {
      attempts++;
      await renderWidget(info);
      throw new Error('bad widget tree'); // what buildWidgetTree does on a render error
    };
    const widgets = [{ widgetId: 7, width: 300, height: 150 }];
    lib.getWidgetInfo.mockImplementation(async () => widgets);
    // Real requestWidgetUpdate: draws inside an async forEach that nobody awaits.
    lib.requestWidgetUpdate.mockImplementation(async ({ renderWidget }: any) => {
      widgets.forEach(async (info) => {
        await draw(renderWidget, info);
      });
    });
    // Real requestWidgetUpdateById: draws inside the returned promise.
    lib.requestWidgetUpdateById = jest.fn(async ({ renderWidget, widgetId }: any) => {
      await draw(renderWidget, widgets.find((w) => w.widgetId === widgetId));
    });
    return jest.requireActual('../src/widget/native');
  }

  beforeEach(() => {
    jest.useRealTimers();
    attempts = 0;
    unhandled.length = 0;
    process.on('unhandledRejection', onUnhandled);
  });
  afterEach(() => {
    process.off('unhandledRejection', onUnhandled);
    const RN = require('react-native');
    delete RN.NativeModules.AndroidWidget;
    Object.defineProperty(RN.Platform, 'OS', { value: 'ios', configurable: true });
    jest.resetModules();
  });

  it('is caught (no unhandled rejection) and the next update tries again', async () => {
    const native = load();
    native.updateWidgets(st(), T0);
    await new Promise((r) => setTimeout(r, 20));
    expect(attempts).toBe(1);
    expect(unhandled).toEqual([]);

    native.updateWidgets(st(), T0); // same picture: must NOT be skipped, the last draw failed
    await new Promise((r) => setTimeout(r, 20));
    expect(attempts).toBe(2);
    expect(unhandled).toEqual([]);
  });
});
