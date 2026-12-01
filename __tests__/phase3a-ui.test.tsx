// Phase 3a with React: the always-visible timer note lifecycle (real timer engine),
// the wallpaper screen (save / share / permission / watermark), and the background picker in Settings.
// No colors or layout asserted (ui-designer is restyling these screens).

import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, render, renderHook, screen } from '@testing-library/react-native';
import * as MediaLibrary from 'expo-media-library';
import * as ImagePicker from 'expo-image-picker';
import * as Notifications from 'expo-notifications';
import * as Sharing from 'expo-sharing';
import React from 'react';
import { Alert, AlertButton, AppState, AppStateStatus } from 'react-native';
import { captureRef } from 'react-native-view-shot';
import SettingsScreen from '../src/screens/SettingsScreen';
import WallpaperScreen from '../src/screens/WallpaperScreen';
import { ONGOING_ID } from '../src/state/notify';
import { State, StoreProvider, initialState, useStore } from '../src/state/store';
import { TimerProvider, useTimer } from '../src/state/timer';

jest.mock('expo-router', () => ({ router: { navigate: jest.fn(), push: jest.fn(), back: jest.fn() } }));
jest.mock('../src/sound/sfx', () => ({ playSfx: jest.fn(), setSfxEnabled: jest.fn() }));
let mockDev = true;
jest.mock('../src/state/devFlag', () => ({ isDevBuild: () => mockDev }));

const T0 = new Date(2026, 10, 30, 9, 0, 0).getTime();
const MIN = 60_000;
const STORAGE_KEY = 'hobodoro-state-v1';
const BG = 'file:///docs/backgrounds/bg-1.jpg';
const PRO = { pro: true, source: 'dev' };

let appStateHandler: ((s: AppStateStatus) => void) | null = null;

async function seed(saved: Record<string, any> = {}) {
  await AsyncStorage.setItem(
    STORAGE_KEY,
    JSON.stringify({ notifAsked: true, ...saved, settings: { ...initialState.settings, ...(saved.settings ?? {}) } }),
  );
}
async function flush() {
  for (let i = 0; i < 6; i++) await act(async () => {});
}
async function advance(ms: number) {
  await act(async () => {
    jest.advanceTimersByTime(ms);
  });
  await flush();
}

/** Records which file URIs the (mocked) File class deleted. */
function trackDeletes() {
  const deleted: string[] = [];
  jest.spyOn(require('expo-file-system').File.prototype, 'delete').mockImplementation(function (this: { uri: string }) {
    deleted.push(this.uri);
  });
  return deleted;
}

beforeEach(async () => {
  mockDev = true;
  jest.useFakeTimers({ now: T0 });
  await AsyncStorage.clear();
  jest.clearAllMocks();
  appStateHandler = null;
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_t, handler) => {
    appStateHandler = handler as (s: AppStateStatus) => void;
    return { remove: jest.fn() } as any;
  });
  Object.defineProperty(AppState, 'currentState', { value: 'active', configurable: true });
});

afterEach(() => {
  jest.clearAllTimers();
  jest.useRealTimers();
  jest.restoreAllMocks();
});

