// Phase 3a logic: migrate v5 -> v6, looks (palette/background Pro rules), BG_MISSING,
// wallpaper helpers, background picker helpers, and the "which ongoing note" helper.
// Spec: docs/specs/phase-3a.md. No colors or layout asserted here (ui-designer owns those).

import * as FS from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';
import * as MediaLibrary from 'expo-media-library';
import * as Sharing from 'expo-sharing';
import { captureRef } from 'react-native-view-shot';
import { SCHEMA_VERSION, State, fillActive, initialState, migrate, reducer } from '../src/state/store';
import { backgroundExists, deleteBackground, pickBackground, shownBackground, shownPalette } from '../src/state/looks';
import { WALLPAPER, captureWallpaper, deleteTemp, saveToGallery, shareImage } from '../src/state/wallpaper';
import { wantedOngoing } from '../src/state/timer';

let mockDev = true;
jest.mock('../src/state/devFlag', () => ({ isDevBuild: () => mockDev }));

const T0 = new Date(2026, 10, 30, 14, 10, 0).getTime();
const MIN = 60_000;
const BG = 'file:///docs/backgrounds/bg-1.jpg';
const fmt = (ms: number) => `${new Date(ms).getHours()}:${String(new Date(ms).getMinutes()).padStart(2, '0')}`;

const loaded = (over: Partial<State> = {}): State => ({ ...initialState, loaded: true, ...over });
const withSettings = (s: State, settings: Partial<State['settings']>): State => ({ ...s, settings: { ...s.settings, ...settings } });
const PRO = { pro: true, source: 'dev' as const };
const FREE = { pro: false, source: null };
const focusing = (s: State, over: Partial<ReturnType<typeof fillActive>> = {}): State => ({
  ...s,
  active: fillActive({ kind: 'focus', startedAt: T0, endsAt: T0 + 25 * MIN, minutes: 25, ...over }),
});

/** Records which file URIs the (mocked) File class deleted. */
function trackDeletes() {
  const deleted: string[] = [];
  jest.spyOn((FS as any).File.prototype, 'delete').mockImplementation(function (this: { uri: string }) {
    deleted.push(this.uri);
  });
  return deleted;
}

beforeEach(() => {
  mockDev = true;
  jest.clearAllMocks();
});
afterEach(() => jest.restoreAllMocks());

// ---------------------------------------------------------------- migrate
describe('migrate v5 -> v6', () => {
  const v5 = { schemaVersion: 5, caps: 12, settings: { focusMin: 30, strict: true, notifications: true } };

  it('old v5 save gets the default look and the ongoing note on', () => {
    const s = migrate(v5);
    expect(s.schemaVersion).toBe(SCHEMA_VERSION);
    expect(SCHEMA_VERSION).toBeGreaterThanOrEqual(6);
    expect(s.settings).toMatchObject({ palette: 'park', bgUri: null, ongoingNotif: true, focusMin: 30, strict: true });
    expect(s.caps).toBe(12);
  });

  it('bad values fall back to defaults', () => {
    for (const bad of [
      { palette: 'neon', bgUri: '', ongoingNotif: 'yes' },
      { palette: 42, bgUri: 7, ongoingNotif: null },
      { palette: null, bgUri: {}, ongoingNotif: 1 },
    ]) {
      const s = migrate({ ...v5, settings: { ...v5.settings, ...bad } });
      expect(s.settings.palette).toBe('park');
      expect(s.settings.bgUri).toBeNull();
      expect(s.settings.ongoingNotif).toBe(true);
    }
  });

  it('good v6 values survive', () => {
    const s = migrate({ ...v5, schemaVersion: 6, settings: { ...v5.settings, palette: 'midnight', bgUri: BG, ongoingNotif: false } });
    expect(s.settings).toMatchObject({ palette: 'midnight', bgUri: BG, ongoingNotif: false });
  });

  it('empty or broken saves load with the default look', () => {
    for (const raw of [undefined, null, {}, [], 'junk', { settings: 'junk' }]) {
      expect(migrate(raw).settings).toMatchObject({ palette: 'park', bgUri: null, ongoingNotif: true });
    }
  });

  it('does not change the shared initial state', () => {
    migrate({ settings: { palette: 'library', bgUri: BG, ongoingNotif: false } });
    expect(initialState.settings).toMatchObject({ palette: 'park', bgUri: null, ongoingNotif: true });
  });
});

