// Phase 3b: alternate app icons (Pro). Spec: docs/specs/phase-3b.md section 4.
// Covers: save migration v6 -> v7, Pro gating in the reducer, no changes during focus,
// the Settings picker (warning once, then toast; Club sheet for free users),
// useAppIconSync (switch only on background, never during focus, Pro lapse + restore),
// and the app.json plugin config + icon files on disk.
// The native module is faked here (Android build). Expo Go (no module) lives in app-icons-expogo.test.tsx.

import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, render, renderHook, screen } from '@testing-library/react-native';
import fs from 'fs';
import path from 'path';
import React from 'react';
import * as RN from 'react-native';
import { Alert, AlertButton, AppState, AppStateStatus, ToastAndroid } from 'react-native';

// Android build: the icon module exists. Must be set before appIcon.ts first looks for it.
Object.defineProperty(RN.Platform, 'OS', { value: 'android', configurable: true });

const mockNative = {
  supportsAlternateIcons: true,
  current: null as string | null, // alias the launcher shows (null = Classic)
  getAppIconName: jest.fn(),
  setAlternateAppIcon: jest.fn(),
};
jest.mock('expo', () => {
  const actual = jest.requireActual('expo');
  return {
    ...actual,
    requireOptionalNativeModule: (name: string) =>
      name === 'ExpoAlternateAppIcons' ? mockNative : actual.requireOptionalNativeModule(name),
  };
});
jest.mock('expo-router', () => ({ router: { navigate: jest.fn(), push: jest.fn(), back: jest.fn() } }));
jest.mock('../src/sound/sfx', () => ({ playSfx: jest.fn(), setSfxEnabled: jest.fn() }));
let mockDev = false;
jest.mock('../src/state/devFlag', () => ({ isDevBuild: () => mockDev }));

import SettingsScreen from '../src/screens/SettingsScreen';
import { APP_ICON_IDS, appIconsAvailable, applyAppIcon, canSetAppIcon, currentNativeIcon, shownAppIcon } from '../src/state/appIcon';
import { State, StoreProvider, initialState, migrate, reducer, useStore } from '../src/state/store';
import { iconLapseToast, useAppIconSync } from '../src/state/useAppIconSync';

const T0 = new Date(2026, 10, 30, 9, 0, 0).getTime();
const MIN = 60_000;
const STORAGE_KEY = 'hobodoro-state-v1';
const PRO = { pro: true, source: 'dev' as const };
const FREE = { pro: false, source: null };
const FOCUS = {
  kind: 'focus', mode: 'countdown', startedAt: T0, endsAt: T0 + 25 * MIN, minutes: 25, runFrom: T0,
  baseMs: 0, pausedAt: null, pauses: 0, timeUp: false, keepGoing: false, long: false,
};
const ROOT = path.join(__dirname, '..');

let appStateHandler: ((s: AppStateStatus) => void) | null = null;
let toast: jest.SpyInstance;

function mk(over: { pro?: boolean; appIcon?: State['settings']['appIcon']; focus?: boolean; noticeSeen?: boolean } = {}): State {
  return {
    ...initialState,
    loaded: true,
    entitlements: over.pro ? PRO : FREE,
    active: over.focus ? (FOCUS as any) : null,
    settings: { ...initialState.settings, appIcon: over.appIcon ?? 'classic', appIconNoticeSeen: over.noticeSeen ?? false },
  };
}

beforeEach(async () => {
  mockDev = false;
  jest.useFakeTimers({ now: T0 });
  await AsyncStorage.clear();
  mockNative.supportsAlternateIcons = true;
  mockNative.current = null;
  mockNative.getAppIconName = jest.fn(() => mockNative.current);
  mockNative.setAlternateAppIcon = jest.fn(async (n: string | null) => {
    mockNative.current = n;
    return n;
  });
  appStateHandler = null;
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_t, handler) => {
    appStateHandler = handler as (s: AppStateStatus) => void;
    return { remove: jest.fn() } as any;
  });
  toast = jest.spyOn(ToastAndroid, 'show').mockImplementation(() => {});
});

afterEach(() => {
  jest.clearAllTimers();
  jest.useRealTimers();
  jest.restoreAllMocks();
});

async function flush() {
  for (let i = 0; i < 6; i++) await act(async () => {});
}

