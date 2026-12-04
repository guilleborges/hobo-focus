// Founders' Ledger (Founding Members closed test): 14 cells, one claim per local calendar day.
// Specials unlock by number of claims, not streak. Spec: docs/specs/founding-members.md section 3.
// Rules live in state/founder.ts; the reward is applied by the store's FOUNDER_CLAIM.

import { router } from 'expo-router';
import React, { useEffect, useRef, useState } from 'react';
import { Alert, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import HoboArt from '../art/HoboArt';
import { DecorArt, MysteryArt, PropArt } from '../art/SceneArt';
import { CapIcon, UiIcon } from '../art/ui/Icons';
import { FounderArt } from '../art/items/ItemArt';
import FounderWelcomeModal from '../components/FounderWelcomeModal';
import MysteryModal from '../components/MysteryModal';
import ScreenHeader from '../components/ScreenHeader';
import {
  FOUNDER_LEDGER,
  FOUNDER_TITLE,
  LedgerDay,
  findFounderBuddy,
  findFounderDecor,
  findFounderProp,
} from '../data/founders';
import { MysteryBox, MysteryResult, findMysteryBox, rollMystery } from '../data/mystery';
import { playSfx } from '../sound/sfx';
import { activeName } from '../state/buddy';
import { claimStatus, ledgerComplete } from '../state/founder';
import { canPlace } from '../state/pro';
import { StoreAction, reducer, useStore } from '../state/store';
import { Palette, shadow, useTheme, useThemedStyles } from '../theme';

/** Name of the item a ledger day gives (or null for caps-only days). */
function itemName(d: LedgerDay): string | null {
  if (d.decorId) return findFounderDecor(d.decorId)?.name ?? null;
  if (d.propId) return findFounderProp(d.propId)?.name ?? null;
  if (d.buddyId) return findFounderBuddy(d.buddyId)?.name ?? null;
  return null;
}

/** Art for a ledger day's item (existing lookups fall back to emoji until the final art lands). */
function DayArt({ d, size }: { d: LedgerDay; size: number }) {
  if (d.decorId) return <DecorArt id={d.decorId} size={size} />;
  if (d.propId) return <PropArt id={d.propId} size={size} />;
  if (d.buddyId) {
    const b = findFounderBuddy(d.buddyId);
    return b ? <HoboArt pose="sit" look={b.look} buddyId={b.id} width={size * 0.8} /> : null;
  }
  if (d.boxId) return <MysteryArt id={d.boxId} size={size} />;
  return <CapIcon size={Math.round(size * 0.6)} style={{ transform: [] }} />;
}

export default function FoundersScreen() {
  const C = useTheme();
  const styles = useThemedStyles(makeStyles);
  const { state, dispatch } = useStore();
  const f = state.founder;
  const latest = useRef(state);
  latest.current = state;
  const focusing = state.active?.kind === 'focus';

  // Re-check the date every 30 s, so Claim comes back at midnight while the screen is open
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(id);
  }, []);

  const [won, setWon] = useState<LedgerDay | null>(null); // reward pop-up after a claim
  const [letterOpen, setLetterOpen] = useState(false);
  const [opened, setOpened] = useState<{ box: MysteryBox; result: MysteryResult } | null>(null);
  const busy = useRef(false);

  const status = claimStatus(f, now);
  const claimed = f.claims.length;
  const complete = ledgerComplete(f);

  const claim = () => {
    const at = Date.now();
    const s = latest.current;
    if (busy.current || s.active?.kind === 'focus' || claimStatus(s.founder, at) !== 'open') return;
    const day = FOUNDER_LEDGER[s.founder.claims.length];
    busy.current = true; // no double claim; released when the reward pop-up closes
    dispatch({ type: 'FOUNDER_CLAIM', at });
    setNow(at);
    playSfx('item_bought');
    if (day) setWon(day);
    else busy.current = false;
  };
  const closeWon = () => {
    setWon(null);
    busy.current = false;
  };

  // "Put it out": decor on display, prop in the park, buddy on the bench.
  const putItOut = (d: LedgerDay) => {
    const s = latest.current;
    closeWon();
    if (s.active?.kind === 'focus') return;
    if (d.decorId) {
      const decor = findFounderDecor(d.decorId);
      if (decor) dispatch({ type: 'EQUIP', slot: decor.slot, decorId: decor.id });
    } else if (d.propId) {
      const prop = findFounderProp(d.propId);
      if (prop && canPlace(s, prop)) dispatch({ type: 'PLACE_PROP', propId: prop.id });
      else Alert.alert('No room in the park', 'Every place this prop fits is taken. Make room at The Spot.');
    } else if (d.buddyId) {
      dispatch({ type: 'SET_BUDDY', id: d.buddyId });
    }
  };

  // Claim 7's free crate: the normal mystery box flow, paid by the Board.
  const openFreeBox = () => {
    const s = latest.current;
    const box = s.founder.freeBox ? findMysteryBox(s.founder.freeBox) : undefined;
    if (!box || busy.current || s.active?.kind === 'focus') return;
    busy.current = true;
    const result = rollMystery(box, s.owned);
    const action: StoreAction = { type: 'OPEN_MYSTERY', boxId: box.id, result, at: Date.now(), free: true };
    if (reducer(s, action) === s) {
      busy.current = false;
      return;
    }
    dispatch(action);
    playSfx('mystery_box_open');
    setOpened({ box, result });
  };
  const freeBox = f.freeBox ? findMysteryBox(f.freeBox) : undefined;

  let note = '';
  if (focusing) note = 'The Board does not meet during focus.';
  else if (status === 'claimed_today') note = 'Paid for today. The Board reconvenes tomorrow.';
  else if (status === 'clock_back') note = "The Board's last meeting is dated after today. Set your phone's date and time back to today to claim.";

  if (!f.member) {
    // Not a member (e.g. a production build that never enrolled): nothing here.
    return (
      <ScrollView contentContainerStyle={styles.container}>
        <ScreenHeader title="Founders' Ledger" />
      </ScrollView>
    );
  }

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <ScreenHeader
        title="Founders' Ledger"
        sub={complete ? 'Ledger complete. Founding Member, forever.' : `${claimed} of ${FOUNDER_LEDGER.length} paid. A gift every day, something rare every third claim.`}
      />

      <View style={styles.grid}>
        {FOUNDER_LEDGER.map((d) => {
          const paid = d.day <= claimed;
          const today = !paid && d.day === claimed + 1 && status === 'open';
          return (
            <View
              key={d.day}
              style={[styles.cell, paid && styles.cellPaid, today && styles.cellToday, d.special && !paid && styles.cellSpecial]}
              accessibilityLabel={`Day ${d.day}${paid ? ', paid' : today ? ', ready to claim' : ''}${d.special ? `, ${itemName(d) ?? 'special'}` : ''}`}
            >
              <Text style={styles.cellDay}>Day {d.day}</Text>
              <View style={[styles.cellArt, !paid && !today && d.special && styles.locked]}>
                {d.special || paid || today ? <DayArt d={d} size={34} /> : <FounderArt name="cellLocked" size={28} label={null} />}
                {paid && (
                  <View style={styles.stampOver} pointerEvents="none">
                    <FounderArt name="stampPaid" size={40} label={null} />
                  </View>
                )}
                {d.special && !paid && (
                  <View style={styles.seal} pointerEvents="none">
                    <FounderArt name={d.day === FOUNDER_LEDGER.length ? 'sealGrand' : 'sealSpecial'} size={18} label={null} />
                  </View>
                )}
              </View>
              {paid ? (
                <Text style={styles.stamp}>PAID</Text>
              ) : d.caps > 0 ? (
                <Text style={styles.cellCaps}>
                  {d.caps} <CapIcon size={11} />
                </Text>
              ) : (
                <Text style={styles.cellCaps} numberOfLines={1}>
                  {itemName(d) ? 'Special' : ''}
                </Text>
              )}
            </View>
          );
        })}
      </View>

      {!complete && (
        <Pressable
          style={[styles.big, (status !== 'open' || focusing) && styles.off]}
          disabled={status !== 'open' || focusing}
          onPress={claim}
          accessibilityRole="button"
          accessibilityLabel="Claim today's gift"
        >
          <Text style={styles.bigText}>{status === 'open' && !focusing ? `Claim day ${claimed + 1}` : 'Claim'}</Text>
        </Pressable>
      )}
      {!!note && <Text style={styles.note}>{note}</Text>}

      {freeBox && (
        <Pressable style={[styles.row, focusing && styles.off]} disabled={focusing} onPress={openFreeBox} accessibilityRole="button">
          <MysteryArt id={freeBox.id} size={40} />
          <View style={{ flex: 1 }}>
            <Text style={styles.rowTitle}>Open your free {freeBox.name}</Text>
            <Text style={styles.rowSub}>Found in the boardroom. Paid for by the Board.</Text>
          </View>
          <Text style={styles.chev}>›</Text>
        </Pressable>
      )}

      {complete && (
        <View style={styles.titleCard}>
          <FounderArt name="medal" size={36} label={null} />
          <Text style={styles.titleText}>{FOUNDER_TITLE}</Text>
        </View>
      )}

      <Pressable style={styles.row} onPress={() => setLetterOpen(true)} accessibilityRole="button">
        <UiIcon name="letter" size={28} />
        <Text style={[styles.rowTitle, { flex: 1 }]}>Read the welcome letter</Text>
        <Text style={styles.chev}>›</Text>
      </Pressable>

      <FounderWelcomeModal visible={letterOpen} onClose={() => setLetterOpen(false)} />

      {/* Reward pop-up after a claim */}
      <Modal visible={!!won} transparent animationType="fade" onRequestClose={closeWon}>
        <View style={styles.backdrop}>
          {won && (
            <View style={styles.card}>
              <Text style={styles.header}>Day {won.day} paid</Text>
              <View style={styles.wonArt}>
                <DayArt d={won} size={96} />
              </View>
              {!!itemName(won) && <Text style={styles.wonName}>{itemName(won)}</Text>}
              <Text style={styles.blurb}>{won.blurb}</Text>
              {won.caps > 0 && (
                <Text style={styles.caps}>
                  +{won.caps} <CapIcon size={17} /> bottle caps
                </Text>
              )}
              {!!won.title && <Text style={styles.blurb}>New title: {won.title}</Text>}
              {!!won.boxId && <Text style={styles.blurb}>Plus a free {findMysteryBox(won.boxId)?.name ?? 'crate'}. Open it below.</Text>}
              {itemName(won) ? (
                <View style={{ width: '100%', gap: 8, marginTop: 16 }}>
                  <Pressable style={styles.btn} onPress={() => putItOut(won)} accessibilityRole="button">
                    <Text style={styles.btnText}>{won.buddyId ? `Seat ${activeName({ activeBuddy: won.buddyId, hoboName: state.hoboName })}` : 'Put it out'}</Text>
                  </Pressable>
                  <Pressable style={styles.btnGhost} onPress={closeWon} accessibilityRole="button">
                    <Text style={styles.btnGhostText}>Later</Text>
                  </Pressable>
                </View>
              ) : (
                <Pressable style={[styles.btn, { marginTop: 16, width: '100%' }]} onPress={closeWon} accessibilityRole="button">
                  <Text style={styles.btnText}>Splendid</Text>
                </Pressable>
              )}
            </View>
          )}
        </View>
      </Modal>

      {opened && (
        <MysteryModal
          box={opened.box}
          result={opened.result}
          onClose={() => {
            setOpened(null);
            busy.current = false;
          }}
        />
      )}

      {complete && (
        <Pressable style={styles.linkBtn} onPress={() => router.push('/buddies')}>
          <Text style={styles.link}>See the Board at Hobo Buddies</Text>
        </Pressable>
      )}
    </ScrollView>
  );
}

