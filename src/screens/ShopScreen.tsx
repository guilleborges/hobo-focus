// Buy stuff for the hobo's spot and choose what he uses.
// Also: mystery boxes, seasonal ("Limited") decor, and the way to the Buddies screen.

import { router } from 'expo-router';
import React, { useEffect, useRef, useState } from 'react';
import { Alert, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import HoboScene from '../components/HoboScene';
import MysteryModal from '../components/MysteryModal';
import { DecorArt, MysteryArt, PropArt } from '../art/SceneArt';
import { DECOR, Decor, SLOT_LABELS, Slot } from '../data/catalog';
import { FOUNDER_DECOR, FOUNDER_PROPS } from '../data/founders';
import { ownsFounderItem } from '../state/founder';
import { MYSTERY_BOXES, MysteryBox, MysteryResult, rollMystery } from '../data/mystery';
import { MAX_PLACED_PROPS, PROPS, findProp } from '../data/props';
import { AnchorId, PropDef } from '../props/types';
import { anchorOf, canPlace, canUseProp, visibleProps } from '../state/pro';
import { SEASONAL_DECOR, currentCollection, isAvailable } from '../data/seasonal';
import { playSfx } from '../sound/sfx';
import { activeBuddy, activeName, activePronouns } from '../state/buddy';
import { canBuyNow, daysLeftInSeason, isSeasonal, leavesLabel, limitedLabel } from '../state/decor';
import { StoreAction, reducer, useStore } from '../state/store';
import { hasFounderTitle } from '../state/founder';
import { isDevBuild } from '../state/devFlag';
import { Palette, shadow, useTheme, useThemedStyles } from '../theme';
import { CapIcon, ProBadge, UiIcon } from '../art/ui/Icons';

const SLOTS = Object.keys(SLOT_LABELS) as Slot[];

export default function ShopScreen() {
  const C = useTheme();
  const styles = useThemedStyles(makeStyles);
  const { state, dispatch } = useStore();
  const [slot, setSlot] = useState<Slot>('shelter');
  const [opened, setOpened] = useState<{ box: MysteryBox; result: MysteryResult } | null>(null);
  const busy = useRef(false); // stops a double tap from buying two boxes
  const latest = useRef(state); // newest state, for checks inside pop-up buttons
  latest.current = state;
  const now = Date.now();
  const today = new Date(now);

  // Seasonal items show up while in season, and forever once owned
  const seasonal = SEASONAL_DECOR.filter((d) => d.slot === slot && (isAvailable(d, today) || state.owned.includes(d.id)));
  // Founder-only decor (never sold) shows up once earned on the Founders' Ledger
  const founderDecor = FOUNDER_DECOR.filter((d) => d.slot === slot && state.owned.includes(d.id));
  const items: Decor[] = [...founderDecor, ...seasonal, ...DECOR.filter((d) => d.slot === slot)];
  const inSeason = SEASONAL_DECOR.some((d) => isAvailable(d, today));
  const collection = currentCollection(today);

  // ---- Props ----
  const focusing = state.active?.kind === 'focus'; // read-only while focusing
  const shown = visibleProps(state);
  const founderProps = FOUNDER_PROPS.filter((p) => ownsFounderItem(state.founder, p.id)); // earned on the ledger only
  const sortedProps = [...founderProps, ...PROPS.filter((p) => !p.pro), ...PROPS.filter((p) => p.pro)]; // free prop first
  const [club, setClub] = useState<PropDef | null>(null); // "Private Club" sheet for a locked prop
  const [swap, setSwap] = useState<{ prop: PropDef; anchors: AnchorId[] } | null>(null); // "replace which?" sheet
  // A session starting closes both sheets for good (they must not pop back when it ends)
  useEffect(() => {
    if (!focusing) return;
    setClub(null);
    setSwap(null);
  }, [focusing]);

  const placeProp = (prop: PropDef) => {
    const now = latest.current;
    if (now.active?.kind === 'focus') return;
    if (!canUseProp(now, prop)) {
      setClub(prop);
      return;
    }
    if (canPlace(now, prop)) {
      dispatch({ type: 'PLACE_PROP', propId: prop.id });
      playSfx('button_tap');
      return;
    }
    // No room: ask which placed prop to replace (only the swaps the store would accept).
    // Resting ex-Pro props keep their place, so their spots are never offered.
    const anchors = (Object.keys(now.placedProps) as AnchorId[]).filter((a) => {
      const held = findProp(now.placedProps[a]!);
      if (held && !canUseProp(now, held)) return false;
      return canPlace(now, prop, a) !== null;
    });
    if (anchors.length === 0) {
      Alert.alert('No room in the park', 'Every place this prop fits is taken. Remove a prop first.');
      return;
    }
    setSwap({ prop, anchors });
  };

  const removeProp = (anchor: AnchorId) => {
    if (latest.current.active?.kind === 'focus') return;
    dispatch({ type: 'REMOVE_PROP', anchor });
  };

  const buy = (d: Decor) => {
    if (!canBuyNow(d, Date.now())) {
      Alert.alert('Sold out for the season', `This one comes back next year. ${activePronouns(state).He}'s already on the waiting list.`);
      return;
    }
    if (state.caps < d.price) {
      Alert.alert('Not enough bottle caps', `You need ${d.price - state.caps} more. Get focusing!`);
      return;
    }
    Alert.alert(`Buy ${d.name}?`, `It costs ${d.price} bottle caps.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Buy',
        onPress: () => {
          // Checked again at purchase time (the month may have changed while the screen was open)
          if (!canBuyNow(d, Date.now())) {
            Alert.alert('Sold out for the season', 'This one comes back next year.');
            return;
          }
          dispatch({ type: 'BUY', decorId: d.id, at: Date.now() });
          playSfx('item_bought');
        },
      },
    ]);
  };

  const openBox = (box: MysteryBox) => {
    if (busy.current) return;
    if (state.caps < box.price) {
      Alert.alert('Not enough bottle caps', `You need ${box.price - state.caps} more for the ${box.name}.`);
      return;
    }
    busy.current = true;
    Alert.alert(
      `Open a ${box.name}?`,
      `It costs ${box.price} bottle caps. No refunds. Well, sometimes refunds.`,
      [
        { text: 'Cancel', style: 'cancel', onPress: () => (busy.current = false) },
        {
          text: 'Open it',
          onPress: () => {
            const now = latest.current;
            const result = rollMystery(box, now.owned);
            const action: StoreAction = { type: 'OPEN_MYSTERY', boxId: box.id, result, at: Date.now() };
            // The store refuses some purchases (not enough caps, decor already owned).
            // Same check here, so the reveal only shows when the box was really bought.
            if (reducer(now, action) === now) {
              busy.current = false;
              return;
            }
            dispatch(action);
            playSfx('mystery_box_open');
            setOpened({ box, result });
          },
        },
      ],
      { cancelable: true, onDismiss: () => (busy.current = false) },
    );
  };

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.headRow}>
        <Text style={styles.title}>The Spot</Text>
        <Pressable style={styles.buddies} onPress={() => router.push('/buddies')} accessibilityLabel="Hobo buddies">
          <UiIcon name="buddies" size={22} />
          <Text style={styles.buddiesText}>Buddies</Text>
        </Pressable>
      </View>
      <Text style={styles.sub}>Decorate {activeName(state)}'s corner of the park.</Text>

      <HoboScene
        founderPlaque={hasFounderTitle(state.founder)}
        sleeping={false}
        equipped={state.equipped}
        look={activeBuddy(state).look}
        buddyId={activeBuddy(state).id}
        height={220}
        pose="sit"
        placedProps={shown}
      />

      {/* Mystery boxes */}
      <Text style={styles.h2}>Mystery Boxes</Text>
      <View style={styles.boxRow}>
        {MYSTERY_BOXES.map((box) => (
          <Pressable
            key={box.id}
            style={({ pressed }) => [styles.box, pressed && { opacity: 0.8 }, state.caps < box.price && { opacity: 0.5 }]}
            onPress={() => openBox(box)}
            accessibilityRole="button"
            accessibilityLabel={`Open ${box.name} for ${box.price} bottle caps`}
          >
            <MysteryArt id={box.id} size={64} />
            <Text style={styles.name}>{box.name}</Text>
            <Text style={styles.boxBlurb}>{box.blurb}</Text>
            <Text style={styles.boxPrice}>{box.price} <CapIcon size={15} /></Text>
          </Pressable>
        ))}
      </View>

      {inSeason && collection && (
        <View style={styles.seasonRow}>
          <UiIcon name="season" size={22} />
          <Text style={[styles.season, styles.seasonText]}>{collection.name}, now in stores (the store is a bench).</Text>
        </View>
      )}

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabs}>
        {SLOTS.map((s) => (
          <Pressable key={s} style={[styles.tab, slot === s && styles.tabOn]} onPress={() => setSlot(s)}>
            <Text style={[styles.tabText, slot === s && { color: C.onAccent }]}>{SLOT_LABELS[s]}</Text>
          </Pressable>
        ))}
      </ScrollView>

      {items.map((d) => {
        const owned = state.owned.includes(d.id);
        const equipped = state.equipped[d.slot] === d.id;
        const limited = isSeasonal(d);
        return (
          <View key={d.id} style={[styles.card, limited && styles.cardLimited]}>
            <View style={styles.art}>
              <DecorArt id={d.id} size={d.slot === 'seat' ? 60 : 52} />
            </View>
            <View style={{ flex: 1 }}>
              {limited && (
                <View style={styles.badge}>
                  <Text style={styles.badgeText}>{limitedLabel(d)}</Text>
                </View>
              )}
              <Text style={styles.name}>{d.name}</Text>
              <Text style={styles.blurb}>{d.blurb}</Text>
              {limited && !owned && <Text style={styles.leaves}>{leavesLabel(daysLeftInSeason(d, now))}</Text>}
            </View>
            {!owned ? (
              <Pressable
                style={[styles.btn, state.caps < d.price && { opacity: 0.45 }]}
                onPress={() => buy(d)}
                accessibilityRole="button"
                accessibilityLabel={`Buy ${d.name} for ${d.price} bottle caps`}
              >
                <Text style={styles.btnText}>{d.price} <CapIcon size={15} /></Text>
              </Pressable>
            ) : equipped ? (
              <Pressable
                style={[styles.btn, styles.btnOn]}
                onPress={() => d.slot !== 'seat' && dispatch({ type: 'EQUIP', slot: d.slot, decorId: null })}
              >
                <Text style={styles.btnText}>
                  Using <UiIcon name="check" size={14} inline onColor color={C.onAccent} />
                </Text>
              </Pressable>
            ) : (
              <Pressable style={[styles.btn, styles.btnUse]} onPress={() => dispatch({ type: 'EQUIP', slot: d.slot, decorId: d.id })}>
                <Text style={[styles.btnText, { color: C.ink }]}>Use</Text>
              </Pressable>
            )}
          </View>
        );
      })}

      {/* Props: things the hobo uses. 1 free, the rest for Club (Pro) members. */}
      <Text style={styles.h2}>Props</Text>
      <Text style={styles.sub}>
        {focusing ? 'Shh, focus time. You can move props after the session.' : `${activeName(state)} uses these. Up to ${MAX_PLACED_PROPS} in the park.`}
      </Text>
      {sortedProps.map((prop) => {
        const anchor = anchorOf(state, prop.id);
        const usable = canUseProp(state, prop);
        const resting = !!anchor && !usable; // ex-Pro: hidden, place remembered
        const overLimit = !!anchor && usable && !shown.some((x) => x.prop.id === prop.id); // placed, but the park is full
        return (
          <Pressable
            key={prop.id}
            style={[styles.card, !usable && styles.cardLocked]}
            onPress={() => !usable && !focusing && setClub(prop)}
            accessibilityLabel={`${prop.name}${usable ? '' : ', Pro'}`}
          >
            <View style={styles.art}>
              <PropArt id={prop.id} size={52} />
            </View>
            <View style={{ flex: 1 }}>
              {anchor && usable && !overLimit && (
                <View style={[styles.badge, { backgroundColor: C.green }]}>
                  <Text style={styles.badgeText}>In the park</Text>
                </View>
              )}
              <Text style={styles.name}>{prop.name}</Text>
              <Text style={styles.blurb}>{prop.blurb}</Text>
              {resting && <Text style={styles.leaves}>Resting until you rejoin the Club.</Text>}
              {overLimit && <Text style={styles.leaves}>Resting: the park fits {MAX_PLACED_PROPS} props. Remove one to make room.</Text>}
            </View>
            {!usable ? (
              <View style={styles.proCol}>
                <View style={[styles.pro, styles.proRow]}>
                  <ProBadge size={15} onColor style={styles.badgeFlat} />
                  <Text style={styles.proText}>Pro</Text>
                </View>
                {resting && !focusing && (
                  <Pressable hitSlop={8} onPress={() => removeProp(anchor)}>
                    <Text style={styles.removeSmall}>Remove</Text>
                  </Pressable>
                )}
              </View>
            ) : anchor ? (
              <Pressable style={[styles.btn, styles.btnUse, focusing && { opacity: 0.45 }]} disabled={focusing} onPress={() => removeProp(anchor)}>
                <Text style={[styles.btnText, { color: C.ink }]}>Remove</Text>
              </Pressable>
            ) : (
              <Pressable style={[styles.btn, focusing && { opacity: 0.45 }]} disabled={focusing} onPress={() => placeProp(prop)}>
                <Text style={styles.btnText}>Place</Text>
              </Pressable>
            )}
          </Pressable>
        );
      })}

      {/* Sir Reginald's Private Club: soft paywall for locked props (never during focus) */}
      <Modal visible={!!club && !focusing} transparent animationType="slide" onRequestClose={() => setClub(null)}>
        <Pressable style={styles.backdrop} onPress={() => setClub(null)}>
          <Pressable style={styles.sheet} onPress={() => {}}>
            <Text style={styles.sheetTitle}>{activeName(state)}'s Private Club</Text>
            {club && (
              <View style={styles.sheetPropRow} testID="club-prop">
                <PropArt id={club.id} size={40} />
                <Text style={styles.sheetProp}>{club.name}</Text>
              </View>
            )}
            <Text style={styles.sheetBody}>Pro props are for Private Club members. The doorman, Kevin, is a very strict pigeon.</Text>
            <Text style={styles.sheetNote}>
              {isDevBuild() ? 'Pro (testing): real membership arrives later.' : 'Memberships open soon. Free props stay free.'}
            </Text>
            <Pressable style={[styles.btn, styles.sheetBtn]} onPress={() => setClub(null)}>
              <Text style={styles.btnText}>Maybe later</Text>
            </Pressable>
            {isDevBuild() && (
              <Pressable
                style={[styles.btn, styles.btnUse, styles.sheetBtn]}
                onPress={() => {
                  setClub(null);
                  router.push('/settings');
                }}
              >
                <Text style={[styles.btnText, { color: C.ink }]}>Turn on Pro in Settings</Text>
              </Pressable>
            )}
          </Pressable>
        </Pressable>
      </Modal>

      {/* No room: pick which placed prop to replace */}
      <Modal visible={!!swap && !focusing} transparent animationType="slide" onRequestClose={() => setSwap(null)}>
        <Pressable style={styles.backdrop} onPress={() => setSwap(null)}>
          <Pressable style={styles.sheet} onPress={() => {}}>
            <Text style={styles.sheetTitle}>The park is full</Text>
            <Text style={styles.sheetBody}>Which prop makes room for {swap?.prop.name}?</Text>
            {swap?.anchors.map((a) => {
              const id = state.placedProps[a];
              const old = PROPS.find((p) => p.id === id);
              return (
                <Pressable
                  key={a}
                  style={[styles.btn, styles.btnUse, styles.sheetBtn]}
                  onPress={() => {
                    const now = latest.current;
                    if (canPlace(now, swap.prop, a)) {
                      dispatch({ type: 'PLACE_PROP', propId: swap.prop.id, replace: a });
                      playSfx('button_tap');
                    }
                    setSwap(null);
                  }}
                >
                  <View style={styles.swapRow}>
                    {old && <PropArt id={old.id} size={24} />}
                    <Text style={[styles.btnText, { color: C.ink }]}>{old ? old.name : 'Empty place'}</Text>
                  </View>
                </Pressable>
              );
            })}
            <Pressable style={[styles.btn, styles.sheetBtn]} onPress={() => setSwap(null)}>
              <Text style={styles.btnText}>Cancel</Text>
            </Pressable>
          </Pressable>
        </Pressable>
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
    </ScrollView>
  );
}

const makeStyles = (C: Palette) => StyleSheet.create({
  container: { padding: 16, paddingBottom: 40 },
  headRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { fontSize: 28, fontWeight: '800', color: C.ink },
  buddies: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 16, backgroundColor: C.card, borderWidth: 1, borderColor: C.line },
  buddiesText: { fontWeight: '800', color: C.ink },
  sub: { color: C.inkSoft, marginBottom: 12 },
  h2: { fontSize: 18, fontWeight: '800', color: C.ink, marginTop: 18, marginBottom: 8 },
  boxRow: { flexDirection: 'row', gap: 10 },
  box: { flex: 1, backgroundColor: C.card, borderRadius: 16, padding: 12, alignItems: 'center', ...shadow },
  boxBlurb: { fontSize: 12, color: C.inkSoft, textAlign: 'center', marginTop: 2 },
  boxPrice: { marginTop: 8, fontWeight: '800', color: C.accentDark },
  seasonRow: { marginTop: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  seasonText: { marginTop: 0, flexShrink: 1 },
  season: { marginTop: 16, color: C.accentDark, fontWeight: '700', textAlign: 'center' },
  tabs: { gap: 8, paddingVertical: 14 },
  tab: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 18, backgroundColor: C.card, borderWidth: 1, borderColor: C.line },
  tabOn: { backgroundColor: C.ink, borderColor: C.ink },
  tabText: { fontWeight: '700', color: C.ink },
  card: { flexDirection: 'row', alignItems: 'center', backgroundColor: C.card, borderRadius: 16, padding: 12, marginBottom: 10, gap: 12, ...shadow },
  cardLimited: { borderWidth: 2, borderColor: C.cap },
  badge: { alignSelf: 'flex-start', backgroundColor: C.cap, borderRadius: 8, paddingHorizontal: 6, paddingVertical: 2, marginBottom: 4 },
  badgeText: { color: C.onAccent, fontWeight: '800', fontSize: 11 },
  leaves: { fontSize: 12, color: C.accentDark, fontWeight: '700', marginTop: 4 },
  art: { width: 56, height: 56, borderRadius: 12, backgroundColor: '#F1E6D2', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  name: { fontSize: 16, fontWeight: '700', color: C.ink },
  blurb: { fontSize: 13, color: C.inkSoft, marginTop: 2 },
  btn: { backgroundColor: C.accent, borderRadius: 12, paddingVertical: 10, paddingHorizontal: 12, minWidth: 78, alignItems: 'center' },
  btnOn: { backgroundColor: C.green },
  btnUse: { backgroundColor: 'transparent', borderWidth: 2, borderColor: C.line },
  btnText: { color: C.onAccent, fontWeight: '800' },
  cardLocked: { opacity: 0.85 },
  proCol: { alignItems: 'center', gap: 6 },
  pro: { backgroundColor: C.cap, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 6 },
  proRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  badgeFlat: { transform: [] },
  proText: { color: C.onAccent, fontWeight: '800' },
  removeSmall: { color: C.inkSoft, fontWeight: '700', fontSize: 12 },
  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.35)' },
  sheet: { backgroundColor: C.card, borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 20, paddingBottom: 32, gap: 8 },
  sheetTitle: { fontSize: 20, fontWeight: '800', color: C.ink },
  sheetProp: { fontSize: 18, fontWeight: '700', color: C.ink },
  sheetPropRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  swapRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  sheetBody: { fontSize: 15, color: C.ink },
  sheetNote: { fontSize: 12, color: C.inkSoft },
  sheetBtn: { marginTop: 6, paddingVertical: 12 },
});
