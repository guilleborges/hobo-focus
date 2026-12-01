// Phase 3a regressions (bugs found in code review). Each test failed before its fix.

import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, render, renderHook, screen } from '@testing-library/react-native';
import * as ImagePicker from 'expo-image-picker';
import * as Notifications from 'expo-notifications';
import * as Sharing from 'expo-sharing';
import React from 'react';
import { Alert, AppState, AppStateStatus, Dimensions, StyleSheet } from 'react-native';
import { captureRef } from 'react-native-view-shot';
import SettingsScreen from '../src/screens/SettingsScreen';
import WallpaperScreen from '../src/screens/WallpaperScreen';
import { cleanOrphanBackgrounds } from '../src/state/looks';
import { ONGOING_ID, setupNotifications } from '../src/state/notify';
import { State, StoreAction, StoreProvider, initialState, useStore } from '../src/state/store';
import { TimerProvider, useTimer } from '../src/state/timer';
import { WALLPAPER } from '../src/state/wallpaper';

jest.mock('expo-router', () => ({ router: { navigate: jest.fn(), push: jest.fn(), back: jest.fn() } }));
jest.mock('../src/sound/sfx', () => ({ playSfx: jest.fn(), setSfxEnabled: jest.fn() }));
jest.mock('../src/state/devFlag', () => ({ isDevBuild: () => true }));

const T0 = new Date(2026, 10, 30, 9, 0, 0).getTime();
const MIN = 60_000;
const STORAGE_KEY = 'hobodoro-state-v1';
const BG = 'file:///docs/backgrounds/bg-1.jpg';
const PRO = { pro: true, source: 'dev' };
const FS = () => require('expo-file-system');

