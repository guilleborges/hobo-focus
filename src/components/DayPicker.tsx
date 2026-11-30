// A tiny month calendar for picking a due date (no native date picker needed).

import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { dayKey, keyToDate } from '../tasks/logic';
import { C } from '../theme';

const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

export default function DayPicker({ value, today, onPick }: { value: string | null; today: string; onPick: (key: string) => void }) {
  const start = keyToDate(value ?? today);
  const [month, setMonth] = useState(new Date(start.getFullYear(), start.getMonth(), 1));

  const y = month.getFullYear();
  const m = month.getMonth();
  const blanks = (new Date(y, m, 1).getDay() + 6) % 7; // weeks start Monday
  const days = new Date(y, m + 1, 0).getDate();
  const cells: (string | null)[] = [...Array(blanks).fill(null), ...Array.from({ length: days }, (_, i) => dayKey(new Date(y, m, i + 1)))];

  return (
    <View style={styles.box}>
      <View style={styles.head}>
        <Pressable hitSlop={12} onPress={() => setMonth(new Date(y, m - 1, 1))} accessibilityLabel="Previous month">
          <Text style={styles.arrow}>‹</Text>
        </Pressable>
        <Text style={styles.month}>
          {MONTH_NAMES[m]} {y}
        </Text>
        <Pressable hitSlop={12} onPress={() => setMonth(new Date(y, m + 1, 1))} accessibilityLabel="Next month">
          <Text style={styles.arrow}>›</Text>
        </Pressable>
      </View>
      <View style={styles.grid}>
        {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => (
          <Text key={i} style={[styles.cell, styles.dow]}>
            {d}
          </Text>
        ))}
        {cells.map((k, i) =>
          k ? (
            <Pressable key={k} style={[styles.cell, k === value && styles.on]} onPress={() => onPick(k)}>
              <Text style={[styles.num, k === today && styles.today, k < today && styles.past, k === value && { color: '#fff' }]}>
                {Number(k.slice(8))}
              </Text>
            </Pressable>
          ) : (
            <View key={`b${i}`} style={styles.cell} />
          ),
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { backgroundColor: '#fff', borderRadius: 12, borderWidth: 1, borderColor: C.line, padding: 8, marginTop: 8 },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 8, marginBottom: 4 },
  arrow: { fontSize: 26, fontWeight: '800', color: C.ink, paddingHorizontal: 8 },
  month: { fontWeight: '800', color: C.ink },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  cell: { width: `${100 / 7}%`, height: 36, alignItems: 'center', justifyContent: 'center', borderRadius: 18 },
  dow: { color: C.inkSoft, fontSize: 12, fontWeight: '700', textAlign: 'center', textAlignVertical: 'center' },
  num: { color: C.ink, fontWeight: '600' },
  today: { color: C.accent, fontWeight: '900' },
  past: { color: C.inkSoft },
  on: { backgroundColor: C.ink },
});
