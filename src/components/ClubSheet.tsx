// Sir Reginald's Private Club: the one Pro sheet (Settings, Shop locked props, Settings "Private Club" row).
// Prices and the trial come from the store (src/billing/), never hard-coded. Rules: docs/specs/monetization.md
// section 4 + docs/specs/galaxy-store.md 2D. Callers never open it during focus (they pass visible=false).
// Text is provisional: ux-microcopy-reviewer polishes it, ui-designer the look.

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Linking, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import {
  BillingSnapshot,
  ClubOffer,
  FOUNDER_PACK_ID,
  PlanKind,
  PlanOffer,
  PurchaseOutcome,
  billingOff,
  buyItem,
  buyPackage,
  cancelText,
  founderPackSaleEnds,
  storeName,
  getClubOffer,
  manageSubscriptionUrl,
  restore,
  storeManageUrl,
  websiteUrl,
} from '../billing';
import { syncAction } from '../billing/useBillingSync';
import { activeName } from '../state/buddy';
import { isDevBuild } from '../state/devFlag';
import { isPro, ownsPaid } from '../state/pro';
import { isStoreProSource } from '../state/proSource';
import { StoreAction, useStore } from '../state/store';
import { Palette, useThemedStyles } from '../theme';

/** Default Club text (Settings perks). */
export const CLUB_INTRO =
  'Members only. The doorman is a pigeon, but he is very strict. Members get custom backgrounds, every palette, app icons, Pro props and wallpapers without the watermark. The park stays free.';

/** Message for a finished purchase attempt (null = say nothing). `bought`: a Pro plan or the Investor Pack. */
export function outcomeMessage(o: PurchaseOutcome, name: string, bought: 'plan' | 'pack' = 'plan'): string | null {
  switch (o.status) {
    case 'success':
      // Trust what the store now says the user owns, not just "the purchase call returned"
      if (bought === 'pack' && o.snapshot.paidItems.includes(FOUNDER_PACK_ID))
        return `Thank you, Founding Investor. ${name} is having your name engraved on the plaque.`;
      if (bought === 'plan' && o.snapshot.pro) return `Welcome to the Club. ${name} has polished the monocle.`;
      return "The store took your order but we can't see it yet. Tap Restore purchases in a minute.";
    case 'cancelled':
      return null; // the user said no: no scolding
    case 'pending':
      return 'Payment pending. Your membership starts as soon as the store confirms it.';
    case 'error':
      return "The purchase didn't go through, so nothing was bought. Try again in a moment.";
  }
}

/** "Restore purchases": shared by the Club and Settings. Returns the message to show. */
export async function runRestore(dispatch: (a: StoreAction) => void, name: string): Promise<string> {
  const off = billingOff();
  if (off === 'expo_go') return 'Needs the full Hobodoro app.';
  if (off) return "The Club's doors are being painted. Your purchases are safe. Try again later.";
  const snap: BillingSnapshot | null = await restore();
  if (!snap) return "Couldn't reach the store. Your purchases are safe. Try again later.";
  dispatch(syncAction(snap));
  return snap.pro || snap.paidItems.length
    ? `All found. ${name} remembers you.`
    : `No purchases found on this ${storeName()} account. Bought on another account? Sign in to it and try again.`;
}

const PLAN_LABEL: Record<PlanKind, string> = { yearly: 'Yearly', monthly: 'Monthly', lifetime: 'Lifetime' };

function planLine(kind: PlanKind, price: string, trialDays: number | null): string {
  if (kind === 'yearly')
    return trialDays ? `${trialDays} days free, then ${price} a year. Renews yearly until you cancel.` : `${price} a year, renews yearly until you cancel`;
  if (kind === 'monthly') return `${price} a month, renews monthly until you cancel`;
  return `${price} once, yours forever`;
}

/** Tag next to Yearly: "2 months free" only when that is true (yearly <= 10 x monthly). */
export function yearlyTag(plans: PlanOffer[]): string {
  const y = plans.find((p) => p.kind === 'yearly');
  const m = plans.find((p) => p.kind === 'monthly');
  return y && m && y.amount > 0 && m.amount > 0 && y.amount <= 10 * m.amount ? '2 months free' : 'most popular';
}

const MEMBER_LINE: Record<string, string> = {
  monthly: "You're a member on the monthly plan.",
  yearly: "You're a member on the yearly plan.",
  trial: "You're a member on the yearly plan's free trial.",
  lifetime: "You're a member for life.",
};

