// A weekly letter drawn as a piece of cardboard (see docs/style-guide.md, "Cardboard letter look"):
// cardboard brown, faint corrugation lines, marker-ink text, a bottle-cap wax seal, slight tilt.

import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { Letter } from '../state/progress';

const LETTER = '#C9A47A'; // cardboard brown
const LETTER_INK = '#4A3422'; // marker text
const SEAL = '#C9A227'; // bottle-cap gold

export default function LetterCard({ letter }: { letter: Letter }) {
  return (
    <View style={styles.card}>
      {/* Corrugation lines, very faint */}
      <View style={styles.lines} pointerEvents="none">
        {Array.from({ length: 24 }, (_, i) => (
          <View key={i} style={styles.line} />
        ))}
      </View>

      <Text style={styles.week}>Week of {letter.weekTitle}</Text>
      <Text style={styles.greeting}>{letter.greeting}</Text>
      {letter.lines.map((l, i) => (
        <Text key={i} style={styles.body}>
          {l}
        </Text>
      ))}
      <Text style={styles.signOff}>{letter.signOff}</Text>
      <Text style={styles.signature}>{letter.signature}</Text>
      <Text style={styles.ps}>{letter.ps}</Text>

      {/* Wax seal made from a bottle cap */}
      <View style={styles.seal}>
        <View style={styles.sealInner} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: LETTER,
    borderRadius: 6,
    padding: 20,
    paddingBottom: 26,
    overflow: 'hidden',
    transform: [{ rotate: '-1.5deg' }],
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 4,
  },
  lines: { position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, flexDirection: 'row', justifyContent: 'space-between' },
  line: { width: 2, backgroundColor: LETTER_INK, opacity: 0.08 },
  week: { color: LETTER_INK, opacity: 0.7, fontSize: 12, fontWeight: '700', marginBottom: 10 },
  greeting: { color: LETTER_INK, fontSize: 20, fontWeight: '900', marginBottom: 10 },
  body: { color: LETTER_INK, fontSize: 15, fontWeight: '600', lineHeight: 21, marginBottom: 8 },
  signOff: { color: LETTER_INK, fontSize: 15, fontWeight: '700', marginTop: 6 },
  signature: { color: LETTER_INK, fontSize: 22, fontWeight: '900', fontStyle: 'italic', marginTop: 2 },
  ps: { color: LETTER_INK, fontSize: 13, fontStyle: 'italic', marginTop: 14 },
  seal: {
    position: 'absolute',
    right: 14,
    bottom: 14,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: SEAL,
    borderWidth: 3,
    borderStyle: 'dashed',
    borderColor: '#A8861E',
    alignItems: 'center',
    justifyContent: 'center',
    transform: [{ rotate: '12deg' }],
  },
  sealInner: { width: 18, height: 18, borderRadius: 9, backgroundColor: '#B0413E' },
});