// ---------------------------------------------------------------- Pro rules
describe('looks and Pro', () => {
  it('a non-Pro user always sees the park look, even with a saved palette/photo', () => {
    const s = withSettings(loaded({ entitlements: FREE }), { palette: 'midnight', bgUri: BG });
    expect(shownPalette(s)).toBe('park');
    expect(shownBackground(s)).toBeUndefined();
  });

  it('Pro sees the saved palette and photo', () => {
    const s = withSettings(loaded({ entitlements: PRO }), { palette: 'tearoom', bgUri: BG });
    expect(shownPalette(s)).toBe('tearoom');
    expect(shownBackground(s)).toBe(BG);
  });

  it('Pro off hides the look but keeps it saved; Pro on brings it back', () => {
    let s = withSettings(loaded({ entitlements: PRO }), { palette: 'library', bgUri: BG });
    s = reducer(s, { type: 'SET_PRO', on: false });
    expect(shownPalette(s)).toBe('park');
    expect(shownBackground(s)).toBeUndefined();
    expect(s.settings).toMatchObject({ palette: 'library', bgUri: BG });
    s = reducer(s, { type: 'SET_PRO', on: true });
    expect(shownPalette(s)).toBe('library');
    expect(shownBackground(s)).toBe(BG);
  });

  it('dev build: the Pro testing toggle works', () => {
    const s = reducer(loaded(), { type: 'SET_PRO', on: true });
    expect(s.entitlements).toEqual(PRO);
  });

  it('release build: the Pro testing toggle does nothing and a saved dev-Pro is dropped', () => {
    mockDev = false;
    const s = reducer(loaded(), { type: 'SET_PRO', on: true });
    expect(s.entitlements.pro).toBe(false);
    const m = migrate({ entitlements: PRO, settings: { palette: 'midnight', bgUri: BG } });
    expect(m.entitlements.pro).toBe(false);
    expect(shownPalette(m)).toBe('park');
    expect(shownBackground(m)).toBeUndefined();
  });

  it('palette and background cannot change during focus (other settings still can)', () => {
    const s = focusing(loaded({ entitlements: PRO }));
    const next = reducer(s, { type: 'SETTINGS', settings: { palette: 'monopoly', bgUri: BG, breakMin: 10 } });
    expect(next.settings.palette).toBe('park');
    expect(next.settings.bgUri).toBeNull();
    expect(next.settings.breakMin).toBe(10);
  });

  it('an unknown palette id is ignored', () => {
    const next = reducer(loaded({ entitlements: PRO }), { type: 'SETTINGS', settings: { palette: 'neon' as any } });
    expect(next.settings.palette).toBe('park');
  });

  it('RESET brings back the park look', () => {
    const s = withSettings(loaded({ entitlements: PRO }), { palette: 'midnight', bgUri: BG, ongoingNotif: false });
    const next = reducer(s, { type: 'RESET' });
    expect(next.settings).toMatchObject({ palette: 'park', bgUri: null, ongoingNotif: true });
  });
});

// ---------------------------------------------------------------- BG_MISSING
describe('missing background file', () => {
  it('BG_MISSING clears bgUri (even during focus) and keeps everything else', () => {
    const s = focusing(withSettings(loaded({ entitlements: PRO, caps: 5 }), { bgUri: BG, palette: 'library' }));
    const next = reducer(s, { type: 'BG_MISSING' });
    expect(next.settings.bgUri).toBeNull();
    expect(next.settings.palette).toBe('library');
    expect(next.caps).toBe(5);
    expect(next.active).toBe(s.active);
  });

  it('BG_MISSING with no photo changes nothing', () => {
    const s = loaded();
    expect(reducer(s, { type: 'BG_MISSING' })).toBe(s);
  });

  it('backgroundExists reports a missing file (and never throws)', () => {
    const fs = require('expo-file-system'); // the real module object (not an import copy), so swapping File reaches looks.ts
    const Orig = fs.File;
    try {
      expect(backgroundExists(BG)).toBe(true);
      fs.File = class extends Orig {
        constructor(...a: any[]) {
          super(...a);
          this.exists = false;
        }
      };
      expect(backgroundExists(BG)).toBe(false);
      fs.File = class {
        constructor() {
          throw new Error('bad uri');
        }
      };
      expect(backgroundExists(BG)).toBe(false);
    } finally {
      fs.File = Orig;
    }
  });
});

