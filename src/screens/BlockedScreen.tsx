// The "blocked app" screen (Phase 3b, section 5). The blocker service opens it with
// hobodoro://blocked?app=<package>&label=<name> when a blocked app comes to the front.
// Being here counts as being back in Hobodoro, so strict mode keeps the session running.
// Draft copy (ux-microcopy-reviewer polishes); ui-designer may polish the layout.

import { router, useLocalSearchParams } from 'expo-router';
import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import HoboArt from '../art/HoboArt';
import { blockedAppName } from '../blocker/rules';
import { activeBuddy, activeName } from '../state/buddy';
import { useStore } from '../state/store';
import { Palette, shadow, useThemedStyles } from '../theme';

export default function BlockedScreen() {
  const styles = useThemedStyles(makeStyles);
  const { state } = useStore();
  const params = useLocalSearchParams<{ app?: string; label?: string }>();
  const app = blockedAppName(params.label, params.app);
  const buddy = activeBuddy(state);

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.card}>
        <HoboArt pose="sit" look={buddy.look} buddyId={buddy.id} width={180} />
        <Text style={styles.title} accessibilityRole="header">
          {`Not on ${activeName(state)}'s watch.`}
        </Text>
        <Text style={styles.body}>{`${activeName(state)} has reviewed ${app} and found it beneath you.`}</Text>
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
    btn: { marginTop: 8, alignSelf: 'stretch', paddingVertical: 14, borderRadius: 14, backgroundColor: C.accent, alignItems: 'center' },
    btnText: { color: C.onAccent, fontWeight: '800', fontSize: 16 },
  });
