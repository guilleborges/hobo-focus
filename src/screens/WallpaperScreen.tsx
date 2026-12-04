// "Commission a portrait": export the park scene as a phone wallpaper (Free with a small watermark, Pro without).
// Spec: docs/specs/phase-3a.md section 1. The on-screen preview IS the capture target
// (off-screen views on Android sometimes don't draw). ui-designer polishes the composition.

import { router } from 'expo-router';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Image, Linking, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { TimeOfDay, timeOfDay } from '../art/SceneArt';
import { Circle, Defs, G, LinearGradient, Path, Rect, Stop, Svg } from 'react-native-svg';
import HoboScene from '../components/HoboScene';
import { activeBuddy, activeName } from '../state/buddy';
import { onDuty, shownBackground } from '../state/looks';
import { isPro, visibleProps } from '../state/pro';
import { useStore } from '../state/store';
import { hasFounderTitle } from '../state/founder';
import { WALLPAPER, captureWallpaper, cleanSharedLeftover, deleteTemp, keepSharedCapture, saveToGallery, shareImage } from '../state/wallpaper';
import { Palette, shadow, useTheme, useThemedStyles } from '../theme';
import { ProBadge } from '../art/ui/Icons';
import { hatFor } from '../state/investor';

const TIMES: { id: TimeOfDay; label: string }[] = [
  { id: 'day', label: 'Day' },
  { id: 'sunset', label: 'Sunset' },
  { id: 'night', label: 'Night' },
];
const SKY_SHARE = 0.45; // top 45% = sky, bottom 55% = the scene

/**
 * Sky filler above the scene, so the lock-screen clock sits on empty space. Flat hand-drawn bands,
 * deeper at the top; the last band is the park sky's own top color, so the join is invisible.
 * Little extras stay in the lower half of the filler (the clock lives in the top half).
 */
const SKY_BANDS: Record<TimeOfDay, string[]> = {
  day: ['#9FCDE3', '#A9D3E7', '#B4DAEB', '#BFE0EE'],
  sunset: ['#B97A8C', '#CC8789', '#DB9487', '#E89F86'],
  night: ['#141830', '#1A1F3A', '#202642', '#262C4A'],
};
const SKY_W = 1080;
const SKY_H = Math.round(2340 * SKY_SHARE);
/** A gently wavy band edge (like the park art), from y down to the bottom. */
const band = (y: number, amp: number, phase: number) => {
  const pts = [-20, 250, 520, 790, 1100];
  let d = `M${pts[0]},${y}`;
  for (let i = 1; i < pts.length; i++) {
    const mid = (pts[i - 1] + pts[i]) / 2;
    d += ` Q${mid},${y + (i % 2 ? amp : -amp) * (phase ? -1 : 1)} ${pts[i]},${y}`;
  }
  return `${d} L1100,${SKY_H + 10} L-20,${SKY_H + 10} Z`;
};
// The park's cloud shape (scripts/art/gen_scene.py), reused so the filler matches the scene.
const CLOUD = 'M150,175.2 Q146.6,156.6 166,145.8 Q173.2,120 206,118.1 Q225.7,95.9 254,108 Q284.2,98.5 302,123.1 Q332.3,125.8 338,148.3 Q354.1,158.5 350,175.2 C310,185.3 190,185.3 150,175.2 Z';
// Fixed star field (same picture every time), in sky units.
const STARS = [
  [90, 140, 3], [260, 80, 2], [410, 210, 2.5], [620, 120, 2], [820, 60, 3], [980, 190, 2],
  [160, 420, 2], [340, 520, 3], [560, 380, 2], [760, 470, 2.5], [930, 380, 2], [70, 650, 2.5],
  [450, 700, 2], [700, 640, 3], [1010, 600, 2], [250, 860, 2], [600, 900, 2], [880, 820, 2.5],
];

