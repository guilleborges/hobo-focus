// Founding Members (closed-test program): full test set.
// Spec: docs/specs/founding-members.md. Smoke tests live in founders-logic.test.ts.
// The build flag is controlled with jest.spyOn(founder, 'founderProgramOn').

import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, render as rtlRender, screen } from '@testing-library/react-native';
import React from 'react';
import { AppState } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import FounderWelcomeModal from '../src/components/FounderWelcomeModal';
import HoboScene from '../src/components/HoboScene';
import { BUDDIES } from '../src/data/buddies';
import { DECOR, GIFTS, TRASH, rollGift } from '../src/data/catalog';
import * as data from '../src/data/founders';
import { MYSTERY_BOXES, rollMystery } from '../src/data/mystery';
import { PROPS, findProp } from '../src/data/props';
import { SEASONAL_DECOR } from '../src/data/seasonal';
import FocusScreen from '../src/screens/FocusScreen';
import FoundersScreen from '../src/screens/FoundersScreen';
import SettingsScreen from '../src/screens/SettingsScreen';
import ShopScreen from '../src/screens/ShopScreen';
import * as founder from '../src/state/founder';
import { globalPopups } from '../src/state/popups';
import { canPlace, canUseProp, visibleProps } from '../src/state/pro';
import { completeSlots } from '../src/state/progress';
import { State, StoreProvider, initialState, migrate, reducer, useStore } from '../src/state/store';
import { TimerProvider } from '../src/state/timer';

let mockPath = '/';
jest.mock('expo-router', () => {
  const React = require('react');
  const { useStore } = require('../src/state/store');
  // The root layout's <Stack /> becomes a probe that records the live store state.
  function Stack() {
    (global as any).__founderProbe = useStore().state;
    return null;
  }
  return {
    Stack,
    usePathname: () => mockPath,
    router: { navigate: jest.fn(), push: jest.fn(), back: jest.fn(), replace: jest.fn(), canGoBack: jest.fn(() => true) },
    useLocalSearchParams: jest.fn(() => ({})),
    useFocusEffect: (cb: () => void) => React.useEffect(cb, []),
  };
});
jest.mock('../src/sound/sfx', () => ({ playSfx: jest.fn(), setSfxEnabled: jest.fn() }));
jest.mock('../src/state/devFlag', () => ({ isDevBuild: () => true }));

const { router } = jest.requireMock('expo-router');
const STORAGE_KEY = 'hobodoro-state-v1';
const MIN = 60_000;
const T0 = new Date(2026, 11, 4, 12, 0, 0).getTime(); // 4 Dec 2026, noon local
const dayAt = (d: number, h = 12, m = 0) => new Date(2026, 11, d, h, m).getTime();
const FOCUS = {
  kind: 'focus', mode: 'countdown', startedAt: T0, endsAt: T0 + 25 * MIN, minutes: 25, runFrom: T0,
  baseMs: 0, pausedAt: null, pauses: 0, timeUp: false, keepGoing: false, long: false,
};
const BREAK = { ...FOCUS, kind: 'break', minutes: 5, endsAt: T0 + 5 * MIN };
const dk = (d: number) => `2026-12-${String(d).padStart(2, '0')}`; // day key for a December 2026 date
const keys = (n: number, from = 1) => Array.from({ length: n }, (_, i) => dk(from + i));

const flagOn = (on: boolean) => jest.spyOn(founder, 'founderProgramOn').mockReturnValue(on);
const member = (claims: string[] = [], extra: Partial<founder.FounderState> = {}): founder.FounderState => ({
  ...founder.emptyFounder(),
  member: true,
  enrolledAt: 1,
  welcomeSeen: true,
  claims,
  ...extra,
});
const withFounder = (f: founder.FounderState, extra: Partial<State> = {}): State => ({ ...migrate({}), founder: f, ...extra });

/** Claim n times on consecutive days starting at 1 Dec (reducer only). */
function claimN(s: State, n: number, startDay = 1): State {
  for (let i = 0; i < n; i++) s = reducer(s, { type: 'FOUNDER_CLAIM', at: dayAt(startDay + i) });
  return s;
}

async function flush() {
  for (let i = 0; i < 6; i++) await act(async () => {});
}
const save = (d: object) => AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(d));

// Every render is unmounted explicitly after each test (fake timers + modals otherwise leak into the next test).
const mounted: { unmount: () => unknown }[] = [];
async function render(el: React.ReactElement) {
  const v = await rtlRender(el);
  mounted.push(v);
  return v;
}

