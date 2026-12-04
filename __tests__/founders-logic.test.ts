// Founding Members: core store rules (builder's smoke tests; test-automator adds the full set).
import * as founder from '../src/state/founder';
import { initialState, migrate, reducer, SCHEMA_VERSION } from '../src/state/store';
import { canPlace } from '../src/state/pro';
import { findProp } from '../src/data/props';

const day = (d: number) => new Date(2026, 11, d, 12).getTime();

describe('Founding Members', () => {
  afterEach(() => jest.restoreAllMocks());

  it('enrolls only with the flag on, and stays a member with it off', () => {
    const s0 = migrate({});
    jest.spyOn(founder, 'founderProgramOn').mockReturnValue(false);
    expect(reducer(s0, { type: 'FOUNDER_ENROLL', at: 1 }).founder.member).toBe(false);
    jest.spyOn(founder, 'founderProgramOn').mockReturnValue(true);
    const s1 = reducer(s0, { type: 'FOUNDER_ENROLL', at: 1 });
    expect(s1.founder).toMatchObject({ member: true, enrolledAt: 1 });
    jest.spyOn(founder, 'founderProgramOn').mockReturnValue(false);
    expect(migrate(JSON.parse(JSON.stringify(s1))).founder.member).toBe(true);
  });

  it('claims once per day, by claim count, refuses a wound-back clock, stops at 14', () => {
    let s = { ...migrate({}), founder: { ...founder.emptyFounder(), member: true } };
    s = reducer(s, { type: 'FOUNDER_CLAIM', at: day(1) });
    expect(s.caps).toBe(initialState.caps + 50);
    expect(reducer(s, { type: 'FOUNDER_CLAIM', at: day(1) + 1000 })).toBe(s); // same day
    s = reducer(s, { type: 'FOUNDER_CLAIM', at: day(5) }); // missed days are fine: claim #2
    expect(s.founder.claims).toHaveLength(2);
    expect(reducer(s, { type: 'FOUNDER_CLAIM', at: day(3) })).toBe(s); // clock wound back
    s = reducer(s, { type: 'FOUNDER_CLAIM', at: day(6) }); // claim #3 = certificate
    expect(s.owned).toContain('founders_certificate');
    for (let d = 7; d < 30; d++) s = reducer(s, { type: 'FOUNDER_CLAIM', at: day(d) });
    expect(s.founder.claims).toHaveLength(14);
    expect(s.ownedBuddies).toContain('pemberton');
    expect(s.founder.freeBox).toBe('dumpster');
    expect(founder.hasFounderTitle(s.founder)).toBe(true);
  });

  it('never sells founder decor and only lets members who earned it place the scissors', () => {
    const s = migrate({ caps: 9999 });
    expect(reducer(s, { type: 'BUY', decorId: 'founders_lamp', at: 1 })).toBe(s);
    const scissors = findProp('founders_scissors')!;
    expect(canPlace(s, scissors)).toBeNull();
    const member = { ...s, founder: { ...founder.emptyFounder(), member: true, claims: ['2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05', '2026-12-06'] } };
    expect(canPlace(member, scissors)).not.toBeNull();
  });

  it('opens the free crate once without spending caps', () => {
    const s = { ...migrate({ caps: 0 }), founder: { ...founder.emptyFounder(), member: true, freeBox: 'dumpster' } };
    const a = { type: 'OPEN_MYSTERY' as const, boxId: 'dumpster', result: { kind: 'gift' as const, giftId: 'sock' }, at: 1, free: true };
    const s2 = reducer(s, a);
    expect(s2.caps).toBe(0);
    expect(s2.stash.sock).toBe(1);
    expect(s2.founder.freeBox).toBeNull();
    expect(reducer(s2, a)).toBe(s2);
  });

  it('migrates a schema 8 save with founder defaults', () => {
    const s = migrate({ schemaVersion: 8, caps: 5 });
    expect(s.schemaVersion).toBe(SCHEMA_VERSION);
    expect(SCHEMA_VERSION).toBe(10);
    expect(s.founder).toEqual(founder.emptyFounder());
  });
});
