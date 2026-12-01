// "Choose apps to block" (Phase 3b, section 5). Only reachable after the disclosure was accepted.
// Lists apps with a launcher icon (no QUERY_ALL_PACKAGES). Hobodoro, the home screen, Settings and the
// phone/dialer are never listed. Apps that were uninstalled drop off the saved list.

import { router } from 'expo-router';
import React, { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import ScreenHeader from '../components/ScreenHeader';
import { LaunchableApp, listLaunchableApps, protectedPackages } from '../blocker/native';
import { cleanBlockList, isNeverBlocked } from '../blocker/rules';
import { activeName } from '../state/buddy';
import { useStore } from '../state/store';
import { Palette, useTheme, useThemedStyles } from '../theme';

export default function BlockerAppsScreen() {
  const C = useTheme();
  const styles = useThemedStyles(makeStyles);
  const { state, dispatch } = useStore();
  const blocker = state.settings.blocker;
  const focusing = state.active?.kind === 'focus';
  const [apps, setApps] = useState<LaunchableApp[] | null>(null);
  const [query, setQuery] = useState('');
  const [protectedPkgs] = useState(() => protectedPackages());

  const save = (list: string[]) => dispatch({ type: 'SETTINGS', settings: { blocker: { ...blocker, list: cleanBlockList(list, protectedPkgs) } } });

  useEffect(() => {
    if (!blocker.disclosureAccepted) return;
    let alive = true;
    listLaunchableApps().then((list) => {
      if (!alive) return;
      const shown = list.filter((a) => !isNeverBlocked(a.packageName, protectedPkgs));
      setApps(shown);
    });
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [blocker.disclosureAccepted]);

  // Uninstalled apps drop off the saved list (only once we really have the app list, and not mid-session).
  useEffect(() => {
    if (!apps || apps.length === 0 || focusing) return;
    const installed = apps.map((a) => a.packageName);
    const kept = cleanBlockList(blocker.list, protectedPkgs, installed);
    if (kept.length !== blocker.list.length) save(kept);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [apps]);

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (apps ?? []).filter((a) => !q || a.label.toLowerCase().includes(q));
  }, [apps, query]);

  if (!blocker.disclosureAccepted) {
    return (
      <View style={styles.container}>
        <ScreenHeader title="Apps to block" />
        <Pressable style={styles.btn} onPress={() => router.replace('/blocker-setup')} accessibilityRole="button">
          <Text style={styles.btnText}>Read how it works first</Text>
        </Pressable>
      </View>
    );
  }

  const toggle = (pkg: string, on: boolean) => {
    if (focusing) return;
    save(on ? [...blocker.list, pkg] : blocker.list.filter((p) => p !== pkg));
  };

  return (
    <View style={styles.container}>
      <ScreenHeader title="Apps to block" sub={`${blocker.list.length} chosen. ${activeName(state)} turns them away during focus.`} />
      {focusing && <Text style={styles.warn}>{`${activeName(state)} is on duty. The list is locked until the session ends.`}</Text>}
      <TextInput
        style={styles.input}
        value={query}
        onChangeText={setQuery}
        placeholder="Find an app"
        placeholderTextColor={C.inkSoft}
        accessibilityLabel="Find an app"
      />
      <Text style={styles.muted}>Phone, Settings and Hobodoro can't be blocked.</Text>
      {apps === null ? (
        <ActivityIndicator color={C.accent} style={{ marginTop: 24 }} />
      ) : (
        <FlatList
          data={shown}
          keyExtractor={(a) => a.packageName}
          initialNumToRender={20}
          ListEmptyComponent={<Text style={styles.muted}>No apps match that name.</Text>}
          renderItem={({ item }) => {
            const on = blocker.list.includes(item.packageName);
            return (
              <View style={[styles.row, focusing && styles.off]}>
                <Text style={styles.label} numberOfLines={1}>
                  {item.label}
                </Text>
                <Switch
                  value={on}
                  disabled={focusing}
                  onValueChange={(v) => toggle(item.packageName, v)}
                  trackColor={{ true: C.accent, false: C.line }}
                  accessibilityLabel={`Block ${item.label}`}
                />
              </View>
            );
          }}
        />
      )}
    </View>
  );
}

const makeStyles = (C: Palette) =>
  StyleSheet.create({
    container: { flex: 1, padding: 16 },
    input: { borderWidth: 1, borderColor: C.line, borderRadius: 10, padding: 10, color: C.ink, backgroundColor: C.field, marginBottom: 8 },
    row: { flexDirection: 'row', alignItems: 'center', minHeight: 48, borderBottomWidth: 1, borderBottomColor: C.line },
    label: { flex: 1, color: C.ink, fontWeight: '700' },
    muted: { color: C.inkSoft, marginTop: 12 },
    warn: { color: C.danger, marginBottom: 8 },
    off: { opacity: 0.45 },
    btn: { marginTop: 16, paddingVertical: 14, borderRadius: 14, backgroundColor: C.accent, alignItems: 'center' },
    btnText: { color: C.onAccent, fontWeight: '800', fontSize: 16 },
  });
