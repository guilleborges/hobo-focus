// Founding Members welcome letter: shown once on the first idle Bench after enrollment,
// re-openable from the Founders' Ledger. Styled like the weekly cardboard letter.
// Spec: docs/specs/founding-members.md section 2 (copy is a draft for ux-microcopy-reviewer).

import React from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Palette, useThemedStyles } from '../theme';
import LetterCard from './LetterCard';
import type { Letter } from '../state/progress';
import { DEFAULT_BUDDY_ID } from '../data/buddies';

/** The letter text, in the same shape as a weekly letter so LetterCard can draw it. */
export const FOUNDER_WELCOME_LETTER: Letter = {
  id: 'founder-welcome',
  weekTitle: 'the founding',
  greeting: 'From the desk of Sir Reginald, Chairman (self-appointed)',
  lines: [
    'Dear Founding Shareholder, the Board (me, and Kevin) thanks you for investing in this bench before it was fashionable. The Board requests:',
    '[ ] Stay on the tester list for 14 days in a row.',
    '[ ] Open the app every day. A focus session pleases the Board greatly.',
    "[ ] Don't uninstall. Your Ledger lives on this phone.",
    "[ ] Tell us what's broken or boring (Settings > Send feedback).",
    'Meanwhile, the Ledger pays out each day you claim, and something rare every third claim.',
  ],
  signOff: 'Yours in tremendous dignity,',
  signature: 'R.',
  ps: '',
  createdAt: 0,
  buddyId: DEFAULT_BUDDY_ID,
  read: true,
};

interface Props {
  visible: boolean;
  onClose: () => void; // back button / closing without opening the ledger
  onOpenLedger?: () => void; // "Open the Ledger" (left out when already on the Ledger)
}

export default function FounderWelcomeModal({ visible, onClose, onOpenLedger }: Props) {
  const styles = useThemedStyles(makeStyles);
  if (!visible) return null;
  return (
    <Modal transparent animationType="fade" visible onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <ScrollView contentContainerStyle={styles.scroll}>
          <LetterCard letter={FOUNDER_WELCOME_LETTER} />
          <Pressable style={styles.btn} onPress={onOpenLedger ?? onClose} accessibilityRole="button">
            <Text style={styles.btnText}>{onOpenLedger ? 'Open the Ledger' : 'Fold it up'}</Text>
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
