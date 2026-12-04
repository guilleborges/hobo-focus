// Store builds: app.config.ts per EXPO_PUBLIC_STORE, Samsung add-on linking (react-native.config.js),
// eas.json profiles, release Pro safety, reset, and the schema 9 -> 10 save upgrade.
// Spec: docs/specs/galaxy-store.md sections 1, 2B, 2C, 5.
let mockDev = false;
jest.mock('../src/state/devFlag', () => ({ isDevBuild: () => mockDev }));

import appJson from '../app.json';
import easJson from '../eas.json';
import appConfig from '../app.config';
import { GALAXY_PACKAGE, GALAXY_SCHEME, PLAY_PACKAGE, PLAY_SCHEME } from '../src/billing/packages';
import { appScheme } from '../src/billing/store';
import { SCHEMA_VERSION, initialState, migrate, reducer } from '../src/state/store';

const FLAGS = ['EXPO_PUBLIC_STORE', 'EXPO_PUBLIC_FOUNDER_PROGRAM'];
const clearFlags = () => FLAGS.forEach((k) => delete process.env[k]);
const loaded = { ...initialState, loaded: true };
const base = appJson.expo as any;
const build = () => appConfig({ config: JSON.parse(JSON.stringify(base)) } as any);
const plugins = (c: any) => (c.plugins ?? []).map((p: any) => (Array.isArray(p) ? p[0] : p));

beforeEach(() => {
  clearFlags();
  mockDev = false;
});
afterAll(clearFlags);

describe('app.config.ts per store', () => {
  it('package names: Play keeps the app.json one, Galaxy has its own', () => {
    expect(PLAY_PACKAGE).toBe('com.guilleborges.hobodoro');
    expect(GALAXY_PACKAGE).toBe('com.guilleborges.hobodoro.galaxy');
    expect(base.android.package).toBe(PLAY_PACKAGE);
    expect(PLAY_SCHEME).not.toBe(GALAXY_SCHEME);
  });

  it.each([
    ['no store flag', undefined, PLAY_PACKAGE, 'play'],
    ['play', 'play', PLAY_PACKAGE, 'play'],
    ['galaxy', 'galaxy', GALAXY_PACKAGE, 'galaxy'],
    ['unknown store', 'amazon', PLAY_PACKAGE, 'play'],
  ])('%s -> package + scheme + extra.store', (_l, store, pkg, extraStore) => {
    if (store) process.env.EXPO_PUBLIC_STORE = store;
    const c = build();
    expect(c.android?.package).toBe(pkg);
    expect(c.extra?.store).toBe(extraStore);
    expect(c.scheme).toBe(extraStore === 'galaxy' ? GALAXY_SCHEME : PLAY_SCHEME);
    expect(appScheme(extraStore as 'play' | 'galaxy')).toBe(c.scheme); // the app uses the same scheme
  });

  it('founder program: on only for a Play build with the flag; never on Galaxy', () => {
    expect(build().extra?.founderProgram).toBe(false);
    process.env.EXPO_PUBLIC_FOUNDER_PROGRAM = '1';
    expect(build().extra?.founderProgram).toBe(true);
    process.env.EXPO_PUBLIC_STORE = 'galaxy';
    expect(build().extra?.founderProgram).toBe(false);
  });

  it.each([undefined, 'play', 'galaxy'])('store %s: keeps every app.json plugin and setting', (store) => {
    if (store) process.env.EXPO_PUBLIC_STORE = store;
    const c = build();
    expect(plugins(c)).toEqual(plugins(base));
    expect(plugins(c)).toEqual(expect.arrayContaining(['expo-router', 'react-native-android-widget', './modules/app-blocker/app.plugin.js']));
    expect(c.android?.blockedPermissions).toEqual(base.android.blockedPermissions);
    expect(c.android?.adaptiveIcon).toEqual(base.android.adaptiveIcon);
    expect(c.extra?.eas?.projectId).toBe(base.extra.eas.projectId);
    expect(c.name).toBe('Hobodoro');
  });
});

describe('react-native.config.js: Samsung billing linked only for Galaxy', () => {
  const load = (store?: string) => {
    if (store) process.env.EXPO_PUBLIC_STORE = store;
    let cfg: any;
    jest.isolateModules(() => {
      cfg = require('../react-native.config.js');
    });
    return cfg;
  };
  const OFF = { 'react-native-purchases-store-galaxy': { platforms: { android: null, ios: null } } };

  it('Play (default): Galaxy add-on unlinked', () => expect(load().dependencies).toEqual(OFF));
  it('Play (explicit): Galaxy add-on unlinked', () => expect(load('play').dependencies).toEqual(OFF));
  it('Galaxy: Galaxy add-on linked, nothing else touched', () => expect(load('galaxy').dependencies).toEqual({}));
});

describe('eas.json store profiles', () => {
  const b = easJson.build as Record<string, any>;
  it('production is Play; galaxy and galaxytest are Galaxy with the right billing mode', () => {
    expect(b.production.env.EXPO_PUBLIC_STORE).toBe('play');
    expect(b.galaxy.env.EXPO_PUBLIC_STORE).toBe('galaxy');
    expect(b.galaxy.env.EXPO_PUBLIC_GALAXY_BILLING_MODE).toBe('PRODUCTION');
    expect(b.galaxytest.extends).toBe('galaxy');
    expect(b.galaxytest.env.EXPO_PUBLIC_GALAXY_BILLING_MODE).toBe('TEST');
  });
  it('Galaxy profiles never turn on the founder program', () => {
    expect(b.galaxy.env.EXPO_PUBLIC_FOUNDER_PROGRAM).toBeUndefined();
    expect(b.galaxytest.env.EXPO_PUBLIC_FOUNDER_PROGRAM).toBeUndefined();
  });
});

