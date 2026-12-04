// App blocker regressions (Phase 3b review fixes):
// 1. useBlockerSync stops the service when it unmounts (covered in blocker-ui.test.tsx).
// 2. Settings warns when notifications are off, because the "blocked app" fallback alert needs them.
// 3. The service is declared stopWithTask, so onTaskRemoved is dead code and is gone.
// 4. The plugin declares <queries> for HOME and SETTINGS so protectedPackages() resolves them on Android 11+.
// 5. Repeated hobodoro://blocked links (5 s retry) update the open blocked screen, never stack new ones.

import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import * as Notifications from 'expo-notifications';
import { Stack } from 'expo-router';
import { renderRouter } from 'expo-router/testing-library';
import fs from 'fs';
import path from 'path';
import React from 'react';
import * as RN from 'react-native';
import { AppState, Linking, Text } from 'react-native';

import { loadAppBlocker } from '../modules/app-blocker';
import { _resetBlockerForTests } from '../src/blocker/native';
import SettingsScreen from '../src/screens/SettingsScreen';
import { State, StoreProvider, initialState, useStore } from '../src/state/store';

// eslint-disable-next-line @typescript-eslint/no-require-imports
const { addBlockerToManifest } = require('../modules/app-blocker/app.plugin.js') as { addBlockerToManifest: (m: any) => any };

jest.mock('../src/sound/sfx', () => ({ playSfx: jest.fn(), setSfxEnabled: jest.fn() }));
jest.mock('../src/state/devFlag', () => ({ isDevBuild: () => true }));

const STORAGE_KEY = 'hobodoro-state-v1';
const IG = 'com.instagram.android';
const BLOCKER_ON = { enabled: true, list: [IG], disclosureAccepted: true };
const NOTIF_WARNING = /can't tap you on the shoulder/;

const fake = {
  hasUsageAccess: jest.fn(() => true),
  openUsageAccessSettings: jest.fn(() => true),
  listLaunchableApps: jest.fn(async () => []),
  protectedPackages: jest.fn(() => []),
  startBlocking: jest.fn(() => true),
  stopBlocking: jest.fn(() => true),
  isRunning: jest.fn(() => false),
};

const getPerm = Notifications.getPermissionsAsync as jest.Mock;
const reqPerm = Notifications.requestPermissionsAsync as jest.Mock;
const denied = { granted: false, status: 'denied' };
const granted = { granted: true, status: 'granted' };