// ---------------------------------------------------------------- ongoing notification
describe('always-visible timer note', () => {
  const wrapper = ({ children }: { children: React.ReactNode }) => (
    <StoreProvider>
      <TimerProvider>{children}</TimerProvider>
    </StoreProvider>
  );
  const schedule = Notifications.scheduleNotificationAsync as jest.Mock;
  const dismiss = Notifications.dismissNotificationAsync as jest.Mock;
  const ongoingPosts = () => schedule.mock.calls.map((c) => c[0]).filter((r) => r.content?.data?.ongoing === true);
  const timeUpPosts = () => schedule.mock.calls.map((c) => c[0]).filter((r) => r.trigger?.type === 'date');
  const dismissedOngoing = () => dismiss.mock.calls.filter((c) => c[0] === ONGOING_ID).length;

  async function setup(saved: Record<string, any> = {}) {
    await seed(saved);
    const hook = await renderHook(() => ({ timer: useTimer(), store: useStore() }), { wrapper });
    await flush();
    expect(hook.result.current.store.state.loaded).toBe(true);
    jest.clearAllMocks(); // forget the startup cleanup
    return hook.result;
  }

  it('posted on focus start with the end time, on its quiet channel; time\'s-up still scheduled', async () => {
    const r = await setup({ settings: { focusMin: 25 } });
    await act(async () => r.current.timer.startFocus());
    await flush();
    const posts = ongoingPosts();
    expect(posts).toHaveLength(1);
    expect(posts[0].content.title).toMatch(/wakes up at 9:25/);
    expect(posts[0].content.sticky).toBe(true);
    expect(posts[0].trigger?.channelId).toBe('ongoing');
    expect(timeUpPosts()).toHaveLength(1);
    expect(timeUpPosts()[0].trigger.date).toBe(T0 + 25 * MIN);
  });

  it('pause -> tea break text; resume after 3 min -> end time moves', async () => {
    const r = await setup({ settings: { focusMin: 25 } });
    await act(async () => r.current.timer.startFocus());
    await flush();
    await act(async () => r.current.timer.pause());
    await flush();
    expect(ongoingPosts().at(-1).content.title).toMatch(/tea break/);
    await advance(3 * MIN);
    await act(async () => r.current.timer.resume());
    await flush();
    expect(ongoingPosts().at(-1).content.title).toMatch(/wakes up at 9:28/);
    expect(ongoingPosts().every((p) => p.identifier === ONGOING_ID)).toBe(true); // same id = replaced, not stacked
  });

  it('give up -> removed', async () => {
    const r = await setup();
    await act(async () => r.current.timer.startFocus());
    await flush();
    await act(async () => r.current.timer.stop());
    await flush();
    expect(dismissedOngoing()).toBeGreaterThanOrEqual(1);
  });

  it("time's up -> removed; collect -> stays removed", async () => {
    const r = await setup({ settings: { focusMin: 25 } });
    await act(async () => r.current.timer.startFocus());
    await flush();
    await advance(25 * MIN);
    expect(r.current.store.state.active?.timeUp).toBe(true);
    expect(dismissedOngoing()).toBeGreaterThanOrEqual(1);
    const n = ongoingPosts().length;
    await act(async () => r.current.timer.done());
    await flush();
    expect(r.current.timer.reward?.success).toBe(true);
    expect(ongoingPosts()).toHaveLength(n);
  });

  it('strict fail -> removed; the note itself never counts as leaving', async () => {
    const r = await setup({ settings: { strict: true } });
    await act(async () => r.current.timer.startFocus());
    await flush();
    expect(ongoingPosts()).toHaveLength(1);
    await advance(MIN); // posting the note did not fail the session
    expect(r.current.timer.reward).toBeNull();
    expect(r.current.store.state.active?.leftAt ?? null).toBeNull();
    await act(async () => appStateHandler!('background'));
    await advance(15_000);
    await act(async () => appStateHandler!('active'));
    await flush();
    expect(r.current.timer.reward?.success).toBe(false);
    expect(dismissedOngoing()).toBeGreaterThanOrEqual(1);
  });

  it('setting off -> never posted, but the time\'s-up note still is', async () => {
    const r = await setup({ settings: { ongoingNotif: false } });
    await act(async () => r.current.timer.startFocus());
    await flush();
    expect(ongoingPosts()).toHaveLength(0);
    expect(timeUpPosts()).toHaveLength(1);
  });

  it('turning the setting off mid-session removes it', async () => {
    const r = await setup();
    await act(async () => r.current.timer.startFocus());
    await flush();
    expect(ongoingPosts()).toHaveLength(1);
    await act(async () => r.current.store.dispatch({ type: 'SETTINGS', settings: { ongoingNotif: false } }));
    await flush();
    expect(dismissedOngoing()).toBeGreaterThanOrEqual(1);
    expect(r.current.store.state.active).not.toBeNull();
  });

  it('permission denied -> nothing posted, timer still runs', async () => {
    const r = await setup();
    (Notifications.getPermissionsAsync as jest.Mock).mockResolvedValue({ granted: false, status: 'denied' });
    await act(async () => r.current.timer.startFocus());
    await flush();
    expect(ongoingPosts()).toHaveLength(0);
    expect(r.current.store.state.active?.kind).toBe('focus');
    (Notifications.getPermissionsAsync as jest.Mock).mockResolvedValue({ granted: true, status: 'granted' });
  });

  it('breaks get no note', async () => {
    const r = await setup();
    await act(async () => r.current.timer.startBreak());
    await flush();
    expect(r.current.store.state.active?.kind).toBe('break');
    expect(ongoingPosts()).toHaveLength(0);
  });
});

// ---------------------------------------------------------------- shared screen helpers
let latest: State;
function Probe() {
  latest = useStore().state;
  return null;
}
async function renderScreen(el: React.ReactElement, saved: Record<string, any> = {}) {
  await seed(saved);
  const view = await render(
    <StoreProvider>
      {el}
      <Probe />
    </StoreProvider>,
  );
  await flush();
  expect(latest.loaded).toBe(true);
  return view;
}
/** Captures Alert.alert calls; returns the list. */
function spyAlerts() {
  const calls: { title?: string | null; msg?: string | null; buttons?: AlertButton[] }[] = [];
  jest.spyOn(Alert, 'alert').mockImplementation((title, msg, buttons) => {
    calls.push({ title, msg, buttons });
  });
  return calls;
}

