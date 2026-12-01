// Phase 3b app blocker: pure rules, save migration v7 -> v8, reducer lock, and the native wrapper's
// Expo Go guard. Spec: docs/specs/phase-3b.md section 5.

import * as RN from 'react-native';

import { loadAppBlocker } from '../modules/app-blocker';
import {
  _resetBlockerForTests,
  blockerAvailable,
  hasUsageAccess,
  isBlockingRunning,
  listLaunchableApps,
  openUsageAccessSettings,
  protectedPackages,
  startBlocking,
  stopBlocking,
} from '../src/blocker/native';
import {
  BlockerTimer,
  DEFAULT_BLOCKER,
  NEVER_BLOCK,
  OWN_PACKAGE,
  blockUntil,
  blockedAppName,
  blockerPlan,
  cleanBlockList,
  cleanBlocker,
  sessionWantsBlocking,
} from '../src/blocker/rules';
import { SCHEMA_VERSION, State, initialState, migrate, reducer } from '../src/state/store';

Object.defineProperty(RN.Platform, 'OS', { value: 'android', configurable: true });

const T0 = new Date(2026, 10, 30, 9, 0, 0).getTime();
const MIN = 60_000;
const IG = 'com.instagram.android';
const YT = 'com.google.android.youtube';
const ON = { enabled: true, list: [IG, YT], disclosureAccepted: true };

const focus = (over: Partial<BlockerTimer> = {}): BlockerTimer => ({
  kind: 'focus',
  mode: 'countdown',
  startedAt: T0,
  endsAt: T0 + 25 * MIN,
  pausedAt: null,
  timeUp: false,
  ...over,
});
const plan = (over: Partial<Parameters<typeof blockerPlan>[0]> = {}, now = T0 + MIN) =>
  blockerPlan({ blocker: ON, active: focus(), maxPauseMs: 10 * MIN, hasAccess: true, ...over }, now);

// ---------------------------------------------------------------- when should blocking run
describe('sessionWantsBlocking / blockerPlan: when blocking runs', () => {
  it('focus (countdown and count-up) and paused focus: yes', () => {
    expect(sessionWantsBlocking(focus())).toBe(true);
    expect(sessionWantsBlocking(focus({ mode: 'countup' }))).toBe(true);
    expect(sessionWantsBlocking(focus({ pausedAt: T0 + MIN }))).toBe(true);
    expect(plan().run).toBe(true);
    expect(plan({ active: focus({ pausedAt: T0 + MIN }) }).run).toBe(true);
  });

  it('break, time up, idle (finished / failed / given up = no session): no', () => {
    expect(sessionWantsBlocking(focus({ kind: 'break' }))).toBe(false);
    expect(sessionWantsBlocking(focus({ timeUp: true }))).toBe(false);
    expect(sessionWantsBlocking(null)).toBe(false);
    expect(sessionWantsBlocking(undefined)).toBe(false);
    expect(plan({ active: focus({ kind: 'break' }) }).run).toBe(false);
    expect(plan({ active: focus({ timeUp: true }) }).run).toBe(false);
    expect(plan({ active: null }).run).toBe(false);
  });

  it('off when disabled, disclosure not accepted, or no Usage access', () => {
    expect(plan({ blocker: { ...ON, enabled: false } }).run).toBe(false);
    expect(plan({ blocker: { ...ON, disclosureAccepted: false } }).run).toBe(false);
    expect(plan({ hasAccess: false }).run).toBe(false);
  });

  it('empty list -> off; list of only never-blockable apps -> off', () => {
    expect(plan({ blocker: { ...ON, list: [] } }).run).toBe(false);
    expect(plan({ blocker: { ...ON, list: [OWN_PACKAGE, 'com.android.settings'] } }).run).toBe(false);
    expect(plan({ blocker: { ...ON, list: ['com.vendor.launcher'] }, protectedPkgs: ['com.vendor.launcher'] }).run).toBe(false);
  });

  it('packages are cleaned; end time = session end + slack; key stable across ticks', () => {
    const p = plan({ blocker: { ...ON, list: [IG, IG, OWN_PACKAGE, YT] } });
    expect(p).toMatchObject({ run: true, packages: [IG, YT], endsAt: T0 + 25 * MIN + 5_000 });
    const later = plan({ blocker: { ...ON, list: [IG, IG, OWN_PACKAGE, YT] } }, T0 + 2 * MIN);
    expect(later.run && p.run && later.key === p.key).toBe(true);
  });

  it('paused: service stays on long enough for the longest pause plus the time left', () => {
    const pausedAt = T0 + 5 * MIN;
    const a = focus({ pausedAt });
    expect(blockUntil(a, 10 * MIN, pausedAt)).toBe(pausedAt + 10 * MIN + 20 * MIN + 5_000);
    // Pause already longer than allowed: counts from now
    expect(blockUntil(a, 10 * MIN, pausedAt + 15 * MIN)).toBe(pausedAt + 15 * MIN + 20 * MIN + 5_000);
    const p = plan({ active: a }, pausedAt);
    const running = plan({}, pausedAt);
    expect(p.run && running.run && p.key !== running.key).toBe(true); // pause = new instructions
  });
});

