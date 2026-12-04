// Store purchases on screen: the Private Club sheet (every state), the store sync hook (offline, refund),
// the Wardrobe (Founder Pack top hat) and the hat in the scene. RevenueCat is mocked.
// Spec: docs/specs/galaxy-store.md 2B-2D, docs/specs/monetization.md sections 2-5.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, render as rtlRender, screen } from '@testing-library/react-native';
import React from 'react';
import { AppState, Linking, Platform } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

let mockDev = false;
jest.mock('../src/state/devFlag', () => ({ isDevBuild: () => mockDev }));
jest.mock('../src/sound/sfx', () => ({ playSfx: jest.fn(), setSfxEnabled: jest.fn() }));
jest.mock('expo-router', () => {
  const React = require('react');
  return {
    router: { navigate: jest.fn(), push: jest.fn(), back: jest.fn(), replace: jest.fn(), canGoBack: jest.fn(() => true) },
    usePathname: () => '/',
    useLocalSearchParams: jest.fn(() => ({})),
    useFocusEffect: (cb: () => void) => React.useEffect(cb, []),
  };
});
// The hobo drawing becomes a plain View that says which hat he wears (the SVG itself is tested via composeHoboSvg).
jest.mock('../src/art/HoboArt', () => {
  const React = require('react');
  const { View } = require('react-native');
  const HoboArt = ({ hat, buddyId }: { hat?: string; buddyId?: string }) =>
    React.createElement(View, { testID: `hobo-art-${buddyId ?? 'none'}-${hat ?? 'own-hat'}` });
  return { __esModule: true, default: HoboArt, HOBO_ART_RATIO: 600 / 480 };
});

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
    expoConfig: { version: '1.0.0', extra: {} },
  },
  ExecutionEnvironment: { Bare: 'bare', Standalone: 'standalone', StoreClient: 'storeClient' },
}));

import { _resetBillingForTests, configureBilling } from '../src/billing';
import { useBillingSync } from '../src/billing/useBillingSync';
import ClubSheet, { outcomeMessage } from '../src/components/ClubSheet';
import HoboScene from '../src/components/HoboScene';
import { composeHoboSvg } from '../src/art/characters/compose';
import { BUDDIES, DEFAULT_BUDDY_ID } from '../src/data/buddies';
import { INVESTOR_HATS } from '../src/data/founderPack';
import SettingsScreen from '../src/screens/SettingsScreen';
import { hatFor } from '../src/state/investor';
import { State, StoreProvider, useStore } from '../src/state/store';

const STORAGE_KEY = 'hobodoro-state-v1';
const FLAGS = ['EXPO_PUBLIC_STORE', 'EXPO_PUBLIC_RC_GALAXY_KEY', 'EXPO_PUBLIC_RC_GOOGLE_KEY', 'EXPO_PUBLIC_GALAXY_BILLING_MODE', 'EXPO_PUBLIC_WEBSITE_URL'];
const clearFlags = () => FLAGS.forEach((k) => delete process.env[k]);
const PLAY_KEY = 'goog_abcdefghijklmnop';
const NOW = Date.UTC(2026, 11, 4, 12);

const info = (active: Record<string, any> = {}, oneTime: string[] = [], managementURL: string | null = null) => ({
  entitlements: { active },
  nonSubscriptionTransactions: oneTime.map((productIdentifier) => ({ productIdentifier })),
  managementURL,
});
const pkg = (id: string, price: string, extra: object = {}) => ({ product: { identifier: id, priceString: price, introPrice: null, defaultOption: null, ...extra } });
const TRIAL = { introPrice: { price: 0, periodNumberOfUnits: 7, periodUnit: 'DAY', cycles: 1 } };
function offerings({ trial = true, lifetime = true } = {}) {
  return {
    all: {
      default: {
        annual: pkg('pro_yearly', '$14.99', trial ? TRIAL : {}),
        monthly: pkg('pro_monthly', '$2.99'),
        lifetime: lifetime ? pkg('pro_lifetime', '$39.99') : null,
      },
    },
    current: null,
  };
}

/** Billing on (Play build with a real key, outside Expo Go). */
function billingOn() {
  process.env.EXPO_PUBLIC_RC_GOOGLE_KEY = PLAY_KEY;
  expect(configureBilling('play')).toBe(true);
}

async function flush() {
  for (let i = 0; i < 6; i++) await act(async () => {});
}

