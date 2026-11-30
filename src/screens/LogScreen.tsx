// Hustle Log: simple stats + settings.

import React, { useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { findGift } from '../data/catalog';
import { useStore } from '../state/store';
import { C, shadow } from '../theme';

const dayKey = (t: number) => new Date(t).toDateString();

function streakDays(times: number[]) {
  const days = new Set(times.map(dayKey));
  let streak = 0;
  const d = new Date();
  if (!days.has(d.toDateString())) d.setDate(d.getDate() - 1); // today not done yet: count from yesterday
  while (days.has(d.toDateString())) {
    streak++;
    d.setDate(d.getDate() - 1);
  }
  return streak;
}

export default function LogScreen() {
  const { state, dispatch } = useStore();
  const [name, setName] = useState(state.hoboName);
  const wins = state.sessions.filter((s) => s.success);
  const today = wins.filter((s) => dayKey(s.startedAt) === dayKey(Date.now()));
  const weekAgo = Date.now() - 7 * 86400000;
  const week = wins.filter((s) => s.startedAt > weekAgo);
  const sum = (arr: typeof wins) => arr.reduce((t, s) => t + s.minutes, 0);
  const rate = state.sessions.length ? Math.round((wins.length / state.sessions.length) * 100) : 0;

  const Stat = ({ label, value }: { label: string; value: string }) => (
    <View style={styles.stat}>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.title}>Hustle Log</Text>

      <View style={styles.grid}>
        <Stat label="min today" value={String(sum(today))} />
        <Stat label="min this week" value={String(sum(week))} />
        <Stat label="day streak" value={`${streakDays(wins.map((s) => s.startedAt))} 🔥`} />
        <Stat label="success rate" value={`${rate}%`} />
      </View>

      <Text style={styles.h2}>Recent sessions</Text>
      {state.sessions.length === 0 && <Text style={styles.muted}>No sessions yet.</Text>}
      {state.sessions.slice(0, 20).map((s) => {
        const g = findGift(s.itemId);
        return (
          <View key={s.id} style={styles.row}>
            <Text style={{ fontSize: 24 }}>{g?.emoji ?? '❔'}</Text>
            <View style={{ flex: 1 }}>
              <Text style={styles.rowTitle}>
                {s.success ? `${s.minutes} min of focus` : `Gave up after ${s.minutes} min`}
              </Text>
              <Text style={styles.muted}>
                {new Date(s.startedAt).toLocaleDateString()} · {new Date(s.startedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} · {g?.name}
              </Text>
            </View>
          </View>
        );
      })}

      <Text style={styles.h2}>Settings</Text>
      <View style={styles.card}>
        <Text style={styles.label}>Hobo's name</Text>
        <TextInput
          style={styles.input}
          value={name}
          onChangeText={setName}
          onEndEditing={() => dispatch({ type: 'RENAME', name: name.trim() || 'Sir Reginald' })}
          maxLength={24}
        />

        <Text style={styles.label}>Break length</Text>
        <View style={styles.chips}>
          {[3, 5, 10, 15].map((m) => (
            <Pressable
              key={m}
              style={[styles.chip, state.settings.breakMin === m && styles.chipOn]}
              onPress={() => dispatch({ type: 'SETTINGS', settings: { breakMin: m } })}
            >
              <Text style={[styles.chipText, state.settings.breakMin === m && { color: '#fff' }]}>{m} min</Text>
            </Pressable>
          ))}
        </View>

        <View style={styles.switchRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.label}>Strict mode</Text>
            <Text style={styles.muted}>Leaving the app during focus counts as giving up.</Text>
          </View>
          <Switch
            value={state.settings.strict}
            onValueChange={(v) => dispatch({ type: 'SETTINGS', settings: { strict: v } })}
            trackColor={{ true: C.accent, false: C.line }}
          />
        </View>
      </View>

      <Pressable
        style={styles.reset}
        onPress={() =>
          Alert.alert('Reset everything?', 'This deletes all caps, items and history.', [
            { text: 'Cancel', style: 'cancel' },
            { text: 'Reset', style: 'destructive', onPress: () => dispatch({ type: 'RESET' }) },
          ])
        }
      >
        <Text style={{ color: '#B0413E', fontWeight: '700' }}>Reset all progress</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, paddingBottom: 40 },
  title: { fontSize: 28, fontWeight: '800', color: C.ink, marginBottom: 12 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  stat: { width: '48%', flexGrow: 1, backgroundColor: C.card, borderRadius: 16, padding: 14, ...shadow },
  statValue: { fontSize: 26, fontWeight: '800', color: C.ink },
  statLabel: { color: C.inkSoft, fontSize: 13 },
  h2: { fontSize: 18, fontWeight: '800', color: C.ink, marginTop: 24, marginBottom: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: C.line },
  rowTitle: { fontWeight: '700', color: C.ink },
  muted: { color: C.inkSoft, fontSize: 12 },
  card: { backgroundColor: C.card, borderRadius: 16, padding: 14, ...shadow },
  label: { fontWeight: '700', color: C.ink, marginBottom: 6, marginTop: 6 },
  input: { borderWidth: 1, borderColor: C.line, borderRadius: 10, padding: 10, color: C.ink, backgroundColor: '#fff', marginBottom: 6 },
  chips: { flexDirection: 'row', gap: 8, marginBottom: 6 },
  chip: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 16, borderWidth: 1, borderColor: C.line },
  chipOn: { backgroundColor: C.ink, borderColor: C.ink },
  chipText: { fontWeight: '700', color: C.ink, fontSize: 13 },
  switchRow: { flexDirection: 'row', alignItems: 'center', marginTop: 8 },
  reset: { marginTop: 24, alignItems: 'center', padding: 12 },
});