// ---------------------------------------------------------------- block list rules
describe('cleanBlockList / cleanBlocker', () => {
  it('never-blockable apps are excluded (own app, Expo Go, settings, dialers, launchers, emergency)', () => {
    expect(NEVER_BLOCK).toEqual(
      expect.arrayContaining([OWN_PACKAGE, 'com.android.settings', 'com.google.android.dialer', 'com.android.emergency', 'com.android.launcher3']),
    );
    expect(cleanBlockList([...NEVER_BLOCK, IG])).toEqual([IG]);
  });

  it('runtime-protected packages (phone launcher/dialer) are excluded too', () => {
    expect(cleanBlockList([IG, 'com.miui.home'], ['com.miui.home'])).toEqual([IG]);
  });

  it('duplicates removed, garbage dropped, uninstalled apps dropped when the installed list is known', () => {
    expect(cleanBlockList([IG, IG, 'nope', 42, null, '', YT])).toEqual([IG, YT]);
    expect(cleanBlockList([IG, YT], [], [YT])).toEqual([YT]);
    expect(cleanBlockList('instagram')).toEqual([]);
  });

  it('cleanBlocker turns any old value into safe settings', () => {
    expect(cleanBlocker(undefined)).toEqual(DEFAULT_BLOCKER);
    expect(cleanBlocker('yes')).toEqual(DEFAULT_BLOCKER);
    expect(cleanBlocker([1])).toEqual(DEFAULT_BLOCKER);
    expect(cleanBlocker({ enabled: 'true', list: [IG, OWN_PACKAGE], disclosureAccepted: 1 })).toEqual({
      enabled: false,
      list: [IG],
      disclosureAccepted: false,
    });
  });
});

describe('blockedAppName (deep link label)', () => {
  it('label first, then package, then a generic word', () => {
    expect(blockedAppName('Instagram', IG)).toBe('Instagram');
    expect(blockedAppName(['TikTok', 'x'], undefined)).toBe('TikTok');
    expect(blockedAppName('  ', IG)).toBe(IG);
    expect(blockedAppName(undefined, undefined)).toBe('that app');
  });
});

// ---------------------------------------------------------------- migration + reducer
describe('migrate v7 -> v8 (blocker)', () => {
  it('a v7 save gets the blocker off, empty list, disclosure not accepted; other settings kept', () => {
    const s = migrate({ schemaVersion: 7, caps: 9, settings: { focusMin: 40, appIcon: 'classic' } });
    expect(s.settings.blocker).toEqual({ enabled: false, list: [], disclosureAccepted: false });
    expect(s.settings.focusMin).toBe(40);
    expect(s.caps).toBe(9);
    expect(s.schemaVersion).toBe(SCHEMA_VERSION);
    expect(SCHEMA_VERSION).toBeGreaterThanOrEqual(8);
  });

  it('a v8 save keeps its blocker (cleaned); fresh state has the defaults', () => {
    const s = migrate({ schemaVersion: 8, settings: { blocker: { enabled: true, list: [IG, IG, OWN_PACKAGE], disclosureAccepted: true } } });
    expect(s.settings.blocker).toEqual({ enabled: true, list: [IG], disclosureAccepted: true });
    expect(initialState.settings.blocker).toEqual(DEFAULT_BLOCKER);
    expect(migrate(s)).toEqual(s);
  });
});

