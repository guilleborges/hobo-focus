// "Commission a portrait": export the park scene as a phone wallpaper (Free with a small watermark, Pro without).
// Spec: docs/specs/phase-3a.md section 1. The on-screen preview IS the capture target
// (off-screen views on Android sometimes don't draw). ui-designer polishes the composition.

import { router } from 'expo-router';
import React, { useMemo, useRef, useState } from 'react';
import { Alert, Image, Linking, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { TimeOfDay, timeOfDay } from '../art/SceneArt';
import HoboScene from '../components/HoboScene';
import { activeBuddy, activeName } from '../state/buddy';
import { onDuty, shownBackground } from '../state/looks';
import { isPro, visibleProps } from '../state/pro';
import { useStore } from '../state/store';
import { WALLPAPER, captureWallpaper, deleteTemp, saveToGallery, shareImage } from '../state/wallpaper';
import { C, shadow } from '../theme';

const TIMES: { id: TimeOfDay; label: string }[] = [
  { id: 'day', label: 'Day' },
  { id: 'sunset', label: 'Sunset' },
  { id: 'night', label: 'Night' },
];
/** Sky filler above the scene (the top color of each park sky), so the lock-screen clock sits on empty space. */
const SKY: Record<TimeOfDay, string> = { day: '#BFE0EE', sunset: '#E89F86', night: '#262C4A' };
const SKY_SHARE = 0.45; // top 45% = sky, bottom 55% = the scene

const BRUSH_DROPPED = 'The portrait painter dropped his brush. Try again.';

export default function WallpaperScreen() {
  const { state } = useStore();
  const { width: winW, height: winH } = useWindowDimensions();
  const [time, setTime] = useState<TimeOfDay>(() => timeOfDay(new Date().getHours()));
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false); // a second tap while working is ignored (state updates are async)
  const previewRef = useRef<React.ComponentRef<typeof View>>(null);

  const focusing = state.active?.kind === 'focus';
  const buddy = activeBuddy(state);
  const pro = isPro(state);
  const photo = shownBackground(state);
  const { placedProps, entitlements } = state;
  const placed = useMemo(() => visibleProps({ placedProps, entitlements }), [placedProps, entitlements]);

  // The preview keeps the 1080:2340 shape, scaled to fit the screen.
  const maxH = Math.max(320, winH - 300);
  const prevW = Math.min(winW - 32, (maxH * WALLPAPER.width) / WALLPAPER.height);
  const prevH = (prevW * WALLPAPER.height) / WALLPAPER.width;
  const skyH = prevH * SKY_SHARE;
  const sceneH = prevH - skyH;

  /** Runs one capture job (save or share). Ignores taps while busy; always cleans up the temp file. */
  const run = async (job: (uri: string) => Promise<void>) => {
    if (busyRef.current || focusing) return;
    busyRef.current = true;
    setBusy(true);
    let uri: string | null = null;
    try {
      uri = await captureWallpaper(previewRef);
      if (!uri) return Alert.alert('Oops', BRUSH_DROPPED);
      await job(uri);
    } catch {
      Alert.alert('Oops', BRUSH_DROPPED);
    } finally {
      deleteTemp(uri);
      busyRef.current = false;
      setBusy(false);
    }
  };

  const share = () =>
    run(async (uri) => {
      if (!(await shareImage(uri, 'Share the portrait'))) Alert.alert('Oops', BRUSH_DROPPED);
    });

  const save = () =>
    run(async (uri) => {
      const result = await saveToGallery(uri);
      if (result === 'saved') {
        Alert.alert('Framed and hung in your gallery.', "To set it: open Gallery, tap the picture, then 'Set as wallpaper'.");
      } else if (result === 'denied') {
        Alert.alert('No gallery access', 'Without permission the portrait can\'t go in your gallery. You can still share it.', [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Share instead', onPress: () => setTimeout(share, 0) },
        ]);
      } else if (result === 'blocked') {
        Alert.alert('No gallery access', 'To save portraits, allow photos for Hobodoro in your phone settings. Or share it instead.', [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Open settings', onPress: () => Linking.openSettings().catch(() => {}) },
          { text: 'Share instead', onPress: () => setTimeout(share, 0) },
        ]);
      } else {
        Alert.alert('Oops', BRUSH_DROPPED);
      }
    });

  const disabled = busy || focusing;
  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.headRow}>
        <Pressable hitSlop={12} onPress={() => router.back()} accessibilityLabel="Back">
          <Text style={styles.back}>‹ Back</Text>
        </Pressable>
      </View>
      <Text style={styles.title}>Commission a portrait</Text>

      <View style={styles.chips}>
        {TIMES.map((t) => (
          <Pressable
            key={t.id}
            style={[styles.chip, time === t.id && styles.chipOn]}
            onPress={() => setTime(t.id)}
            accessibilityRole="button"
            accessibilityState={{ selected: time === t.id }}
          >
            <Text style={[styles.chipText, time === t.id && { color: '#fff' }]}>{t.label}</Text>
          </Pressable>
        ))}
      </View>

      {/* The composition. This exact view is captured (scaled up to 1080 x 2340). */}
      <View ref={previewRef} collapsable={false} style={[styles.preview, { width: prevW, height: prevH }]}>
        <View style={{ height: skyH, backgroundColor: SKY[time], overflow: 'hidden' }}>
          {photo && (
            <>
              <Image source={{ uri: photo }} style={StyleSheet.absoluteFill} resizeMode="cover" blurRadius={25} />
              <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.35)' }]} />
            </>
          )}
        </View>
        <HoboScene
          sleeping={false}
          pose="sit"
          still
          rounded={false}
          time={time}
          height={sceneH}
          equipped={state.equipped}
          look={buddy.look}
          buddyId={buddy.id}
          placedProps={placed}
          backgroundUri={photo}
        />
        {!pro && <Text style={[styles.watermark, { fontSize: Math.max(8, prevH * 0.025) }]}>Hobodoro</Text>}
      </View>

      {focusing && <Text style={styles.hint}>{onDuty(activeName(state))}</Text>}

      <View style={styles.buttons}>
        <Pressable style={[styles.btn, styles.btnMain, disabled && styles.off]} disabled={disabled} onPress={save} accessibilityRole="button">
          <Text style={[styles.btnText, { color: '#fff' }]}>{busy ? 'Painting...' : 'Save to gallery'}</Text>
        </Pressable>
        <Pressable style={[styles.btn, disabled && styles.off]} disabled={disabled} onPress={share} accessibilityRole="button">
          <Text style={styles.btnText}>Share</Text>
        </Pressable>
        <Pressable style={styles.btn} onPress={() => router.back()} accessibilityRole="button">
          <Text style={styles.btnText}>Close</Text>
        </Pressable>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, paddingBottom: 40, alignItems: 'center' },
  headRow: { flexDirection: 'row', alignSelf: 'stretch', marginBottom: 4 },
  back: { fontSize: 16, fontWeight: '800', color: C.accentDark },
  title: { fontSize: 24, fontWeight: '800', color: C.ink, marginBottom: 10, alignSelf: 'flex-start' },
  chips: { flexDirection: 'row', gap: 8, marginBottom: 12 },
  chip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 16, borderWidth: 1, borderColor: C.line },
  chipOn: { backgroundColor: C.ink, borderColor: C.ink },
  chipText: { fontWeight: '700', color: C.ink, fontSize: 13 },
  preview: { overflow: 'hidden', backgroundColor: '#BFE0EE', ...shadow },
  watermark: { position: 'absolute', right: 8, bottom: 6, color: 'rgba(255,255,255,0.8)', fontWeight: '800', textShadowColor: 'rgba(0,0,0,0.35)', textShadowRadius: 2 },
  hint: { color: C.inkSoft, marginTop: 10 },
  buttons: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 14, justifyContent: 'center' },
  btn: { paddingHorizontal: 16, paddingVertical: 12, borderRadius: 14, backgroundColor: C.card, borderWidth: 1, borderColor: C.line },
  btnMain: { backgroundColor: C.accent, borderColor: C.accent },
  btnText: { fontWeight: '800', color: C.ink },
  off: { opacity: 0.45 },
});
