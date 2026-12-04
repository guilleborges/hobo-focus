// Root of the app: saved data + timer for every screen, the top bar
// (logo + bottle caps), and the reward pop-up. Screens live in (tabs)/.

import { Stack, router, usePathname } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect, useRef } from 'react';
import { ActivityIndicator, Platform, StyleSheet, Text, ToastAndroid, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import AchievementModal from '../components/AchievementModal';
import FounderWelcomeModal from '../components/FounderWelcomeModal';
import LetterModal from '../components/LetterModal';
import RewardModal from '../components/RewardModal';
import { activeName } from '../state/buddy';
import { backgroundExists, cleanOrphanBackgrounds, shownPalette } from '../state/looks';
import { onNotificationTap, setupNotifications } from '../state/notify';
import { globalPopups } from '../state/popups';
import { StoreProvider, useStore } from '../state/store';
import { TimerProvider, useReward } from '../state/timer';
import { useAppIconSync } from '../state/useAppIconSync';
import { useComeBack } from '../state/useComeBack';
import { useWidgetSync } from '../widget/useWidgetSync';
import { useBlockerSync } from '../blocker/useBlockerSync';
import { useBillingSync } from '../billing/useBillingSync';
import { PALETTES, Palette, ThemeProvider, useTheme, useThemedStyles } from '../theme';
import { CapIcon } from '../art/ui/Icons';

setupNotifications();

function Shell() {
  const C = useTheme();
  const styles = useThemedStyles(makeStyles);
  const { state, dispatch } = useStore();
  const { reward } = useReward(); // not useTimer(): that one changes every tick
  const insets = useSafeAreaInsets();
  useComeBack(); // new quests each day, weekly letter, achievement checks, sounds
  useWidgetSync(state); // home screen widget (dev/release builds only; Expo Go skips it)
  useAppIconSync(state); // Pro app icon: switched when the app goes to the background (Expo Go skips it)
  useBlockerSync(state); // app blocker service: on during focus only (Expo Go skips it)
  useBillingSync(state.loaded, dispatch); // store purchases: Pro + paid items (off in Expo Go / without a key)

  // One pop-up at a time: reward, founder welcome, achievements, weekly letter (rules in state/popups.ts).
  const onBench = usePathname() === '/';
  const { welcome, showAchievements, letter } = globalPopups(state, !!reward, onBench);

  // Founding Members: a flagged (closed test) build enrolls on first start, after the save has loaded.
  useEffect(() => {
    if (state.loaded && !state.founder.member) dispatch({ type: 'FOUNDER_ENROLL', at: Date.now() });
  }, [state.loaded, state.founder.member, dispatch]);

  // Tapping a "time's up" notification opens the Bench
  useEffect(() => onNotificationTap(() => router.navigate('/')), []);

  // Saved background photo gone (deleted, app data cleared)? Back to the park, with one gentle note.
  const checkedBg = useRef(false);
  useEffect(() => {
    if (!state.loaded || checkedBg.current) return;
    checkedBg.current = true;
    const uri = state.settings.bgUri;
    cleanOrphanBackgrounds(uri); // drop leftover copies (app closed mid-swap)
    if (uri && !backgroundExists(uri)) {
      dispatch({ type: 'BG_MISSING' });
      if (Platform.OS === 'android') ToastAndroid.show(`Your background photo went missing, so ${activeName(state)} is back in the park.`, ToastAndroid.LONG);
    }
  }, [state.loaded, state.settings.bgUri, dispatch]);

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <View style={styles.topBar}>
        <Text style={styles.logo}>Hobodoro</Text>
        <View style={styles.caps}>
          <CapIcon size={18} style={{ transform: [] }} />
          <Text style={styles.capsText}>{state.caps}</Text>
        </View>
      </View>

      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: C.bg } }} />

      <RewardModal />
      <FounderWelcomeModal
        visible={welcome}
        onClose={() => dispatch({ type: 'FOUNDER_WELCOME_SEEN' })}
        onOpenLedger={() => {
          dispatch({ type: 'FOUNDER_WELCOME_SEEN' });
          router.push('/founders');
        }}
      />
      {showAchievements && <AchievementModal />}
      <LetterModal letter={letter} onClose={() => letter && dispatch({ type: 'READ_LETTER', id: letter.id })} />

      {/* Cover everything until the saved data has loaded */}
      {!state.loaded && (
        <View style={[StyleSheet.absoluteFill, styles.loading]}>
          <ActivityIndicator color={C.accent} />
        </View>
      )}
    </View>
  );
}

/** The shown palette (Pro; ex-Pro sees Park Bench) for everything below, plus matching status bar icons. */
function Themed() {
  const { state } = useStore();
  const id = shownPalette(state);
  return (
    <ThemeProvider id={id}>
      <StatusBar style={PALETTES[id].statusBar} />
      <Shell />
    </ThemeProvider>
  );
}

export default function RootLayout() {
  return (
    <StoreProvider>
      <TimerProvider>
        <Themed />
      </TimerProvider>
    </StoreProvider>
  );
}

const makeStyles = (C: Palette) => StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg },
  loading: { backgroundColor: C.bg, alignItems: 'center', justifyContent: 'center' },
  topBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 8 },
  logo: { fontSize: 22, fontWeight: '900', color: C.ink, letterSpacing: -0.5 },
  caps: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: C.card, borderRadius: 16, paddingHorizontal: 12, paddingVertical: 6, borderWidth: 1, borderColor: C.line },
  capsText: { fontWeight: '800', color: C.ink },
});
