// Billing abstraction (src/billing/): store choice, keys, RevenueCat calls (mocked), source mapping,
// and how the saved Pro / paid items follow the store. Spec: docs/specs/galaxy-store.md 2B-2C, section 5.
let mockDev = false;
jest.mock('../src/state/devFlag', () => ({ isDevBuild: () => mockDev }));

const mockPurchases = {
  configure: jest.fn(),
  getOfferings: jest.fn(),
  getProducts: jest.fn(),
  purchasePackage: jest.fn(),
  purchaseStoreProduct: jest.fn(),
  restorePurchases: jest.fn(),
  getCustomerInfo: jest.fn(),
  addCustomerInfoUpdateListener: jest.fn(),
  removeCustomerInfoUpdateListener: jest.fn(),
  PRODUCT_CATEGORY: { NON_SUBSCRIPTION: 'NON_SUBSCRIPTION', SUBSCRIPTION: 'SUBSCRIPTION' },
};
jest.mock('react-native-purchases', () => ({ __esModule: true, default: mockPurchases }));

let mockExecEnv = 'standalone';
jest.mock('expo-constants', () => ({
  __esModule: true,
  default: {
    get executionEnvironment() {
      return mockExecEnv;
    },
    expoConfig: { extra: {} },
  },
  ExecutionEnvironment: { Bare: 'bare', Standalone: 'standalone', StoreClient: 'storeClient' },
}));

import { Platform } from 'react-native';
import {
  _resetBillingForTests,
  billingOffReason,
  buyPackage,
  cancelText,
  configureBilling,
  currentStore,
  getClubOffer,
  isRealKey,
  manageSubscriptionUrl,
  refreshEntitlements,
  revenueCatKey,
  snapshotFromCustomerInfo,
  sourceFromEntitlement,
  trialDays,
} from '../src/billing';
import { STORE_PRO_SOURCES } from '../src/state/proSource';
import { initialState, migrate, reducer } from '../src/state/store';
import { ownsPaid } from '../src/state/pro';
import { founderProgramOn } from '../src/state/founder';

// Build flags are read live from process.env (keep the same object: Expo's babel preset holds on to it)
const FLAGS = ['EXPO_PUBLIC_STORE', 'EXPO_PUBLIC_RC_GALAXY_KEY', 'EXPO_PUBLIC_RC_GOOGLE_KEY', 'EXPO_PUBLIC_GALAXY_BILLING_MODE', 'EXPO_PUBLIC_FOUNDER_PROGRAM'];
const clearFlags = () => FLAGS.forEach((k) => delete process.env[k]);
const GALAXY_KEY = 'galx_abcdefghijklmnop';
const PLAY_KEY = 'goog_abcdefghijklmnop';
const loaded = { ...initialState, loaded: true };

const info = (active: Record<string, any> = {}, oneTime: string[] = []) => ({
  entitlements: { active },
  nonSubscriptionTransactions: oneTime.map((productIdentifier) => ({ productIdentifier })),
  managementURL: null,
});

beforeEach(() => {
  jest.clearAllMocks();
  _resetBillingForTests();
  clearFlags();
  mockExecEnv = 'standalone';
  mockDev = false;
  Object.defineProperty(Platform, 'OS', { value: 'android', configurable: true });
});
afterAll(clearFlags);

describe('store choice and keys', () => {
  it('currentStore(): galaxy only when the build says so, Play otherwise', () => {
    expect(currentStore()).toBe('play');
    process.env.EXPO_PUBLIC_STORE = 'galaxy';
    expect(currentStore()).toBe('galaxy');
    process.env.EXPO_PUBLIC_STORE = 'amazon';
    expect(currentStore()).toBe('play');
  });

  it('placeholder or missing keys count as no key', () => {
    expect(isRealKey(undefined)).toBe(false);
    expect(isRealKey('')).toBe(false);
    expect(isRealKey('REPLACE_WITH_REVENUECAT_GALAXY_PUBLIC_KEY')).toBe(false);
    expect(isRealKey(GALAXY_KEY)).toBe(true);
    process.env.EXPO_PUBLIC_RC_GALAXY_KEY = GALAXY_KEY;
    expect(revenueCatKey('galaxy')).toBe(GALAXY_KEY);
    expect(revenueCatKey('play')).toBeNull();
  });

  it('billing is off in Expo Go and without a key', () => {
    process.env.EXPO_PUBLIC_RC_GOOGLE_KEY = PLAY_KEY;
    expect(billingOffReason('play')).toBeNull();
    mockExecEnv = 'storeClient';
    expect(billingOffReason('play')).toBe('expo_go');
    mockExecEnv = 'standalone';
    expect(billingOffReason('galaxy')).toBe('no_key');
  });

  it('store-aware texts and links', () => {
    expect(cancelText('galaxy')).toMatch(/^Cancel anytime in Galaxy Store/);
    expect(cancelText('play')).toMatch(/^Cancel anytime in Google Play/);
    expect(manageSubscriptionUrl(null, 'play')).toContain('play.google.com');
    expect(manageSubscriptionUrl(null, 'galaxy')).toContain('com.guilleborges.hobodoro.galaxy');
    expect(manageSubscriptionUrl('https://store.example/manage', 'galaxy')).toBe('https://store.example/manage');
  });
});

