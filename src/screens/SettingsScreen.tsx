// Settings: timer options, notifications, hobo name, reset. Opens above the tabs (from the Log gear).

import { router } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { PAUSE_MIN_RANGE } from '../data/tuning';
import { hasPermission } from '../state/notify';
import { Settings, useStore } from '../state/store';
import { isDevBuild } from '../state/devFlag';
import { isPro } from '../state/pro';
import { C, shadow } from '../theme';

// Small helpers for the settings card
type NumKey = 'breakMin' | 'longBreakMin' | 'sessionsBeforeLongBreak' | 'maxPauseMin';
type BoolKey = 'strict' | 'autoStartBreaks' | 'autoStartFocus' | 'notifications';

export default function SettingsScreen() {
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
  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.headRow}>
        <Pressable hitSlop={12} onPress={() => router.back()} accessibilityLabel="Back">
          <Text style={styles.back}>‹ Back</Text>
        </Pressable>
      </View>
      <Text style={styles.title}>Settings</Text>
      <View style={styles.card}>
        <Text style={styles.label}>Sir Reginald's name (only he can be renamed)</Text>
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

        {/* Testing only (Expo Go / dev builds). Removed when real billing ships in Phase 4. */}
        {isDevBuild() && (
          <View style={styles.switchRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.label}>Pro (testing)</Text>
              <Text style={styles.muted}>Unlocks all Pro props for testing. No payment.</Text>
            </View>
            <Switch
              value={isPro(state)}
              onValueChange={(on) => dispatch({ type: 'SET_PRO', on })}
              trackColor={{ true: C.accent, false: C.line }}
              accessibilityLabel="Pro (testing)"
            />
          </View>
        )}
      </View>

      <Pressable
        style={styles.reset}
        onPress={() =>
          Alert.alert(
            'Reset all progress?',
            // RESET restores the starting state (initialState), so the text lists everything that goes,
            // including placed props and the Pro testing switch.
            `This resets your bottle caps, stash, decor, placed props, buddies, tasks and history, plus quests, Honorary Titles, letters and settings${isDevBuild() ? ', and turns Pro (testing) off' : ''}. It can't be undone.`,
            [
              { text: 'Cancel', style: 'cancel' },
              { text: 'Reset everything', style: 'destructive', onPress: () => dispatch({ type: 'RESET' }) },
            ],
          )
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
  headRow: { flexDirection: 'row', marginBottom: 4 },
  back: { fontSize: 16, fontWeight: '800', color: C.accentDark },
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
