// Tasks tab: placeholder until the to-do list is built (Phase 2, chunk B).

import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { C } from '../theme';

export default function TasksScreen() {
  return (
    <View style={styles.container}>
      <Text style={{ fontSize: 48 }}>📝</Text>
      <Text style={styles.title}>Tasks</Text>
      <Text style={styles.sub}>Coming soon. Sir Reginald is still drafting the business plan.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32 },
  title: { fontSize: 28, fontWeight: '800', color: C.ink, marginTop: 8 },
  sub: { color: C.inkSoft, textAlign: 'center', marginTop: 6 },
});