describe('reducer: blocker settings locked during focus', () => {
  const mk = (active: unknown): State => ({ ...initialState, loaded: true, active: active as State['active'], settings: { ...initialState.settings, blocker: ON } });
  it('focus: switching off or editing the list is ignored', () => {
    const s = mk({ ...focus(), minutes: 25, runFrom: T0, baseMs: 0, pauses: 0, keepGoing: false, long: false });
    expect(reducer(s, { type: 'SETTINGS', settings: { blocker: { ...ON, enabled: false } } }).settings.blocker).toEqual(ON);
    expect(reducer(s, { type: 'SETTINGS', settings: { blocker: { ...ON, list: [] } } }).settings.blocker).toEqual(ON);
  });
  it('no session: changes are saved (and cleaned)', () => {
    const s = reducer(mk(null), { type: 'SETTINGS', settings: { blocker: { ...ON, list: [YT, YT, OWN_PACKAGE] } } });
    expect(s.settings.blocker.list).toEqual([YT]);
  });
});

// ---------------------------------------------------------------- native wrapper (Expo Go guard)
describe('native wrapper', () => {
  afterEach(() => {
    (loadAppBlocker as jest.Mock).mockReset();
    (loadAppBlocker as jest.Mock).mockImplementation(() => null);
    Object.defineProperty(RN.Platform, 'OS', { value: 'android', configurable: true });
    _resetBlockerForTests();
  });

  it('module missing (Expo Go): unavailable, every call is a safe no-op', async () => {
    _resetBlockerForTests();
    expect(blockerAvailable()).toBe(false);
    expect(hasUsageAccess()).toBe(false);
    expect(openUsageAccessSettings()).toBe(false);
    expect(await listLaunchableApps()).toEqual([]);
    expect(protectedPackages()).toEqual([]);
    expect(startBlocking([IG], T0, {} as any)).toBe(false);
    expect(() => stopBlocking()).not.toThrow();
    expect(isBlockingRunning()).toBe(false);
  });

  it('loading throws -> treated as missing; never throws', () => {
    (loadAppBlocker as jest.Mock).mockImplementation(() => {
      throw new Error('boom');
    });
    _resetBlockerForTests();
    expect(blockerAvailable()).toBe(false);
  });

  it('not Android -> unavailable even if a module exists', () => {
    (loadAppBlocker as jest.Mock).mockReturnValue({ hasUsageAccess: () => true });
    Object.defineProperty(RN.Platform, 'OS', { value: 'ios', configurable: true });
    _resetBlockerForTests();
    expect(blockerAvailable()).toBe(false);
  });

  it('native errors are swallowed; app labels fall back to the package', async () => {
    const fake = {
      hasUsageAccess: jest.fn(() => {
        throw new Error('x');
      }),
      openUsageAccessSettings: jest.fn(() => true),
      listLaunchableApps: jest.fn(async () => [{ packageName: IG, label: '' }, { label: 'junk' }, null]),
      protectedPackages: jest.fn(() => ['com.miui.home']),
      startBlocking: jest.fn(() => {
        throw new Error('ForegroundServiceStartNotAllowedException');
      }),
      stopBlocking: jest.fn(() => {
        throw new Error('x');
      }),
      isRunning: jest.fn(() => true),
    };
    (loadAppBlocker as jest.Mock).mockReturnValue(fake);
    _resetBlockerForTests();
    expect(blockerAvailable()).toBe(true);
    expect(hasUsageAccess()).toBe(false);
    expect(openUsageAccessSettings()).toBe(true);
    expect(await listLaunchableApps()).toEqual([{ packageName: IG, label: IG }]);
    expect(protectedPackages()).toEqual(['com.miui.home']);
    expect(startBlocking([IG], T0, {} as any)).toBe(false);
    expect(() => stopBlocking()).not.toThrow();
    expect(isBlockingRunning()).toBe(true);
  });
});
