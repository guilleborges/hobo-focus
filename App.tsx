// Main app: top bar with bottle caps + 4 tabs at the bottom.

import { StatusBar } from 'expo-status-bar';
import React, { useState } from 'react';
import { ActivityIndicator, Platform, Pressable, StatusBar as RNStatusBar, StyleSheet, Text, View } from 'react-native';
import RewardModal from './src/components/RewardModal';
import FocusScreen from './src/screens/FocusScreen';
import LogScreen from './src/screens/LogScreen';
import ShopScreen from './src/screens/ShopScreen';
import StashScreen from './src/screens/StashScreen';
import { StoreProvider, useStore } from './src/state/store';
import { TimerProvider } from './src/state/timer';
import { C } from './src/theme';

type Tab = 'bench' | 'stash' | 'shop' | 'log';

const TABS: { key: Tab; label: string; icon: string }[] = [
  { key: 'bench', label: 'Bench', icon: '🪑' },
  { key: 'stash', label: 'Stash', icon: '🎒' },
  { key: 'shop', label: 'Spot', icon: '📦' },
  { key: 'log', label: 'Log', icon: '📒' },
];

function Main() {
  const { state } = useStore();
  const [tab, setTab] = useState<Tab>('bench');
  const focusing = state.active?.kind === 'focus';

  if (!state.loaded) {
    return (
      <View style={[styles.root, { alignItems: 'center', justifyContent: 'center' }]}>
        <ActivityIndicator color={C.accent} />
      </View>
    );
  }

  return (
    <View style={styles.root}>
      <View style={styles.topBar}>
        <Text style={styles.logo}>Hobodoro</Text>
        <View style={styles.caps}>
          <Text style={styles.capsText}>🧢 {state.caps}</Text>
        </View>
      </View>

      <View style={{ flex: 1 }}>
        {tab === 'bench' && <FocusScreen />}
        {tab === 'stash' && <StashScreen />}
        {tab === 'shop' && <ShopScreen />}
        {tab === 'log' && <LogScreen />}
      </View>

      {/* Tabs are locked while focusing — no wandering off! */}
      <View style={[styles.tabBar, focusing && { opacity: 0.4 }]}>
        {TABS.map((t) => (
          <Pressable key={t.key} style={styles.tab} disabled={focusing} onPress={() => setTab(t.key)}>
            <Text style={{ fontSize: 22 }}>{t.icon}</Text>
            <Text style={[styles.tabLabel, tab === t.key && { color: C.accent }]}>{t.label}</Text>
          </Pressable>
        ))}
      </View>

      <RewardModal />
    </View>
  );
}

export default function App() {
  return (
    <StoreProvider>
      <TimerProvider>
        <StatusBar style="dark" />
        <Main />
      </TimerProvider>
    </StoreProvider>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg, paddingTop: Platform.OS === 'android' ? (RNStatusBar.currentHeight ?? 24) : 50 },
  topBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 8 },
  logo: { fontSize: 22, fontWeight: '900', color: C.ink, letterSpacing: -0.5 },
  caps: { backgroundColor: C.card, borderRadius: 16, paddingHorizontal: 12, paddingVertical: 6, borderWidth: 1, borderColor: C.line },
  capsText: { fontWeight: '800', color: C.ink },
  tabBar: { flexDirection: 'row', borderTopWidth: 1, borderTopColor: C.line, backgroundColor: C.card, paddingBottom: 18, paddingTop: 8 },
  tab: { flex: 1, alignItems: 'center' },
  tabLabel: { fontSize: 12, fontWeight: '700', color: C.inkSoft, marginTop: 2 },
});
