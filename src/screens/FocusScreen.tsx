import React, { useEffect, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import HoboScene from '../components/HoboScene';
import { BREAK_LINES, FOCUS_LINES, IDLE_LINES, pickLine } from '../data/quotes';
import { useStore } from '../state/store';
import { useTimer } from '../state/timer';
import { C, shadow } from '../theme';

const PRESETS = [15, 25, 45, 60];

const fmt = (ms: number) => {
  const total = Math.ceil(ms / 1000);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
};

export default function FocusScreen() {
  const { state, dispatch } = useStore();
  const { remainingMs, startFocus, startBreak, stop } = useTimer();
  const active = state.active;
  const focusing = active?.kind === 'focus';
  const onBreak = active?.kind === 'break';
  const [speech, setSpeech] = useState(pickLine(IDLE_LINES));

  useEffect(() => {
    if (focusing) setSpeech(pickLine(FOCUS_LINES));
    else if (onBreak) setSpeech(pickLine(BREAK_LINES));
    else setSpeech(pickLine(IDLE_LINES));
  }, [focusing, onBreak]);

  const lastSession = state.sessions[0];
  const justFinished = !active && lastSession?.success && Date.now() - lastSession.startedAt < (lastSession.minutes + 5) * 60_000;

  const setMinutes = (m: number) => dispatch({ type: 'SETTINGS', settings: { focusMin: Math.max(1, Math.min(120, m)) } });

  const confirmGiveUp = () =>
    Alert.alert('Give up?', `${state.hoboName} will be very disappointed. And you'll get trash.`, [
      { text: 'Keep going', style: 'cancel' },
      { text: 'Give up', style: 'destructive', onPress: stop },
    ]);

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <HoboScene
        sleeping={focusing}
        equipped={state.equipped}
        speech={speech}
        onPressHobo={() => setSpeech(pickLine(focusing ? FOCUS_LINES : IDLE_LINES))}
      />

      <Text style={styles.name}>{state.hoboName}</Text>
      <Text style={styles.status}>
        {focusing ? 'is napping on the job. You focus.' : onBreak ? 'is on a break. So are you.' : 'is waiting for you to get to work.'}
      </Text>

      <Text style={[styles.timer, onBreak && { color: C.green }]}>{fmt(remainingMs)}</Text>

      {!active && (
        <>
          <View style={styles.row}>
            <Pressable style={styles.small} onPress={() => setMinutes(state.settings.focusMin - 5)}>
              <Text style={styles.smallText}>−5</Text>
            </Pressable>
            {PRESETS.map((m) => (
              <Pressable key={m} style={[styles.chip, state.settings.focusMin === m && styles.chipOn]} onPress={() => setMinutes(m)}>
                <Text style={[styles.chipText, state.settings.focusMin === m && { color: '#fff' }]}>{m}</Text>
              </Pressable>
            ))}
            <Pressable style={styles.small} onPress={() => setMinutes(state.settings.focusMin + 5)}>
              <Text style={styles.smallText}>+5</Text>
            </Pressable>
          </View>

          <Pressable style={({ pressed }) => [styles.big, pressed && { backgroundColor: C.accentDark }]} onPress={startFocus}>
            <Text style={styles.bigText}>Start hustling</Text>
          </Pressable>

          {justFinished && (
            <Pressable style={styles.secondary} onPress={startBreak}>
              <Text style={styles.secondaryText}>Take a {state.settings.breakMin}-min break</Text>
            </Pressable>
          )}

          {state.settings.strict && (
            <Text style={styles.hint}>Strict mode: if you leave the app for more than 10 seconds, he gets kicked off the bench.</Text>
          )}
        </>
      )}

      {focusing && (
        <Pressable style={styles.secondary} onPress={confirmGiveUp}>
          <Text style={styles.secondaryText}>Give up</Text>
        </Pressable>
      )}
      {onBreak && (
        <Pressable style={styles.secondary} onPress={stop}>
          <Text style={styles.secondaryText}>Skip break</Text>
        </Pressable>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, alignItems: 'center', paddingBottom: 40 },
  name: { marginTop: 14, fontSize: 22, fontWeight: '800', color: C.ink },
  status: { fontSize: 14, color: C.inkSoft, marginTop: 2 },
  timer: { fontSize: 68, fontWeight: '800', color: C.ink, marginVertical: 10, fontVariant: ['tabular-nums'] },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 16 },
  chip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20, backgroundColor: C.card, borderWidth: 1, borderColor: C.line },
  chipOn: { backgroundColor: C.ink, borderColor: C.ink },
  chipText: { fontWeight: '700', color: C.ink },
  small: { width: 40, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  smallText: { fontWeight: '700', color: C.inkSoft },
  big: { backgroundColor: C.accent, paddingVertical: 16, paddingHorizontal: 48, borderRadius: 30, ...shadow },
  bigText: { color: '#fff', fontSize: 18, fontWeight: '800' },
  secondary: { marginTop: 14, paddingVertical: 12, paddingHorizontal: 28, borderRadius: 24, borderWidth: 2, borderColor: C.line },
  secondaryText: { color: C.inkSoft, fontWeight: '700', fontSize: 15 },
  hint: { marginTop: 16, fontSize: 12, color: C.inkSoft, textAlign: 'center', paddingHorizontal: 20 },
});
