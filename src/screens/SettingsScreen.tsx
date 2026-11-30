// Settings: timer options, notifications, hobo name, reset. Opens above the tabs (from the Log gear).

import { router } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { Alert, Image, Modal, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { PAUSE_MIN_RANGE } from '../data/tuning';
import { hasPermission } from '../state/notify';
import { Settings, useStore } from '../state/store';
import { isDevBuild } from '../state/devFlag';
import { isPro } from '../state/pro';
import { activeName } from '../state/buddy';
import { deleteBackground, onDuty, pickBackground, shownBackground } from '../state/looks';
import { C, shadow } from '../theme';

// Small helpers for the settings card
type NumKey = 'breakMin' | 'longBreakMin' | 'sessionsBeforeLongBreak' | 'maxPauseMin';
type BoolKey = 'strict' | 'autoStartBreaks' | 'autoStartFocus' | 'notifications' | 'ongoingNotif';

export default function SettingsScreen() {
  const { state, dispatch } = useStore();
  const [name, setName] = useState(state.hoboName);
  const [notifAllowed, setNotifAllowed] = useState(true);
  const set = (settings: Partial<Settings>) => dispatch({ type: 'SETTINGS', settings });
  const focusing = state.active?.kind === 'focus';
  const pro = isPro(state);
  const photo = shownBackground(state);
  const [club, setClub] = useState(false); // Private Club sheet (soft paywall, never during focus)
  const [picking, setPicking] = useState(false);

  // "Your photo" (Pro): pick + crop, copy into the app folder, then drop the old copy.
  const pickPhoto = async () => {
    if (focusing || picking) return;
    if (!pro) return setClub(true);
    setPicking(true);
    try {
      const old = state.settings.bgUri;
      const res = await pickBackground();
      if (res.kind === 'picked') {
        set({ bgUri: res.uri });
        if (old && old !== res.uri) deleteBackground(old);
      } else if (res.kind === 'error') {
        Alert.alert('Hmm', 'No room on the bench for that one. Free up some space and try again.');
      }
    } finally {
      setPicking(false);
    }
  };

  // "The park": back to the drawn park; the copied photo is deleted.
  const backToPark = () => {
    if (focusing || !photo) return;
    const old = state.settings.bgUri;
    set({ bgUri: null });
    deleteBackground(old);
  };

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

  const Toggle = ({ label, k, hint, disabled = false }: { label: string; k: BoolKey; hint: string; disabled?: boolean }) => (
    <View style={[styles.switchRow, disabled && styles.off]}>
      <View style={{ flex: 1 }}>
        <Text style={styles.label}>{label}</Text>
        <Text style={styles.muted}>{hint}</Text>
      </View>
      <Switch
        value={state.settings[k]}
        disabled={disabled}
        onValueChange={(v) => set({ [k]: v })}
        trackColor={{ true: C.accent, false: C.line }}
        accessibilityLabel={label}
      />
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
        <Toggle
          label="Show the timer in notifications"
          k="ongoingNotif"
          hint="A quiet note with the time Sir Reginald wakes up."
          disabled={!state.settings.notifications}
        />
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

      {/* Looks (Phase 3a). Locked while focusing. Palettes: ui-designer wires the swatches. */}
      <View style={[styles.card, { marginTop: 16 }]}>
        <Text style={styles.cardTitle}>Looks</Text>
        {focusing && <Text style={styles.muted}>{onDuty(activeName(state))}</Text>}

        <Pressable
          style={[styles.row, focusing && styles.off]}
          disabled={focusing}
          onPress={() => router.push('/wallpaper')}
          accessibilityRole="button"
          accessibilityLabel="Make a wallpaper"
        >
          <View style={{ flex: 1 }}>
            <Text style={styles.label}>Make a wallpaper</Text>
            <Text style={styles.muted}>Commission a portrait for your lock screen.</Text>
          </View>
          <Text style={styles.chev}>›</Text>
        </Pressable>

        <Text style={styles.label}>Background</Text>
        <Text style={styles.muted}>Sir Reginald is willing to relocate. Temporarily. For the view.</Text>
        <View style={[styles.chips, { marginTop: 8 }, focusing && styles.off]}>
          <Pressable
            style={[styles.chip, !photo && styles.chipOn]}
            disabled={focusing}
            onPress={backToPark}
            accessibilityRole="button"
            accessibilityState={{ selected: !photo }}
            accessibilityLabel={photo ? 'Return to the estate' : 'The park'}
          >
            <Text style={[styles.chipText, !photo && { color: '#fff' }]}>{photo ? 'Return to the estate' : 'The park'}</Text>
          </Pressable>
          <Pressable
            style={[styles.chip, styles.chipRow, !!photo && styles.chipOn]}
            disabled={focusing || picking}
            onPress={pickPhoto}
            accessibilityRole="button"
            accessibilityState={{ selected: !!photo }}
            accessibilityLabel="Your photo"
          >
            {photo && <Image source={{ uri: photo }} style={styles.thumb} />}
            <Text style={[styles.chipText, !!photo && { color: '#fff' }]}>{photo ? 'Change photo' : 'Your photo'}</Text>
            {!pro && (
              <View style={styles.pro}>
                <Text style={styles.proText}>🧐 Pro</Text>
              </View>
            )}
          </Pressable>
        </View>

        {/* Palette placeholder: ui-designer replaces this with 5 swatches (Pro). */}
        <Text style={styles.label}>Palette</Text>
        <Text style={styles.muted}>Redecorate the club. Coming soon.</Text>
      </View>

      {/* Sir Reginald's Private Club: soft paywall for Pro looks (never during focus) */}
      <Modal visible={club && !focusing} transparent animationType="slide" onRequestClose={() => setClub(false)}>
        <Pressable style={styles.backdrop} onPress={() => setClub(false)}>
          <Pressable style={styles.sheet} onPress={() => {}}>
            <Text style={styles.sheetTitle}>{activeName(state)}'s Private Club</Text>
            <Text style={styles.sheetBody}>Members only. The doorman is a pigeon, but he is very strict.</Text>
            <Text style={styles.muted}>
              {isDevBuild() ? 'Pro (testing): turn it on below to try custom backgrounds.' : 'Memberships open soon. The park stays free.'}
            </Text>
            <Pressable style={[styles.sheetBtn]} onPress={() => setClub(false)} accessibilityRole="button">
              <Text style={styles.sheetBtnText}>Maybe later</Text>
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>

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
              {
                text: 'Reset everything',
                style: 'destructive',
                onPress: () => {
                  deleteBackground(state.settings.bgUri); // the copied background photo goes too
                  dispatch({ type: 'RESET' });
                },
              },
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
  off: { opacity: 0.45 },
  cardTitle: { fontSize: 18, fontWeight: '800', color: C.ink, marginBottom: 2 },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 6, minHeight: 48 },
  chev: { fontSize: 26, color: C.inkSoft, paddingHorizontal: 6 },
  chipRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  thumb: { width: 28, height: 21, borderRadius: 4 },
  pro: { backgroundColor: C.cap, borderRadius: 8, paddingHorizontal: 6, paddingVertical: 2 },
  proText: { color: '#fff', fontWeight: '800', fontSize: 11 },
  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.35)' },
  sheet: { backgroundColor: C.card, borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 20, paddingBottom: 32, gap: 8 },
  sheetTitle: { fontSize: 20, fontWeight: '800', color: C.ink },
  sheetBody: { fontSize: 15, color: C.ink },
  sheetBtn: { marginTop: 6, paddingVertical: 12, borderRadius: 12, backgroundColor: C.accent, alignItems: 'center' },
  sheetBtnText: { color: '#fff', fontWeight: '800' },
});