// ---------------------------------------------------------------- background picker helpers
describe('pickBackground / deleteBackground', () => {
  const picker = ImagePicker.launchImageLibraryAsync as jest.Mock;

  it('cancel -> cancel, nothing copied', async () => {
    const copy = jest.spyOn((FS as any).File.prototype, 'copy');
    expect(await pickBackground(T0)).toEqual({ kind: 'cancel' });
    expect(copy).not.toHaveBeenCalled();
  });

  it('opens the picker with images only, crop 4:3', async () => {
    await pickBackground(T0);
    expect(picker).toHaveBeenCalledWith(expect.objectContaining({ allowsEditing: true, aspect: [4, 3] }));
    const opts = picker.mock.calls[0][0];
    expect(JSON.stringify(opts.mediaTypes)).toMatch(/image/i);
    expect(opts.quality).toBeGreaterThan(0);
    expect(opts.quality).toBeLessThanOrEqual(0.9);
  });

  it('success copies the photo into backgrounds/ in the document folder', async () => {
    picker.mockResolvedValueOnce({ canceled: false, assets: [{ uri: 'file:///picker/photo.jpg' }] });
    const copies: { from: string; to: string }[] = [];
    jest.spyOn((FS as any).File.prototype, 'copy').mockImplementation(function (this: { uri: string }, dest: any) {
      copies.push({ from: this.uri, to: dest.uri });
      return Promise.resolve();
    });
    const res = await pickBackground(T0);
    expect(res).toEqual({ kind: 'picked', uri: `file:///docs/backgrounds/bg-${T0}.jpg` });
    expect(copies).toEqual([{ from: 'file:///picker/photo.jpg', to: `file:///docs/backgrounds/bg-${T0}.jpg` }]);
  });

  it('copy failure -> error (old background kept by the caller)', async () => {
    picker.mockResolvedValueOnce({ canceled: false, assets: [{ uri: 'file:///picker/photo.jpg' }] });
    jest.spyOn((FS as any).File.prototype, 'copy').mockRejectedValueOnce(new Error('no space'));
    expect(await pickBackground(T0)).toEqual({ kind: 'error' });
  });

  it('picker crash -> error', async () => {
    picker.mockRejectedValueOnce(new Error('boom'));
    expect(await pickBackground(T0)).toEqual({ kind: 'error' });
  });

  it('deleteBackground deletes only our own copies', () => {
    const deleted = trackDeletes();
    deleteBackground(BG);
    deleteBackground(null);
    deleteBackground(undefined);
    deleteBackground('file:///picker/photo.jpg');
    expect(deleted).toEqual([BG]);
  });
});