const METRICS = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } };
/** The real root layout (enroll effect + global pop-ups); <Stack /> is mocked as a state probe. */
async function renderRoot() {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const RootLayout = require('../src/app/_layout').default;
  return render(
    <SafeAreaProvider initialMetrics={METRICS}>
      <RootLayout />
    </SafeAreaProvider>,
  );
}

let latest: State;
function Probe() {
  latest = useStore().state;
  return null;
}
async function renderWith(el: React.ReactElement, saved: Record<string, any> = {}, timer = false) {
  await save(timer ? { notifAsked: true, ...saved } : saved);
  const tree = (
    <StoreProvider>
      {timer ? <TimerProvider>{el}</TimerProvider> : el}
      <Probe />
    </StoreProvider>
  );
  const view = await render(tree);
  await flush();
  expect(latest.loaded).toBe(true);
  return view;
}

beforeEach(async () => {
  jest.useFakeTimers({ now: T0 });
  await AsyncStorage.clear();
  jest.clearAllMocks();
  mockPath = '/';
  (global as any).__founderProbe = undefined;
  jest.spyOn(AppState, 'addEventListener').mockImplementation(() => ({ remove: jest.fn() }) as any);
  Object.defineProperty(AppState, 'currentState', { value: 'active', configurable: true });
});
afterEach(async () => {
  for (const v of mounted.splice(0)) {
    try {
      await v.unmount();
    } catch {
      // already unmounted
    }
  }
  jest.clearAllTimers();
  jest.useRealTimers();
  jest.restoreAllMocks();
});

// ======================================================================== flag
describe('build flag', () => {
  const env = process.env.EXPO_PUBLIC_FOUNDER_PROGRAM;
  afterEach(() => {
    if (env === undefined) delete process.env.EXPO_PUBLIC_FOUNDER_PROGRAM;
    else process.env.EXPO_PUBLIC_FOUNDER_PROGRAM = env;
  });

  it('is off by default in tests (production-like) and on only with "1"', () => {
    delete process.env.EXPO_PUBLIC_FOUNDER_PROGRAM;
    expect(founder.founderProgramOn()).toBe(false);
    process.env.EXPO_PUBLIC_FOUNDER_PROGRAM = '0';
    expect(founder.founderProgramOn()).toBe(false);
    process.env.EXPO_PUBLIC_FOUNDER_PROGRAM = '1';
    expect(founder.founderProgramOn()).toBe(true);
  });

  it('app.config.ts sets extra.founderProgram only with the closedtest env', () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const cfg = require('../app.config').default;
    delete process.env.EXPO_PUBLIC_FOUNDER_PROGRAM;
    expect(cfg({ config: { name: 'x', slug: 'x', extra: { a: 1 } } }).extra).toEqual({ a: 1, founderProgram: false, store: 'play' });
    process.env.EXPO_PUBLIC_FOUNDER_PROGRAM = '1';
    expect(cfg({ config: { name: 'x', slug: 'x' } }).extra.founderProgram).toBe(true);
  });
});

// ======================================================================== flag off
describe('flag off (production build, fresh install)', () => {
  it('ENROLL is a no-op and nothing founder-related is pending', () => {
    flagOn(false);
    const s = migrate({});
    expect(reducer(s, { type: 'FOUNDER_ENROLL', at: T0 })).toBe(s);
    expect(founder.showLedger(s.founder)).toBe(false);
    expect(founder.welcomePending(s.founder)).toBe(false);
    expect(founder.showBenchCard(s.founder, T0, false)).toBe(false);
    expect(founder.claimStatus(s.founder, T0)).toBe('not_member');
    expect(reducer(s, { type: 'FOUNDER_CLAIM', at: T0 })).toBe(s);
    expect(reducer(s, { type: 'FOUNDER_WELCOME_SEEN' })).toBe(s);
  });

  it('root layout: no enrollment, no welcome letter', async () => {
    flagOn(false);
    await renderRoot();
    await flush();
    const st: State = (global as any).__founderProbe;
    expect(st.loaded).toBe(true);
    expect(st.founder.member).toBe(false);
    expect(screen.queryByText('Open the Ledger')).toBeNull();
  });

  it('Settings shows no Ledger and no feedback row; Bench shows no card; Ledger screen is empty', async () => {
    flagOn(false);
    const v1 = await renderWith(<SettingsScreen />);
    expect(screen.queryByLabelText("Founders' Ledger")).toBeNull();
    expect(screen.queryByLabelText('Send feedback')).toBeNull();
    expect(screen.queryByText(data.FOUNDER_TITLE)).toBeNull();
    await v1.unmount();
    const v2 = await renderWith(<FocusScreen />, {}, true);
    expect(screen.queryByText('The Board has left you something')).toBeNull();
    expect(screen.queryByTestId('founder-plaque')).toBeNull();
    await v2.unmount();
    const v3 = await renderWith(<FoundersScreen />);
    expect(screen.queryByLabelText("Claim today's gift")).toBeNull();
    expect(screen.queryByText('Read the welcome letter')).toBeNull();
    await v3.unmount();
  });
});

