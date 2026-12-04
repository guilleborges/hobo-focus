// Everything the hobo brought back. Sell it for bottle caps.

import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { RARITY_COLORS, findGift } from '../data/catalog';
import { playSfx } from '../sound/sfx';
import { activeName, activePronouns } from '../state/buddy';
import { useStore } from '../state/store';
import { Palette, shadow, useTheme, useThemedStyles } from '../theme';
import { CapIcon, UiIcon } from '../art/ui/Icons';
import { GiftArt } from '../art/items/ItemArt';

export default function StashScreen() {
  const styles = useThemedStyles(makeStyles);
  const { state, dispatch } = useStore();
  const entries = Object.entries(state.stash)
    .map(([id, count]) => ({ gift: findGift(id), count }))
    .filter((e) => e.gift && e.count > 0)
    .sort((a, b) => b.gift!.value - a.gift!.value);

  const sell = (itemId: string, count: number) => {
    dispatch({ type: 'SELL', itemId, count });
    playSfx('item_sold');
  };

  const totalValue = entries.reduce((sum, e) => sum + e.gift!.value * e.count, 0);

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.title}>The Stash</Text>
      <Text style={styles.sub}>Stuff {activeName(state)} "found". Sell it for bottle caps.</Text>

      {entries.length === 0 ? (
        <View style={styles.empty}>
          <UiIcon name="jar" size={72} />
          <Text style={styles.emptyText}>Nothing here yet. Finish a focus session and {activePronouns(state).he}'ll bring you something.</Text>
        </View>
      ) : (
        <>
          {entries.map(({ gift, count }) => (
            <View key={gift!.id} style={styles.card}>
              <GiftArt id={gift!.id} size={56} label={null} />
              <View style={{ flex: 1 }}>
                <Text style={styles.name}>
                  {gift!.name} {count > 1 ? `×${count}` : ''}
                </Text>
                <Text style={[styles.rarity, { color: RARITY_COLORS[gift!.rarity] }]}>{gift!.rarity.toUpperCase()}</Text>
                <Text style={styles.blurb}>{gift!.blurb}</Text>
              </View>
              <Pressable
                style={styles.sell}
                onPress={() => sell(gift!.id, 1)}
                accessibilityRole="button"
                accessibilityLabel={`Sell ${gift!.name} for ${gift!.value} bottle caps`}
              >
                <Text style={styles.sellText}>Sell</Text>
                <Text style={styles.sellPrice}>+{gift!.value} <CapIcon size={13} /></Text>
              </Pressable>
            </View>
          ))}
          <Pressable
            style={styles.sellAll}
            accessibilityRole="button"
            accessibilityLabel={`Sell everything for ${totalValue} bottle caps`}
            onPress={() => {
              entries.forEach((e) => dispatch({ type: 'SELL', itemId: e.gift!.id, count: e.count }));
              playSfx('item_sold');
            }}
          >
            <Text style={styles.sellAllText}>Sell everything (+{totalValue} <CapIcon size={15} />)</Text>
          </Pressable>
        </>
      )}
    </ScrollView>
  );
}

const makeStyles = (C: Palette) => StyleSheet.create({
  container: { padding: 16, paddingBottom: 40 },
  title: { fontSize: 28, fontWeight: '800', color: C.ink },
  sub: { color: C.inkSoft, marginBottom: 16 },
  empty: { alignItems: 'center', padding: 40 },
  emptyText: { textAlign: 'center', color: C.inkSoft, marginTop: 10 },
  card: { flexDirection: 'row', alignItems: 'center', backgroundColor: C.card, borderRadius: 16, padding: 12, marginBottom: 10, gap: 12, ...shadow },
  name: { fontSize: 16, fontWeight: '700', color: C.ink },
  rarity: { fontSize: 11, fontWeight: '800', letterSpacing: 1 },
  blurb: { fontSize: 13, color: C.inkSoft, marginTop: 2 },
  sell: { backgroundColor: C.ink, borderRadius: 12, paddingVertical: 8, paddingHorizontal: 12, alignItems: 'center' },
  sellText: { color: C.onAccent, fontWeight: '800' },
  sellPrice: { color: C.highlight, fontSize: 12, fontWeight: '700' },
  sellAll: { marginTop: 8, padding: 14, borderRadius: 14, borderWidth: 2, borderColor: C.line, alignItems: 'center' },
  sellAllText: { color: C.ink, fontWeight: '700' },
});
