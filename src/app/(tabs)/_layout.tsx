// Bottom tabs. Locked while focusing: no wandering off!

import { Tabs } from 'expo-router/tabs';
import React from 'react';
import { Alert, Platform, Text, ToastAndroid } from 'react-native';
import { playSfx } from '../../sound/sfx';
import { activeName } from '../../state/buddy';
import { useStore } from '../../state/store';
import { C } from '../../theme';


const icon = (emoji: string) => () => <Text style={{ fontSize: 22 }}>{emoji}</Text>;

export default function TabsLayout() {
  const { state } = useStore();
  const focusing = state.active?.kind === 'focus';
  const LOCKED = `${activeName(state)} is in a meeting. With the bench.`;

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: C.accent,
        tabBarInactiveTintColor: C.inkSoft,
        tabBarLabelStyle: { fontSize: 12, fontWeight: '700' },
        tabBarStyle: { backgroundColor: C.card, borderTopColor: C.line, opacity: focusing ? 0.4 : 1 },
        sceneStyle: { backgroundColor: C.bg },
      }}
      screenListeners={{
        tabPress: (e) => {
          if (!focusing) return playSfx('button_tap');
          e.preventDefault();
          if (Platform.OS === 'android') ToastAndroid.show(LOCKED, ToastAndroid.SHORT);
          else Alert.alert(LOCKED);
        },
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Bench', tabBarIcon: icon('🪑') }} />
      <Tabs.Screen name="tasks" options={{ title: 'Tasks', tabBarIcon: icon('📝') }} />
      <Tabs.Screen name="stash" options={{ title: 'Stash', tabBarIcon: icon('🎒') }} />
      <Tabs.Screen name="spot" options={{ title: 'Spot', tabBarIcon: icon('📦') }} />
      <Tabs.Screen name="log" options={{ title: 'Log', tabBarIcon: icon('📒') }} />
    </Tabs>
  );
}