describe('configureBilling', () => {
  it('missing key: billing off, no crash, RevenueCat never touched', () => {
    expect(configureBilling('galaxy')).toBe(false);
    expect(mockPurchases.configure).not.toHaveBeenCalled();
  });

  it('Expo Go: off even with a key', () => {
    process.env.EXPO_PUBLIC_RC_GALAXY_KEY = GALAXY_KEY;
    mockExecEnv = 'storeClient';
    expect(configureBilling('galaxy')).toBe(false);
    expect(mockPurchases.configure).not.toHaveBeenCalled();
  });

  it('Galaxy: configures the GALAXY store with the billing mode from the build', () => {
    process.env.EXPO_PUBLIC_RC_GALAXY_KEY = GALAXY_KEY;
    process.env.EXPO_PUBLIC_GALAXY_BILLING_MODE = 'TEST';
    expect(configureBilling('galaxy')).toBe(true);
    expect(mockPurchases.configure).toHaveBeenCalledWith({ apiKey: GALAXY_KEY, store: 'GALAXY', galaxyBillingMode: 'TEST' });
    configureBilling('galaxy'); // once only
    expect(mockPurchases.configure).toHaveBeenCalledTimes(1);
  });

  it('Galaxy billing mode defaults to PRODUCTION', () => {
    process.env.EXPO_PUBLIC_RC_GALAXY_KEY = GALAXY_KEY;
    configureBilling('galaxy');
    expect(mockPurchases.configure).toHaveBeenCalledWith(expect.objectContaining({ galaxyBillingMode: 'PRODUCTION' }));
  });

  it('Play: plain configure with the Play key', () => {
    process.env.EXPO_PUBLIC_RC_GOOGLE_KEY = PLAY_KEY;
    expect(configureBilling('play')).toBe(true);
    expect(mockPurchases.configure).toHaveBeenCalledWith({ apiKey: PLAY_KEY });
  });

  it('a throwing SDK leaves billing off instead of crashing', () => {
    process.env.EXPO_PUBLIC_RC_GOOGLE_KEY = PLAY_KEY;
    mockPurchases.configure.mockImplementationOnce(() => {
      throw new Error('native module missing');
    });
    expect(configureBilling('play')).toBe(false);
  });
});

describe('source mapping', () => {
  it.each([
    [{ productIdentifier: 'pro_lifetime' }, 'lifetime'],
    [{ productIdentifier: 'pro_yearly', periodType: 'TRIAL' }, 'trial'],
    [{ productIdentifier: 'pro_yearly', periodType: 'NORMAL' }, 'yearly'],
    [{ productIdentifier: 'pro_yearly:yearly-base', periodType: 'NORMAL' }, 'yearly'],
    [{ productIdentifier: 'pro_monthly', periodType: 'NORMAL' }, 'monthly'],
  ])('%o -> %s', (ent, source) => {
    expect(sourceFromEntitlement(ent)).toBe(source);
  });

  it('snapshot: Pro from the "pro" entitlement, Founder Pack into paid items', () => {
    const s = snapshotFromCustomerInfo(info({ pro: { productIdentifier: 'pro_monthly' } }, ['founder_pack', 'pro_lifetime', 'junk']));
    expect(s).toMatchObject({ pro: true, source: 'monthly', paidItems: ['founder_pack'] });
    expect(snapshotFromCustomerInfo(info())).toMatchObject({ pro: false, source: null, paidItems: [] });
  });

  it("STORE_PRO_SOURCES never includes 'dev'", () => {
    expect(STORE_PRO_SOURCES).toEqual(['monthly', 'yearly', 'trial', 'lifetime']);
    expect(STORE_PRO_SOURCES).not.toContain('dev');
  });

  it('trial length from the store (Play free phase or zero-price intro)', () => {
    expect(trialDays({ introPrice: null, defaultOption: { freePhase: { billingPeriod: { unit: 'DAY', value: 7 }, billingCycleCount: 1 } } } as any)).toBe(7);
    expect(trialDays({ introPrice: { price: 0, periodNumberOfUnits: 1, periodUnit: 'WEEK', cycles: 1 }, defaultOption: null } as any)).toBe(7);
    expect(trialDays({ introPrice: null, defaultOption: null } as any)).toBeNull();
  });
});

