// The "blocked app" screen (Phase 3b, section 5). The blocker service opens it with
// hobodoro://blocked?app=<package>&label=<name> when a blocked app comes to the front.
// Being here counts as being back in Hobodoro, so strict mode keeps the session running.
// It shows the live focus clock, so nobody thinks the session paused (owner's phone test).
// Draft copy (ux-microcopy-reviewer polishes); ui-designer may polish the layout.

import { router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import HoboArt from '../art/HoboArt';
import { blockedAppName } from '../blocker/rules';
import { activeBuddy, activeName } from '../state/buddy';
import { ActiveTimer, useStore } from '../state/store';
import { elapsedMs, remainingMs } from '../state/timer';
import { Palette, shadow, useThemedStyles } from '../theme';
import { hatFor } from '../state/investor';

const mmss = (ms: number) => {
  const total = Math.ceil(ms / 1000);
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
};

/** "Focus still running: 24:00" (or paused / count-up). Nothing outside a running focus. */
export function focusClockLine(a: ActiveTimer | null | undefined, now: number): string | null {
  if (!a || a.kind !== 'focus' || a.timeUp) return null;
  if (a.pausedAt !== null) return `Focus paused: ${mmss(remainingMs(a, now))} left`;
  if (a.mode === 'countup' || a.keepGoing) return `Focus still running: ${mmss(Math.floor(elapsedMs(a, now) / 1000) * 1000)} so far`;
  return `Focus still running: ${mmss(remainingMs(a, now))}`;
}

export default function BlockedScreen() {
  const styles = useThemedStyles(makeStyles);
  const { state } = useStore();
  const params = useLocalSearchParams<{ app?: string; label?: string }>();
  const app = blockedAppName(params.label, params.app);
  const buddy = activeBuddy(state);
  const [now, setNow] = useState(() => Date.now());
  const focusing = state.active?.kind === 'focus' && !state.active.timeUp;
  useEffect(() => {
    if (!focusing) return;
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [focusing]);
  const clock = focusClockLine(state.active, now);

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.card}>
        <HoboArt pose="sit" look={buddy.look} buddyId={buddy.id} hat={hatFor(state, buddy.id)} width={180} />
        <Text style={styles.title} accessibilityRole="header">
          {`Not on ${activeName(state)}'s watch.`}
        </Text>
        <Text style={styles.body}>{`${activeName(state)} has reviewed ${app} and found it beneath you.`}</Text>
        {clock && (
          <Text style={styles.clock} accessibilityLiveRegion="polite">
            {clock}
          </Text>
        )}
        <Pressable style={styles.btn} onPress={() => router.navigate('/')} accessibilityRole="button" accessibilityLabel="Back to the bench">
          <Text style={styles.btnText}>Back to the bench</Text>
        </Pressable>
      </View>
    </ScrollView>
  );
}

const makeStyles = (C: Palette) =>
  StyleSheet.create({
    container: { flexGrow: 1, padding: 16, justifyContent: 'center' },
    card: { backgroundColor: C.card, borderRadius: 20, padding: 20, alignItems: 'center', gap: 10, ...shadow },
    title: { fontSize: 24, fontWeight: '900', color: C.ink, textAlign: 'center' },
    body: { fontSize: 16, color: C.ink, textAlign: 'center' },
    clock: { fontSize: 18, fontWeight: '800', color: C.ink, textAlign: 'center', fontVariant: ['tabular-nums'] },
    btn: { marginTop: 8, alignSelf: 'stretch', paddingVertical: 14, borderRadius: 14, backgroundColor: C.accent, alignItems: 'center' },
    btnText: { color: C.onAccent, fontWeight: '800', fontSize: 16 },
  });
