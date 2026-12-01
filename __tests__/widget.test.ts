// Phase 3b home screen widget: pure logic (spec: docs/specs/phase-3b.md section 3).
// widgetModel states, native.ts guard (Expo Go = no module), task handler, art string, deep-link rules.

import AsyncStorage from '@react-native-async-storage/async-storage';
import { POSES } from '../src/props/poses';
import { BUDDIES } from '../src/data/buddies';
import { ActiveTimer, State, fillActive, initialState } from '../src/state/store';
import { widgetArtSvg } from '../src/widget/art';
import { canStartFromLink, wantsStartFocus } from '../src/widget/deepLink';
import { OPEN_BENCH_URI, START_FOCUS_URI, WIDGET_NAME, widgetKey, widgetModel } from '../src/widget/model';

const STORAGE_KEY = 'hobodoro-state-v1';
const T0 = new Date(2026, 10, 30, 14, 10, 0).getTime();
const MIN = 60_000;
const fmt = (ms: number) => {
  const d = new Date(ms);
  return `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`;
};

function st(active: Partial<ActiveTimer> | null, extra: Partial<State> = {}): State {
  const a = active
    ? fillActive({ kind: 'focus', startedAt: T0, endsAt: T0 + 25 * MIN, minutes: 25, ...active } as ActiveTimer)
    : null;
  return { ...initialState, loaded: true, ...extra, active: a };
}

// ---------------------------------------------------------------- widgetModel
describe('widgetModel', () => {
  it('idle: buddy is free, "Start focus" opens the start link', () => {
    const m = widgetModel(st(null), T0, fmt);
    expect(m).toMatchObject({ state: 'idle', pose: 'sit', title: 'Sir Reginald is free for a meeting.', buddyId: 'reginald' });
    expect(m.button).toEqual({ label: 'Start focus', uri: START_FOCUS_URI });
  });

  it('focusing (countdown): sleeping, shows the END time, no button', () => {
    const m = widgetModel(st({}), T0 + 5 * MIN, fmt);
    expect(m).toMatchObject({ state: 'focus', pose: 'sleep', title: 'Sir Reginald wakes at 14:35', button: null });
  });

  it('focusing (count-up): shows the start time', () => {
    const m = widgetModel(st({ mode: 'countup', minutes: 0, endsAt: T0 + 600 * MIN }), T0 + MIN, fmt);
    expect(m).toMatchObject({ state: 'countup', pose: 'sleep', title: 'Napping on the clock since 14:10', button: null });
  });

  it('paused (focus or break): tea break, awake', () => {
    const m = widgetModel(st({ pausedAt: T0 + MIN }), T0 + 2 * MIN, fmt);
    expect(m).toMatchObject({ state: 'paused', pose: 'sit', title: 'On a tea break (paused)', button: null });
  });

  it('break: "Break until" end time', () => {
    const m = widgetModel(st({ kind: 'break', minutes: 5, endsAt: T0 + 5 * MIN }), T0 + MIN, fmt);
    expect(m).toMatchObject({ state: 'break', pose: 'sit', title: 'Break until 14:15', button: null });
  });

  it('countdown past its end (app asleep) -> "Loot is waiting" + Collect', () => {
    const m = widgetModel(st({}), T0 + 25 * MIN, fmt);
    expect(m).toMatchObject({ state: 'timeUp', pose: 'sit', title: 'Loot is waiting on the bench.' });
    expect(m.button).toEqual({ label: 'Collect', uri: OPEN_BENCH_URI });
    expect(widgetModel(st({ timeUp: true, endsAt: T0 + 99 * MIN }), T0, fmt).state).toBe('timeUp');
  });

  it('break that already ended -> idle', () => {
    const m = widgetModel(st({ kind: 'break', minutes: 5, endsAt: T0 + 5 * MIN }), T0 + 6 * MIN, fmt);
    expect(m.state).toBe('idle');
    expect(m.button?.label).toBe('Start focus');
  });

  it('buddy: other buddy name + id; custom name only for Sir Reginald; unknown id -> Sir Reginald', () => {
    const tony = widgetModel(st(null, { activeBuddy: 'tony', hoboName: 'Lord Bob' }), T0, fmt);
    expect(tony.title).toBe('Little Tony is free for a meeting.');
    expect(tony.buddyId).toBe('tony');
    expect(widgetModel(st({}, { hoboName: 'Lord Bob' }), T0, fmt).title).toBe('Lord Bob wakes at 14:35');
    const gone = widgetModel(st(null, { activeBuddy: 'deleted-buddy' }), T0, fmt);
    expect(gone.buddyId).toBe('reginald');
    expect(gone.title).toBe('Sir Reginald is free for a meeting.');
  });

  it('uses the given clock format (12h phones)', () => {
    const m = widgetModel(st({}), T0, () => '2:35 PM');
    expect(m.title).toBe('Sir Reginald wakes at 2:35 PM');
  });

  it('widgetKey changes with what is shown, not with time passing in the same state', () => {
    const a = widgetKey(widgetModel(st({}), T0 + MIN, fmt));
    expect(widgetKey(widgetModel(st({}), T0 + 2 * MIN, fmt))).toBe(a);
    expect(widgetKey(widgetModel(st({ pausedAt: T0 }), T0 + MIN, fmt))).not.toBe(a);
    expect(widgetKey(widgetModel(st({}, { activeBuddy: 'tony' }), T0 + MIN, fmt))).not.toBe(a);
  });
});