describe('offer and purchases (mocked RevenueCat)', () => {
  const pkg = (id: string, price: string, extra: object = {}) => ({ product: { identifier: id, priceString: price, introPrice: null, defaultOption: null, ...extra } });
  beforeEach(() => {
    process.env.EXPO_PUBLIC_RC_GALAXY_KEY = GALAXY_KEY;
    configureBilling('galaxy');
    mockPurchases.getOfferings.mockResolvedValue({
      all: {
        default: {
          annual: pkg('pro_yearly', '$14.99', { introPrice: { price: 0, periodNumberOfUnits: 7, periodUnit: 'DAY', cycles: 1 } }),
          monthly: pkg('pro_monthly', '$2.99'),
          lifetime: null, // not activated in Seller Portal: hidden, no crash
        },
      },
      current: null,
    });
    mockPurchases.getProducts.mockResolvedValue([{ identifier: 'founder_pack', priceString: '$4.99' }]);
  });

  it('offer: store prices, yearly first with its trial, missing products left out', async () => {
    const o = await getClubOffer();
    expect(o).toEqual({
      plans: [
        { kind: 'yearly', price: '$14.99', trialDays: 7 },
        { kind: 'monthly', price: '$2.99', trialDays: null },
      ],
      founderPack: { price: '$4.99' },
    });
  });

  it('offline: no offer, no crash', async () => {
    mockPurchases.getOfferings.mockRejectedValueOnce(new Error('offline'));
    await expect(getClubOffer()).resolves.toBeNull();
  });

  it('buy: success / cancelled / pending / error', async () => {
    await getClubOffer();
    mockPurchases.purchasePackage.mockResolvedValueOnce({ customerInfo: info({ pro: { productIdentifier: 'pro_yearly', periodType: 'TRIAL' } }) });
    await expect(buyPackage('yearly')).resolves.toMatchObject({ status: 'success', snapshot: { pro: true, source: 'trial' } });
    mockPurchases.purchasePackage.mockRejectedValueOnce({ code: '1', userCancelled: true });
    await expect(buyPackage('yearly')).resolves.toEqual({ status: 'cancelled' });
    mockPurchases.purchasePackage.mockRejectedValueOnce({ code: '20', message: 'pending' });
    await expect(buyPackage('monthly')).resolves.toEqual({ status: 'pending' });
    mockPurchases.purchasePackage.mockRejectedValueOnce({ code: '2', message: 'Store problem' });
    await expect(buyPackage('monthly')).resolves.toEqual({ status: 'error', message: 'Store problem' });
    await expect(buyPackage('lifetime')).resolves.toMatchObject({ status: 'error' }); // not offered
  });

  it('refresh: no answer = null (keep what is saved)', async () => {
    mockPurchases.getCustomerInfo.mockRejectedValueOnce(new Error('offline'));
    await expect(refreshEntitlements()).resolves.toBeNull();
  });
});