// ---------------------------------------------------------------- migration v6 -> v7
describe('migrate v6 -> v7 (app icon)', () => {
  it('old v6 save gets Classic and the warning not yet seen; other settings kept', () => {
    const s = migrate({ schemaVersion: 6, caps: 42, settings: { focusMin: 40, palette: 'midnight' } });
    expect(s.settings.appIcon).toBe('classic');
    expect(s.settings.appIconNoticeSeen).toBe(false);
    expect(s.settings.focusMin).toBe(40);
    expect(s.caps).toBe(42);
    expect(s.schemaVersion).toBeGreaterThanOrEqual(7);
  });

  it('unknown or garbage icon -> Classic; a valid saved choice is kept', () => {
    expect(migrate({ schemaVersion: 7, settings: { appIcon: 'gold-plated' } }).settings.appIcon).toBe('classic');
    expect(migrate({ schemaVersion: 7, settings: { appIcon: 7 } }).settings.appIcon).toBe('classic');
    const kept = migrate({ schemaVersion: 7, settings: { appIcon: 'doorman', appIconNoticeSeen: true } });
    expect(kept.settings.appIcon).toBe('doorman');
    expect(kept.settings.appIconNoticeSeen).toBe(true);
    expect(migrate({ settings: { appIconNoticeSeen: 'yes' } }).settings.appIconNoticeSeen).toBe(false);
  });

  it('fresh state defaults', () => {
    expect(initialState.settings.appIcon).toBe('classic');
    expect(initialState.settings.appIconNoticeSeen).toBe(false);
  });
});

// ---------------------------------------------------------------- reducer + pure rules
describe('icon rules (reducer and helpers)', () => {
  it('free users cannot save a Pro icon', () => {
    for (const id of ['night', 'sunday', 'doorman'] as const) {
      const s = reducer(mk(), { type: 'SETTINGS', settings: { appIcon: id } });
      expect(s.settings.appIcon).toBe('classic');
      expect(canSetAppIcon(mk(), id)).toBe(false);
    }
    expect(canSetAppIcon(mk(), 'classic')).toBe(true);
  });

  it('Pro can save any known icon; unknown ids are refused', () => {
    expect(reducer(mk({ pro: true }), { type: 'SETTINGS', settings: { appIcon: 'sunday' } }).settings.appIcon).toBe('sunday');
    expect(reducer(mk({ pro: true }), { type: 'SETTINGS', settings: { appIcon: 'bogus' as any } }).settings.appIcon).toBe('classic');
  });

  it('nothing changes during focus (even for Pro, even Classic)', () => {
    const s = mk({ pro: true, appIcon: 'night', focus: true });
    expect(reducer(s, { type: 'SETTINGS', settings: { appIcon: 'doorman' } }).settings.appIcon).toBe('night');
    expect(reducer(s, { type: 'SETTINGS', settings: { appIcon: 'classic' } }).settings.appIcon).toBe('night');
    for (const id of APP_ICON_IDS) expect(canSetAppIcon(s, id)).toBe(false);
  });

  it('a free user keeps a saved Pro choice in the save, but Classic is shown', () => {
    const s = mk({ appIcon: 'doorman' });
    expect(shownAppIcon(s)).toBe('classic');
    expect(s.settings.appIcon).toBe('doorman');
    expect(shownAppIcon(mk({ pro: true, appIcon: 'doorman' }))).toBe('doorman');
  });
});

// ---------------------------------------------------------------- native wrapper
describe('native wrapper (Android build)', () => {
  it('is available and maps every icon to an alias listed in app.json (Classic = default alias)', async () => {
    expect(appIconsAvailable()).toBe(true);
    const app = JSON.parse(fs.readFileSync(path.join(ROOT, 'app.json'), 'utf8'));
    const entry = app.expo.plugins.find((p: unknown) => Array.isArray(p) && p[0] === 'expo-alternate-app-icons');
    const names = entry[1].map((x: { name: string }) => x.name);
    for (const id of APP_ICON_IDS) {
      mockNative.current = id === 'classic' ? 'NightShift' : null; // start from a different icon
      mockNative.setAlternateAppIcon.mockClear();
      expect(await applyAppIcon(id)).toBe(true);
      const arg = mockNative.setAlternateAppIcon.mock.calls[0][0];
      if (id === 'classic') expect(arg).toBeNull();
      else expect(names).toContain(arg);
      expect(currentNativeIcon()).toBe(id);
    }
  });

  it('does nothing when the launcher already shows the icon; never throws', async () => {
    expect(await applyAppIcon('classic')).toBe(false);
    expect(mockNative.setAlternateAppIcon).not.toHaveBeenCalled();
    mockNative.setAlternateAppIcon = jest.fn(async () => {
      throw new Error('launcher said no');
    });
    await expect(applyAppIcon('night')).resolves.toBe(false);
  });
});

