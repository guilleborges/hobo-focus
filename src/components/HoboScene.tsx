// The park scene with the hobo. Drawn with simple shapes as placeholder art.
// Later you can replace this with real illustrations (PNG images).

import React, { useEffect, useRef } from 'react';
import { Animated, Easing, Pressable, StyleSheet, Text, View } from 'react-native';
import { BuddyLook, DEFAULT_BUDDY_ID, findBuddy } from '../data/buddies';
import { Slot } from '../data/catalog';
import { findAnyDecor } from '../state/decor';

// Sir Reginald's look, used when no buddy is passed in.
const DEFAULT_LOOK = findBuddy(DEFAULT_BUDDY_ID)!.look;

interface Props {
  sleeping: boolean;
  equipped: Partial<Record<Slot, string>>;
  speech?: string;
  onPressHobo?: () => void;
  height?: number;
  look?: BuddyLook; // the active buddy's hat, colors and beard
}

function skyColors(hour: number) {
  if (hour >= 6 && hour < 17) return { sky: '#BFE0EE', far: '#9DB8C4' };
  if (hour >= 17 && hour < 20) return { sky: '#F2B880', far: '#B98A6E' };
  return { sky: '#2E3557', far: '#1F2440' };
}

/** The hat (or hair) on top of the head, drawn from the buddy's look. */
function Hat({ look }: { look: BuddyLook }) {
  const color = look.hatColor;
  switch (look.hatStyle) {
    case 'beanie':
      return (
        <View style={[styles.beanie, { backgroundColor: color }]}>
          <View style={styles.pompom} />
        </View>
      );
    case 'tophat':
      return (
        <View style={styles.hatWrap}>
          <View style={[styles.topCrown, { backgroundColor: color }]}>
            <View style={styles.topBand} />
          </View>
          <View style={[styles.topBrim, { backgroundColor: color }]} />
        </View>
      );
    case 'cap':
      return (
        <View style={styles.hatWrap}>
          <View style={[styles.capDome, { backgroundColor: color }]} />
          <View style={[styles.capVisor, { backgroundColor: color }]} />
        </View>
      );
    case 'none':
    default: {
      // No hat: a fluffy hair puff (same color as the beard, or brown)
      const hair = look.beardColor !== 'transparent' ? look.beardColor : '#5A4632';
      return <View style={[styles.hair, { backgroundColor: hair }]} />;
    }
  }
}