// ---------------------------------------------------------------- native.ts guard
type NativeMod = typeof import('../src/widget/native');
type LibMock = { requestWidgetUpdate: jest.Mock; requestWidgetUpdateById: jest.Mock; getWidgetInfo: jest.Mock; registerWidgetTaskHandler: jest.Mock };
const settle = () => new Promise((r) => setImmediate(r));

/** Fresh copy of native.ts (it caches the module check) with a chosen platform / native module. */
function loadNative(opts: { os: 'android' | 'ios'; hasModule: boolean }): { native: NativeMod; lib: LibMock } {
  // resetModules (not isolateModules): native.ts requires lazily at call time, so the fresh
  // react-native / library copies must stay in the main registry for the whole test.
  jest.resetModules();
  const RN = require('react-native');
  Object.defineProperty(RN.Platform, 'OS', { value: opts.os, configurable: true });
  jest.spyOn(RN.TurboModuleRegistry, 'get').mockImplementation(() => null);
  if (opts.hasModule) RN.NativeModules.AndroidWidget = {};
  else delete RN.NativeModules.AndroidWidget;
  const lib: LibMock = require('react-native-android-widget');
  lib.getWidgetInfo.mockImplementation(() => Promise.resolve([{ widgetId: 1, width: 320, height: 160 }]));
  const native: NativeMod = require('../src/widget/native');
  return { native, lib };
}

describe('native.ts (widget door)', () => {
  afterEach(() => {
    const RN = require('react-native');
    delete RN.NativeModules.AndroidWidget;
    Object.defineProperty(RN.Platform, 'OS', { value: 'ios', configurable: true });
    jest.restoreAllMocks();
    jest.resetModules();
  });

  it('Expo Go (Android, no native module): not available, register/update are silent no-ops', () => {
    const { native, lib } = loadNative({ os: 'android', hasModule: false });
    expect(native.widgetsAvailable()).toBe(false);
    expect(() => native.registerWidgetHandler()).not.toThrow();
    expect(() => native.updateWidgets(st({}), T0)).not.toThrow();
    expect(lib.registerWidgetTaskHandler).not.toHaveBeenCalled();
    expect(lib.getWidgetInfo).not.toHaveBeenCalled();
  });

  it('iOS / web: never available even if something called AndroidWidget exists', () => {
    const { native, lib } = loadNative({ os: 'ios', hasModule: true });
    expect(native.widgetsAvailable()).toBe(false);
    native.updateWidgets(st({}), T0);
    expect(lib.getWidgetInfo).not.toHaveBeenCalled();
  });

  it('dev build (module present): registers the task handler and redraws each placed widget by id', async () => {
    const { native, lib } = loadNative({ os: 'android', hasModule: true });
    expect(native.widgetsAvailable()).toBe(true);
    native.registerWidgetHandler();
    expect(lib.registerWidgetTaskHandler).toHaveBeenCalledTimes(1);
    expect(typeof lib.registerWidgetTaskHandler.mock.calls[0][0]).toBe('function');

    native.updateWidgets(st({}), T0);
    await settle();
    expect(lib.getWidgetInfo).toHaveBeenCalledWith(WIDGET_NAME);
    expect(lib.requestWidgetUpdateById).toHaveBeenCalledTimes(1);
    const arg = lib.requestWidgetUpdateById.mock.calls[0][0];
    expect(arg.widgetName).toBe(WIDGET_NAME);
    expect(arg.widgetId).toBe(1);
    const el = arg.renderWidget({ width: 320, height: 160 });
    expect(el.props.model.state).toBe('focus');
    expect(el.props.width).toBe(320);
  });

  it('skips the update when nothing visible changed; redraws when it does', () => {
    const { native, lib } = loadNative({ os: 'android', hasModule: true });
    native.updateWidgets(st({}), T0 + MIN);
    native.updateWidgets(st({}), T0 + 2 * MIN); // same text
    expect(lib.getWidgetInfo).toHaveBeenCalledTimes(1);
    native.updateWidgets(st({ pausedAt: T0 }), T0 + 3 * MIN);
    expect(lib.getWidgetInfo).toHaveBeenCalledTimes(2);
  });

  it('a failed update is retried next time (not stuck as "already drawn")', async () => {
    const { native, lib } = loadNative({ os: 'android', hasModule: true });
    lib.requestWidgetUpdateById.mockImplementationOnce(() => Promise.reject(new Error('launcher busy')));
    native.updateWidgets(st({}), T0);
    await settle();
    native.updateWidgets(st({}), T0);
    await settle();
    expect(lib.requestWidgetUpdateById).toHaveBeenCalledTimes(2);
  });

  it('a throwing library never crashes the app', () => {
    const { native, lib } = loadNative({ os: 'android', hasModule: true });
    lib.getWidgetInfo.mockImplementationOnce(() => {
      throw new Error('boom');
    });
    lib.registerWidgetTaskHandler.mockImplementationOnce(() => {
      throw new Error('boom');
    });
    expect(() => native.updateWidgets(st({}), T0)).not.toThrow();
    expect(() => native.registerWidgetHandler()).not.toThrow();
  });
});