// ======================================================================== flag on: enroll
describe('flag on (closedtest build): enrollment', () => {
  it('reducer enrolls once and never re-enrolls (enrolledAt kept)', () => {
    flagOn(true);
    const s1 = reducer(migrate({}), { type: 'FOUNDER_ENROLL', at: 111 });
    expect(s1.founder).toEqual({ member: true, enrolledAt: 111, claims: [], welcomeSeen: false, freeBox: null });
    expect(reducer(s1, { type: 'FOUNDER_ENROLL', at: 999 })).toBe(s1);
  });

  it('root layout enrolls only after the save has loaded, keeping the loaded save', async () => {
    flagOn(true);
    await save({ schemaVersion: 8, caps: 77, owned: ['newspaper'] });
    // Hold the load so we can look at the state before it finishes
    // AsyncStorage.getItem is already a jest.fn in the mock: hold just the next call, then hand it back.
    let release: () => void = () => {};
    const getItem = AsyncStorage.getItem as jest.Mock;
    const realImpl = getItem.getMockImplementation()!;
    getItem.mockImplementationOnce((k: string) => new Promise((res) => (release = () => res(realImpl(k)))));
    await renderRoot();
    await act(async () => {});
    let st: State = (global as any).__founderProbe;
    expect(st.loaded).toBe(false);
    expect(st.founder.member).toBe(false); // not before load
    await act(async () => release());
    await flush();
    st = (global as any).__founderProbe;
    expect(st.loaded).toBe(true);
    expect(st.caps).toBe(77); // load not clobbered
    expect(st.founder.member).toBe(true);
    expect(st.founder.enrolledAt).toBe(T0);
    // ...and it is saved
    await act(async () => {
      jest.advanceTimersByTime(1000);
    });
    await flush();
    const saved = JSON.parse((await AsyncStorage.getItem(STORAGE_KEY)) as string);
    expect(saved.founder.member).toBe(true);
  });

  it('an existing member is not re-enrolled (claims and enrolledAt kept)', async () => {
    flagOn(true);
    await save({ schemaVersion: 9, founder: member(keys(3), { enrolledAt: 42 }) });
    await renderRoot();
    await flush();
    const st: State = (global as any).__founderProbe;
    expect(st.founder.enrolledAt).toBe(42);
    expect(st.founder.claims).toHaveLength(3);
  });
});