// ---------------------------------------------------------------- wallpaper helpers
describe('wallpaper helpers', () => {
  it('captures a 1080 x 2340 PNG', async () => {
    const ref = { current: {} as any };
    expect(await captureWallpaper(ref)).toBe('file:///tmp/capture.png');
    expect(WALLPAPER).toEqual({ width: 1080, height: 2340 });
    expect(captureRef).toHaveBeenCalledWith(ref, expect.objectContaining({ format: 'png', width: 1080, height: 2340 }));
  });

  it('capture failure -> null (no crash)', async () => {
    (captureRef as jest.Mock).mockRejectedValueOnce(new Error('no'));
    expect(await captureWallpaper({ current: null })).toBeNull();
  });

  it('save: asks for write-only permission, then saves to the gallery', async () => {
    expect(await saveToGallery('file:///tmp/a.png')).toBe('saved');
    expect((MediaLibrary.requestPermissionsAsync as jest.Mock).mock.calls[0][0]).toBe(true);
    expect(MediaLibrary.Asset.create).toHaveBeenCalledWith('file:///tmp/a.png');
  });

  it('save: denied -> denied; denied forever -> blocked; nothing saved', async () => {
    const req = MediaLibrary.requestPermissionsAsync as jest.Mock;
    req.mockResolvedValueOnce({ granted: false, canAskAgain: true, status: 'denied' });
    expect(await saveToGallery('file:///tmp/a.png')).toBe('denied');
    req.mockResolvedValueOnce({ granted: false, canAskAgain: false, status: 'denied' });
    expect(await saveToGallery('file:///tmp/a.png')).toBe('blocked');
    expect(MediaLibrary.Asset.create).not.toHaveBeenCalled();
  });

  it('save: gallery error -> error', async () => {
    (MediaLibrary.Asset.create as jest.Mock).mockRejectedValueOnce(new Error('full'));
    expect(await saveToGallery('file:///tmp/a.png')).toBe('error');
  });

  it('share opens the share sheet with the PNG; unavailable -> false', async () => {
    expect(await shareImage('file:///tmp/a.png', 'Share')).toBe(true);
    expect(Sharing.shareAsync).toHaveBeenCalledWith('file:///tmp/a.png', expect.objectContaining({ mimeType: 'image/png' }));
    (Sharing.isAvailableAsync as jest.Mock).mockResolvedValueOnce(false);
    expect(await shareImage('file:///tmp/a.png', 'Share')).toBe(false);
  });

  it('deleteTemp deletes the file and ignores null', () => {
    const deleted = trackDeletes();
    deleteTemp(null);
    deleteTemp('file:///tmp/a.png');
    expect(deleted).toEqual(['file:///tmp/a.png']);
  });
});

// ---------------------------------------------------------------- wantedOngoing
describe('wantedOngoing (which always-visible note should exist)', () => {
  const on = withSettings(loaded(), { notifications: true, ongoingNotif: true });

  it('none when idle', () => {
    expect(wantedOngoing(on, fmt)).toBeNull();
  });

  it('countdown focus: "wakes up at <end time>"', () => {
    const w = wantedOngoing(focusing(on), fmt)!;
    expect(w.title).toBe('Sir Reginald wakes up at 14:35');
    expect(w.body.length).toBeGreaterThan(0);
  });

  it('paused: tea break text, new key; resume with a later end time: new time', () => {
    const run = wantedOngoing(focusing(on), fmt)!;
    const paused = wantedOngoing(focusing(on, { pausedAt: T0 + MIN, pauses: 1 }), fmt)!;
    expect(paused.title).toMatch(/tea break/);
    expect(paused.key).not.toBe(run.key);
    const resumed = wantedOngoing(focusing(on, { pauses: 1, endsAt: T0 + 28 * MIN }), fmt)!;
    expect(resumed.title).toBe('Sir Reginald wakes up at 14:38');
    expect(resumed.key).not.toBe(run.key);
  });

  it('count-up: "napping on the clock", with the start time', () => {
    const w = wantedOngoing(focusing(on, { mode: 'countup', minutes: 0 }), fmt)!;
    expect(w.title).toMatch(/napping on the clock/);
    expect(w.body).toMatch(/14:10/);
  });

  it('none for breaks, time up, setting off or notifications off', () => {
    expect(wantedOngoing({ ...on, active: fillActive({ kind: 'break', startedAt: T0, endsAt: T0 + 5 * MIN, minutes: 5 }) }, fmt)).toBeNull();
    expect(wantedOngoing(focusing(on, { timeUp: true }), fmt)).toBeNull();
    expect(wantedOngoing(focusing(withSettings(on, { ongoingNotif: false })), fmt)).toBeNull();
    expect(wantedOngoing(focusing(withSettings(on, { notifications: false })), fmt)).toBeNull();
  });

  it('uses the active buddy name / custom hobo name', () => {
    const w = wantedOngoing(focusing({ ...on, hoboName: 'Lord Bartholomew' }), fmt)!;
    expect(w.title).toMatch(/^Lord Bartholomew wakes up at/);
  });

  it('same state -> same key (no needless re-posting)', () => {
    expect(wantedOngoing(focusing(on), fmt)!.key).toBe(wantedOngoing(focusing(on), fmt)!.key);
  });
});
