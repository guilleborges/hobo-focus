// Hobo buddies: recruit them with bottle caps and choose who sits on the bench.
// Tap a card to preview the buddy in the scene.

import React, { useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import HoboArt from '../art/HoboArt';
import HoboScene from '../components/HoboScene';
import ScreenHeader from '../components/ScreenHeader';
import { BUDDIES, Buddy, DEFAULT_BUDDY_ID } from '../data/buddies';
import { FOUNDER_BUDDIES } from '../data/founders';
import { playSfx } from '../sound/sfx';
import { activeBuddy, activeName } from '../state/buddy';
import { useStore } from '../state/store';
import { hasFounderTitle } from '../state/founder';
import { Palette, shadow, useTheme, useThemedStyles } from '../theme';
import { CapIcon } from '../art/ui/Icons';
import { hatFor } from '../state/investor';

const PORTRAIT_ART_W = 120;

export default function BuddiesScreen() {
  const C = useTheme();
  const styles = useThemedStyles(makeStyles);
  const { state, dispatch } = useStore();
  const current = activeBuddy(state);
  const [previewId, setPreviewId] = useState(current.id);
  // Founder-only buddies (never for sale) show up once earned on the Founders' Ledger
  const list: Buddy[] = [...BUDDIES, ...FOUNDER_BUDDIES.filter((b) => state.ownedBuddies.includes(b.id))];
  const preview = list.find((b) => b.id === previewId) ?? current;
  const focusing = state.active?.kind === 'focus';

  // Sir Reginald may have a custom name; the others use their own names.
  const nameOf = (b: Buddy) => (b.id === DEFAULT_BUDDY_ID ? activeName({ activeBuddy: b.id, hoboName: state.hoboName }) : b.name);

  const buy = (b: Buddy) => {
    setPreviewId(b.id);
    if (state.caps < b.price) {
      Alert.alert('Not enough bottle caps', `You need ${b.price - state.caps} more. ${b.name} doesn't work for free.`);
      return;
    }
    Alert.alert(`Recruit ${b.name}?`, `It costs ${b.price} bottle caps.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Recruit',
        onPress: () => {
          dispatch({ type: 'BUY_BUDDY', id: b.id, at: Date.now() });
          playSfx('item_bought');
        },
      },
    ]);
  };

  const sit = (b: Buddy) => {
    setPreviewId(b.id);
    playSfx('button_tap');
    dispatch({ type: 'SET_BUDDY', id: b.id });
  };

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <ScreenHeader title="Hobo Buddies" sub="Recruit associates. Only one gets the bench at a time." />
      <HoboScene
        founderPlaque={hasFounderTitle(state.founder)} sleeping={false} equipped={state.equipped} look={preview.look} buddyId={preview.id} hat={hatFor(state, preview.id)} speech={preview.lines[0]} height={220} />

      {list.map((b) => {
        const owned = state.ownedBuddies.includes(b.id);
        const onBench = current.id === b.id;
        return (
          <Pressable key={b.id} style={[styles.card, previewId === b.id && styles.cardOn]} onPress={() => setPreviewId(b.id)}>
            {/* Head and shoulders, cropped from the sitting pose */}
            <View style={styles.portrait}>
              <View style={styles.portraitArt}>
                <HoboArt pose="sit" look={b.look} buddyId={b.id} hat={hatFor(state, b.id)} width={PORTRAIT_ART_W} />
              </View>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.name}>{nameOf(b)}</Text>
              <Text style={styles.blurb}>{b.personality}</Text>
            </View>
            {onBench ? (
              <View style={[styles.btn, styles.btnOn]}>
                <Text style={styles.btnText}>On the bench</Text>
              </View>
            ) : owned ? (
              <Pressable style={[styles.btn, styles.btnUse, focusing && { opacity: 0.4 }]} disabled={focusing} onPress={() => sit(b)}>
                <Text style={[styles.btnText, { color: C.ink }]}>Sit here</Text>
              </Pressable>
            ) : (
              <Pressable style={[styles.btn, state.caps < b.price && { opacity: 0.45 }]} onPress={() => buy(b)}>
                <Text style={styles.btnText}>{b.price} <CapIcon size={15} /></Text>
              </Pressable>
            )}
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const makeStyles = (C: Palette) => StyleSheet.create({
  container: { padding: 16, paddingBottom: 40 },
  card: { flexDirection: 'row', alignItems: 'center', backgroundColor: C.card, borderRadius: 16, padding: 12, marginTop: 10, gap: 12, borderWidth: 2, borderColor: 'transparent', ...shadow },
  cardOn: { borderColor: C.accent },
  portrait: { width: 60, height: 60, borderRadius: 30, backgroundColor: '#DCEBEF', overflow: 'hidden' },
  // The 480x600 art drawn 2x the portrait width, shifted so the head (x 120-360, y 20-260) fills the circle.
  portraitArt: { position: 'absolute', left: -(120 * PORTRAIT_ART_W) / 480, top: -(14 * PORTRAIT_ART_W) / 480 },
  name: { fontSize: 16, fontWeight: '700', color: C.ink },
  blurb: { fontSize: 13, color: C.inkSoft, marginTop: 2 },
  btn: { backgroundColor: C.accent, borderRadius: 12, paddingVertical: 10, paddingHorizontal: 10, minWidth: 84, alignItems: 'center' },
  btnOn: { backgroundColor: C.green },
  btnUse: { backgroundColor: 'transparent', borderWidth: 2, borderColor: C.line },
  btnText: { color: C.onAccent, fontWeight: '800', fontSize: 13 },
});
