import { MAX_SESSIONS, SCHEMA_VERSION, State, initialState, migrate, reducer } from '../src/state/store';

const loaded: State = { ...initialState, loaded: true };
const T = 1_700_000_000_000;

const startFocus = (s: State, minutes = 25) =>
  reducer(s, { type: 'START', timer: { kind: 'focus', startedAt: T, endsAt: T + minutes * 60_000, minutes } });

describe('migrate()', () => {
  it('turns garbage or empty input into a valid fresh state', () => {
    for (const raw of [undefined, null, 42, 'oops', [], {}]) {
      const s = migrate(raw);
      expect(s.loaded).toBe(true);
      expect(s.schemaVersion).toBe(SCHEMA_VERSION);
      expect(s.caps).toBe(initialState.caps);
      expect(s.settings).toEqual(initialState.settings);
      expect(s.owned).toEqual(['bench']);
      expect(s.active).toBeNull();
    }
  });

  it('keeps Phase 1 data and fills new settings with defaults', () => {
    const phase1 = {
      hoboName: 'Lord Bob',
      caps: 321,
      stash: { sock: 3 },
      owned: ['bench', 'box'],
      equipped: { seat: 'bench', shelter: 'box' },
      sessions: [{ id: '1', startedAt: 1, minutes: 25, success: true, itemId: 'sock' }],
      settings: { focusMin: 40, breakMin: 10, strict: false },
      active: null,
    };
    const s = migrate(phase1);
    expect(s).toMatchObject({ hoboName: 'Lord Bob', caps: 321, stash: { sock: 3 }, owned: ['bench', 'box'] });
    expect(s.sessions).toHaveLength(1);
    expect(s.settings).toMatchObject({
      focusMin: 40,
      breakMin: 10,
      strict: false,
      timerMode: 'countdown',
      maxPauseMin: 5,
      longBreakMin: 15,
      sessionsBeforeLongBreak: 4,
      notifications: true,
      sfx: true,
    });
    expect(s.cycle).toBe(0);
    expect(s.notif).toBeNull();
  });

  it('replaces broken nested fields with defaults', () => {
    const s = migrate({ settings: 'nope', stash: [1, 2], owned: 'bench', equipped: null, sessions: {} });
    expect(s.settings).toEqual(initialState.settings);
    expect(s.stash).toEqual({});
    expect(s.owned).toEqual(['bench']);
    expect(s.equipped).toEqual({ seat: 'bench' });
    expect(s.sessions).toEqual([]);
  });

  it('upgrades a Phase 1 running timer to a normal countdown', () => {
    const s = migrate({ active: { kind: 'focus', startedAt: T, endsAt: T + 1500_000, minutes: 25 } });
    expect(s.active).toEqual({
      kind: 'focus',
      startedAt: T,
      endsAt: T + 1500_000,
      minutes: 25,
      mode: 'countdown',
      runFrom: T,
      baseMs: 0,
      pausedAt: null,
      pauses: 0,
      timeUp: false,
      keepGoing: false,
      long: false,
    });
  });

  it('drops a corrupt active timer', () => {
    expect(migrate({ active: { kind: 'focus' } }).active).toBeNull();
    expect(migrate({ active: 'running' }).active).toBeNull();
  });

  it('is safe to run twice (current shape stays the same)', () => {
    const once = migrate({ caps: 50, active: { kind: 'break', startedAt: T, endsAt: T + 1, minutes: 5 } });
    expect(migrate(once)).toEqual(once);
  });

  it('LOAD action uses migrate', () => {
    expect(reducer(initialState, { type: 'LOAD', state: { caps: 7 } })).toMatchObject({ loaded: true, caps: 7 });
  });
});