export default function HoboScene({ sleeping, equipped, speech, onPressHobo, height = 300, look = DEFAULT_LOOK }: Props) {
  const breathe = useRef(new Animated.Value(0)).current;
  const zzz = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(breathe, { toValue: 1, duration: sleeping ? 1800 : 1200, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(breathe, { toValue: 0, duration: sleeping ? 1800 : 1200, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [sleeping, breathe]);

  useEffect(() => {
    if (!sleeping) return;
    zzz.setValue(0);
    const loop = Animated.loop(Animated.timing(zzz, { toValue: 1, duration: 2400, useNativeDriver: true }));
    loop.start();
    return () => loop.stop();
  }, [sleeping, zzz]);

  const { sky, far } = skyColors(new Date().getHours());
  const night = sky === '#2E3557';
  const emoji = (slot: Slot) => (equipped[slot] ? findAnyDecor(equipped[slot]!)?.emoji : undefined);
  const hasBeard = look.beardColor !== 'transparent';
  const seat = equipped.seat ?? 'bench';

  const bodyScale = breathe.interpolate({ inputRange: [0, 1], outputRange: [1, 1.04] });

  return (
    <View style={[styles.scene, { height, backgroundColor: sky }]}>
      {/* Stars or sun */}
      {night ? (
        <Text style={[styles.sun, { fontSize: 28 }]}>🌙</Text>
      ) : (
        <View style={styles.sunCircle} />
      )}

      {/* City skyline */}
      <View style={styles.skyline}>
        {[60, 95, 70, 120, 80, 105, 65].map((h, i) => (
          <View key={i} style={{ width: 46, height: h, backgroundColor: far, marginHorizontal: 2, borderTopLeftRadius: 3, borderTopRightRadius: 3 }} />
        ))}
      </View>

      {/* Ground */}
      <View style={[styles.ground, { backgroundColor: night ? '#4E5A3E' : '#8BAA6A' }]} />
      <View style={[styles.path, { backgroundColor: night ? '#6E665A' : '#CDBB98' }]} />

      {/* Shelter (behind) */}
      {emoji('shelter') && <Text style={styles.shelter}>{emoji('shelter')}</Text>}
      {/* Light */}
      {emoji('light') && <Text style={styles.light}>{emoji('light')}</Text>}
      {/* Extra */}
      {emoji('extra') && <Text style={styles.extra}>{emoji('extra')}</Text>}
      {/* Floor */}
      {emoji('floor') && <Text style={styles.floor}>{emoji('floor')}</Text>}

      {/* Seat */}
      {seat === 'bench' ? (
        <View style={styles.bench}>
          <View style={styles.benchBack} />
          <View style={styles.benchSeat} />
          <View style={styles.benchLegs}>
            <View style={styles.leg} />
            <View style={styles.leg} />
          </View>
        </View>
      ) : (
        <Text style={styles.seatEmoji}>{emoji('seat')}</Text>
      )}

      {/* The hobo */}
      <Pressable onPress={onPressHobo} style={styles.hoboWrap} hitSlop={20}>
        <Animated.View style={{ alignItems: 'center', transform: [{ scaleY: bodyScale }] }}>
          {/* Hat (beanie, top hat, cap, or just hair) */}
          <Hat look={look} />
          {/* Head */}
          <View style={[styles.head, { backgroundColor: look.skinTone }]}>
            <View style={styles.eyes}>
              {sleeping ? (
                <>
                  <View style={styles.eyeClosed} />
                  <View style={styles.eyeClosed} />
                </>
              ) : (
                <>
                  <View style={styles.eyeOpen} />
                  <View style={styles.eyeOpen} />
                </>
              )}
            </View>
            <View style={styles.nose} />
            {hasBeard && <View style={[styles.beard, { backgroundColor: look.beardColor }]} />}
          </View>
          {/* Coat */}
          <View style={[styles.coat, { backgroundColor: look.coatColor }]}>
            <View style={styles.patch} />
            <View style={styles.button} />
            <View style={[styles.button, { top: 26 }]} />
          </View>
          {/* Legs + boots */}
          <View style={styles.legs}>
            <View style={styles.boot}>
              <View style={[styles.toe, { backgroundColor: look.skinTone }]} />
            </View>
            <View style={styles.boot} />
          </View>
        </Animated.View>
      </Pressable>

      {/* Zzz */}
      {sleeping && (
        <Animated.Text
          style={[
            styles.zzz,
            {
              opacity: zzz.interpolate({ inputRange: [0, 0.2, 0.8, 1], outputRange: [0, 1, 1, 0] }),
              transform: [
                { translateY: zzz.interpolate({ inputRange: [0, 1], outputRange: [0, -40] }) },
                { translateX: zzz.interpolate({ inputRange: [0, 1], outputRange: [0, 16] }) },
              ],
            },
          ]}
        >
          Z z z
        </Animated.Text>
      )}

      {/* Speech bubble */}
      {!!speech && (
        <View style={styles.bubble}>
          <Text style={styles.bubbleText}>{speech}</Text>
          <View style={styles.bubbleTail} />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  scene: { width: '100%', borderRadius: 24, overflow: 'hidden' },
  sun: { position: 'absolute', top: 18, right: 24 },
  sunCircle: { position: 'absolute', top: 20, right: 28, width: 40, height: 40, borderRadius: 20, backgroundColor: '#FFE38A' },
  skyline: { position: 'absolute', bottom: 80, left: -10, right: -10, flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'center' },
  ground: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 84 },
  path: { position: 'absolute', left: 0, right: 0, bottom: 20, height: 22, opacity: 0.8 },
  shelter: { position: 'absolute', bottom: 60, left: 14, fontSize: 84 },
  light: { position: 'absolute', bottom: 34, right: 26, fontSize: 40 },
  extra: { position: 'absolute', bottom: 92, right: 58, fontSize: 36 },
  floor: { position: 'absolute', bottom: 8, alignSelf: 'center', fontSize: 40, opacity: 0.9 },
  seatEmoji: { position: 'absolute', bottom: 22, alignSelf: 'center', fontSize: 96 },

  bench: { position: 'absolute', bottom: 26, alignSelf: 'center', width: 170, alignItems: 'center' },
  benchBack: { width: 170, height: 14, backgroundColor: '#8A5A36', borderRadius: 4, marginBottom: 26 },
  benchSeat: { width: 180, height: 12, backgroundColor: '#9C6840', borderRadius: 4 },
  benchLegs: { width: 150, flexDirection: 'row', justifyContent: 'space-between' },
  leg: { width: 8, height: 24, backgroundColor: '#3D3530' },

  hoboWrap: { position: 'absolute', bottom: 52, alignSelf: 'center', alignItems: 'center' },
  beanie: { width: 46, height: 22, borderTopLeftRadius: 23, borderTopRightRadius: 23, marginBottom: -4, zIndex: 2, alignItems: 'center' },
  hatWrap: { alignItems: 'center', marginBottom: -4, zIndex: 2 },
  topCrown: { width: 34, height: 30, borderTopLeftRadius: 4, borderTopRightRadius: 4, justifyContent: 'flex-end' },
  topBand: { height: 5, backgroundColor: 'rgba(255,255,255,0.35)', marginBottom: 3 },
  topBrim: { width: 58, height: 6, borderRadius: 3 },
  capDome: { width: 48, height: 20, borderTopLeftRadius: 24, borderTopRightRadius: 24 },
  capVisor: { width: 26, height: 6, borderRadius: 3, alignSelf: 'flex-end', marginRight: -12, marginTop: -3 },
  hair: { width: 58, height: 26, borderRadius: 13, marginBottom: -12, zIndex: 0 },
  pompom: { width: 12, height: 12, borderRadius: 6, backgroundColor: '#F1E4C8', marginTop: -6 },
  head: { width: 50, height: 50, borderRadius: 25, backgroundColor: '#E9B98F', alignItems: 'center', zIndex: 1 },
  eyes: { flexDirection: 'row', gap: 12, marginTop: 14 },
  eyeOpen: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#2A211A' },
  eyeClosed: { width: 10, height: 3, borderRadius: 2, backgroundColor: '#2A211A', marginTop: 2 },
  nose: { width: 12, height: 10, borderRadius: 6, backgroundColor: '#D9705A', marginTop: 2, zIndex: 2 },
  beard: { position: 'absolute', bottom: -14, width: 46, height: 34, borderBottomLeftRadius: 23, borderBottomRightRadius: 23, borderTopLeftRadius: 8, borderTopRightRadius: 8, backgroundColor: '#9A9184' },
  coat: { width: 74, height: 56, backgroundColor: '#6B5440', borderTopLeftRadius: 26, borderTopRightRadius: 26, borderBottomLeftRadius: 8, borderBottomRightRadius: 8, marginTop: -2, alignItems: 'center' },
  patch: { position: 'absolute', left: 8, top: 22, width: 14, height: 14, backgroundColor: '#8FA05E', transform: [{ rotate: '12deg' }] },
  button: { position: 'absolute', top: 14, width: 6, height: 6, borderRadius: 3, backgroundColor: '#2F241B' },
  legs: { flexDirection: 'row', gap: 10, marginTop: -2 },
  boot: { width: 22, height: 18, backgroundColor: '#2F2A26', borderRadius: 6 },
  toe: { position: 'absolute', right: -1, top: 4, width: 6, height: 6, borderRadius: 3, backgroundColor: '#E9B98F' },

  zzz: { position: 'absolute', bottom: 170, left: '58%', fontSize: 20, fontWeight: '800', color: '#FFFFFF' },
  bubble: { position: 'absolute', top: 14, left: 14, right: 80, backgroundColor: '#FFFFFF', borderRadius: 14, padding: 10 },
  bubbleText: { color: '#3B2F25', fontSize: 14, fontWeight: '600' },
  bubbleTail: { position: 'absolute', bottom: -8, left: '55%', width: 16, height: 16, backgroundColor: '#FFFFFF', transform: [{ rotate: '45deg' }] },
});