const makeStyles = (C: Palette) => StyleSheet.create({
  container: { padding: 16, paddingBottom: 40 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'center', marginTop: 4 },
  cell: { width: '22%', aspectRatio: 0.8, borderRadius: 12, backgroundColor: C.card, borderWidth: 2, borderColor: C.line, alignItems: 'center', justifyContent: 'space-between', padding: 6 },
  cellPaid: { backgroundColor: C.bg, borderColor: C.green },
  cellToday: { borderColor: C.accent, borderWidth: 3, ...shadow },
  cellSpecial: { borderColor: C.cap },
  cellDay: { fontSize: 11, fontWeight: '800', color: C.inkSoft },
  cellArt: { flex: 1, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  locked: { opacity: 0.35 },
  cellCaps: { fontSize: 11, fontWeight: '800', color: C.ink },
  stampOver: { position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, alignItems: 'center', justifyContent: 'center' },
  seal: { position: 'absolute', top: 0, right: -2 },
  stamp: { fontSize: 12, fontWeight: '900', color: C.green, letterSpacing: 1, transform: [{ rotate: '-8deg' }] },
  big: { marginTop: 18, alignSelf: 'center', backgroundColor: C.accent, paddingVertical: 14, paddingHorizontal: 40, borderRadius: 28, ...shadow },
  bigText: { color: C.onAccent, fontSize: 17, fontWeight: '800' },
  off: { opacity: 0.45 },
  note: { marginTop: 10, textAlign: 'center', color: C.inkSoft, fontSize: 13 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: C.card, borderRadius: 16, padding: 12, marginTop: 14, minHeight: 56, ...shadow },
  rowTitle: { fontWeight: '800', color: C.ink },
  rowSub: { fontSize: 12, color: C.inkSoft },
  chev: { fontSize: 26, color: C.inkSoft, paddingHorizontal: 6 },
  titleCard: { marginTop: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, padding: 12, borderRadius: 16, borderWidth: 2, borderColor: C.cap },
  titleText: { fontSize: 18, fontWeight: '900', color: C.ink },
  backdrop: { flex: 1, backgroundColor: 'rgba(30,22,15,0.55)', alignItems: 'center', justifyContent: 'center', padding: 24 },
  card: { width: '100%', backgroundColor: C.card, borderRadius: 24, padding: 22, alignItems: 'center' },
  header: { fontSize: 22, fontWeight: '800', color: C.ink },
  wonArt: { marginVertical: 10, alignItems: 'center', justifyContent: 'center', minHeight: 96 },
  wonName: { fontSize: 20, fontWeight: '800', color: C.ink, textAlign: 'center' },
  blurb: { color: C.inkSoft, textAlign: 'center', marginTop: 4 },
  caps: { marginTop: 10, fontWeight: '800', color: C.cap, fontSize: 16 },
  btn: { backgroundColor: C.accent, padding: 14, borderRadius: 16, alignItems: 'center' },
  btnText: { color: C.onAccent, fontWeight: '800', fontSize: 16 },
  btnGhost: { padding: 12, alignItems: 'center' },
  btnGhostText: { color: C.inkSoft, fontWeight: '700' },
  linkBtn: { marginTop: 14, alignItems: 'center', padding: 8 },
  link: { color: C.accentDark, fontWeight: '800' },
});
