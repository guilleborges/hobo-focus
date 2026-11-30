// Hustle Log: simple stats + settings.

import React, { useEffect, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { findGift } from '../data/catalog';
import { PAUSE_MIN_RANGE } from '../data/tuning';
import { hasPermission } from '../state/notify';
import { Settings, useStore } from '../state/store';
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

// Small helpers for the settings card
type NumKey = 'breakMin' | 'longBreakMin' | 'sessionsBeforeLongBreak' | 'maxPauseMin';
type BoolKey = 'strict' | 'autoStartBreaks' | 'autoStartFocus' | 'notifications';

export default function LogScreen() {
  const { state, dispatch } = useStore();
  const [name, setName] = useState(state.hoboName);
  const [notifAllowed, setNotifAllowed] = useState(true);
  const set = (settings: Partial<Settings>) => dispatch({ type: 'SETTINGS', settings });

  // Show a hint if notifications are blocked in the phone settings
  useEffect(() => {
    hasPermission().then(setNotifAllowed);
  }, [state.notifAsked]);

  const Chips = ({ label, k, options, unit = ' min' }: { label: string; k: NumKey; options: number[]; unit?: string }) => (
    <>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.chips}>
        {options.map((m) => (
          <Pressable key={m} style={[styles.chip, state.settings[k] === m && styles.chipOn]} onPress={() => set({ [k]: m })}>
            <Text style={[styles.chipText, state.settings[k] === m && { color: '#fff' }]}>
              {m}
              {unit}
            </Text>
          </Pressable>
        ))}
      </View>
    </>
  );

  const Toggle = ({ label, k, hint }: { label: string; k: BoolKey; hint: string }) => (
    <View style={styles.switchRow}>
      <View style={{ flex: 1 }}>
        <Text style={styles.label}>{label}</Text>
        <Text style={styles.muted}>{hint}</Text>
      </View>
      <Switch value={state.settings[k]} onValueChange={(v) => set({ [k]: v })} trackColor={{ true: C.accent, false: C.line }} />
    </View>
  );

  const pauseOptions = [1, 3, 5, 10].filter((m) => m >= PAUSE_MIN_RANGE.min && m <= PAUSE_MIN_RANGE.max);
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

        <Text style={styles.label}>Timer mode</Text>
        <View style={styles.chips}>
          {(['countdown', 'countup'] as const).map((m) => (
            <Pressable key={m} style={[styles.chip, state.settings.timerMode === m && styles.chipOn]} onPress={() => set({ timerMode: m })}>
              <Text style={[styles.chipText, state.settings.timerMode === m && { color: '#fff' }]}>{m === 'countdown' ? 'Timer' : 'Stopwatch'}</Text>
            </Pressable>
          ))}
        </View>

        <Chips label="Break length" k="breakMin" options={[3, 5, 10, 15]} />
        <Chips label="Long break length" k="longBreakMin" options={[10, 15, 20, 30]} />
        <Chips label="Long break after" k="sessionsBeforeLongBreak" options={[2, 3, 4, 5, 6]} unit=" sessions" />
        <Chips label="Longest pause" k="maxPauseMin" options={pauseOptions} />

        <Toggle label="Strict mode" k="strict" hint="Leaving the app during focus counts as giving up." />
        <Toggle label="Auto-start breaks" k="autoStartBreaks" hint="The break starts by itself after a finished session." />
        <Toggle label="Auto-start focus" k="autoStartFocus" hint="The next session starts by itself when a break ends." />
        <Toggle label="Notifications" k="notifications" hint="A note from the bench when your timer ends." />
        {state.settings.notifications && state.notifAsked && !notifAllowed && (
          <Text style={styles.warn}>Notifications are blocked. Turn them on for Expo Go / Hobodoro in your phone settings.</Text>
        )}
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
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 6 },
  warn: { color: '#B0413E', fontSize: 12, marginTop: 4 },
  chip: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 16, borderWidth: 1, borderColor: C.line },
  chipOn: { backgroundColor: C.ink, borderColor: C.ink },
  chipText: { fontWeight: '700', color: C.ink, fontSize: 13 },
  switchRow: { flexDirection: 'row', alignItems: 'center', marginTop: 8 },
  reset: { marginTop: 24, alignItems: 'center', padding: 12 },
});
