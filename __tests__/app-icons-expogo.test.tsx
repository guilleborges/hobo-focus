// Phase 3b app icons in Expo Go: there is no native icon module, so the picker is hidden
// and nothing native is ever called. (The Android-build cases live in app-icons.test.tsx.)

import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, render, renderHook, screen } from '@testing-library/react-native';
import React from 'react';
import * as RN from 'react-native';
import { AppState, AppStateStatus } from 'react-native';

Object.defineProperty(RN.Platform, 'OS', { value: 'android', configurable: true });

jest.mock('expo', () => {
  const actual = jest.requireActual('expo');
  return {
    ...actual,
    requireOptionalNativeModule: (name: string) => (name === 'ExpoAlternateAppIcons' ? null : actual.requireOptionalNativeModule(name)),
  };
});
jest.mock('expo-router', () => ({ router: { navigate: jest.fn(), push: jest.fn(), back: jest.fn() } }));
jest.mock('../src/sound/sfx', () => ({ playSfx: jest.fn(), setSfxEnabled: jest.fn() }));
jest.mock('../src/state/devFlag', () => ({ isDevBuild: () => true }));

import SettingsScreen from '../src/screens/SettingsScreen';
import { appIconsAvailable, applyAppIcon, currentNativeIcon } from '../src/state/appIcon';
import { StoreProvider, initialState } from '../src/state/store';
import { useAppIconSync } from '../src/state/useAppIconSync';

const STORAGE_KEY = 'hobodoro-state-v1';

beforeEach(async () => {
  await AsyncStorage.clear();
});
afterEach(() => jest.restoreAllMocks());

describe('app icons in Expo Go (no native module)', () => {
  it('helpers report unavailable and never switch', async () => {
    expect(appIconsAvailable()).toBe(false);
    expect(currentNativeIcon()).toBeNull();
    expect(await applyAppIcon('night')).toBe(false);
  });

  it('useAppIconSync does not even listen to AppState', async () => {
    const spy = jest.spyOn(AppState, 'addEventListener');
    const h = await renderHook(() =>
      useAppIconSync({ ...initialState, loaded: true, entitlements: { pro: true, source: 'dev' }, settings: { ...initialState.settings, appIcon: 'night' } }),
    );
    expect(spy).not.toHaveBeenCalled();
    h.unmount();
  });

  it('Settings hides the App icon picker (Pro user too)', async () => {
    jest.spyOn(AppState, 'addEventListener').mockImplementation((_t, _h: (s: AppStateStatus) => void) => ({ remove: jest.fn() }) as any);
    await AsyncStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ notifAsked: true, entitlements: { pro: true, source: 'dev' }, settings: { ...initialState.settings } }),
    );
    const view = await render(
      <StoreProvider>
        <SettingsScreen />
      </StoreProvider>,
    );
    for (let i = 0; i < 6; i++) await act(async () => {});
    expect(screen.getAllByText(/Park Bench/).length).toBeGreaterThan(0); // screen did render
    expect(screen.queryByText('App icon')).toBeNull();
    expect(screen.queryByLabelText(/app icon/)).toBeNull();
    view.unmount();
  });
});