const mounted: { unmount: () => unknown }[] = [];
async function render(el: React.ReactElement) {
  const v = await rtlRender(el);
  mounted.push(v);
  return v;
}

let latest: State;
function Probe() {
  latest = useStore().state;
  return null;
}
function Sync() {
  const { state, dispatch } = useStore();
  useBillingSync(state.loaded, dispatch);
  return null;
}
const METRICS = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } };
async function renderWith(el: React.ReactElement, saved: Record<string, any> = {}) {
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(saved));
  const view = await render(
    <SafeAreaProvider initialMetrics={METRICS}>
      <StoreProvider>
        {el}
        <Probe />
      </StoreProvider>
    </SafeAreaProvider>,
  );
  await flush();
  expect(latest.loaded).toBe(true);
  return view;
}
const club = (saved: Record<string, any> = {}, onClose = jest.fn()) => renderWith(<ClubSheet visible onClose={onClose} />, saved);
const label = (kind: string) => String(screen.getByTestId(`club-plan-${kind}`).props.accessibilityLabel);
const storedSave = async () => JSON.parse((await AsyncStorage.getItem(STORAGE_KEY)) ?? '{}');

beforeEach(async () => {
  await AsyncStorage.clear();
  jest.clearAllMocks();
  _resetBillingForTests();
  clearFlags();
  mockExecEnv = 'standalone';
  mockDev = false;
  Object.defineProperty(Platform, 'OS', { value: 'android', configurable: true });
  jest.spyOn(AppState, 'addEventListener').mockImplementation(() => ({ remove: jest.fn() }) as any);
  mockPurchases.getOfferings.mockResolvedValue(offerings());
  mockPurchases.getProducts.mockResolvedValue([{ identifier: 'founder_pack', priceString: '$4.99' }]);
});
afterEach(() => {
  while (mounted.length) mounted.pop()!.unmount();
  jest.restoreAllMocks();
});
afterAll(clearFlags);

describe('Private Club sheet: prices from the store', () => {
  it('shows a spinner while the store answers', async () => {
    billingOn();
    mockPurchases.getOfferings.mockReturnValue(new Promise(() => {})); // never answers
    await club();
    expect(screen.getByTestId('club-loading')).toBeTruthy();
    expect(screen.queryByTestId('club-plan-yearly')).toBeNull();
  });

  it('offer with a trial: yearly first with the trial, monthly, lifetime, cancel line, Founder Pack', async () => {
    billingOn();
    await club();
    const plans = screen.getAllByTestId(/^club-plan-/).map((p) => p.props.testID);
    expect(plans).toEqual(['club-plan-yearly', 'club-plan-monthly', 'club-plan-lifetime']);
    // Prices and trial come from the store answer (wording may change; the numbers may not)
    expect(label('yearly')).toMatch(/\$14\.99/);
    expect(label('yearly')).toMatch(/\b7\b[^.]*free|free[^.]*\b7\b/i);
    expect(label('yearly')).toMatch(/year/i);
    expect(label('monthly')).toMatch(/\$2\.99.*month/i);
    expect(label('monthly')).not.toMatch(/free/i); // the trial is for yearly only
    expect(label('lifetime')).toMatch(/\$39\.99/);
    expect(screen.getByText(/Cancel anytime in Google Play/)).toBeTruthy();
    expect(screen.getByText(/free trial ends/)).toBeTruthy();
    expect(screen.getByTestId('club-founder-pack')).toBeTruthy();
    expect(screen.getByText(/\$4\.99/)).toBeTruthy();
  });

  it('offer without a trial: plain yearly price, no trial words; missing lifetime left out', async () => {
    billingOn();
    mockPurchases.getOfferings.mockResolvedValue(offerings({ trial: false, lifetime: false }));
    await club();
    expect(label('yearly')).toMatch(/\$14\.99/);
    expect(label('yearly')).not.toMatch(/free/i);
    expect(screen.queryByText(/free trial/i)).toBeNull();
    expect(screen.queryByTestId('club-plan-lifetime')).toBeNull();
  });

  it('Galaxy build: cancel line names the Galaxy Store', async () => {
    process.env.EXPO_PUBLIC_STORE = 'galaxy';
    process.env.EXPO_PUBLIC_RC_GALAXY_KEY = 'galx_abcdefghijklmnop';
    expect(configureBilling('galaxy')).toBe(true);
    await club();
    expect(screen.getByText(/Cancel anytime in Galaxy Store/)).toBeTruthy();
    expect(screen.queryByText(/Google Play/)).toBeNull();
  });

  it('store offline: friendly note + Try again reloads the prices', async () => {
    billingOn();
    mockPurchases.getOfferings.mockRejectedValueOnce(new Error('offline'));
    await club();
    expect(screen.getByTestId('club-no-offer')).toBeTruthy();
    await fireEvent.press(screen.getByText('Try again'));
    await flush();
    expect(screen.getByTestId('club-plan-yearly')).toBeTruthy();
  });

  it('Founder Pack card hidden when the store does not sell it', async () => {
    billingOn();
    mockPurchases.getProducts.mockResolvedValue([]);
    await club();
    expect(screen.getByTestId('club-plan-yearly')).toBeTruthy();
    expect(screen.queryByTestId('club-founder-pack')).toBeNull();
  });

  it('Founder Pack card hidden when already owned', async () => {
    billingOn();
    await club({ paidItems: ['founder_pack'] });
    expect(screen.getByTestId('club-plan-yearly')).toBeTruthy();
    expect(screen.queryByTestId('club-founder-pack')).toBeNull();
  });

  it('the sheet closes with "Maybe later"', async () => {
    billingOn();
    const onClose = jest.fn();
    await club({}, onClose);
    await fireEvent.press(screen.getByText('Maybe later'));
    expect(onClose).toHaveBeenCalled();
  });
});