// ---------------------------------------------------------------- task handler
describe('widget task handler (app may be closed: reads the SAVE)', () => {
  const { widgetTaskHandler } = require('../src/widget/taskHandler') as typeof import('../src/widget/taskHandler');
  const run = async (action = 'WIDGET_UPDATE') => {
    const renderWidget = jest.fn();
    await widgetTaskHandler({ widgetInfo: { width: 300, height: 150 }, widgetAction: action, renderWidget } as any);
    return renderWidget;
  };

  beforeEach(async () => {
    await AsyncStorage.clear();
    jest.useFakeTimers({ now: T0 + 5 * MIN });
  });
  afterEach(() => jest.useRealTimers());

  it('no save (app never opened) -> idle with Sir Reginald', async () => {
    const r = await run();
    expect(r).toHaveBeenCalledTimes(1);
    const el = r.mock.calls[0][0];
    expect(el.props.model).toMatchObject({ state: 'idle', buddyId: 'reginald', title: 'Sir Reginald is free for a meeting.' });
    expect(el.props).toMatchObject({ width: 300, height: 150 });
  });

  it('corrupt save -> safe idle, no crash', async () => {
    await AsyncStorage.setItem(STORAGE_KEY, '{not json!!');
    const r = await run();
    expect(r.mock.calls[0][0].props.model.state).toBe('idle');
  });

  it('empty / junk-shaped save -> safe idle', async () => {
    await AsyncStorage.setItem(STORAGE_KEY, 'null');
    expect((await run()).mock.calls[0][0].props.model.state).toBe('idle');
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify({ active: 'nope', activeBuddy: 42 }));
    expect((await run()).mock.calls[0][0].props.model.state).toBe('idle');
  });

  it('saved focus + buddy -> draws that session', async () => {
    await AsyncStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ activeBuddy: 'tony', ownedBuddies: ['reginald', 'tony'], active: { kind: 'focus', startedAt: T0, endsAt: T0 + 25 * MIN, minutes: 25 } }),
    );
    const m = (await run('WIDGET_RESIZED')).mock.calls[0][0].props.model;
    expect(m.state).toBe('focus');
    expect(m.buddyId).toBe('tony');
    expect(m.title).toMatch(/^Little Tony wakes at /);
  });

  it('widget deleted -> draws nothing', async () => {
    expect(await run('WIDGET_DELETED')).not.toHaveBeenCalled();
  });
});

// ---------------------------------------------------------------- art
describe('widget art', () => {
  const poses = Object.keys(POSES) as (keyof typeof POSES)[];

  it.each(BUDDIES.map((b) => b.id))('%s: one SVG, no leftover %TOKENS%, every pose', (id) => {
    for (const pose of poses) {
      const svg = widgetArtSvg(pose, id);
      expect(svg.startsWith('<svg')).toBe(true);
      expect(svg.trimEnd().endsWith('</svg>')).toBe(true);
      expect(svg).not.toMatch(/%[A-Z_]+%/);
      expect(svg).not.toMatch(/undefined|NaN/);
      // one outer document; bench + buddy are nested <svg> frames (valid SVG), tags balanced
      expect(svg).not.toMatch(/<\?xml|<!DOCTYPE/);
      expect(svg.match(/<svg[\s>]/g)?.length).toBe(svg.match(/<\/svg>/g)?.length);
    }
  });

  it('unknown buddy falls back to Sir Reginald art', () => {
    expect(widgetArtSvg('sit', 'nobody')).toBe(widgetArtSvg('sit', 'reginald'));
  });
});

// ---------------------------------------------------------------- deep links
describe('widget deep links', () => {
  it('wantsStartFocus: string or list from Expo Router', () => {
    expect(wantsStartFocus('focus')).toBe(true);
    expect(wantsStartFocus(['x', 'focus'])).toBe(true);
    expect(wantsStartFocus(undefined)).toBe(false);
    expect(wantsStartFocus('')).toBe(false);
    expect(wantsStartFocus('break')).toBe(false);
    expect(wantsStartFocus('Focus')).toBe(false);
    expect(wantsStartFocus([])).toBe(false);
  });

  it('canStartFromLink: only when loaded, idle and no pop-up', () => {
    expect(canStartFromLink(st(null), false)).toBe(true);
    expect(canStartFromLink({ ...st(null), loaded: false }, false)).toBe(false);
    expect(canStartFromLink(st({}), false)).toBe(false); // focus running
    expect(canStartFromLink(st({ kind: 'break', endsAt: T0 + 5 * MIN }), false, T0)).toBe(false); // break running
    expect(canStartFromLink(st(null), true)).toBe(false); // reward / fail pop-up
    expect(canStartFromLink(st(null, { achievementInbox: ['first-nap'] }), false)).toBe(false); // achievement pop-up
  });
});
