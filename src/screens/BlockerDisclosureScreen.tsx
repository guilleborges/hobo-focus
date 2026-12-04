// Prominent disclosure for the app blocker (Google Play policy): shown BEFORE we read the app list
// or open the Usage access screen. Only "I agree, set it up" turns anything on. "Not now" changes nothing.
// Draft copy (ux-microcopy-reviewer polishes).

import { router } from 'expo-router';
import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import ScreenHeader from '../components/ScreenHeader';
import { hasUsageAccess, openUsageAccessSettings } from '../blocker/native';
import { activeName } from '../state/buddy';
import { useStore } from '../state/store';
import { Palette, shadow, useThemedStyles } from '../theme';

export default function BlockerDisclosureScreen() {
  const styles = useThemedStyles(makeStyles);
  const { state, dispatch } = useStore();
  const name = activeName(state);
  const focusing = state.active?.kind === 'focus';

  const leave = () => (router.canGoBack() ? router.back() : router.navigate('/settings'));

  const agree = () => {
    if (focusing) return; // opening phone Settings mid-session would trip strict mode
    dispatch({ type: 'SETTINGS', settings: { blocker: { ...state.settings.blocker, disclosureAccepted: true, enabled: true } } });
    if (!hasUsageAccess()) openUsageAccessSettings();
    // Next: pick the apps
    router.replace('/blocker-apps');
  };

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <ScreenHeader title="Block apps while focusing" sub={`${name} guards the bench gate. Here's exactly what that takes.`} />
      <View style={styles.card}>
        <Text style={styles.h}>What Hobodoro can see</Text>
        <Text style={styles.p}>• The list of apps on your phone, so you can choose which ones to block.</Text>
        <Text style={styles.p}>• Which app is open on your screen, only during a focus session (including while it's paused). It stops when the session ends. Never during breaks or when no session is on.</Text>

        <Text style={styles.h}>Why</Text>
        <Text style={styles.p}>When you open an app from your block list during focus, Hobodoro brings you back to the bench.</Text>

        <Text style={styles.h}>What happens to it</Text>
        <Text style={styles.p}>Nothing leaves your phone. Hobodoro only saves the list of apps you chose to block, on this phone. It doesn't keep a record of which apps you open, and doesn't send or share anything with anyone.</Text>

        <Text style={styles.h}>The permission</Text>
        <Text style={styles.p}>Android calls this "Usage access". After you agree, your phone's Usage access screen opens: find Hobodoro and turn it on.</Text>
        <Text style={styles.p}>While blocking, Hobodoro shows a notification so you always know it's on.</Text>

        <Text style={styles.h}>Turning it off</Text>
        <Text style={styles.p}>Switch the blocker off in Hobodoro's Settings any time, and remove Usage access in your phone's Settings.</Text>
      </View>

      {focusing && <Text style={styles.warn}>{`${name} is on duty. Set this up after the session.`}</Text>}
      <Pressable
        style={[styles.btn, focusing && styles.off]}
        disabled={focusing}
        onPress={agree}
        accessibilityRole="button"
        accessibilityLabel="I agree, set it up"
      >
        <Text style={styles.btnText}>I agree, set it up</Text>
      </Pressable>
      <Pressable style={styles.btn2} onPress={leave} accessibilityRole="button" accessibilityLabel="Not now">
        <Text style={styles.btn2Text}>Not now</Text>
      </Pressable>
    </ScrollView>
  );
}

const makeStyles = (C: Palette) =>
  StyleSheet.create({
    container: { padding: 16, paddingBottom: 40 },
    card: { backgroundColor: C.card, borderRadius: 16, padding: 14, gap: 4, ...shadow },
    h: { fontWeight: '800', color: C.ink, fontSize: 16, marginTop: 8 },
    p: { color: C.ink, fontSize: 14, lineHeight: 20 },
    warn: { color: C.danger, marginTop: 12, textAlign: 'center' },
    btn: { marginTop: 16, paddingVertical: 14, borderRadius: 14, backgroundColor: C.accent, alignItems: 'center' },
    btnText: { color: C.onAccent, fontWeight: '800', fontSize: 16 },
    btn2: { marginTop: 8, paddingVertical: 12, alignItems: 'center' },
    btn2Text: { color: C.accentDark, fontWeight: '800', fontSize: 15 },
    off: { opacity: 0.45 },
  });
