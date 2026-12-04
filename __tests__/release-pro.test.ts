// Release Pro hardening: a release build only keeps Pro that comes from a real store purchase.
// No store purchases exist yet (Phase 4), so in a release build every saved Pro is dropped.
let mockDev = false;
jest.mock('../src/state/devFlag', () => ({ isDevBuild: () => mockDev }));

import { initialState, migrate, reducer } from '../src/state/store';
import { STORE_PRO_SOURCES, isStoreProSource } from '../src/state/proSource';

const OFF = { pro: false, source: null };

afterEach(() => {
  mockDev = false;
});

describe('release build (not a dev build)', () => {
  it.each([
    ['dev-made Pro', { pro: true, source: 'dev' }],
    ['Pro with no source', { pro: true, source: null }],
    ['Pro with the source missing', { pro: true }],
    ['Pro claiming Google Play (no purchases exist yet)', { pro: true, source: 'play' }],
    ['Pro claiming RevenueCat (no purchases exist yet)', { pro: true, source: 'revenuecat' }],
    ['Pro with a made-up source', { pro: true, source: 'hacker' }],
    ['Pro with a non-string source', { pro: true, source: 42 }],
  ])('drops %s', (_label, entitlements) => {
    expect(migrate({ entitlements }).entitlements).toEqual(OFF);
  });

  it('keeps non-Pro saves as they are', () => {
    expect(migrate({ entitlements: { pro: false, source: null } }).entitlements).toEqual(OFF);
    expect(migrate({}).entitlements).toEqual(OFF);
  });

  it('keeps the rest of the save (caps, placed props) when Pro is dropped', () => {
    const s = migrate({ caps: 77, entitlements: { pro: true, source: 'dev' }, placedProps: { bench_right: 'harmonica' } });
    expect(s.entitlements).toEqual(OFF);
    expect(s.caps).toBe(77);
    expect(s.placedProps.bench_right).toBe('harmonica'); // stays placed, just hidden without Pro
  });

  it('refuses the "Pro (testing)" toggle', () => {
    const s = reducer({ ...initialState, loaded: true }, { type: 'SET_PRO', on: true });
    expect(s.entitlements).toEqual(OFF);
  });
});

describe('dev build (unchanged behavior)', () => {
  beforeEach(() => {
    mockDev = true;
  });

  it('keeps dev-made Pro', () => {
    expect(migrate({ entitlements: { pro: true, source: 'dev' } }).entitlements).toEqual({ pro: true, source: 'dev' });
  });

  it('keeps Pro with no source', () => {
    expect(migrate({ entitlements: { pro: true, source: null } }).entitlements).toEqual({ pro: true, source: null });
  });

  it('allows the "Pro (testing)" toggle', () => {
    const s = reducer({ ...initialState, loaded: true }, { type: 'SET_PRO', on: true });
    expect(s.entitlements).toEqual({ pro: true, source: 'dev' });
  });
});

describe('store purchase sources', () => {
  it('trusts only real store purchase sources (never dev, never a store name)', () => {
    expect(STORE_PRO_SOURCES).toEqual(['monthly', 'yearly', 'trial', 'lifetime']);
    expect(isStoreProSource('dev')).toBe(false);
    expect(isStoreProSource('play')).toBe(false);
    expect(isStoreProSource(null)).toBe(false);
    expect(isStoreProSource(undefined)).toBe(false);
  });
});
