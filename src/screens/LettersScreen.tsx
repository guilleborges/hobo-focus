// Archive of weekly cardboard letters. Tap one to read it again.

import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import LetterModal from '../components/LetterModal';
import ScreenHeader from '../components/ScreenHeader';
import { findBuddy } from '../data/buddies';
import { useStore } from '../state/store';
import { Palette, shadow, useTheme, useThemedStyles } from '../theme';

export default function LettersScreen() {
  const styles = useThemedStyles(makeStyles);
  const { state, dispatch } = useStore();
  const [openId, setOpenId] = useState<string | null>(null);
  const open = state.letters.find((l) => l.id === openId) ?? null;

  const read = (id: string) => {
    setOpenId(id);
    dispatch({ type: 'READ_LETTER', id });
  };

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <ScreenHeader title="Cardboard Letters" sub="A cardboard letter from the bench, every Monday." />
      {state.letters.length === 0 && (
        <View style={styles.empty}>
          <Text style={{ fontSize: 44 }}>📭</Text>
          <Text style={styles.muted}>No letters yet. The first one arrives next week. The postman is a pigeon, so be patient.</Text>
        </View>
      )}
      {state.letters.map((l) => (
        <Pressable key={l.id} style={styles.card} onPress={() => read(l.id)}>
          <Text style={{ fontSize: 28 }}>{findBuddy(l.buddyId)?.look.emoji ?? '✉️'}</Text>
          <View style={{ flex: 1 }}>
            <Text style={styles.name}>Week of {l.weekTitle}</Text>
            <Text style={styles.from}>From {l.signature}</Text>
          </View>
          {!l.read && <View style={styles.dot} accessibilityLabel="Unread" />}
        </Pressable>
      ))}
      <LetterModal letter={open} onClose={() => setOpenId(null)} />
    </ScrollView>
  );
}

const makeStyles = (C: Palette) => StyleSheet.create({
  container: { padding: 16, paddingBottom: 40 },
  empty: { alignItems: 'center', padding: 32, gap: 8 },
  card: { flexDirection: 'row', alignItems: 'center', backgroundColor: C.card, borderRadius: 16, padding: 12, marginBottom: 10, gap: 12, ...shadow },
  name: { fontSize: 16, fontWeight: '700', color: C.ink },
  muted: { color: C.inkSoft, fontSize: 13, textAlign: 'center' },
  from: { color: C.inkSoft, fontSize: 13 },
  dot: { width: 12, height: 12, borderRadius: 6, backgroundColor: C.accent },
});