function WallpaperSky({ time }: { time: TimeOfDay }) {
  const c = SKY_BANDS[time];
  return (
    <Svg width="100%" height="100%" viewBox={`0 0 ${SKY_W} ${SKY_H}`} preserveAspectRatio="xMidYMax slice">
      <Rect x={0} y={0} width={SKY_W} height={SKY_H} fill={c[0]} />
      <Path d={band(SKY_H * 0.38, 14, 0)} fill={c[1]} />
      <Path d={band(SKY_H * 0.62, 12, 1)} fill={c[2]} />
      <Path d={band(SKY_H * 0.82, 10, 0)} fill={c[3]} />
      {time === 'night' &&
        STARS.map(([x, y, r], i) => <Circle key={i} cx={x} cy={y} r={r * 1.6} fill="#FFF4C4" opacity={i % 3 ? 0.55 : 0.85} />)}
      {time === 'day' && (
        <>
          <G transform="translate(560 520) scale(1.25)">
            <Path d={CLOUD} fill="#F7FBFC" stroke="#9DBFCD" strokeWidth={2.6} />
          </G>
          <G transform="translate(-90 760) scale(0.95)">
            <Path d={CLOUD} fill="#F7FBFC" stroke="#9DBFCD" strokeWidth={2.6} />
          </G>
        </>
      )}
      {time === 'sunset' && (
        <>
          <Path d="M560,640 C680,624 860,624 1000,640" stroke="#F6C98E" strokeWidth={10} strokeLinecap="round" fill="none" opacity={0.7} />
          <Path d="M90,780 C200,766 330,766 430,780" stroke="#F6C98E" strokeWidth={8} strokeLinecap="round" fill="none" opacity={0.6} />
        </>
      )}
    </Svg>
  );
}

/** Custom photo: the same photo, blurred and darkened (more at the top, for a white clock). */
function PhotoSky({ uri }: { uri: string }) {
  return (
    <>
      <Image source={{ uri }} style={StyleSheet.absoluteFill} resizeMode="cover" blurRadius={25} />
      <Svg style={StyleSheet.absoluteFill} width="100%" height="100%" preserveAspectRatio="none">
        <Defs>
          <LinearGradient id="wpPhotoSky" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#0B0F1C" stopOpacity={0.55} />
            <Stop offset="1" stopColor="#0B0F1C" stopOpacity={0.2} />
          </LinearGradient>
        </Defs>
        <Rect x="0" y="0" width="100%" height="100%" fill="url(#wpPhotoSky)" />
      </Svg>
    </>
  );
}

const BRUSH_DROPPED = 'The portrait painter dropped his brush. Try again.';