describe('Private Club sheet: buying', () => {
  it('success: Pro saved from the store answer + welcome message', async () => {
    billingOn();
    mockPurchases.purchasePackage.mockResolvedValueOnce({ customerInfo: info({ pro: { productIdentifier: 'pro_yearly', periodType: 'TRIAL' } }) });
    await club();
    await fireEvent.press(screen.getByTestId('club-plan-yearly'));
    await flush();
    expect(mockPurchases.purchasePackage).toHaveBeenCalledWith(expect.objectContaining({ product: expect.objectContaining({ identifier: 'pro_yearly' }) }));
    expect(latest.entitlements).toMatchObject({ pro: true, source: 'trial', store: 'play' });
    expect(screen.getByTestId('club-msg').props.children).toMatch(/^Welcome to the Club\./);
    expect(screen.getByTestId('club-member')).toBeTruthy(); // now shows the member view
  });

  it('cancelled: nothing saved, no message', async () => {
    billingOn();
    mockPurchases.purchasePackage.mockRejectedValueOnce({ code: '1', userCancelled: true });
    await club();
    await fireEvent.press(screen.getByTestId('club-plan-monthly'));
    await flush();
    expect(latest.entitlements.pro).toBe(false);
    expect(screen.queryByTestId('club-msg')).toBeNull();
  });

  it('pending: says payment pending, no Pro yet', async () => {
    billingOn();
    mockPurchases.purchasePackage.mockRejectedValueOnce({ code: '20', message: 'pending' });
    await club();
    await fireEvent.press(screen.getByTestId('club-plan-monthly'));
    await flush();
    expect(latest.entitlements.pro).toBe(false);
    expect(screen.getByText(/Payment pending/)).toBeTruthy();
  });

  it('error: says nothing was bought, no Pro', async () => {
    billingOn();
    mockPurchases.purchasePackage.mockRejectedValueOnce({ code: '2', message: 'Store problem' });
    await club();
    await fireEvent.press(screen.getByTestId('club-plan-lifetime'));
    await flush();
    expect(latest.entitlements.pro).toBe(false);
    expect(screen.getByText(/nothing was bought/)).toBeTruthy();
  });

  it('while a purchase is running, a second tap buys nothing', async () => {
    billingOn();
    mockPurchases.purchasePackage.mockReturnValue(new Promise(() => {}));
    await club();
    await fireEvent.press(screen.getByTestId('club-plan-yearly'));
    await fireEvent.press(screen.getByTestId('club-plan-monthly'));
    expect(mockPurchases.purchasePackage).toHaveBeenCalledTimes(1);
  });

  it('Founder Pack purchase: saved as a paid item, Pro untouched, card disappears', async () => {
    billingOn();
    mockPurchases.purchaseStoreProduct.mockResolvedValueOnce({ customerInfo: info({}, ['founder_pack']) });
    await club();
    await fireEvent.press(screen.getByTestId('club-founder-pack'));
    await flush();
    expect(mockPurchases.purchaseStoreProduct).toHaveBeenCalledWith(expect.objectContaining({ identifier: 'founder_pack' }));
    expect(latest.paidItems).toEqual(['founder_pack']);
    expect(latest.entitlements.pro).toBe(false);
    expect(screen.queryByTestId('club-founder-pack')).toBeNull();
  });
});

