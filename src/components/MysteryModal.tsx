// Opening a mystery box: the box shakes, then pops open to show what was inside.
// The result is already decided (and saved) before this pop-up appears.

import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { DecorArt, MysteryArt } from '../art/SceneArt';
import { RARITY_COLORS, findGift } from '../data/catalog';
import { MysteryBox, MysteryResult } from '../data/mystery';
import { activePronouns } from '../state/buddy';
import { findAnyDecor } from '../state/decor';
import { useStore } from '../state/store';
import { Palette, useTheme, useThemedStyles } from '../theme';
import { CapIcon } from '../art/ui/Icons';

interface Props {
  box: MysteryBox;
  result: MysteryResult;
  onClose: () => void;
}

const SHAKE_MS = 90;
const ART_SIZE = 120;

export default function MysteryModal({ box, result, onClose }: Props) {
  const C = useTheme();
  const styles = useThemedStyles(makeStyles);
  const { state } = useStore();
  const shake = useRef(new Animated.Value(0)).current;
  const pop = useRef(new Animated.Value(0)).current;
  const [open, setOpen] = useState(false);

  useEffect(() => {
    // Shake left-right a few times, then reveal
    const wiggle = [1, -1, 1, -1, 1, -1, 0].map((v) =>
      Animated.timing(shake, { toValue: v, duration: SHAKE_MS, easing: Easing.linear, useNativeDriver: true }),
    );
    Animated.sequence([Animated.delay(200), ...wiggle]).start(() => {
      setOpen(true);
      Animated.spring(pop, { toValue: 1, friction: 5, useNativeDriver: true }).start();
    });
  }, [shake, pop]);

  const rotate = shake.interpolate({ inputRange: [-1, 1], outputRange: ['-12deg', '12deg'] });

  let emoji = '❔';
  let decorId: string | null = null; // decor prizes show their drawing; gifts stay emoji, refunds show the cap
  let title = '';
  let line = '';
  let color: string = C.ink;
  if (result.kind === 'gift') {
    const g = findGift(result.giftId);
    emoji = g?.emoji ?? '❔';
    title = g?.name ?? 'Something';
    color = g ? RARITY_COLORS[g.rarity] : C.ink;
    line = `${g ? g.rarity.toUpperCase() + ' · ' : ''}Sent to the Stash.`;
  } else if (result.kind === 'decor') {
    const d = findAnyDecor(result.decorId);
    emoji = d?.emoji ?? '❔';
    decorId = result.decorId;
    title = d?.name ?? 'Some decor';
    line = 'New decor! Already on display at the Spot.';
  } else {
    const d = findAnyDecor(result.decorId);
    title = `+${result.caps} bottle caps`;
    line = `You already own ${d?.name ?? 'that'}, so ${activePronouns(state).he} sold the spare one. Shrewd.`;
  }

  return (
    <Modal transparent animationType="fade" visible onRequestClose={() => {
      if (open) onClose();
    }}>
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <Text style={styles.header}>{box.name}</Text>
          {!open ? (
            <Animated.View style={[styles.artBox, { transform: [{ rotate }] }]}>
              <MysteryArt id={box.id} size={ART_SIZE} />
            </Animated.View>
          ) : (
            <Animated.View style={{ alignItems: 'center', transform: [{ scale: pop.interpolate({ inputRange: [0, 1], outputRange: [0.3, 1] }) }] }}>
              {decorId ? (
                <View style={styles.artBox}>
                  <DecorArt id={decorId} size={ART_SIZE} />
                </View>
              ) : result.kind === 'refund' ? (
                <View style={styles.artBox}>
                  <CapIcon size={Math.round(ART_SIZE * 0.7)} style={{ transform: [] }} />
                </View>
              ) : (
                <Text style={styles.big}>{emoji}</Text>
              )}
              <Text style={[styles.title, { color }]}>{title}</Text>
              <Text style={styles.line}>{line}</Text>
            </Animated.View>
          )}
          <Pressable style={[styles.btn, !open && { opacity: 0.4 }]} disabled={!open} onPress={onClose}>
            <Text style={styles.btnText}>{open ? 'Splendid' : 'Opening...'}</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const makeStyles = (C: Palette) => StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(30,22,15,0.55)', alignItems: 'center', justifyContent: 'center', padding: 24 },
  card: { width: '100%', backgroundColor: C.card, borderRadius: 24, padding: 22, alignItems: 'center' },
  header: { fontSize: 20, fontWeight: '800', color: C.ink },
  artBox: { marginVertical: 10, alignItems: 'center', justifyContent: 'center' },
  big: { fontSize: 84, marginVertical: 14, textAlign: 'center' },
  title: { fontSize: 20, fontWeight: '800', textAlign: 'center' },
  line: { color: C.inkSoft, textAlign: 'center', marginTop: 6 },
  btn: { marginTop: 20, width: '100%', backgroundColor: C.accent, padding: 14, borderRadius: 16, alignItems: 'center' },
  btnText: { color: C.onAccent, fontWeight: '800', fontSize: 16 },
});