interface Props {
  visible: boolean;
  onClose: () => void;
  /** Why the sheet opened (e.g. the locked prop), shown above the plans. */
  children?: React.ReactNode;
  intro?: string;
}

export default function ClubSheet({ visible, onClose, children, intro }: Props) {
  const styles = useThemedStyles(makeStyles);
  const { state, dispatch } = useStore();
  const name = activeName(state);
  const off = billingOff();
  const pro = isPro(state);
  const storePro = pro && isStoreProSource(state.entitlements.source);
  const [offer, setOffer] = useState<ClubOffer | null | 'loading'>(null);
  const [busy, setBusy] = useState<string | null>(null); // what is being bought / restored
  const [msg, setMsg] = useState<string | null>(null);
  const alive = useRef(true);
  useEffect(() => () => void (alive.current = false), []);

  const load = useCallback(() => {
    setOffer('loading');
    getClubOffer().then((o) => alive.current && setOffer(o));
  }, []);

  // Fresh prices every time it opens (billing on only)
  useEffect(() => {
    if (!visible) return;
    setMsg(null);
    if (!off) load();
  }, [visible, off, load]);

  const finish = (o: PurchaseOutcome, bought: 'plan' | 'pack') => {
    if (!alive.current) return;
    setBusy(null);
    if (o.status === 'success') dispatch(syncAction(o.snapshot));
    setMsg(outcomeMessage(o, name, bought));
  };

  const buyPlan = (kind: PlanKind) => {
    if (busy) return;
    setBusy(kind);
    setMsg(null);
    buyPackage(kind).then((o) => finish(o, 'plan'));
  };

  const buyFounder = () => {
    if (busy) return;
    setBusy(FOUNDER_PACK_ID);
    setMsg(null);
    buyItem(FOUNDER_PACK_ID).then((o) => finish(o, 'pack'));
  };

  const doRestore = () => {
    if (busy) return;
    setBusy('restore');
    setMsg(null);
    runRestore(dispatch, name).then((m) => {
      if (!alive.current) return;
      setBusy(null);
      setMsg(m);
    });
  };

  const site = websiteUrl();
  const saleEnds = founderPackSaleEnds();
  const plans = offer && offer !== 'loading' ? offer.plans : [];
  const founder = offer && offer !== 'loading' && !ownsPaid(state, FOUNDER_PACK_ID) ? offer.founderPack : null;

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable style={styles.sheet} onPress={() => {}}>
          <ScrollView contentContainerStyle={styles.inner}>
            <Text style={styles.title}>{name}'s Private Club</Text>
            {children}
            <Text style={styles.body}>{intro ?? CLUB_INTRO}</Text>

            {storePro ? (
              <>
                <Text style={styles.body} testID="club-member">
                  {MEMBER_LINE[state.entitlements.source ?? ''] ?? "You're a member."} {name} tips his hat every morning.
                </Text>
                {state.entitlements.source !== 'lifetime' && (
                  <Pressable style={[styles.btn, styles.btnQuiet]} onPress={() => Linking.openURL(manageSubscriptionUrl(storeManageUrl())).catch(() => {})} accessibilityRole="link">
                    <Text style={styles.btnQuietText}>Manage subscription</Text>
                  </Pressable>
                )}
              </>
            ) : off ? (
              <Text style={styles.note} testID="club-off">
                {off === 'expo_go' ? 'Needs the full Hobodoro app.' : "The Club's doors are being painted. Your purchases are safe. Try again later."}
              </Text>
            ) : offer === 'loading' ? (
              <ActivityIndicator testID="club-loading" />
            ) : !offer || plans.length === 0 ? (
              <>
                <Text style={styles.note} testID="club-no-offer">
                  Couldn't reach the store. Your purchases are safe. Try again later.
                </Text>
                <Pressable style={[styles.btn, styles.btnQuiet]} onPress={load} accessibilityRole="button">
                  <Text style={styles.btnQuietText}>Try again</Text>
                </Pressable>
              </>
            ) : (
              plans.map((p) => (
                <Pressable
                  key={p.kind}
                  testID={`club-plan-${p.kind}`}
                  style={[styles.plan, p.kind === 'yearly' && styles.planBest, !!busy && styles.off]}
                  disabled={!!busy}
                  onPress={() => buyPlan(p.kind)}
                  accessibilityRole="button"
                  accessibilityLabel={`${PLAN_LABEL[p.kind]}: ${planLine(p.kind, p.price, p.trialDays)}`}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={styles.planName}>
                      {PLAN_LABEL[p.kind]}
                      {p.kind === 'yearly' ? `  · ${yearlyTag(plans)}` : ''}
                    </Text>
                    <Text style={styles.planPrice}>{planLine(p.kind, p.price, p.trialDays)}</Text>
                  </View>
                  {busy === p.kind && <ActivityIndicator />}
                </Pressable>
              ))
            )}

            {/* Founder Pack: one-time, only while the store sells it (owner deactivates it after 90 days) */}
            {!off && founder && (
              <Pressable testID="club-founder-pack" style={[styles.plan, !!busy && styles.off]} disabled={!!busy} onPress={buyFounder} accessibilityRole="button">
                <View style={{ flex: 1 }}>
                  <Text style={styles.planName}>Investor Pack (one-time)</Text>
                  <Text style={styles.planPrice}>
                    {founder.price} once. Founding Investor top hat, gold bench plaque and title. Looks only, not part of Pro.
                    {saleEnds ? ` On sale until ${saleEnds}.` : ''}
                  </Text>
                </View>
                {busy === FOUNDER_PACK_ID && <ActivityIndicator />}
              </Pressable>
            )}

            {msg && (
              <Text style={styles.msg} testID="club-msg">
                {msg}
              </Text>
            )}

            {!off && !storePro && plans.length > 0 && (
              <Text style={styles.note}>
                Subscriptions renew automatically. {cancelText()}
                {plans.some((p) => p.trialDays) ? " Cancel before a free trial ends and you won't be charged." : ''}
              </Text>
            )}

            {!off && (
              <Pressable style={[styles.btn, styles.btnQuiet]} disabled={!!busy} onPress={doRestore} accessibilityRole="button" testID="club-restore">
                <Text style={styles.btnQuietText}>{busy === 'restore' ? 'Checking the books…' : 'Restore purchases'}</Text>
              </Pressable>
            )}

            {/* Dev builds only: the old testing switch, so Pro screens can be tried without paying */}
            {isDevBuild() && (
              <Pressable
                style={[styles.btn, styles.btnQuiet]}
                onPress={() => dispatch({ type: 'SET_PRO', on: !pro })}
                accessibilityRole="button"
                testID="club-dev-pro"
              >
                <Text style={styles.btnQuietText}>{pro ? 'Turn off Pro (testing)' : 'Turn on Pro (testing)'}</Text>
              </Pressable>
            )}

            {site && (
              <View style={styles.links}>
                <Text style={styles.link} onPress={() => Linking.openURL(`${site}/terms.html`).catch(() => {})} accessibilityRole="link">
                  Terms
                </Text>
                <Text style={styles.link} onPress={() => Linking.openURL(`${site}/privacy.html`).catch(() => {})} accessibilityRole="link">
                  Privacy
                </Text>
              </View>
            )}

            <Pressable style={styles.btn} onPress={onClose} accessibilityRole="button">
              <Text style={styles.btnText}>{storePro ? 'Close' : 'Maybe later'}</Text>
            </Pressable>
          </ScrollView>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const makeStyles = (C: Palette) =>
  StyleSheet.create({
    backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.35)' },
    sheet: { backgroundColor: C.card, borderTopLeftRadius: 20, borderTopRightRadius: 20, maxHeight: '90%' },
    inner: { padding: 20, paddingBottom: 32, gap: 8 },
    title: { fontSize: 20, fontWeight: '800', color: C.ink },
    body: { fontSize: 15, color: C.ink },
    note: { fontSize: 12, color: C.inkSoft },
    msg: { fontSize: 14, color: C.ink, fontWeight: '700' },
    plan: { flexDirection: 'row', alignItems: 'center', borderWidth: 2, borderColor: C.line, borderRadius: 14, padding: 12, minHeight: 56 },
    planBest: { borderColor: C.cap, borderWidth: 3 },
    planName: { fontSize: 16, fontWeight: '800', color: C.ink },
    planPrice: { fontSize: 13, color: C.inkSoft, marginTop: 2 },
    off: { opacity: 0.5 },
    btn: { marginTop: 6, paddingVertical: 12, borderRadius: 12, backgroundColor: C.accent, alignItems: 'center' },
    btnText: { color: C.onAccent, fontWeight: '800' },
    btnQuiet: { backgroundColor: 'transparent', borderWidth: 2, borderColor: C.line },
    btnQuietText: { color: C.ink, fontWeight: '800' },
    links: { flexDirection: 'row', justifyContent: 'center', gap: 24, marginTop: 4 },
    link: { color: C.accentDark, fontWeight: '700', textDecorationLine: 'underline', paddingVertical: 8 },
  });