describe('outcome messages follow what the store says you own', () => {
  const snap = (pro: boolean, paidItems: string[] = []) => ({ pro, source: pro ? ('yearly' as const) : null, paidItems, manageUrl: null });
  const ok = (pro: boolean, paid: string[] = []) => ({ status: 'success' as const, snapshot: snap(pro, paid) });

  it('plan bought and Pro confirmed: welcome', () => {
    expect(outcomeMessage(ok(true), 'Sir Reginald')).toMatch(/^Welcome to the Club\..*Sir Reginald/);
  });
  it('plan "bought" but store shows no Pro yet: points to Restore, no welcome', () => {
    const m = outcomeMessage(ok(false), 'Sir Reginald');
    expect(m).not.toMatch(/Welcome/);
    expect(m).toMatch(/Restore purchases/);
  });
  it('Investor Pack bought and confirmed: investor thank-you; unconfirmed: points to Restore', () => {
    expect(outcomeMessage(ok(false, ['founder_pack']), 'Sir Reginald', 'pack')).toMatch(/Founding Investor/);
    expect(outcomeMessage(ok(true, []), 'Sir Reginald', 'pack')).toMatch(/Restore purchases/);
  });
  it('cancelled says nothing; pending and error have their own lines', () => {
    expect(outcomeMessage({ status: 'cancelled' }, 'X')).toBeNull();
    expect(outcomeMessage({ status: 'pending' }, 'X')).toMatch(/pending/i);
    expect(outcomeMessage({ status: 'error', message: 'boom' }, 'X')).toMatch(/nothing was bought/);
  });

  it('on screen: a plan purchase the store does not confirm grants no Pro and suggests Restore', async () => {
    billingOn();
    mockPurchases.purchasePackage.mockResolvedValueOnce({ customerInfo: info() });
    await club();
    await fireEvent.press(screen.getByTestId('club-plan-monthly'));
    await flush();
    expect(latest.entitlements.pro).toBe(false);
    expect(screen.getByTestId('club-msg').props.children).toMatch(/Restore purchases/);
  });

  it('on screen: Investor Pack success shows the investor thank-you', async () => {
    billingOn();
    mockPurchases.purchaseStoreProduct.mockResolvedValueOnce({ customerInfo: info({}, ['founder_pack']) });
    await club();
    await fireEvent.press(screen.getByTestId('club-founder-pack'));
    await flush();
    expect(screen.getByTestId('club-msg').props.children).toMatch(/Founding Investor/);
  });
});