// ---------------------------------------------------------------- wallpaper screen
describe('WallpaperScreen', () => {
  it('save: permission granted -> capture 1080x2340 -> saved to gallery -> temp file deleted', async () => {
    const deleted = trackDeletes();
    const alerts = spyAlerts();
    const view = await renderScreen(<WallpaperScreen />);
    await fireEvent.press(screen.getByText('Save to gallery'));
    await flush();
    expect(captureRef).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ format: 'png', width: 1080, height: 2340 }));
    expect((MediaLibrary.requestPermissionsAsync as jest.Mock).mock.calls[0][0]).toBe(true);
    expect(MediaLibrary.Asset.create).toHaveBeenCalledWith('file:///tmp/capture.png');
    expect(deleted).toContain('file:///tmp/capture.png');
    expect(alerts.at(-1)?.title).toMatch(/gallery/i);
    view.unmount();
  });

  it('save: permission denied -> nothing saved, "Share instead" shares it; temp files deleted', async () => {
    (MediaLibrary.requestPermissionsAsync as jest.Mock).mockResolvedValueOnce({ granted: false, canAskAgain: true, status: 'denied' });
    const deleted = trackDeletes();
    const alerts = spyAlerts();
    const view = await renderScreen(<WallpaperScreen />);
    await fireEvent.press(screen.getByText('Save to gallery'));
    await flush();
    expect(MediaLibrary.Asset.create).not.toHaveBeenCalled();
    expect(deleted).toContain('file:///tmp/capture.png');
    const shareBtn = alerts.at(-1)?.buttons?.find((b) => b.text === 'Share instead');
    expect(shareBtn).toBeTruthy();
    await act(async () => shareBtn!.onPress!());
    await advance(10);
    expect(Sharing.shareAsync).toHaveBeenCalledWith('file:///tmp/capture.png', expect.objectContaining({ mimeType: 'image/png' }));
    // The shared copy is kept for the other app (cleaned on the next capture / screen open)
    expect(deleted.filter((u) => u === 'file:///tmp/capture.png').length).toBe(1);
    view.unmount();
  });

  it('share: opens the share sheet, keeps the temp file for now (no gallery permission asked)', async () => {
    spyAlerts();
    const view = await renderScreen(<WallpaperScreen />); // (cleans the previous test's leftover share)
    const deleted = trackDeletes();
    await fireEvent.press(screen.getByText('Share'));
    await flush();
    expect(Sharing.shareAsync).toHaveBeenCalledWith('file:///tmp/capture.png', expect.anything());
    expect(MediaLibrary.requestPermissionsAsync).not.toHaveBeenCalled();
    expect(deleted).not.toContain('file:///tmp/capture.png');
    view.unmount();
  });

  it('capture fails -> friendly message, nothing saved, no crash', async () => {
    (captureRef as jest.Mock).mockRejectedValueOnce(new Error('no'));
    const alerts = spyAlerts();
    const view = await renderScreen(<WallpaperScreen />);
    await fireEvent.press(screen.getByText('Save to gallery'));
    await flush();
    expect(MediaLibrary.Asset.create).not.toHaveBeenCalled();
    expect(alerts.at(-1)?.msg).toMatch(/dropped his brush/);
    view.unmount();
  });

  it('watermark for free users, none for Pro', async () => {
    let view = await renderScreen(<WallpaperScreen />);
    expect(screen.queryByText('Hobodoro')).toBeTruthy();
    view.unmount();
    await AsyncStorage.clear();
    view = await renderScreen(<WallpaperScreen />, { entitlements: PRO });
    expect(screen.queryByText('Hobodoro')).toBeNull();
    view.unmount();
  });

  it('during focus: on-duty hint and saving does nothing', async () => {
    const view = await renderScreen(<WallpaperScreen />, {
      active: { kind: 'focus', mode: 'countdown', startedAt: T0, endsAt: T0 + 25 * MIN, minutes: 25, runFrom: T0, baseMs: 0, pausedAt: null, pauses: 0, timeUp: false, keepGoing: false, long: false },
    });
    expect(screen.getByText(/doesn't pose while on duty/)).toBeTruthy();
    await fireEvent.press(screen.getByText('Save to gallery'));
    await flush();
    expect(captureRef).not.toHaveBeenCalled();
    view.unmount();
  });
});