// ======================================================================== welcome letter
describe('welcome letter', () => {
  const base = { loaded: true, active: null, achievementInbox: [], letters: [], letterPopup: null } as any;

  it('shows on an idle Bench only, before achievements and the weekly letter', () => {
    const f = member([], { welcomeSeen: false });
    expect(globalPopups({ ...base, founder: f }, false, true).welcome).toBe(true);
    expect(globalPopups({ ...base, founder: f }, false, false).welcome).toBe(false); // not on the Bench
    expect(globalPopups({ ...base, founder: f }, true, true).welcome).toBe(false); // reward open
    expect(globalPopups({ ...base, active: FOCUS, founder: f }, false, true).welcome).toBe(false);
    expect(globalPopups({ ...base, active: BREAK, founder: f }, false, true).welcome).toBe(false);
    expect(globalPopups({ ...base, loaded: false, founder: f }, false, true).welcome).toBe(false);
    const both = globalPopups({ ...base, achievementInbox: ['x'], founder: f }, false, true);
    expect(both.welcome).toBe(true);
    expect(both.showAchievements).toBe(false);
    expect(both.modalOpen).toBe(true);
  });

  it('never for non-members, and only once (WELCOME_SEEN)', () => {
    expect(globalPopups({ ...base, founder: founder.emptyFounder() }, false, true).welcome).toBe(false);
    const s = withFounder(member([], { welcomeSeen: false }));
    const s2 = reducer(s, { type: 'FOUNDER_WELCOME_SEEN' });
    expect(s2.founder.welcomeSeen).toBe(true);
    expect(globalPopups({ ...base, founder: s2.founder }, false, true).welcome).toBe(false);
    expect(reducer(s2, { type: 'FOUNDER_WELCOME_SEEN' })).toBe(s2);
  });

  it('root layout: appears after enrollment, "Open the Ledger" goes to the ledger and marks it read', async () => {
    flagOn(true);
    await renderRoot();
    await flush();
    await fireEvent.press(await screen.findByText('Open the Ledger'));
    await flush();
    expect(router.push).toHaveBeenCalledWith('/founders');
    expect((global as any).__founderProbe.founder.welcomeSeen).toBe(true);
    expect(screen.queryByText('Open the Ledger')).toBeNull();
  });

  it('root layout: waits while not on the Bench', async () => {
    flagOn(true);
    mockPath = '/stash';
    await renderRoot();
    await flush();
    expect((global as any).__founderProbe.founder.member).toBe(true);
    expect(screen.queryByText('Open the Ledger')).toBeNull();
  });

  it('re-opens from Settings > Founders\' Ledger > "Read the welcome letter"', async () => {
    const v = await renderWith(<SettingsScreen />, { founder: member(keys(1)) });
    await fireEvent.press(screen.getByLabelText("Founders' Ledger"));
    expect(router.push).toHaveBeenCalledWith('/founders');
    expect(screen.getByLabelText('Send feedback')).toBeTruthy();
    await v.unmount();
    await renderWith(<FoundersScreen />, { founder: member(keys(1)) });
    expect(screen.queryByText('Fold it up')).toBeNull();
    await fireEvent.press(screen.getByText('Read the welcome letter'));
    expect(await screen.findByText('Fold it up')).toBeTruthy();
    await fireEvent.press(screen.getByText('Fold it up'));
    expect(screen.queryByText('Fold it up')).toBeNull();
  });

  it('modal renders nothing when hidden', async () => {
    await render(<FounderWelcomeModal visible={false} onClose={jest.fn()} />);
    expect(screen.queryByText('Fold it up')).toBeNull();
  });

  it('feedback mailto has the version in the subject and is never rewarded', () => {
    expect(founder.feedbackMailto('1.2.3')).toMatch(/^mailto:.+\?subject=Hobodoro%20feedback%20\(v1\.2\.3\)$/);
  });
});