async function seed(saved: Record<string, any> = {}) {
  await AsyncStorage.setItem(
    STORAGE_KEY,
    JSON.stringify({ notifAsked: true, ...saved, settings: { ...initialState.settings, ...(saved.settings ?? {}) } }),
  );
}
async function flush() {
  for (let i = 0; i < 6; i++) await act(async () => {});
}
function trackDeletes() {
  const deleted: string[] = [];
  jest.spyOn(FS().File.prototype, 'delete').mockImplementation(function (this: { uri: string }) {
    deleted.push(this.uri);
  });
  return deleted;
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

let latest: State;
let latestDispatch: (a: StoreAction) => void = () => {};
function Probe() {
  const ctx = useStore();
  latest = ctx.state;
  latestDispatch = ctx.dispatch;
  return null;
}

// ---------------------------------------------------------------- 1. stale sticky note
describe("focus time's-up replaces the sticky note", () => {
  const wrapper = ({ children }: { children: React.ReactNode }) => (
    <StoreProvider>
      <TimerProvider>{children}</TimerProvider>
    </StoreProvider>
  );
  const schedule = Notifications.scheduleNotificationAsync as jest.Mock;
  const datePosts = () => schedule.mock.calls.map((c) => c[0]).filter((r) => r.trigger?.type === 'date');

  async function setup(saved: Record<string, any> = {}) {
    // Like the real library: the returned id is the given identifier (or a random one)
    schedule.mockImplementation((r: any) => Promise.resolve(r.identifier ?? 'notif-id'));
    await seed(saved);
    const hook = await renderHook(() => ({ timer: useTimer(), store: useStore() }), { wrapper });
    await flush();
    jest.clearAllMocks();
    return hook.result;
  }

  it("focus countdown time's-up uses ONGOING_ID (so it replaces the note) and is not sticky", async () => {
    const r = await setup({ settings: { focusMin: 25 } });
    await act(async () => r.current.timer.startFocus());
    await flush();
    const posts = datePosts();
    expect(posts).toHaveLength(1);
    expect(posts[0].identifier).toBe(ONGOING_ID);
    expect(posts[0].trigger.date).toBe(T0 + 25 * MIN);
    expect(posts[0].content.sticky).not.toBe(true);
  });

  it('pause cancels the scheduled ONGOING_ID; resume schedules it again', async () => {
    const r = await setup({ settings: { focusMin: 25 } });
    await act(async () => r.current.timer.startFocus());
    await flush();
    await act(async () => r.current.timer.pause());
    await flush();
    expect(Notifications.cancelScheduledNotificationAsync).toHaveBeenCalledWith(ONGOING_ID);
    await act(async () => r.current.timer.resume());
    await flush();
    expect(datePosts().at(-1).identifier).toBe(ONGOING_ID);
  });

  it("breaks keep their own random id", async () => {
    const r = await setup();
    await act(async () => r.current.timer.startBreak());
    await flush();
    expect(datePosts()).toHaveLength(1);
    expect(datePosts()[0].identifier).toBeUndefined();
  });

  it('handler: the quiet note is recognised by its data tag, not by its id', async () => {
    setupNotifications();
    const handler = (Notifications.setNotificationHandler as jest.Mock).mock.calls.at(-1)[0].handleNotification;
    const quiet = await handler({ request: { identifier: ONGOING_ID, content: { data: { ongoing: true } } } });
    expect(quiet).toMatchObject({ shouldShowBanner: false, shouldShowList: true });
    // The time's-up (same id, no tag) while the app is open: hidden, the in-app reward shows instead
    const timeUp = await handler({ request: { identifier: ONGOING_ID, content: { data: {} } } });
    expect(timeUp).toMatchObject({ shouldShowBanner: false, shouldShowList: false });
  });

  it('the quiet note is posted with data {ongoing: true}', async () => {
    const r = await setup();
    await act(async () => r.current.timer.startFocus());
    await flush();
    const note = schedule.mock.calls.map((c) => c[0]).find((p) => p.trigger?.channelId === 'ongoing');
    expect(note.content.data).toEqual({ ongoing: true });
  });
});

// ---------------------------------------------------------------- 2 + 4. Settings
async function renderSettings(saved: Record<string, any>) {
  await seed(saved);
  const view = await render(
    <StoreProvider>
      <SettingsScreen />
      <Probe />
    </StoreProvider>,
  );
  await flush();
  return view;
}

describe('Settings regressions', () => {
  it('focus starts while the picker is open: old photo kept, new copy deleted', async () => {
    // Auto-start focus kicks in while the picker is still open
    (ImagePicker.launchImageLibraryAsync as jest.Mock).mockImplementationOnce(async () => {
      latestDispatch({ type: 'START', timer: { kind: 'focus', startedAt: T0, endsAt: T0 + 25 * MIN, minutes: 25 } });
      return { canceled: false, assets: [{ uri: 'file:///picker/new.jpg' }] };
    });
    jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    const view = await renderSettings({ entitlements: PRO, settings: { bgUri: BG } });
    const deleted = trackDeletes();
    await fireEvent.press(screen.getByLabelText('Your photo'));
    await flush();
    expect(latest.active?.kind).toBe('focus');
    expect(latest.settings.bgUri).toBe(BG);
    expect(deleted).not.toContain(BG);
    expect(deleted.some((u) => /\/backgrounds\/bg-\d+\.jpg$/.test(u) && u !== BG)).toBe(true);
    view.unmount();
  });

  it("free user tapping The park keeps the saved Pro palette", async () => {
    const view = await renderSettings({ entitlements: { pro: false, source: null }, settings: { palette: 'midnight' } });
    await fireEvent.press(screen.getByLabelText('Park Bench palette'));
    await flush();
    expect(latest.settings.palette).toBe('midnight');
    view.unmount();
  });
});

// ---------------------------------------------------------------- 3 + 6. Wallpaper
async function renderWallpaper(saved: Record<string, any> = {}) {
  await seed(saved);
  const view = await render(
    <StoreProvider>
      <WallpaperScreen />
      <Probe />
    </StoreProvider>,
  );
  await flush();
  return view;
}

describe('Wallpaper regressions', () => {
  it('share: the capture is not deleted right away; it is cleaned before the next capture', async () => {
    jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    const deleted = trackDeletes();
    const view = await renderWallpaper();
    await fireEvent.press(screen.getByText('Share'));
    await flush();
    expect(Sharing.shareAsync).toHaveBeenCalled();
    expect(deleted).not.toContain('file:///tmp/capture.png');
    (captureRef as jest.Mock).mockResolvedValueOnce('file:///tmp/capture2.png');
    await fireEvent.press(screen.getByText('Share'));
    await flush();
    expect(deleted).toContain('file:///tmp/capture.png');
    expect(deleted).not.toContain('file:///tmp/capture2.png');
    view.unmount();
    // Next time the screen opens, the leftover is cleaned
    const view2 = await renderWallpaper();
    expect(deleted).toContain('file:///tmp/capture2.png');
    view2.unmount();
  });

  it('watermark is about 3% of the image height', async () => {
    const view = await renderWallpaper();
    const { width: winW, height: winH } = Dimensions.get('window');
    const maxH = Math.max(320, winH - 300);
    const prevW = Math.min(winW - 32, (maxH * WALLPAPER.width) / WALLPAPER.height);
    const prevH = (prevW * WALLPAPER.height) / WALLPAPER.width;
    const style = StyleSheet.flatten(screen.getByText('Hobodoro').props.style);
    expect(style.fontSize).toBeCloseTo(prevH * 0.03, 3);
    view.unmount();
  });
});

// ---------------------------------------------------------------- 5. orphan backgrounds
describe('cleanOrphanBackgrounds', () => {
  it('deletes every file in backgrounds/ except the current one', () => {
    const { Directory, File } = FS();
    const files = [new File(BG), new File('file:///docs/backgrounds/bg-2.jpg'), new File('file:///docs/backgrounds/bg-3.jpg')];
    (Directory.prototype as any).list = function () {
      return files;
    };
    const deleted = trackDeletes();
    cleanOrphanBackgrounds(BG);
    expect(deleted.sort()).toEqual(['file:///docs/backgrounds/bg-2.jpg', 'file:///docs/backgrounds/bg-3.jpg']);
    delete (Directory.prototype as any).list;
  });

  it('no folder or a broken listing never throws', () => {
    expect(() => cleanOrphanBackgrounds(null)).not.toThrow();
  });
});
