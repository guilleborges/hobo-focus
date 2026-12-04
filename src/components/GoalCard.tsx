// Monthly focus goal ("Monthly Board Meeting target"): progress bar, claim button,
// and (full version only) buttons to change the target.

import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { MONTHLY_GOAL_RANGE } from '../data/goals';
import { playSfx } from '../sound/sfx';
import { goalStatus } from '../state/progress';
import { useStore } from '../state/store';
import { Palette, shadow, useTheme, useThemedStyles } from '../theme';
import { CapIcon } from '../art/ui/Icons';

export default function GoalCard({ compact = false }: { compact?: boolean }) {
  const C = useTheme();
  const styles = useThemedStyles(makeStyles);
  const { state, dispatch } = useStore();
  const now = Date.now();
  const g = goalStatus(state, now);
  const pct = Math.min(100, Math.round((g.minutes / g.target) * 100));
  const { min, max, step } = MONTHLY_GOAL_RANGE;

  const change = (delta: number) => {
    playSfx('button_tap');
    dispatch({ type: 'SET_GOAL', minutes: g.target + delta });
  };
  const claim = () => {
    playSfx('button_tap');
    dispatch({ type: 'CLAIM_GOAL', at: Date.now() });
  };

  return (
    <View style={[styles.card, compact && styles.compact]}>
      <View style={styles.head}>
        <Text style={styles.title}>Monthly Board Meeting target</Text>
        <Text style={styles.nums}>
          {g.minutes} / {g.target} min
        </Text>
      </View>
      <View style={styles.track}>
        <View style={[styles.fill, { width: `${Math.max(2, pct)}%` }, g.reached && { backgroundColor: C.green }]} />
      </View>

      {g.reached && !g.claimed && (
        <Pressable style={styles.claim} onPress={claim}>
          <Text style={styles.claimText}>The board approves! Claim {g.reward} <CapIcon size={15} /></Text>
        </Pressable>
      )}
      {g.claimed && <Text style={styles.muted}>The board (Kevin the pigeon) approves. Paid {g.reward} <CapIcon size={14} /> this month.</Text>}

      {!compact && (
        <>
          {!g.reached && <Text style={styles.muted}>Reach it this month for {g.reward} <CapIcon size={14} />. Resets on the 1st.</Text>}
          <View style={styles.row}>
            <Pressable style={[styles.step, g.target <= min && styles.off]} disabled={g.target <= min} onPress={() => change(-step)} accessibilityLabel="Lower the goal">
              <Text style={styles.stepText}>−{step}</Text>
            </Pressable>
            <Text style={styles.target}>{g.target} min goal</Text>
            <Pressable style={[styles.step, g.target >= max && styles.off]} disabled={g.target >= max} onPress={() => change(step)} accessibilityLabel="Raise the goal">
              <Text style={styles.stepText}>+{step}</Text>
            </Pressable>
          </View>
        </>
      )}
    </View>
  );
}

const makeStyles = (C: Palette) => StyleSheet.create({
  card: { width: '100%', backgroundColor: C.card, borderRadius: 16, padding: 14, marginTop: 12, ...shadow },
  compact: { padding: 12 },
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6, gap: 8 },
  title: { flex: 1, fontWeight: '800', color: C.ink, fontSize: 13 },
  nums: { fontWeight: '700', color: C.inkSoft, fontSize: 12 },
  track: { height: 10, backgroundColor: C.line, borderRadius: 5, overflow: 'hidden' },
  fill: { height: 10, borderRadius: 5, backgroundColor: C.cap },
  claim: { marginTop: 10, backgroundColor: C.green, borderRadius: 12, padding: 10, alignItems: 'center' },
  claimText: { color: C.onAccent, fontWeight: '800' },
  muted: { color: C.inkSoft, fontSize: 12, marginTop: 8 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 10 },
  step: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 14, borderWidth: 1, borderColor: C.line },
  off: { opacity: 0.35 },
  stepText: { fontWeight: '800', color: C.ink },
  target: { fontWeight: '700', color: C.ink },
});