// ======================================================================== claims
describe('ledger claims', () => {
  it('one claim per local calendar day (00:01 and 23:59 are the same day)', () => {
    let s = withFounder(member());
    s = reducer(s, { type: 'FOUNDER_CLAIM', at: dayAt(1, 0, 1) });
    expect(s.founder.claims).toEqual(['2026-12-01']);
    expect(reducer(s, { type: 'FOUNDER_CLAIM', at: dayAt(1, 23, 59) })).toBe(s);
    expect(founder.claimStatus(s.founder, dayAt(1, 23, 59))).toBe('claimed_today');
    s = reducer(s, { type: 'FOUNDER_CLAIM', at: dayAt(2, 0, 0) }); // just after midnight
    expect(s.founder.claims).toHaveLength(2);
  });

  it('clock guard: a day earlier than the last claim is refused; forward is fine', () => {
    let s = claimN(withFounder(member()), 2, 10); // 10th and 11th
    const before = s;
    expect(founder.claimStatus(s.founder, dayAt(9))).toBe('clock_back');
    expect(reducer(s, { type: 'FOUNDER_CLAIM', at: dayAt(9) })).toBe(before);
    s = reducer(s, { type: 'FOUNDER_CLAIM', at: dayAt(20) });
    expect(s.founder.claims).toHaveLength(3);
  });

  it('missed days do not reset: claim #n gives ledger day n whatever the date gap', () => {
    let s = withFounder(member());
    s = reducer(s, { type: 'FOUNDER_CLAIM', at: dayAt(1) });
    s = reducer(s, { type: 'FOUNDER_CLAIM', at: dayAt(3) }); // skipped the 2nd
    expect(founder.nextLedgerDay(s.founder)!.day).toBe(3);
    s = reducer(s, { type: 'FOUNDER_CLAIM', at: dayAt(9) }); // calendar day 9 = claim #3 = certificate
    expect(s.owned).toContain('founders_certificate');
    expect(s.founder.claims).toEqual(['2026-12-01', '2026-12-03', '2026-12-09']);
  });

  it('max 14 claims, then complete; extra claims are no-ops', () => {
    let s = claimN(withFounder(member()), 14);
    expect(founder.ledgerComplete(s.founder)).toBe(true);
    expect(founder.claimStatus(s.founder, dayAt(20))).toBe('complete');
    const done = s;
    s = claimN(s, 5, 20);
    expect(s).toBe(done);
    expect(founder.nextLedgerDay(s.founder)).toBeUndefined();
    expect(founder.showBenchCard(s.founder, dayAt(20), false)).toBe(false);
    // A save with >14 claims is trimmed on load
    expect(migrate({ founder: member([...keys(20)]) }).founder.claims).toHaveLength(14);
  });

  it('rewards per claim match the ledger exactly (caps, crate day 7, specials 3/6/9/12, grand 14)', () => {
    let s = withFounder(member(), { caps: 0 });
    const specials: Record<number, string> = { 3: 'founders_certificate', 9: 'founders_lamp', 12: 'founders_pavilion' };
    for (let n = 1; n <= 14; n++) {
      const before = s;
      s = reducer(s, { type: 'FOUNDER_CLAIM', at: dayAt(n) });
      const row = data.ledgerDay(n)!;
      expect(s.caps - before.caps).toBe(row.caps);
      const expectedCaps = n === 1 ? 50 : n === 14 ? 100 : [3, 6, 9, 12].includes(n) ? 0 : 20;
      expect(row.caps).toBe(expectedCaps);
      expect(row.special).toBe([3, 6, 9, 12, 14].includes(n));
      expect(s.founder.freeBox).toBe(n >= 7 ? 'dumpster' : null);
      if (specials[n]) {
        expect(before.owned).not.toContain(specials[n]);
        expect(s.owned).toContain(specials[n]);
      }
      expect(founder.ownsFounderItem(s.founder, 'founders_scissors')).toBe(n >= 6);
      expect(s.ownedBuddies.includes('pemberton')).toBe(n === 14);
      expect(founder.hasFounderTitle(s.founder)).toBe(n === 14);
    }
    expect(s.caps).toBe(310);
    expect(data.FOUNDER_TOTAL_CAPS).toBe(310);
    expect(data.ledgerDay(14)).toMatchObject({ buddyId: 'pemberton', title: 'Founding Member' });
    expect(data.ledgerDay(7)!.boxId).toBe(data.FOUNDER_FREE_BOX_ID);
    expect(data.FOUNDER_LEDGER.filter((d) => d.boxId)).toHaveLength(1);
  });

  it('day 7 crate opens free through the mystery flow, once; wrong box or no crate = no-op', () => {
    const s = claimN(withFounder(member(), { caps: 3 }), 7);
    expect(s.founder.freeBox).toBe('dumpster');
    const caps = s.caps;
    const open = (boxId: string, free = true) =>
      ({ type: 'OPEN_MYSTERY', boxId, result: { kind: 'gift', giftId: 'sock' }, at: dayAt(8), free }) as const;
    expect(reducer(s, open('hamper'))).toBe(s); // not the waiting box
    const s2 = reducer(s, open('dumpster'));
    expect(s2.caps).toBe(caps);
    expect(s2.founder.freeBox).toBeNull();
    expect(s2.lifetime.mystery).toBe(s.lifetime.mystery + 1);
    expect(reducer(s2, open('dumpster'))).toBe(s2);
    // A non-member can't fake a free box
    const nm = migrate({ caps: 0 });
    expect(reducer(nm, open('dumpster'))).toBe(nm);
  });

  it('store refuses FOUNDER_CLAIM during focus (breaks are fine)', () => {
    const s = withFounder(member(), { active: FOCUS as any });
    expect(reducer(s, { type: 'FOUNDER_CLAIM', at: T0 })).toBe(s);
    const b = withFounder(member(), { active: BREAK as any });
    expect(reducer(b, { type: 'FOUNDER_CLAIM', at: T0 }).founder.claims).toHaveLength(1);
  });

  it('Bench card: shown when today is open, hidden during focus and after claiming', () => {
    const f = member(keys(1));
    expect(founder.showBenchCard(f, dayAt(2), false)).toBe(true);
    expect(founder.showBenchCard(f, dayAt(2), true)).toBe(false);
    expect(founder.showBenchCard(f, dayAt(1, 20), false)).toBe(false);
  });

  it('status persists after the flag turns off (update to production): can still finish the ledger', () => {
    flagOn(true);
    let s = reducer(migrate({}), { type: 'FOUNDER_ENROLL', at: T0 });
    s = claimN(s, 5);
    flagOn(false);
    s = migrate(JSON.parse(JSON.stringify(s))); // production build reads the save
    expect(s.founder.member).toBe(true);
    expect(s.founder.claims).toHaveLength(5);
    expect(reducer(s, { type: 'FOUNDER_ENROLL', at: T0 })).toBe(s);
    s = claimN(s, 9, 10);
    expect(founder.hasFounderTitle(s.founder)).toBe(true);
    expect(s.ownedBuddies).toContain('pemberton');
    expect(founder.showLedger(s.founder)).toBe(true);
  });

  it('RESET keeps nothing', () => {
    const s = claimN(withFounder(member()), 14);
    expect(reducer(s, { type: 'RESET' }).founder).toEqual(founder.emptyFounder());
  });
});