// ---------------------------------------------------------------- useAppIconSync
describe('useAppIconSync: switch only when leaving the app', () => {
  const hook = (s: State) => renderHook(({ st }: { st: State }) => useAppIconSync(st), { initialProps: { st: s } });

  it('applies the chosen icon on background, not while the app is in front', async () => {
    const h = await hook(mk({ pro: true, appIcon: 'night' }));
    expect(mockNative.setAlternateAppIcon).not.toHaveBeenCalled(); // nothing at start (app in front)
    await act(async () => appStateHandler!('inactive'));
    await act(async () => appStateHandler!('active'));
    expect(mockNative.setAlternateAppIcon).not.toHaveBeenCalled();
    await act(async () => appStateHandler!('background'));
    expect(mockNative.setAlternateAppIcon).toHaveBeenCalledWith('NightShift');
    expect(toast).not.toHaveBeenCalled();
    h.unmount();
  });

  it('uses the latest saved choice at background time', async () => {
    const h = await hook(mk({ pro: true, appIcon: 'night' }));
    await h.rerender({ st: mk({ pro: true, appIcon: 'doorman' }) });
    expect(mockNative.setAlternateAppIcon).not.toHaveBeenCalled();
    await act(async () => appStateHandler!('background'));
    expect(mockNative.setAlternateAppIcon).toHaveBeenCalledTimes(1);
    expect(mockNative.setAlternateAppIcon).toHaveBeenCalledWith('Doorman');
    h.unmount();
  });

  it('never switches during focus, even on background', async () => {
    const h = await hook(mk({ pro: true, appIcon: 'sunday', focus: true }));
    await act(async () => appStateHandler!('background'));
    expect(mockNative.setAlternateAppIcon).not.toHaveBeenCalled();
    await h.rerender({ st: mk({ pro: true, appIcon: 'sunday' }) }); // focus ended
    await act(async () => appStateHandler!('background'));
    expect(mockNative.setAlternateAppIcon).toHaveBeenCalledWith('SundayBest');
    h.unmount();
  });

  it('does nothing before the save has loaded', async () => {
    const h = await hook({ ...mk({ pro: true, appIcon: 'night' }), loaded: false });
    await act(async () => appStateHandler!('background'));
    expect(mockNative.setAlternateAppIcon).not.toHaveBeenCalled();
    expect(toast).not.toHaveBeenCalled();
    h.unmount();
  });

  it('Pro ended: toast once, back to Classic, choice kept; Pro returns -> choice restored', async () => {
    mockNative.current = 'NightShift'; // launcher still shows the Pro icon
    const lapsed = mk({ appIcon: 'night' });
    const h = await hook(lapsed);
    expect(toast).toHaveBeenCalledTimes(1);
    expect(toast.mock.calls[0][0]).toBe(iconLapseToast('Sir Reginald'));
    await h.rerender({ st: { ...lapsed } });
    expect(toast).toHaveBeenCalledTimes(1); // only once
    await act(async () => appStateHandler!('background'));
    expect(mockNative.setAlternateAppIcon).toHaveBeenLastCalledWith(null); // Classic
    expect(lapsed.settings.appIcon).toBe('night'); // saved choice kept
    // Pro comes back
    await h.rerender({ st: mk({ pro: true, appIcon: 'night' }) });
    await act(async () => appStateHandler!('background'));
    expect(mockNative.setAlternateAppIcon).toHaveBeenLastCalledWith('NightShift');
    h.unmount();
  });

  it('no lapse toast when the launcher already shows Classic', async () => {
    const h = await hook(mk({ appIcon: 'night' }));
    expect(toast).not.toHaveBeenCalled();
    h.unmount();
  });
});

// ---------------------------------------------------------------- Settings picker
let latest: State;
function Probe() {
  latest = useStore().state;
  return null;
}
async function renderSettings(saved: Record<string, any> = {}) {
  await AsyncStorage.setItem(
    STORAGE_KEY,
    JSON.stringify({ notifAsked: true, ...saved, settings: { ...initialState.settings, ...(saved.settings ?? {}) } }),
  );
  const view = await render(
    <StoreProvider>
      <SettingsScreen />
      <Probe />
    </StoreProvider>,
  );
  await flush();
  expect(latest.loaded).toBe(true);
  return view;
}
function spyAlerts() {
  const calls: { title?: string | null; msg?: string | null; buttons?: AlertButton[] }[] = [];
  jest.spyOn(Alert, 'alert').mockImplementation((title, msg, buttons) => {
    calls.push({ title, msg, buttons });
  });
  return calls;
}

