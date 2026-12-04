// "Today's Business Plan": daily and weekly quests with Claim buttons,
// the monthly goal, and a link to the achievements ("Honorary Titles").

import { router } from 'expo-router';
import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import GoalCard from '../components/GoalCard';
import ScreenHeader from '../components/ScreenHeader';
import { playSfx } from '../sound/sfx';
import { QuestView, questViews } from '../state/progress';
import { useStore } from '../state/store';
import { Palette, shadow, useTheme, useThemedStyles } from '../theme';
import { CapIcon, UiIcon } from '../art/ui/Icons';

function QuestRow({ v, onClaim }: { v: QuestView; onClaim: () => void }) {
  const C = useTheme();
  const styles = useThemedStyles(makeStyles);
  const pct = Math.round((v.progress / v.quest.target) * 100);
  return (
    <View style={[styles.card, v.claimed && { opacity: 0.55 }]}>
      <View style={{ flex: 1 }}>
        <Text style={styles.name}>{v.quest.title}</Text>
        <Text style={styles.desc}>{v.quest.description}</Text>
        <View style={styles.track}>
          <View style={[styles.fill, { width: `${Math.max(2, pct)}%` }, v.done && { backgroundColor: C.green }]} />
        </View>
        <Text style={styles.muted}>
          {v.progress} / {v.quest.target}
        </Text>
      </View>
      {v.claimed ? (
        <View style={styles.paidRow} accessible accessibilityLabel="Paid">
          <Text style={styles.paid}>Paid</Text>
          <UiIcon name="check" size={16} />
        </View>
      ) : v.done ? (
        <Pressable style={styles.claim} onPress={onClaim} accessibilityLabel={`Claim ${v.quest.reward} bottle caps`}>
          <Text style={styles.claimText}>Claim</Text>
          <Text style={styles.claimCaps}>+{v.quest.reward} <CapIcon size={13} /></Text>
        </Pressable>
      ) : (
        <Text style={styles.reward}>{v.quest.reward} <CapIcon size={15} /></Text>
      )}
    </View>
  );
}

export default function QuestsScreen() {
  const styles = useThemedStyles(makeStyles);
  const { state, dispatch } = useStore();
  const claim = (id: string) => {
    playSfx('button_tap');
    dispatch({ type: 'CLAIM_QUEST', id, at: Date.now() });
  };
  const daily = questViews(state.quests.daily);
  const weekly = questViews(state.quests.weekly);

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <ScreenHeader title="The Business Plan" sub="Big schemes, small steps. Claim your bottle caps before the day (or week) ends." />

      <Text style={styles.h2}>Today</Text>
      {daily.map((v) => (
        <QuestRow key={v.quest.id} v={v} onClaim={() => claim(v.quest.id)} />
      ))}

      <Text style={styles.h2}>This week</Text>
      {weekly.map((v) => (
        <QuestRow key={v.quest.id} v={v} onClaim={() => claim(v.quest.id)} />
      ))}

      <Text style={styles.h2}>This month</Text>
      <GoalCard />

      <Pressable style={styles.link} onPress={() => router.push('/achievements')}>
        <UiIcon name="titles" size={22} />
        <Text style={styles.linkText}>Honorary Titles ›</Text>
      </Pressable>
    </ScrollView>
  );
}

const makeStyles = (C: Palette) => StyleSheet.create({
  container: { padding: 16, paddingBottom: 40 },
  h2: { fontSize: 18, fontWeight: '800', color: C.ink, marginTop: 16, marginBottom: 8 },
  card: { flexDirection: 'row', alignItems: 'center', backgroundColor: C.card, borderRadius: 16, padding: 12, marginBottom: 10, gap: 12, ...shadow },
  name: { fontSize: 16, fontWeight: '700', color: C.ink },
  desc: { fontSize: 13, color: C.inkSoft, marginTop: 2 },
  track: { height: 8, backgroundColor: C.line, borderRadius: 4, overflow: 'hidden', marginTop: 8 },
  fill: { height: 8, borderRadius: 4, backgroundColor: C.accent },
  muted: { color: C.inkSoft, fontSize: 12, marginTop: 4 },
  reward: { fontWeight: '800', color: C.inkSoft },
  paid: { fontWeight: '800', color: C.green },
  paidRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  claim: { backgroundColor: C.green, borderRadius: 12, paddingVertical: 8, paddingHorizontal: 12, alignItems: 'center' },
  claimText: { color: C.onAccent, fontWeight: '800' },
  claimCaps: { color: C.onAccent, fontSize: 12, fontWeight: '700' },
  link: { marginTop: 20, padding: 14, borderRadius: 14, borderWidth: 2, borderColor: C.line, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 8 },
  linkText: { color: C.ink, fontWeight: '800' },
});