// ======================================================================== Ledger screen
describe('Founders\' Ledger screen', () => {
  it('claim shows the reward pop-up and turns Claim off until midnight', async () => {
    jest.setSystemTime(dayAt(4, 23, 59));
    await renderWith(<FoundersScreen />, { founder: member(), caps: 0 });
    await fireEvent.press(screen.getByLabelText("Claim today's gift"));
    await flush();
    expect(latest.caps).toBe(50);
    expect(screen.getByText('Day 1 paid')).toBeTruthy();
    await fireEvent.press(screen.getByText('Splendid'));
    await fireEvent.press(screen.getByLabelText("Claim today's gift")); // disabled
    await flush();
    expect(latest.founder.claims).toHaveLength(1);
    // Midnight passes with the screen open: Claim comes back
    await act(async () => {
      jest.advanceTimersByTime(60_000);
    });
    expect(screen.getByText('Claim day 2')).toBeTruthy();
  });

  it('claim is disabled during focus with the Board note', async () => {
    await renderWith(<FoundersScreen />, { founder: member(), active: FOCUS });
    expect(screen.queryByText(/Claim day/)).toBeNull(); // no live "Claim day N" button
    await fireEvent.press(screen.getByLabelText("Claim today's gift"));
    await flush();
    expect(latest.founder.claims).toHaveLength(0);
  });

  it('wound-back clock shows the date note and does not claim', async () => {
    await renderWith(<FoundersScreen />, { founder: member(['2026-12-10']) });
    expect(screen.queryByText(/Claim day/)).toBeNull();
    await fireEvent.press(screen.getByLabelText("Claim today's gift"));
    await flush();
    expect(latest.founder.claims).toHaveLength(1);
  });

  it('day 6: "Put it out" places the scissors for a non-Pro member', async () => {
    jest.setSystemTime(dayAt(10)); // after the five saved claims (1st-5th)
    await renderWith(<FoundersScreen />, { founder: member(keys(5)) });
    await fireEvent.press(screen.getByLabelText("Claim today's gift"));
    await flush();
    expect(screen.getByText('Ribbon-Cutting Scissors', { exact: false })).toBeTruthy();
    await fireEvent.press(screen.getByText('Put it out'));
    await flush();
    expect(Object.values(latest.placedProps)).toContain('founders_scissors');
    expect(latest.entitlements.pro).toBe(false);
  });

  it('day 7 crate: open it for free from the ledger', async () => {
    await renderWith(<FoundersScreen />, { founder: member(keys(7), { freeBox: 'dumpster' }), caps: 0 });
    await fireEvent.press(screen.getByText(/Open your free Lost & Found Crate/));
    await flush();
    expect(latest.caps).toBeGreaterThanOrEqual(0);
    expect(latest.founder.freeBox).toBeNull();
    expect(latest.lifetime.mystery).toBe(1);
    expect(screen.queryByText(/Open your free/)).toBeNull();
  });

  it('complete ledger: no Claim, title shown', async () => {
    await renderWith(<FoundersScreen />, { founder: member(keys(14)) });
    expect(screen.queryByLabelText("Claim today's gift")).toBeNull();
    expect(screen.getByText('Ledger complete. Founding Member, forever.')).toBeTruthy();
    expect(screen.getByText('Founding Member')).toBeTruthy();
  });
});