describe('Settings > App icon picker', () => {
  it('shows 4 tiles in our Android build', async () => {
    const view = await renderSettings();
    expect(screen.getByText('App icon')).toBeTruthy();
    for (const n of ['Classic', 'Night Shift', 'Sunday Best', 'The Doorman']) expect(screen.getByLabelText(new RegExp(`^${n} app icon`))).toBeTruthy();
    view.unmount();
  });

  it('free user: Pro icon opens the Club sheet (which mentions app icons); nothing saved', async () => {
    const alerts = spyAlerts();
    const view = await renderSettings();
    await fireEvent.press(screen.getByLabelText('Night Shift app icon, Pro'));
    await flush();
    expect(screen.getByText(/Members only/)).toBeTruthy();
    expect(screen.getByText(/app icons/)).toBeTruthy();
    expect(latest.settings.appIcon).toBe('classic');
    expect(alerts).toHaveLength(0);
    expect(mockNative.setAlternateAppIcon).not.toHaveBeenCalled();
    view.unmount();
  });

  it('Pro, first switch: warning once; Cancel keeps everything; "Change it" saves + toast; no native switch yet', async () => {
    mockDev = true; // Pro (testing) only survives loading in a dev build
    const alerts = spyAlerts();
    const view = await renderSettings({ entitlements: PRO });
    await fireEvent.press(screen.getByLabelText('Sunday Best app icon'));
    await flush();
    expect(alerts).toHaveLength(1);
    expect(alerts[0].title).toBe('A new portrait');
    await act(async () => alerts[0].buttons!.find((b) => b.text === 'Cancel')?.onPress?.());
    await flush();
    expect(latest.settings.appIcon).toBe('classic');
    expect(latest.settings.appIconNoticeSeen).toBe(false);
    expect(toast).not.toHaveBeenCalled();

    await fireEvent.press(screen.getByLabelText('Sunday Best app icon'));
    await flush();
    expect(alerts).toHaveLength(2);
    await act(async () => alerts[1].buttons!.find((b) => b.text === 'Change it')!.onPress!());
    await flush();
    expect(latest.settings.appIcon).toBe('sunday');
    expect(latest.settings.appIconNoticeSeen).toBe(true);
    expect(toast).toHaveBeenCalledTimes(1);
    expect(mockNative.setAlternateAppIcon).not.toHaveBeenCalled(); // waits for background

    // second switch: no warning, just the toast
    await fireEvent.press(screen.getByLabelText('The Doorman app icon'));
    await flush();
    expect(alerts).toHaveLength(2);
    expect(latest.settings.appIcon).toBe('doorman');
    expect(toast).toHaveBeenCalledTimes(2);
    view.unmount();
  });

  it('during focus: tapping an icon does nothing (no warning, no toast, no change)', async () => {
    mockDev = true;
    const alerts = spyAlerts();
    const view = await renderSettings({ entitlements: PRO, active: FOCUS, settings: { appIcon: 'night', appIconNoticeSeen: true } });
    expect(latest.active?.kind).toBe('focus');
    await fireEvent.press(screen.getByLabelText('The Doorman app icon'));
    await fireEvent.press(screen.getByLabelText('Classic app icon'));
    await flush();
    expect(latest.settings.appIcon).toBe('night');
    expect(alerts).toHaveLength(0);
    expect(toast).not.toHaveBeenCalled();
    view.unmount();
  });

  it('ex-Pro: Classic shown selected, saved Pro choice kept when tapping Classic', async () => {
    const view = await renderSettings({ settings: { appIcon: 'doorman', appIconNoticeSeen: true } });
    expect(screen.getByLabelText('Classic app icon').props.accessibilityState?.selected).toBe(true);
    await fireEvent.press(screen.getByLabelText('Classic app icon'));
    await flush();
    expect(latest.settings.appIcon).toBe('doorman');
    view.unmount();
  });
});

// ---------------------------------------------------------------- app.json + files on disk
describe('app.json icon config', () => {
  const app = JSON.parse(fs.readFileSync(path.join(ROOT, 'app.json'), 'utf8')).expo;
  const entry = app.plugins.find((p: unknown) => Array.isArray(p) && p[0] === 'expo-alternate-app-icons');

  it('Classic is the default icon and the plugin lists exactly 3 alternates', () => {
    expect(app.icon).toBe('./assets/icons/classic.png');
    expect(app.android.adaptiveIcon.foregroundImage).toMatch(/classic-foreground\.png$/);
    expect(entry).toBeTruthy();
    expect(entry[1].map((x: { name: string }) => x.name)).toEqual(['NightShift', 'SundayBest', 'Doorman']);
  });

  it('every referenced icon file exists on disk (plus the Settings thumbnails)', () => {
    const files: string[] = [app.icon, ...Object.values(app.android.adaptiveIcon).filter((v): v is string => typeof v === 'string' && v.endsWith('.png'))];
    for (const alt of entry[1]) {
      files.push(alt.ios);
      for (const v of Object.values(alt.android)) if (typeof v === 'string' && v.endsWith('.png')) files.push(v);
    }
    for (const id of APP_ICON_IDS) files.push(`./assets/icons/${id}-thumb.png`);
    expect(files.length).toBeGreaterThanOrEqual(4 + 12 + 4);
    const missing = files.filter((f) => !fs.existsSync(path.join(ROOT, f)));
    expect(missing).toEqual([]);
  });
});
