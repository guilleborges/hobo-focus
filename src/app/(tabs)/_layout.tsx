// Bottom tabs. Locked while focusing: no wandering off!

import { Tabs } from 'expo-router/tabs';
import React from 'react';
import { Alert, Platform, Text, ToastAndroid } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { playSfx } from '../../sound/sfx';
import { activeName } from '../../state/buddy';
import { blocksTab } from '../../state/focusLock';
import { useStore } from '../../state/store';
import { useTheme } from '../../theme';

// Emoji icons: fixed line height so the glyph can't push the label out of the bar.
const icon = (emoji: string) => () => <Text style={{ fontSize: 22, lineHeight: 26, includeFontPadding: false }}>{emoji}</Text>;

const BAR_CONTENT = 60; // icon + label + breathing room, above the system nav area

export default function TabsLayout() {
  const { state } = useStore();
  const C = useTheme();
  const focusing = state.active?.kind === 'focus';
  const insets = useSafeAreaInsets();
  const LOCKED = `Tabs are locked while you focus. ${activeName(state)} is in a meeting with the bench.`;
  // Android edge-to-edge: the bar sits behind the gesture pill / 3-button nav, so grow it by the bottom inset.
  const bottom = Math.max(insets.bottom, 6);

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: C.accent,
        tabBarInactiveTintColor: C.inkSoft,
        tabBarLabelStyle: { fontSize: 12, fontWeight: '700' },
        tabBarItemStyle: { paddingTop: 4 },
        tabBarStyle: {
          backgroundColor: C.card,
          borderTopColor: C.line,
          opacity: focusing ? 0.4 : 1,
          height: BAR_CONTENT + bottom,
          paddingBottom: bottom,
        },
        sceneStyle: { backgroundColor: C.bg },
      }}
      screenListeners={({ route }) => ({
        tabPress: (e) => {
          if (!focusing) return playSfx('button_tap');
          if (!blocksTab(route.name, focusing)) return; // the Bench is always reachable
          e.preventDefault();
          if (Platform.OS === 'android') ToastAndroid.show(LOCKED, ToastAndroid.SHORT);
          else Alert.alert(LOCKED);
        },
      })}
    >
      <Tabs.Screen name="index" options={{ title: 'Bench', tabBarIcon: icon('🪑') }} />
      <Tabs.Screen name="tasks" options={{ title: 'Tasks', tabBarIcon: icon('📝') }} />
      <Tabs.Screen name="stash" options={{ title: 'Stash', tabBarIcon: icon('🎒') }} />
      <Tabs.Screen name="spot" options={{ title: 'Spot', tabBarIcon: icon('📦') }} />
      <Tabs.Screen name="log" options={{ title: 'Log', tabBarIcon: icon('📒') }} />
    </Tabs>
  );
}