describe('saved state follows the store', () => {
  const sync = (pro: boolean, source: any, paidItems: string[] = [], at = 1000) => ({ type: 'BILLING_SYNC' as const, pro, source, store: 'galaxy' as const, paidItems, at });

  it('a store purchase turns Pro on (with store + check time) and records paid items', () => {
    const s = reducer(loaded, sync(true, 'yearly', ['founder_pack']));
    expect(s.entitlements).toEqual({ pro: true, source: 'yearly', store: 'galaxy', checkedAt: 1000 });
    expect(ownsPaid(s, 'founder_pack')).toBe(true);
  });

  it('subscription ended: Pro off, placed props kept (resting)', () => {
    const on = reducer({ ...loaded, placedProps: { bench_right: 'harmonica' } }, sync(true, 'monthly'));
    const off = reducer(on, sync(false, null));
    expect(off.entitlements).toEqual({ pro: false, source: null });
    expect(off.placedProps.bench_right).toBe('harmonica');
  });

  it('dev builds: the "Pro (testing)" switch survives a store check that says no', () => {
    mockDev = true;
    const dev = reducer(loaded, { type: 'SET_PRO', on: true });
    expect(reducer(dev, sync(false, null)).entitlements).toEqual({ pro: true, source: 'dev' });
  });

  it('offline-safe: a release build keeps saved store Pro after a restart', () => {
    const saved = { entitlements: { pro: true, source: 'lifetime', store: 'galaxy', checkedAt: 5 }, paidItems: ['founder_pack', 'nonsense'] };
    const s = migrate(JSON.parse(JSON.stringify(saved)));
    expect(s.entitlements).toEqual({ pro: true, source: 'lifetime', store: 'galaxy', checkedAt: 5 });
    expect(s.paidItems).toEqual(['founder_pack']);
  });

  it('migration from schema 9: no paid items, Pro unchanged', () => {
    const s = migrate({ schemaVersion: 9, entitlements: { pro: false, source: null } });
    expect(s.paidItems).toEqual([]);
    expect(s.entitlements).toEqual({ pro: false, source: null });
  });

  it('reset keeps real purchases', () => {
    const bought = reducer(loaded, sync(true, 'lifetime', ['founder_pack']));
    const s = reducer({ ...bought, caps: 500 }, { type: 'RESET' });
    expect(s.caps).toBe(initialState.caps);
    expect(s.entitlements.source).toBe('lifetime');
    expect(s.paidItems).toEqual(['founder_pack']);
  });

  it('Pro does not change caps from a finished session', () => {
    const at = Date.UTC(2026, 11, 4, 12);
    const finish = { type: 'FINISH_FOCUS' as const, success: true, itemId: 'bottle', caps: 7, minutes: 25, at };
    const free = reducer(loaded, finish);
    const pro = reducer(reducer(loaded, sync(true, 'yearly')), finish);
    expect(pro.caps).toBe(free.caps);
  });
});

describe('Founders program', () => {
  it('never runs in Galaxy builds, even with the founder flag', () => {
    process.env.EXPO_PUBLIC_FOUNDER_PROGRAM = '1';
    expect(founderProgramOn()).toBe(true);
    process.env.EXPO_PUBLIC_STORE = 'galaxy';
    expect(founderProgramOn()).toBe(false);
  });
});

describe('Founder Pack contents (paid)', () => {
  const { hatFor, ownsDecorItem, hasInvestorTitle } = require('../src/state/investor');
  const { findAnyDecor } = require('../src/state/decor');
  const grant = (s: any, items: string[]) => reducer(s, { type: 'BILLING_SYNC', pro: false, source: null, store: 'galaxy', paidItems: items, at: 1 });

  it('the pack unlocks the plaque, the top hat and the title; refund takes them away', () => {
    const s = grant(loaded, ['founder_pack']);
    expect(hasInvestorTitle(s)).toBe(true);
    expect(ownsDecorItem(s, 'investor_plaque')).toBe(true);
    expect(findAnyDecor('investor_plaque')?.slot).toBe('extra');
    const placed = reducer(s, { type: 'EQUIP', slot: 'extra', decorId: 'investor_plaque' });
    expect(placed.equipped.extra).toBe('investor_plaque');
    const hatOn = reducer(placed, { type: 'SETTINGS', settings: { hat: 'investor_tophat' } });
    expect(hatFor(hatOn, 'reginald')).toBe('investor_tophat');
    const refunded = grant(hatOn, []);
    expect(refunded.equipped.extra).toBeUndefined();
    expect(hatFor(refunded, 'reginald')).toBeUndefined();
    expect(hasInvestorTitle(refunded)).toBe(false);
  });

  it('never bought with caps, never equipped without the pack', () => {
    const rich = { ...loaded, caps: 9999 };
    expect(reducer(rich, { type: 'BUY', decorId: 'investor_plaque' })).toBe(rich);
    expect(reducer(loaded, { type: 'EQUIP', slot: 'extra', decorId: 'investor_plaque' })).toBe(loaded);
  });

  it('only Sir Reginald wears the hat; it survives a reset with the pack', () => {
    const s = reducer(grant(loaded, ['founder_pack']), { type: 'SETTINGS', settings: { hat: 'investor_tophat' } });
    expect(hatFor(s, 'tony')).toBeUndefined();
    const reset = reducer(s, { type: 'RESET' });
    expect(hasInvestorTitle(reset)).toBe(true);
    expect(reset.settings.hat).toBe('classic'); // look choices reset; the pack stays owned
  });

  it('migrate: unknown hat -> classic, saved top hat kept', () => {
    expect(migrate({ settings: { hat: 'crown' } }).settings.hat).toBe('classic');
    expect(migrate({ settings: { hat: 'investor_tophat' } }).settings.hat).toBe('investor_tophat');
  });
});
