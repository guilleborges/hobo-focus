// "‹ Back" link + big title, for screens that open above the tabs.

import { router } from 'expo-router';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Palette, useTheme, useThemedStyles } from '../theme';

export default function ScreenHeader({ title, sub }: { title: string; sub?: string }) {
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={styles.wrap}>
      <Pressable hitSlop={12} onPress={() => (router.canGoBack() ? router.back() : router.navigate('/'))} accessibilityLabel="Back">
        <Text style={styles.back}>‹ Back</Text>
      </Pressable>
      <Text style={styles.title}>{title}</Text>
      {!!sub && <Text style={styles.sub}>{sub}</Text>}
    </View>
  );
}

const makeStyles = (C: Palette) => StyleSheet.create({
  wrap: { marginBottom: 12 },
  back: { fontSize: 16, fontWeight: '800', color: C.accentDark, marginBottom: 4 },
  title: { fontSize: 28, fontWeight: '800', color: C.ink },
  sub: { color: C.inkSoft, marginTop: 2 },
});
