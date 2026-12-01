// Shows one weekly letter on top of everything. Used for the "new letter" pop-up
// and when rereading a letter from the archive.

import React from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import type { Letter } from '../state/progress';
import { Palette, useTheme, useThemedStyles } from '../theme';
import LetterCard from './LetterCard';

export default function LetterModal({ letter, onClose }: { letter: Letter | null; onClose: () => void }) {
  const styles = useThemedStyles(makeStyles);
  if (!letter) return null;
  return (
    <Modal transparent animationType="fade" visible onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <ScrollView contentContainerStyle={styles.scroll}>
          <LetterCard letter={letter} />
          <Pressable style={styles.btn} onPress={onClose}>
            <Text style={styles.btnText}>Fold it up</Text>
          </Pressable>
        </ScrollView>
      </View>
    </Modal>
  );
}

const makeStyles = (C: Palette) => StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(30,22,15,0.6)' },
  scroll: { flexGrow: 1, justifyContent: 'center', padding: 24 },
  btn: { marginTop: 24, backgroundColor: C.accent, padding: 14, borderRadius: 16, alignItems: 'center' },
  btnText: { color: C.onAccent, fontWeight: '800', fontSize: 16 },
});