describe('release builds never get Pro from dev', () => {
  const sync = (pro: boolean, source: any, paidItems: string[] = []) => ({ type: 'BILLING_SYNC' as const, pro, source, store: 'play' as const, paidItems, at: 1 });

  it('a store answer claiming source "dev" grants nothing (release and dev)', () => {
    expect(reducer(loaded, sync(true, 'dev')).entitlements).toEqual({ pro: false, source: null });
    mockDev = true;
    expect(reducer(loaded, sync(true, 'dev')).entitlements).toEqual({ pro: false, source: null });
  });

  it('a dev Pro that leaked into a release state is cleared by the next store check', () => {
    const leaked = { ...loaded, entitlements: { pro: true, source: 'dev' as const } };
    expect(reducer(leaked, sync(false, null)).entitlements).toEqual({ pro: false, source: null });
  });

  it('the testing switch cannot turn Pro on in a release build', () => {
    expect(reducer(loaded, { type: 'SET_PRO', on: true })).toBe(loaded);
  });

  it('reset drops dev Pro but keeps store Pro and the pack', () => {
    mockDev = true;
    const dev = reducer(loaded, { type: 'SET_PRO', on: true });
    expect(reducer(dev, { type: 'RESET' }).entitlements).toEqual({ pro: false, source: null });
    const bought = reducer(loaded, sync(true, 'monthly', ['founder_pack']));
    const reset = reducer({ ...bought, caps: 99, equipped: { extra: 'investor_plaque' } }, { type: 'RESET' });
    expect(reset.entitlements).toEqual({ pro: true, source: 'monthly', store: 'play', checkedAt: 1 });
    expect(reset.paidItems).toEqual(['founder_pack']);
    expect(reset.equipped).toEqual(initialState.equipped);
  });

  it('refund at reducer level: Pro off, pack gone, plaque unequipped, other decor kept', () => {
    const bought = reducer(loaded, sync(true, 'yearly', ['founder_pack']));
    const dressed = { ...bought, equipped: { ...bought.equipped, extra: 'investor_plaque' } };
    const refunded = reducer(dressed, sync(false, null, []));
    expect(refunded.entitlements).toEqual({ pro: false, source: null });
    expect(refunded.paidItems).toEqual([]);
    expect(refunded.equipped.extra).toBeUndefined();
    const { extra: _x, ...rest } = dressed.equipped;
    expect(Object.fromEntries(Object.entries(refunded.equipped).filter(([, v]) => v))).toEqual(Object.fromEntries(Object.entries(rest).filter(([, v]) => v)));
  });
});

describe('schema 9 -> 10 migration', () => {
  const v9 = {
    schemaVersion: 9,
    caps: 321,
    hoboName: 'Lord Puddle',
    owned: ['bench_cushion'],
    equipped: {},
    entitlements: { pro: false, source: null },
    settings: { palette: 'park', appIcon: 'classic', ongoingNotif: true },
    founder: { member: true, enrolledAt: 1, welcomeSeen: true, claims: [] },
  };

  it('upgrades to the current version with safe defaults for the new fields', () => {
    expect(SCHEMA_VERSION).toBe(10);
    const s = migrate(JSON.parse(JSON.stringify(v9)));
    expect(s.schemaVersion).toBe(10);
    expect(s.paidItems).toEqual([]);
    expect(s.settings.hat).toBe('classic');
    expect(s.entitlements).toEqual({ pro: false, source: null });
  });

  it('keeps everything else from the old save', () => {
    const s = migrate(JSON.parse(JSON.stringify(v9)));
    expect(s.caps).toBe(321);
    expect(s.hoboName).toBe('Lord Puddle');
    expect(s.founder.member).toBe(true);
  });

  it('a v9 dev Pro is dropped in release, kept in dev builds', () => {
    const save = { ...v9, entitlements: { pro: true, source: 'dev' } };
    expect(migrate(JSON.parse(JSON.stringify(save))).entitlements).toEqual({ pro: false, source: null });
    mockDev = true;
    expect(migrate(JSON.parse(JSON.stringify(save))).entitlements).toEqual({ pro: true, source: 'dev' });
  });

  it('store and check time only kept for real store Pro; junk is cleaned', () => {
    const s = migrate({ ...v9, schemaVersion: 10, entitlements: { pro: true, source: 'yearly', store: 'amazon', checkedAt: 'soon' }, paidItems: 'founder_pack' });
    expect(s.entitlements).toEqual({ pro: true, source: 'yearly' });
    expect(s.paidItems).toEqual([]);
    const off = migrate({ ...v9, entitlements: { pro: false, source: null, store: 'galaxy', checkedAt: 5 } });
    expect(off.entitlements).toEqual({ pro: false, source: null });
  });

  it('migrating twice gives the same result (safe on every launch)', () => {
    const once = migrate(JSON.parse(JSON.stringify({ ...v9, paidItems: ['founder_pack', 'founder_pack'], settings: { hat: 'investor_tophat' } })));
    const twice = migrate(JSON.parse(JSON.stringify(once)));
    expect(twice).toEqual(once);
    expect(once.paidItems).toEqual(['founder_pack']);
    expect(once.settings.hat).toBe('investor_tophat');
  });
});