export default function WallpaperScreen() {
  const C = useTheme();
  const styles = useThemedStyles(makeStyles);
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
  const { placedProps, entitlements, founder } = state;
  const placed = useMemo(() => visibleProps({ placedProps, entitlements, founder }), [placedProps, entitlements, founder]);

  // The preview keeps the 1080:2340 shape, scaled to fit the screen.
  const maxH = Math.max(320, winH - 300);
  const prevW = Math.min(winW - 32, (maxH * WALLPAPER.width) / WALLPAPER.height);
  const prevH = (prevW * WALLPAPER.height) / WALLPAPER.width;
  const skyH = prevH * SKY_SHARE;

  // A capture shared last time may still be in the cache: clean it now
  useEffect(() => cleanSharedLeftover(), []);

  /**
   * Runs one capture job (save or share). Ignores taps while busy. The temp file is deleted at the end,
   * except a shared one (the other app may still be reading it): that one is deleted later.
   */
  const run = async (job: (uri: string) => Promise<void>, keepAfter = false) => {
    if (busyRef.current || focusing) return;
    busyRef.current = true;
    setBusy(true);
    cleanSharedLeftover(); // the last shared capture is surely done by now
    let uri: string | null = null;
    try {
      uri = await captureWallpaper(previewRef);
      if (!uri) return Alert.alert('Oops', BRUSH_DROPPED);
      await job(uri);
    } catch {
      Alert.alert('Oops', BRUSH_DROPPED);
    } finally {
      if (keepAfter && uri) keepSharedCapture(uri);
      else deleteTemp(uri);
      busyRef.current = false;
      setBusy(false);
    }
  };

  const share = () =>
    run(async (uri) => {
      if (!(await shareImage(uri, 'Share the portrait'))) Alert.alert('Oops', BRUSH_DROPPED);
    }, true);

  const save = () =>
    run(async (uri) => {
      const result = await saveToGallery(uri);
      if (result === 'saved') {
        Alert.alert(
          'Framed and hung in your gallery.',
          "To use it: open Photos or Gallery, tap the portrait, then ⋮ > 'Set as wallpaper' (in Google Photos: 'Use as').",
        );
      } else if (result === 'denied') {
        Alert.alert('No gallery access', 'Without permission the portrait can\'t go in your gallery. You can still share it.', [
          { text: 'Not now', style: 'cancel' },
          { text: 'Share instead', onPress: () => setTimeout(share, 0) },
        ]);
      } else if (result === 'blocked') {
        Alert.alert('No gallery access', 'To save portraits, allow photos for Hobodoro in your phone settings. Or share it instead.', [
          { text: 'Not now', style: 'cancel' },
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
      {!pro && <Text style={styles.hint}>Free portraits come signed by the artist. <ProBadge size={14} /> Pro portraits come unsigned.</Text>}

      <View style={styles.chips}>
        {TIMES.map((t) => (
          <Pressable
            key={t.id}
            style={[styles.chip, time === t.id && styles.chipOn]}
            onPress={() => setTime(t.id)}
            accessibilityRole="button"
            accessibilityState={{ selected: time === t.id }}
          >
            <Text style={[styles.chipText, time === t.id && { color: C.onAccent }]}>{t.label}</Text>
          </Pressable>
        ))}
      </View>

      {/* The composition. This exact view is captured (scaled up to 1080 x 2340). */}
      <View ref={previewRef} collapsable={false} style={[styles.preview, { width: prevW, height: prevH, backgroundColor: SKY_BANDS[time][3] }]}>
        <View style={{ height: Math.ceil(skyH) + 1, marginBottom: -1, backgroundColor: SKY_BANDS[time][3], overflow: 'hidden' }}>
          {photo ? <PhotoSky uri={photo} /> : <WallpaperSky time={time} />}
        </View>
        <HoboScene
        founderPlaque={hasFounderTitle(state.founder)}
          sleeping={false}
          pose="sit"
          still
          rounded={false}
          time={time}
          height={prevH - Math.ceil(skyH)}
          equipped={state.equipped}
          look={buddy.look}
          buddyId={buddy.id}
          hat={hatFor(state, buddy.id)}
          placedProps={placed}
          backgroundUri={photo}
        />
        {!pro && (
          <Text style={[styles.watermark, { fontSize: Math.max(8, prevH * 0.03), right: prevW * 0.045, bottom: prevH * 0.018 }]}>Hobodoro</Text>
        )}
      </View>

      {focusing && <Text style={styles.hint}>{onDuty(activeName(state))}</Text>}

      <View style={styles.buttons}>
        <Pressable style={[styles.btn, styles.btnMain, disabled && styles.off]} disabled={disabled} onPress={save} accessibilityRole="button">
          <Text style={[styles.btnText, { color: C.onAccent }]}>{busy ? 'Painting...' : 'Save to gallery'}</Text>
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

const makeStyles = (C: Palette) => StyleSheet.create({
  container: { padding: 16, paddingBottom: 40, alignItems: 'center' },
  headRow: { flexDirection: 'row', alignSelf: 'stretch', marginBottom: 4 },
  back: { fontSize: 16, fontWeight: '800', color: C.accentDark },
  title: { fontSize: 24, fontWeight: '800', color: C.ink, marginBottom: 10, alignSelf: 'flex-start' },
  chips: { flexDirection: 'row', gap: 8, marginBottom: 12 },
  chip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 16, borderWidth: 1, borderColor: C.line },
  chipOn: { backgroundColor: C.ink, borderColor: C.ink },
  chipText: { fontWeight: '700', color: C.ink, fontSize: 13 },
  preview: { overflow: 'hidden', backgroundColor: '#BFE0EE', ...shadow }, // no border: this view is the picture
  watermark: { position: 'absolute', color: 'rgba(255,255,255,0.7)', fontWeight: '900', letterSpacing: 0.4, textShadowColor: 'rgba(40,28,18,0.45)', textShadowRadius: 3, textShadowOffset: { width: 0, height: 1 } },
  hint: { color: C.inkSoft, marginTop: 10 },
  buttons: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 14, justifyContent: 'center' },
  btn: { paddingHorizontal: 16, paddingVertical: 12, borderRadius: 14, backgroundColor: C.card, borderWidth: 1, borderColor: C.line },
  btnMain: { backgroundColor: C.accent, borderColor: C.accent },
  btnText: { fontWeight: '800', color: C.ink },
  off: { opacity: 0.45 },
});
