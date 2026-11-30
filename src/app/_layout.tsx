// Root of the app: saved data + timer for every screen, the top bar
// (logo + bottle caps), and the reward pop-up. Screens live in (tabs)/.

import { Stack, router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import RewardModal from '../components/RewardModal';
import { onNotificationTap, setupNotifications } from '../state/notify';
import { StoreProvider, useStore } from '../state/store';
import { TimerProvider } from '../state/timer';
import { C } from '../theme';

setupNotifications();

function Shell() {
  const { state } = useStore();
  const insets = useSafeAreaInsets();

  // Tapping a "time's up" notification opens the Bench
  useEffect(() => onNotificationTap(() => router.navigate('/')), []);

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <View style={styles.topBar}>
        <Text style={styles.logo}>Hobodoro</Text>
        <View style={styles.caps}>
          <Text style={styles.capsText}>🧢 {state.caps}</Text>
        </View>
      </View>

      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: C.bg } }} />

      <RewardModal />

      {/* Cover everything until the saved data has loaded */}
      {!state.loaded && (
        <View style={[StyleSheet.absoluteFill, styles.loading]}>
          <ActivityIndicator color={C.accent} />
        </View>
      )}
    </View>
  );
}

export default function RootLayout() {
  return (
    <StoreProvider>
      <TimerProvider>
        <StatusBar style="dark" />
        <Shell />
      </TimerProvider>
    </StoreProvider>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg },
  loading: { backgroundColor: C.bg, alignItems: 'center', justifyContent: 'center' },
  topBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 8 },
  logo: { fontSize: 22, fontWeight: '900', color: C.ink, letterSpacing: -0.5 },
  caps: { backgroundColor: C.card, borderRadius: 16, paddingHorizontal: 12, paddingVertical: 6, borderWidth: 1, borderColor: C.line },
  capsText: { fontWeight: '800', color: C.ink },
});
