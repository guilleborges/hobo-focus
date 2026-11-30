// Buy stuff for the hobo's spot and choose what he uses.

import React, { useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import HoboScene from '../components/HoboScene';
import { DECOR, SLOT_LABELS, Slot } from '../data/catalog';
import { playSfx } from '../sound/sfx';
import { useStore } from '../state/store';
import { C, shadow } from '../theme';

const SLOTS = Object.keys(SLOT_LABELS) as Slot[];

export default function ShopScreen() {
  const { state, dispatch } = useStore();
  const [slot, setSlot] = useState<Slot>('shelter');
  const items = DECOR.filter((d) => d.slot === slot);

  const buy = (id: string, name: string, price: number) => {
    if (state.caps < price) {
      Alert.alert('Not enough bottle caps', `You need ${price - state.caps} more. Get focusing!`);
      return;
    }
    Alert.alert(`Buy ${name}?`, `It costs ${price} bottle caps.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Buy',
        onPress: () => {
          dispatch({ type: 'BUY', decorId: id });
          playSfx('item_bought');
        },
      },
    ]);
  };

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.title}>The Spot</Text>
      <Text style={styles.sub}>Decorate {state.hoboName}'s corner of the park.</Text>

      <HoboScene sleeping={false} equipped={state.equipped} height={220} />

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabs}>
        {SLOTS.map((s) => (
          <Pressable key={s} style={[styles.tab, slot === s && styles.tabOn]} onPress={() => setSlot(s)}>
            <Text style={[styles.tabText, slot === s && { color: '#fff' }]}>{SLOT_LABELS[s]}</Text>
          </Pressable>
        ))}
      </ScrollView>

      {items.map((d) => {
        const owned = state.owned.includes(d.id);
        const equipped = state.equipped[d.slot] === d.id;
        return (
          <View key={d.id} style={styles.card}>
            <Text style={styles.emoji}>{d.emoji}</Text>
            <View style={{ flex: 1 }}>
              <Text style={styles.name}>{d.name}</Text>
              <Text style={styles.blurb}>{d.blurb}</Text>
            </View>
            {!owned ? (
              <Pressable style={[styles.btn, state.caps < d.price && { opacity: 0.45 }]} onPress={() => buy(d.id, d.name, d.price)}>
                <Text style={styles.btnText}>{d.price} 🧢</Text>
              </Pressable>
            ) : equipped ? (
              <Pressable
                style={[styles.btn, styles.btnOn]}
                onPress={() => d.slot !== 'seat' && dispatch({ type: 'EQUIP', slot: d.slot, decorId: null })}
              >
                <Text style={styles.btnText}>Using ✓</Text>
              </Pressable>
            ) : (
              <Pressable style={[styles.btn, styles.btnUse]} onPress={() => dispatch({ type: 'EQUIP', slot: d.slot, decorId: d.id })}>
                <Text style={[styles.btnText, { color: C.ink }]}>Use</Text>
              </Pressable>
            )}
          </View>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, paddingBottom: 40 },
  title: { fontSize: 28, fontWeight: '800', color: C.ink },
  sub: { color: C.inkSoft, marginBottom: 12 },
  tabs: { gap: 8, paddingVertical: 14 },
  tab: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 18, backgroundColor: C.card, borderWidth: 1, borderColor: C.line },
  tabOn: { backgroundColor: C.ink, borderColor: C.ink },
  tabText: { fontWeight: '700', color: C.ink },
  card: { flexDirection: 'row', alignItems: 'center', backgroundColor: C.card, borderRadius: 16, padding: 12, marginBottom: 10, gap: 12, ...shadow },
  emoji: { fontSize: 40 },
  name: { fontSize: 16, fontWeight: '700', color: C.ink },
  blurb: { fontSize: 13, color: C.inkSoft, marginTop: 2 },
  btn: { backgroundColor: C.accent, borderRadius: 12, paddingVertical: 10, paddingHorizontal: 12, minWidth: 78, alignItems: 'center' },
  btnOn: { backgroundColor: C.green },
  btnUse: { backgroundColor: 'transparent', borderWidth: 2, borderColor: C.line },
  btnText: { color: '#fff', fontWeight: '800' },
});