// ---------------------------------------------------------------- background picker in Settings
describe('Settings background picker', () => {
  const picker = ImagePicker.launchImageLibraryAsync as jest.Mock;

  it('free user: "Your photo" opens the Private Club, picker never opens, nothing changes', async () => {
    const view = await renderScreen(<SettingsScreen />);
    await fireEvent.press(screen.getByLabelText('Your photo'));
    await flush();
    expect(picker).not.toHaveBeenCalled();
    expect(screen.getByText(/Members only/)).toBeTruthy();
    expect(latest.settings.bgUri).toBeNull();
    view.unmount();
  });

  it('Pro: cancel -> no change, no message', async () => {
    const alerts = spyAlerts();
    const view = await renderScreen(<SettingsScreen />, { entitlements: PRO, settings: { bgUri: BG } });
    const deleted = trackDeletes();
    await fireEvent.press(screen.getByLabelText('Your photo'));
    await flush();
    expect(picker).toHaveBeenCalled();
    expect(latest.settings.bgUri).toBe(BG);
    expect(deleted).toEqual([]);
    expect(alerts).toHaveLength(0);
    view.unmount();
  });

  it('Pro: success -> file copied, state updated, old copy deleted', async () => {
    picker.mockResolvedValueOnce({ canceled: false, assets: [{ uri: 'file:///picker/new.jpg' }] });
    const copies: string[] = [];
    jest.spyOn(require('expo-file-system').File.prototype, 'copy').mockImplementation(function (this: { uri: string }) {
      copies.push(this.uri);
      return Promise.resolve();
    });
    const view = await renderScreen(<SettingsScreen />, { entitlements: PRO, settings: { bgUri: BG } });
    const deleted = trackDeletes();
    await fireEvent.press(screen.getByLabelText('Your photo'));
    await flush();
    expect(copies).toEqual(['file:///picker/new.jpg']);
    expect(latest.settings.bgUri).toMatch(/^file:\/\/\/docs\/backgrounds\/bg-\d+\.jpg$/);
    expect(latest.settings.bgUri).not.toBe(BG);
    expect(deleted).toEqual([BG]);
    view.unmount();
  });

  it('Pro: copy fails -> old background kept, "didn\'t make it" message', async () => {
    picker.mockResolvedValueOnce({ canceled: false, assets: [{ uri: 'file:///picker/new.jpg' }] });
    jest.spyOn(require('expo-file-system').File.prototype, 'copy').mockRejectedValueOnce(new Error('full'));
    const alerts = spyAlerts();
    const view = await renderScreen(<SettingsScreen />, { entitlements: PRO, settings: { bgUri: BG } });
    await fireEvent.press(screen.getByLabelText('Your photo'));
    await flush();
    expect(latest.settings.bgUri).toBe(BG);
    expect(alerts.at(-1)?.title).toBe("Photo didn't make it");
    view.unmount();
  });

  it('"The park" -> park again, file deleted', async () => {
    const view = await renderScreen(<SettingsScreen />, { entitlements: PRO, settings: { bgUri: BG } });
    const deleted = trackDeletes();
    await fireEvent.press(screen.getByLabelText('The park'));
    await flush();
    expect(latest.settings.bgUri).toBeNull();
    expect(deleted).toEqual([BG]);
    view.unmount();
  });

  it('Reset all progress deletes the copied background', async () => {
    const alerts = spyAlerts();
    const view = await renderScreen(<SettingsScreen />, { entitlements: PRO, settings: { bgUri: BG, palette: 'midnight' } });
    const deleted = trackDeletes();
    await fireEvent.press(screen.getByText('Reset all progress'));
    const btn = alerts.at(-1)?.buttons?.find((b) => b.style === 'destructive');
    await act(async () => btn!.onPress!());
    await flush();
    expect(deleted).toEqual([BG]);
    expect(latest.settings).toMatchObject({ bgUri: null, palette: 'park' });
    view.unmount();
  });

  it('during focus the picker cannot open', async () => {
    const view = await renderScreen(<SettingsScreen />, {
      entitlements: PRO,
      active: { kind: 'focus', mode: 'countdown', startedAt: T0, endsAt: T0 + 25 * MIN, minutes: 25, runFrom: T0, baseMs: 0, pausedAt: null, pauses: 0, timeUp: false, keepGoing: false, long: false },
    });
    await fireEvent.press(screen.getByLabelText('Your photo'));
    await flush();
    expect(picker).not.toHaveBeenCalled();
    view.unmount();
  });
});