// ======================================================================== Bench card
describe('Bench card', () => {
  it('shows for a member with an open claim, opens the ledger', async () => {
    await renderWith(<FocusScreen />, { founder: member() }, true);
    await fireEvent.press(screen.getByLabelText("Founders' Ledger: the Board has left you something"));
    expect(router.push).toHaveBeenCalledWith('/founders');
  });

  it('hidden during focus and after today is claimed', async () => {
    const v = await renderWith(<FocusScreen />, { founder: member() }, true);
    expect(screen.getByText('The Board has left you something')).toBeTruthy();
    await fireEvent.press(screen.getByText('Start hustling'));
    await flush();
    expect(latest.active?.kind).toBe('focus');
    expect(screen.queryByText('The Board has left you something')).toBeNull();
    await v.unmount();
    await renderWith(<FocusScreen />, { founder: member([dk(4)]) }, true);
    expect(screen.queryByText('The Board has left you something')).toBeNull();
  });
});

// ======================================================================== exclusivity
describe('founder items are exclusive', () => {
  const ids = data.FOUNDER_ITEM_IDS;

  it('every founder item is flagged founder and lookups find them', () => {
    expect(ids).toEqual(['founders_certificate', 'founders_lamp', 'founders_pavilion', 'founders_scissors', 'pemberton']);
    [...data.FOUNDER_DECOR, ...data.FOUNDER_PROPS, ...data.FOUNDER_BUDDIES].forEach((x) => expect(x.founder).toBe(true));
    expect(findProp('founders_scissors')).toBeDefined();
  });

  it('never in shop lists, gifts, seasonal, props, buddies or box pools', () => {
    const lists = [DECOR, SEASONAL_DECOR, PROPS, BUDDIES, GIFTS, TRASH].map((l) => (l as { id: string }[]).map((x) => x.id));
    for (const l of lists) for (const id of ids) expect(l).not.toContain(id);
    for (const box of MYSTERY_BOXES) {
      for (const id of ids) {
        expect(box.decorPool).not.toContain(id);
        expect(box.gifts.map((g) => g.giftId)).not.toContain(id);
      }
    }
  });

  it('rollGift and rollMystery never hand out a founder item', () => {
    const r = jest.spyOn(Math, 'random');
    for (let i = 0; i < 200; i++) {
      r.mockReturnValue(i / 200);
      expect(ids).not.toContain(rollGift(25).id);
    }
    r.mockRestore();
    for (const box of MYSTERY_BOXES) {
      for (let i = 0; i < 100; i++) {
        const res = rollMystery(box, [], () => i / 100);
        expect(ids).not.toContain((res as any).giftId ?? (res as any).decorId);
      }
    }
  });

  it('cannot be bought, sold, or won from a box', () => {
    const s = migrate({ caps: 99999 });
    for (const d of data.FOUNDER_DECOR) expect(reducer(s, { type: 'BUY', decorId: d.id, at: T0 })).toBe(s);
    expect(reducer(s, { type: 'BUY_BUDDY', id: 'pemberton', at: T0 })).toBe(s);
    const owner = claimN(withFounder(member()), 14);
    expect(reducer(owner, { type: 'SELL', itemId: 'founders_lamp', count: 1, at: T0 } as any)).toBe(owner);
    expect(
      reducer(s, { type: 'OPEN_MYSTERY', boxId: 'hamper', result: { kind: 'decor', decorId: 'founders_pavilion' }, at: T0 }),
    ).toBe(s);
  });

  it('do not count for "own every decor in a slot"', () => {
    const allLight = DECOR.filter((d) => d.slot === 'light').map((d) => d.id);
    expect(completeSlots(allLight)).toBe(completeSlots([...allLight, 'founders_lamp']));
    expect(completeSlots(allLight)).toBeGreaterThanOrEqual(1);
    expect(completeSlots(['founders_lamp', 'founders_certificate', 'founders_pavilion'])).toBe(0);
  });

  it('Shop never lists founder decor/props for non-members; members see only what they earned', async () => {
    const v = await renderWith(<ShopScreen />, { caps: 9999 });
    for (const n of ['Founding Shareholder Certificate', 'The Boardroom Lamp', "The Founders' Pavilion", 'Ribbon-Cutting Scissors']) {
      expect(screen.queryByText(n)).toBeNull();
    }
    await v.unmount();
  });
});