let appStateHandlers: ((s: string) => void)[] = [];
let latest: State;
function Probe() {
  latest = useStore().state;
  return null;
}
async function flush() {
  for (let i = 0; i < 6; i++) await act(async () => {});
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

describe('Settings > App blocker: notification permission (fix 2)', () => {
  beforeEach(async () => {
    Object.defineProperty(RN.Platform, 'OS', { value: 'android', configurable: true });
    await AsyncStorage.clear();
    jest.clearAllMocks();
    (loadAppBlocker as jest.Mock).mockReturnValue(fake);
    _resetBlockerForTests();
    appStateHandlers = [];
    jest.spyOn(AppState, 'addEventListener').mockImplementation((_t, h) => {
      appStateHandlers.push(h as (s: string) => void);
      return { remove: jest.fn() } as any;
    });
    getPerm.mockResolvedValue(granted);
    reqPerm.mockResolvedValue(granted);
  });
  afterEach(() => {
    jest.restoreAllMocks();
    (loadAppBlocker as jest.Mock).mockImplementation(() => null);
    _resetBlockerForTests();
    getPerm.mockResolvedValue(granted);
    reqPerm.mockResolvedValue(granted);
  });

  it('blocker shown enabled + notifications off -> warning; the button asks for permission', async () => {
    getPerm.mockResolvedValue(denied);
    reqPerm.mockResolvedValue(granted);
    const view = await renderSettings({ settings: { blocker: BLOCKER_ON } });
    expect(screen.getByText(NOTIF_WARNING)).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Turn on notifications'));
    await flush();
    expect(reqPerm).toHaveBeenCalled();
    expect(screen.queryByText(NOTIF_WARNING)).toBeNull();
    view.unmount();
  });

  it('permission refused for good -> the button opens the phone settings', async () => {
    getPerm.mockResolvedValue(denied);
    reqPerm.mockResolvedValue(denied);
    const open = jest.spyOn(Linking, 'openSettings').mockResolvedValue(undefined as any);
    const view = await renderSettings({ settings: { blocker: BLOCKER_ON } });
    await fireEvent.press(screen.getByLabelText('Turn on notifications'));
    await flush();
    expect(open).toHaveBeenCalledTimes(1);
    expect(screen.getByText(NOTIF_WARNING)).toBeTruthy();
    view.unmount();
  });

  it('turning the blocker on re-checks notifications and warns if they are off', async () => {
    const view = await renderSettings({ settings: { blocker: { ...BLOCKER_ON, enabled: false } } });
    expect(screen.queryByText(NOTIF_WARNING)).toBeNull();
    getPerm.mockResolvedValue(denied); // turned off in phone settings meanwhile
    await fireEvent(screen.getByLabelText('Block apps while focusing'), 'valueChange', true);
    await flush();
    expect(latest.settings.blocker.enabled).toBe(true);
    expect(screen.getByText(NOTIF_WARNING)).toBeTruthy();
    view.unmount();
  });

  it('coming back from phone settings with notifications on -> warning gone', async () => {
    getPerm.mockResolvedValue(denied);
    const view = await renderSettings({ settings: { blocker: BLOCKER_ON } });
    expect(screen.getByText(NOTIF_WARNING)).toBeTruthy();
    getPerm.mockResolvedValue(granted);
    await act(async () => appStateHandlers.forEach((h) => h('active')));
    await flush();
    expect(screen.queryByText(NOTIF_WARNING)).toBeNull();
    view.unmount();
  });

  it('notifications on, or blocker off -> no warning', async () => {
    let view = await renderSettings({ settings: { blocker: BLOCKER_ON } });
    expect(screen.queryByText(NOTIF_WARNING)).toBeNull();
    view.unmount();
    getPerm.mockResolvedValue(denied);
    view = await renderSettings({ settings: { blocker: { ...BLOCKER_ON, enabled: false } } });
    expect(screen.queryByText(NOTIF_WARNING)).toBeNull();
    view.unmount();
  });
});

describe('BlockerService.kt (fix 3)', () => {
  const kt = fs.readFileSync(
    path.join(__dirname, '../modules/app-blocker/android/src/main/java/expo/modules/appblocker/BlockerService.kt'),
    'utf8',
  );
  it('has no onTaskRemoved (the service is stopWithTask, so it would never run)', () => {
    expect(kt).not.toMatch(/onTaskRemoved/);
  });
  it('the plugin still declares stopWithTask', () => {
    const m = addBlockerToManifest(sample());
    const svc = m.manifest.application[0].service.find((s: any) => s.$['android:name'] === 'expo.modules.appblocker.BlockerService');
    expect(svc.$['android:stopWithTask']).toBe('true');
  });
});

function sample(): any {
  return {
    manifest: {
      $: { 'xmlns:android': 'http://schemas.android.com/apk/res/android', package: 'com.guilleborges.hobodoro' },
      application: [{ $: { 'android:name': '.MainApplication' } }],
    },
  };
}
const intents = (m: any) => (m.manifest.queries ?? []).flatMap((q: any) => q.intent ?? []);
const withAction = (m: any, action: string, category?: string) =>
  intents(m).filter(
    (i: any) =>
      (i.action ?? []).some((a: any) => a.$['android:name'] === action) &&
      (category
        ? (i.category ?? []).some((c: any) => c.$['android:name'] === category)
        : (i.category ?? []).length === 0),
  );

describe('app-blocker plugin <queries> (fix 4)', () => {
  it('declares MAIN+HOME (the launcher) and android.settings.SETTINGS', () => {
    const m = addBlockerToManifest(sample());
    expect(withAction(m, 'android.intent.action.MAIN', 'android.intent.category.HOME')).toHaveLength(1);
    expect(withAction(m, 'android.settings.SETTINGS')).toHaveLength(1);
  });
  it('running it twice adds each query intent only once', () => {
    const m = addBlockerToManifest(addBlockerToManifest(sample()));
    expect(withAction(m, 'android.intent.action.MAIN', 'android.intent.category.LAUNCHER')).toHaveLength(1);
    expect(withAction(m, 'android.intent.action.MAIN', 'android.intent.category.HOME')).toHaveLength(1);
    expect(withAction(m, 'android.settings.SETTINGS')).toHaveLength(1);
  });
});

describe('hobodoro://blocked deep links (fix 5)', () => {
  // The real Expo Router linking: links arrive through +native-intent's legacy_subscribe.
  async function setup() {
    let fire: (url: string) => void = () => {};
    const r = await renderRouter({
      _layout: () => <Stack />,
      index: () => <Text>bench</Text>,
      settings: () => <Text>settings</Text>,
      blocked: () => <Text>blocked</Text>,
      '+native-intent': {
        legacy_subscribe: (l: (url: string) => void) => {
          fire = l;
          return () => {};
        },
      },
    } as any);
    const link = async (url: string) => {
      await act(async () => fire(url));
      await act(async () => {
        jest.runOnlyPendingTimers();
      });
    };
    const stack = () => (r.getRouterState()?.routes[0] as any).state.routes.map((x: any) => [x.name, x.params ?? null]);
    return { link, stack };
  }
  afterEach(() => {
    jest.useRealTimers();
  });

  it('the retry link updates the blocked screen on top instead of stacking another', async () => {
    const { link, stack } = await setup();
    await link('hobodoro://blocked?app=com.instagram.android&label=Instagram');
    await link('hobodoro://blocked?app=com.instagram.android&label=Instagram');
    await link('hobodoro://blocked?app=com.google.android.youtube&label=YouTube');
    expect(stack()).toEqual([
      ['index', null],
      ['blocked', { app: 'com.google.android.youtube', label: 'YouTube' }],
    ]);
  });
});