describe('Private Club sheet: restore and manage', () => {
  it('restore finds purchases and saves them', async () => {
    billingOn();
    mockPurchases.restorePurchases.mockResolvedValueOnce(info({ pro: { productIdentifier: 'pro_lifetime' } }, ['founder_pack']));
    await club();
    await fireEvent.press(screen.getByTestId('club-restore'));
    await flush();
    expect(latest.entitlements).toMatchObject({ pro: true, source: 'lifetime' });
    expect(latest.paidItems).toEqual(['founder_pack']);
    expect(screen.getByText(/^All found\./)).toBeTruthy();
  });

  it('restore with nothing bought / store unreachable', async () => {
    billingOn();
    mockPurchases.restorePurchases.mockResolvedValueOnce(info());
    await club();
    await fireEvent.press(screen.getByTestId('club-restore'));
    await flush();
    expect(screen.getByTestId('club-msg').props.children).toMatch(/No purchases found on this Google Play account/);
    mockPurchases.restorePurchases.mockRejectedValueOnce(new Error('offline'));
    await fireEvent.press(screen.getByTestId('club-restore'));
    await flush();
    expect(screen.getByTestId('club-msg').props.children).toMatch(/Couldn't reach the store/);
  });

  it('member (monthly): member view + Manage subscription opens the store link', async () => {
    billingOn();
    const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    await club({ entitlements: { pro: true, source: 'monthly', store: 'play', checkedAt: 1 } });
    expect(screen.getByTestId('club-member')).toBeTruthy();
    expect(screen.queryByTestId('club-plan-yearly')).toBeNull();
    expect(screen.queryByText(/Cancel anytime/)).toBeNull();
    await fireEvent.press(screen.getByText('Manage subscription'));
    expect(open).toHaveBeenCalledWith('https://play.google.com/store/account/subscriptions?package=com.guilleborges.hobodoro');
    expect(screen.getByText('Close')).toBeTruthy();
  });

  it("Manage subscription prefers the store's own link from the last answer", async () => {
    billingOn();
    const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    mockPurchases.restorePurchases.mockResolvedValueOnce(info({ pro: { productIdentifier: 'pro_monthly' } }, [], 'https://store.example/manage'));
    await club();
    await fireEvent.press(screen.getByTestId('club-restore'));
    await flush();
    await fireEvent.press(screen.getByText('Manage subscription'));
    expect(open).toHaveBeenCalledWith('https://store.example/manage');
  });

  it('lifetime member: no Manage subscription link (nothing to cancel)', async () => {
    billingOn();
    await club({ entitlements: { pro: true, source: 'lifetime', store: 'play', checkedAt: 1 } });
    expect(screen.getByTestId('club-member')).toBeTruthy();
    expect(screen.queryByText('Manage subscription')).toBeNull();
  });
});

describe('Private Club sheet: billing off (Expo Go / no key)', () => {
  it('Expo Go: "needs the full app", no store calls, no restore button', async () => {
    process.env.EXPO_PUBLIC_RC_GOOGLE_KEY = PLAY_KEY;
    mockExecEnv = 'storeClient';
    expect(configureBilling('play')).toBe(false);
    await club();
    expect(screen.getByTestId('club-off').props.children).toBe('Needs the full Hobodoro app.');
    expect(screen.queryByTestId('club-restore')).toBeNull();
    expect(screen.queryByTestId('club-founder-pack')).toBeNull();
    expect(mockPurchases.getOfferings).not.toHaveBeenCalled();
  });

  it('no key (eas.json placeholder): doors being painted', async () => {
    process.env.EXPO_PUBLIC_RC_GOOGLE_KEY = 'REPLACE_WITH_REVENUECAT_PLAY_PUBLIC_KEY';
    expect(configureBilling('play')).toBe(false);
    await club();
    expect(screen.getByTestId('club-off').props.children).toMatch(/being painted/);
    expect(mockPurchases.getOfferings).not.toHaveBeenCalled();
  });

  it('dev build with billing off: the "Pro (testing)" switch still works both ways', async () => {
    mockDev = true;
    mockExecEnv = 'storeClient';
    await club();
    await fireEvent.press(screen.getByTestId('club-dev-pro'));
    await flush();
    expect(latest.entitlements).toEqual({ pro: true, source: 'dev' });
    await fireEvent.press(screen.getByTestId('club-dev-pro'));
    await flush();
    expect(latest.entitlements).toEqual({ pro: false, source: null });
  });

  it('release build: no testing switch at all', async () => {
    billingOn();
    await club();
    expect(screen.queryByTestId('club-dev-pro')).toBeNull();
  });
});

describe('store sync hook (offline, refund, release safety)', () => {
  const syncWith = (saved: Record<string, any>) => renderWith(<Sync />, saved);

  it('offline: a saved store Pro and Founder Pack stay after restart', async () => {
    billingOn();
    mockPurchases.getCustomerInfo.mockRejectedValue(new Error('offline'));
    const saved = { entitlements: { pro: true, source: 'yearly', store: 'play', checkedAt: 5 }, paidItems: ['founder_pack'] };
    await syncWith(saved);
    expect(mockPurchases.getCustomerInfo).toHaveBeenCalled();
    expect(latest.entitlements).toEqual({ pro: true, source: 'yearly', store: 'play', checkedAt: 5 });
    expect(latest.paidItems).toEqual(['founder_pack']);
  });

  it('billing off (Expo Go): saved store Pro kept, RevenueCat never called', async () => {
    mockExecEnv = 'storeClient';
    await syncWith({ entitlements: { pro: true, source: 'lifetime', store: 'galaxy', checkedAt: 5 } });
    expect(mockPurchases.configure).not.toHaveBeenCalled();
    expect(latest.entitlements).toMatchObject({ pro: true, source: 'lifetime' });
  });

  it('refund pushed by the store: Pro and the pack go, the plaque leaves the bench, the hat choice stops showing', async () => {
    billingOn();
    mockPurchases.getCustomerInfo.mockResolvedValue(info({ pro: { productIdentifier: 'pro_monthly' } }, ['founder_pack']));
    await syncWith({
      entitlements: { pro: true, source: 'monthly', store: 'play', checkedAt: 5 },
      paidItems: ['founder_pack'],
      equipped: { extra: 'investor_plaque' },
      settings: { hat: 'investor_tophat' },
    });
    expect(latest.equipped.extra).toBe('investor_plaque');
    expect(hatFor(latest, DEFAULT_BUDDY_ID)).toBe('investor_tophat');
    const listener = mockPurchases.addCustomerInfoUpdateListener.mock.calls[0][0];
    await act(async () => listener(info())); // refund: nothing active, no one-time purchases
    await flush();
    expect(latest.entitlements).toEqual({ pro: false, source: null });
    expect(latest.paidItems).toEqual([]);
    expect(latest.equipped.extra).toBeUndefined();
    expect(hatFor(latest, DEFAULT_BUDDY_ID)).toBeUndefined();
  });

  it('release build: a saved dev Pro is dropped even when the store says nothing', async () => {
    billingOn();
    mockPurchases.getCustomerInfo.mockRejectedValue(new Error('offline'));
    await syncWith({ entitlements: { pro: true, source: 'dev' } });
    expect(latest.entitlements).toEqual({ pro: false, source: null });
  });
});

describe('Wardrobe (Settings) and the hat in the scene', () => {
  it('no Founder Pack: no Wardrobe', async () => {
    await renderWith(<SettingsScreen />);
    expect(screen.queryByText('Wardrobe (Sir Reginald)')).toBeNull();
    expect(screen.queryByTestId('hat-investor_tophat')).toBeNull();
  });

  it('with the pack: choosing the top hat is saved to the phone', async () => {
    jest.useFakeTimers({ now: NOW });
    try {
      await renderWith(<SettingsScreen />, { paidItems: ['founder_pack'] });
      expect(screen.getByTestId('settings-investor-title')).toBeTruthy();
      await fireEvent.press(screen.getByTestId('hat-investor_tophat'));
      await flush();
      expect(latest.settings.hat).toBe('investor_tophat');
      expect(screen.getByTestId('hat-investor_tophat').props.accessibilityState).toEqual({ selected: true });
      await act(async () => jest.advanceTimersByTime(400)); // save is debounced
      expect((await storedSave()).settings.hat).toBe('investor_tophat');
      await fireEvent.press(screen.getByTestId('hat-classic'));
      await flush();
      await act(async () => jest.advanceTimersByTime(400));
      expect((await storedSave()).settings.hat).toBe('classic');
    } finally {
      jest.useRealTimers();
    }
  });

  it('only Sir Reginald wears it; every other buddy keeps his own hat', () => {
    const s = { settings: { hat: 'investor_tophat' }, paidItems: ['founder_pack'] };
    expect(hatFor(s, DEFAULT_BUDDY_ID)).toBe('investor_tophat');
    for (const b of BUDDIES.filter((x) => x.id !== DEFAULT_BUDDY_ID)) expect(hatFor(s, b.id)).toBeUndefined();
    expect(hatFor(s, undefined)).toBeUndefined();
    expect(hatFor({ settings: { hat: 'investor_tophat' }, paidItems: [] }, DEFAULT_BUDDY_ID)).toBeUndefined();
  });

  it('HoboScene passes the hat to the drawing', async () => {
    await render(<HoboScene sleeping={false} equipped={{}} buddyId={DEFAULT_BUDDY_ID} hat="investor_tophat" />);
    expect(screen.getByTestId(`hobo-art-${DEFAULT_BUDDY_ID}-investor_tophat`)).toBeTruthy();
  });

  it('the drawing really swaps the hat (and an unknown hat changes nothing)', () => {
    const reg = BUDDIES.find((b) => b.id === DEFAULT_BUDDY_ID)!;
    const plain = composeHoboSvg('sit', reg.look, reg.id);
    const top = composeHoboSvg('sit', reg.look, reg.id, INVESTOR_HATS[0].id);
    expect(top).not.toBe(plain);
    expect(composeHoboSvg('sit', reg.look, reg.id, 'crown')).toBe(plain);
  });
});

