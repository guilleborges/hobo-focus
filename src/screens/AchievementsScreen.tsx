// "Honorary Titles": every achievement, unlocked (with date) or locked (greyed, with a hint).

import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import ScreenHeader from '../components/ScreenHeader';
import { ACHIEVEMENTS } from '../data/achievements';
import { useStore } from '../state/store';
import { Palette, shadow, useTheme, useThemedStyles } from '../theme';
import { CapIcon } from '../art/ui/Icons';
import { AchievementArt, FounderArt } from '../art/items/ItemArt';
import { FOUNDER_TITLE } from '../data/founders';
import { hasFounderTitle } from '../state/founder';
import { hasInvestorTitle } from '../state/investor';
import { INVESTOR_TITLE } from '../data/founderPack';
import { DecorArt } from '../art/SceneArt';

export default function AchievementsScreen() {
  const C = useTheme();
  const styles = useThemedStyles(makeStyles);
  const { state } = useStore();
  const got = ACHIEVEMENTS.filter((a) => state.achievements[a.id] !== undefined).length;

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <ScreenHeader title="Honorary Titles" sub={`${got} of ${ACHIEVEMENTS.length} earned. Each one pays bottle caps, once.`} />
      {/* Founding Members title (closed testers who finished the Founders' Ledger). Pays nothing extra. */}
      {hasFounderTitle(state.founder) && (
        <View style={styles.card}>
          <FounderArt name="medal" size={56} />
          <View style={{ flex: 1 }}>
            <Text style={styles.name}>{FOUNDER_TITLE}</Text>
            <Text style={styles.desc}>Finished the Founders' Ledger. Forever.</Text>
          </View>
        </View>
      )}
      {/* Founder Pack title (paid thank-you). Pays nothing. */}
      {hasInvestorTitle(state) && (
        <View style={styles.card} testID="investor-title">
          <DecorArt id="investor_plaque" size={56} />
          <View style={{ flex: 1 }}>
            <Text style={styles.name}>{INVESTOR_TITLE}</Text>
            <Text style={styles.desc}>Backed the Club early. Sir Reginald has your name on a plaque.</Text>
          </View>
        </View>
      )}
      {ACHIEVEMENTS.map((a) => {
        const at = state.achievements[a.id];
        const unlocked = at !== undefined;
        return (
          <View key={a.id} style={[styles.card, !unlocked && styles.locked]}>
            <AchievementArt id={a.id} unlocked={unlocked} size={56} />
            <View style={{ flex: 1 }}>
              <Text style={styles.name}>{a.title}</Text>
              <Text style={styles.desc}>{a.description}</Text>
              <Text style={styles.muted}>{unlocked ? `Earned ${new Date(at).toLocaleDateString()}` : 'Not yet'}</Text>
            </View>
            <Text style={[styles.reward, unlocked && { color: C.green }]}>{a.reward} <CapIcon size={15} /></Text>
          </View>
        );
      })}
    </ScrollView>
  );
}

const makeStyles = (C: Palette) => StyleSheet.create({
  container: { padding: 16, paddingBottom: 40 },
  card: { flexDirection: 'row', alignItems: 'center', backgroundColor: C.card, borderRadius: 16, padding: 12, marginBottom: 10, gap: 12, ...shadow },
  locked: { backgroundColor: C.bg, shadowOpacity: 0, elevation: 0 },
  name: { fontSize: 16, fontWeight: '700', color: C.ink },
  desc: { fontSize: 13, color: C.inkSoft, marginTop: 2 },
  muted: { color: C.inkSoft, fontSize: 11, marginTop: 4 },
  reward: { fontWeight: '800', color: C.inkSoft },
});