describe('reducer: timer actions', () => {
  it('START fills defaults', () => {
    const s = startFocus(loaded);
    expect(s.active).toMatchObject({ mode: 'countdown', pausedAt: null, pauses: 0, runFrom: T, baseMs: 0 });
  });

  it('PAUSE then RESUME shifts the end time by the paused duration', () => {
    let s = startFocus(loaded);
    s = reducer(s, { type: 'PAUSE', at: T + 60_000 });
    expect(s.active).toMatchObject({ pausedAt: T + 60_000, pauses: 1 });
    s = reducer(s, { type: 'RESUME', at: T + 180_000 });
    expect(s.active).toMatchObject({ pausedAt: null, runFrom: T + 120_000, endsAt: T + 25 * 60_000 + 120_000 });
  });

  it('PAUSE is ignored when already paused or time is up; break pauses are not counted', () => {
    let s = startFocus(loaded);
    s = reducer(s, { type: 'PAUSE', at: T + 1 });
    expect(reducer(s, { type: 'PAUSE', at: T + 2 })).toBe(s);
    const up = reducer(startFocus(loaded), { type: 'TIME_UP' });
    expect(reducer(up, { type: 'PAUSE', at: T })).toBe(up);
    const br = reducer(loaded, { type: 'START', timer: { kind: 'break', startedAt: T, endsAt: T + 1, minutes: 5 } });
    expect(reducer(br, { type: 'PAUSE', at: T }).active!.pauses).toBe(0);
  });

  it('RESUME without a pause does nothing; clock going backwards never shortens the timer', () => {
    const s = startFocus(loaded);
    expect(reducer(s, { type: 'RESUME', at: T + 5 })).toBe(s);
    const p = reducer(s, { type: 'PAUSE', at: T + 10_000 });
    const r = reducer(p, { type: 'RESUME', at: T }); // phone clock moved back
    expect(r.active!.endsAt).toBe(s.active!.endsAt);
  });

  it('TIME_UP only for focus, and only once', () => {
    const s = reducer(startFocus(loaded), { type: 'TIME_UP' });
    expect(s.active!.timeUp).toBe(true);
    expect(reducer(s, { type: 'TIME_UP' })).toBe(s);
    const br = reducer(loaded, { type: 'START', timer: { kind: 'break', startedAt: T, endsAt: T + 1, minutes: 5 } });
    expect(reducer(br, { type: 'TIME_UP' })).toBe(br);
  });

  it('KEEP_GOING switches to count-up from the planned minutes', () => {
    const maxMs = 180 * 60_000;
    let s = startFocus(loaded);
    expect(reducer(s, { type: 'KEEP_GOING', at: T, maxMs })).toBe(s); // needs timeUp first
    s = reducer(s, { type: 'TIME_UP' });
    const at = T + 25 * 60_000;
    s = reducer(s, { type: 'KEEP_GOING', at, maxMs });
    expect(s.active).toMatchObject({
      timeUp: false,
      keepGoing: true,
      mode: 'countup',
      baseMs: 25 * 60_000,
      runFrom: at,
      endsAt: at + 155 * 60_000,
    });
  });

  it('FINISH_FOCUS updates the long-break cycle (success +1, fail resets)', () => {
    let s = startFocus({ ...loaded, cycle: 2 });
    s = reducer(s, { type: 'FINISH_FOCUS', success: true, itemId: 'sock', caps: 5, minutes: 25 });
    expect(s.cycle).toBe(3);
    s = startFocus(s);
    s = reducer(s, { type: 'FINISH_FOCUS', success: false, itemId: 'can', caps: 0, minutes: 3 });
    expect(s.cycle).toBe(0);
    expect(s.sessions[0]).toMatchObject({ success: false, minutes: 3 });
  });

  it('FINISH_FOCUS never stores negative minutes', () => {
    const s = reducer(startFocus(loaded), { type: 'FINISH_FOCUS', success: false, itemId: 'can', caps: 0, minutes: -4 });
    expect(s.sessions[0].minutes).toBe(0);
  });

  it(`keeps at most ${MAX_SESSIONS} sessions`, () => {
    const many = Array.from({ length: MAX_SESSIONS }, (_, i) => ({ id: String(i), startedAt: i, minutes: 25, success: true, itemId: 'sock' }));
    const s = reducer(startFocus({ ...loaded, sessions: many }), { type: 'FINISH_FOCUS', success: true, itemId: 'sock', caps: 5 });
    expect(s.sessions).toHaveLength(MAX_SESSIONS);
    expect(s.sessions[0].startedAt).toBe(T);
  });

  it('SET_NOTIF, NOTIF_ASKED, SETTINGS, RESET', () => {
    let s = reducer(loaded, { type: 'SET_NOTIF', notif: { id: 'a', key: 'k' } });
    expect(s.notif).toEqual({ id: 'a', key: 'k' });
    expect(reducer(s, { type: 'SET_NOTIF', notif: { id: 'a', key: 'k' } })).toBe(s);
    s = reducer(s, { type: 'NOTIF_ASKED' });
    expect(s.notifAsked).toBe(true);
    s = reducer(s, { type: 'SETTINGS', settings: { timerMode: 'countup' } });
    expect(s.settings.timerMode).toBe('countup');
    expect(s.settings.focusMin).toBe(25);
    expect(reducer(s, { type: 'RESET' })).toEqual({ ...initialState, loaded: true });
  });
});