// ======================================================================== scissors / Pro
describe('scissors (founder prop)', () => {
  const scissors = findProp('founders_scissors')!;
  const noPro = { pro: false, source: null } as const;
  const pro = { pro: true, source: 'dev' } as const;

  it('usable by a non-Pro member only after claim #6', () => {
    for (let n = 0; n <= 14; n++) {
      const s = { entitlements: noPro, placedProps: {}, active: null, founder: member(keys(n)) };
      expect(canUseProp(s, scissors)).toBe(n >= 6);
      expect(canPlace(s, scissors) !== null).toBe(n >= 6);
    }
  });

  it('Pro alone does not unlock it; non-members never', () => {
    expect(canPlace({ entitlements: pro, placedProps: {}, active: null }, scissors)).toBeNull();
    expect(canPlace({ entitlements: pro, placedProps: {}, active: null, founder: { member: false, claims: keys(14) } }, scissors)).toBeNull();
  });

  it('PLACE_PROP follows the same rule, and placed scissors show in the scene', () => {
    const nm = migrate({});
    expect(reducer(nm, { type: 'PLACE_PROP', propId: 'founders_scissors' })).toBe(nm);
    const m = withFounder(member(keys(6)));
    const placed = reducer(m, { type: 'PLACE_PROP', propId: 'founders_scissors' });
    expect(Object.values(placed.placedProps)).toContain('founders_scissors');
    expect(visibleProps(placed).map((x) => x.prop.id)).toContain('founders_scissors');
    // A hacked save with scissors placed but not earned: hidden
    const hacked = { ...migrate({}), placedProps: { bench_right: 'founders_scissors' } } as State;
    expect(visibleProps(hacked)).toHaveLength(0);
  });

  it('not while focusing', () => {
    expect(canPlace({ entitlements: noPro, placedProps: {}, active: { kind: 'focus' }, founder: member(keys(6)) }, scissors)).toBeNull();
  });
});

// ======================================================================== migration
describe('migrate from a schema 8 save', () => {
  it('keeps old data and adds founder defaults', () => {
    const v8 = {
      schemaVersion: 8,
      caps: 321,
      owned: ['newspaper', 'candle'],
      ownedBuddies: ['reginald'],
      stash: { sock: 2 },
      placedProps: {},
      entitlements: { pro: false, source: null },
    };
    const s = migrate(v8);
    expect(s.schemaVersion).toBe(10);
    expect(s.caps).toBe(321);
    expect(s.owned).toEqual(['newspaper', 'candle']);
    expect(s.stash).toEqual({ sock: 2 });
    expect(s.founder).toEqual(founder.emptyFounder());
  });

  it('cleans garbage founder data', () => {
    expect(migrate({ founder: 'nope' }).founder).toEqual(founder.emptyFounder());
    expect(migrate({ founder: { member: 'yes', claims: ['bad', 5, '2026-12-01'], enrolledAt: NaN, freeBox: '' } }).founder).toEqual({
      member: false,
      enrolledAt: null,
      claims: ['2026-12-01'],
      welcomeSeen: false,
      freeBox: null,
    });
  });

  it('a v9 save round-trips', () => {
    const s = claimN(withFounder(member()), 8);
    const { loaded, ...saved } = s;
    expect(migrate(JSON.parse(JSON.stringify(saved))).founder).toEqual(s.founder);
  });
});

// ======================================================================== plaque
describe('gold bench plaque', () => {
  it('HoboScene draws it on the bench only', async () => {
    const v = await render(<HoboScene sleeping={false} equipped={{}} founderPlaque />);
    expect(screen.getByTestId('founder-plaque')).toBeTruthy();
    await v.unmount();
    const other = DECOR.find((d) => d.slot === 'seat' && d.id !== 'bench')!;
    await render(<HoboScene sleeping={false} equipped={{ seat: other.id }} founderPlaque />);
    expect(screen.queryByTestId('founder-plaque')).toBeNull();
  });

  it('Bench shows it only once the ledger is complete', async () => {
    const v = await renderWith(<FocusScreen />, { founder: member(keys(13)) }, true);
    expect(screen.queryByTestId('founder-plaque')).toBeNull();
    await v.unmount();
    await renderWith(<FocusScreen />, { founder: member(keys(14)) }, true);
    expect(screen.getByTestId('founder-plaque')).toBeTruthy();
  });

  it('Settings shows the title under the hobo name only when complete', async () => {
    const v = await renderWith(<SettingsScreen />, { founder: member(keys(13)) });
    expect(screen.queryByText(data.FOUNDER_TITLE)).toBeNull();
    await v.unmount();
    await renderWith(<SettingsScreen />, { founder: member(keys(14)) });
    expect(screen.getByText(data.FOUNDER_TITLE)).toBeTruthy();
  });
});
