// The park scene with the hobo. Drawn with simple shapes as placeholder art.
// Later you can replace this with real illustrations (PNG images).

import React, { memo, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Image, Pressable, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { BuddyLook, DEFAULT_BUDDY_ID, findBuddy } from '../data/buddies';
import { Slot } from '../data/catalog';
import { findAnyDecor } from '../state/decor';
import { poseArt, propVisual } from '../props/art';
import { POSES } from '../props/poses';
import type { AnchorId, HoboPose, PoseDef, PropAnim, PropDef } from '../props/types';

// Sir Reginald's look, used when no buddy is passed in.
const DEFAULT_LOOK = findBuddy(DEFAULT_BUDDY_ID)!.look;

interface Props {
  sleeping: boolean;
  equipped: Partial<Record<Slot, string>>;
  speech?: string;
  onPressHobo?: () => void;
  height?: number;
  look?: BuddyLook; // the active buddy's hat, colors and beard
  pose?: HoboPose; // default: 'sleep' when sleeping, else 'sit'
  placedProps?: { anchor: AnchorId; prop: PropDef }[];
  activeProp?: { propId: string; anim: PropAnim };
  onPressProp?: (propId: string) => void;
}

/** Where each prop anchor sits in the scene (clear of decor slots and the speech bubble). */
const PROP_SIZE = 48;
const ANCHOR_STYLE: Record<AnchorId, ViewStyle> = {
  ground_left: { bottom: 0, left: '16%' },                              // grass, in front of the shelter
  ground_right: { bottom: 0, right: 34 },                               // grass, in front of the light
  bench_left: { bottom: 58, left: '50%', marginLeft: -64 - PROP_SIZE / 2 }, // seat, left of the hobo
  bench_right: { bottom: 58, left: '50%', marginLeft: 64 - PROP_SIZE / 2 }, // seat, right of the hobo
  sky: { top: 82, left: '30%' },                                        // below the speech bubble
};

/** A placed prop: tappable, with a small animation while the hobo uses it. */
// memo: only re-renders when this prop's own inputs change (the Bench timer ticks every 500 ms).
const PlacedProp = memo(function PlacedProp({
  anchor,
  prop,
  anim,
  onPress,
}: {
  anchor: AnchorId;
  prop: PropDef;
  anim: PropAnim;
  onPress?: (id: string) => void;
}) {
  const v = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    v.stopAnimation();
    if (anim === 'none') {
      Animated.timing(v, { toValue: 0, duration: 200, useNativeDriver: true }).start();
      return;
    }
    v.setValue(0);
    const ease = Easing.inOut(Easing.sin);
    let loop: Animated.CompositeAnimation;
    if (anim === 'spin') {
      loop = Animated.loop(Animated.timing(v, { toValue: 1, duration: 1200, easing: Easing.linear, useNativeDriver: true }));
    } else {
      const half = anim === 'wiggle' ? 140 : anim === 'bounce' ? 260 : anim === 'glow' ? 600 : 900;
      loop = Animated.loop(
        Animated.sequence([
          Animated.timing(v, { toValue: 1, duration: half, easing: ease, useNativeDriver: true }),
          Animated.timing(v, { toValue: anim === 'wiggle' ? -1 : 0, duration: anim === 'wiggle' ? half * 2 : half, easing: ease, useNativeDriver: true }),
          ...(anim === 'wiggle' ? [Animated.timing(v, { toValue: 0, duration: half, easing: ease, useNativeDriver: true })] : []),
        ]),
      );
    }
    loop.start();
    return () => loop.stop();
  }, [anim, v]);

  // Animated nodes are built once per animation type, not on every render
  const { transform, glowOpacity } = useMemo(() => {
    const t: any[] = [];
    if (anim === 'wiggle') t.push({ rotate: v.interpolate({ inputRange: [-1, 1], outputRange: ['-14deg', '14deg'] }) });
    if (anim === 'bounce') t.push({ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [0, -12] }) });
    if (anim === 'float') t.push({ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [0, -7] }) });
    if (anim === 'spin') t.push({ rotate: v.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] }) });
    if (anim === 'glow') t.push({ scale: v.interpolate({ inputRange: [0, 1], outputRange: [1, 1.12] }) });
    const glow = anim === 'glow' ? v.interpolate({ inputRange: [0, 1], outputRange: [0.15, 0.7] }) : undefined;
    return { transform: t, glowOpacity: glow };
  }, [anim, v]);

  const visual = propVisual(prop, anim !== 'none');
  return (
    <Pressable
      onPress={onPress ? () => onPress(prop.id) : undefined}
      disabled={!onPress}
      hitSlop={12}
      accessibilityRole="button"
      accessibilityLabel={prop.name}
      style={[styles.prop, ANCHOR_STYLE[anchor]]}
    >
      {glowOpacity && <Animated.View style={[styles.propGlow, { opacity: glowOpacity }]} />}
      <Animated.View style={{ transform }}>
        {visual.kind === 'image' ? (
          <Image source={visual.source} style={styles.propImage} resizeMode="contain" />
        ) : (
          <Text style={styles.propEmoji}>{visual.emoji}</Text>
        )}
      </Animated.View>
    </Pressable>
  );
});

/** Loops the pose's body motion (bob / sway / hop / shake / lean). Returns transforms. */
function useBodyMotion(body: PoseDef['body']) {
  const m = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    m.stopAnimation();
    if (body === 'none') {
      Animated.timing(m, { toValue: 0, duration: 250, easing: Easing.out(Easing.quad), useNativeDriver: true }).start();
      return;
    }
    if (body === 'lean') {
      // Tilt over smoothly and hold it.
      Animated.timing(m, { toValue: 1, duration: 350, easing: Easing.out(Easing.quad), useNativeDriver: true }).start();
      return;
    }
    const half = body === 'shake' ? 70 : body === 'hop' ? 220 : body === 'sway' ? 700 : 450;
    const ease = Easing.inOut(Easing.sin);
    const loop = Animated.loop(
      Animated.sequence(
        body === 'sway' || body === 'shake'
          ? [
              Animated.timing(m, { toValue: 1, duration: half, easing: ease, useNativeDriver: true }),
              Animated.timing(m, { toValue: -1, duration: half * 2, easing: ease, useNativeDriver: true }),
              Animated.timing(m, { toValue: 0, duration: half, easing: ease, useNativeDriver: true }),
            ]
          : [
              Animated.timing(m, { toValue: 1, duration: half, easing: Easing.out(Easing.quad), useNativeDriver: true }),
              Animated.timing(m, { toValue: 0, duration: half, easing: Easing.in(Easing.quad), useNativeDriver: true }),
              ...(body === 'hop' ? [Animated.delay(160)] : []),
            ],
      ),
    );
    loop.start();
    return () => loop.stop();
  }, [body, m]);

  // All motion styles stay wired up (so switching poses never jumps); only the active one moves m.
  return useMemo(() => {
    const r = { inputRange: [-1, 0, 1] };
    return [
      { translateY: m.interpolate({ ...r, outputRange: body === 'hop' ? [0, 0, -12] : body === 'bob' ? [0, 0, -4] : [0, 0, 0] }) },
      { translateX: m.interpolate({ ...r, outputRange: body === 'shake' ? [-2, 0, 2] : [0, 0, 0] }) },
      { rotate: m.interpolate({ ...r, outputRange: body === 'sway' ? ['-6deg', '0deg', '6deg'] : body === 'lean' ? ['0deg', '0deg', '-7deg'] : ['0deg', '0deg', '0deg'] }) },
    ];
  }, [body, m]);
}

/** The current hour; updates when the hour changes (the scene is memoized, so it can't rely on parent re-renders). */
function useHour() {
  const [hour, setHour] = useState(() => new Date().getHours());
  useEffect(() => {
    const id = setInterval(() => setHour(new Date().getHours()), 60_000); // same hour = no re-render
    return () => clearInterval(id);
  }, []);
  return hour;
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

/** The placeholder character drawn with shapes (until real pose art exists). */
function DrawnHobo({ look, eyesClosed, bodyScale }: { look: BuddyLook; eyesClosed: boolean; bodyScale: Animated.AnimatedInterpolation<number> }) {
  const hasBeard = look.beardColor !== 'transparent';
  return (
    <Animated.View style={{ alignItems: 'center', transform: [{ scaleY: bodyScale }] }}>
      {/* Hat (beanie, top hat, cap, or just hair) */}
      <Hat look={look} />
      {/* Head */}
      <View style={[styles.head, { backgroundColor: look.skinTone }]}>
        <View style={styles.eyes}>
          <View style={eyesClosed ? styles.eyeClosed : styles.eyeOpen} />
          <View style={eyesClosed ? styles.eyeClosed : styles.eyeOpen} />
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
  );
}

function HoboScene({
  sleeping,
  equipped,
  speech,
  onPressHobo,
  height = 300,
  look = DEFAULT_LOOK,
  pose,
  placedProps,
  activeProp,
  onPressProp,
}: Props) {
  const breathe = useRef(new Animated.Value(0)).current;
  const zzz = useRef(new Animated.Value(0)).current;
  const badgeFade = useRef(new Animated.Value(0)).current;

  const poseId: HoboPose = pose ?? (sleeping ? 'sleep' : 'sit');
  const poseDef: PoseDef = POSES[poseId];
  const eyesClosed = poseDef.eyes === 'closed';
  const bodyMotion = useBodyMotion(poseDef.body);
  const poseImage = poseArt(poseId);

  // Badge fades in/out when the pose changes (keeps the last emoji while fading out).
  const lastBadge = useRef(poseDef.badge);
  if (poseDef.badge) lastBadge.current = poseDef.badge;
  useEffect(() => {
    Animated.timing(badgeFade, { toValue: poseDef.badge ? 1 : 0, duration: 220, useNativeDriver: true }).start();
  }, [poseDef.badge, badgeFade]);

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
    if (poseId !== 'sleep') return;
    zzz.setValue(0);
    const loop = Animated.loop(Animated.timing(zzz, { toValue: 1, duration: 2400, useNativeDriver: true }));
    loop.start();
    return () => loop.stop();
  }, [poseId, zzz]);

  const { sky, far } = skyColors(useHour());
  const night = sky === '#2E3557';
  const emoji = (slot: Slot) => (equipped[slot] ? findAnyDecor(equipped[slot]!)?.emoji : undefined);
  const seat = equipped.seat ?? 'bench';

  // Animated nodes built once (not on every render)
  const bodyScale = useMemo(() => breathe.interpolate({ inputRange: [0, 1], outputRange: [1, 1.04] }), [breathe]);
  const badgeScale = useMemo(() => badgeFade.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1] }), [badgeFade]);
  const zzzStyle = useMemo(
    () => ({
      opacity: zzz.interpolate({ inputRange: [0, 0.2, 0.8, 1], outputRange: [0, 1, 1, 0] }),
      transform: [
        { translateY: zzz.interpolate({ inputRange: [0, 1], outputRange: [0, -40] }) },
        { translateX: zzz.interpolate({ inputRange: [0, 1], outputRange: [0, 16] }) },
      ],
    }),
    [zzz],
  );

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

      {/* Placed props (behind the hobo so he stays tappable) */}
      {placedProps?.map(({ anchor, prop }) => (
        <PlacedProp
          key={anchor}
          anchor={anchor}
          prop={prop}
          anim={activeProp?.propId === prop.id ? activeProp.anim : 'none'}
          onPress={onPressProp}
        />
      ))}

      {/* The hobo */}
      <Pressable onPress={onPressHobo} style={styles.hoboWrap} hitSlop={20}>
        <Animated.View style={{ alignItems: 'center', transform: bodyMotion }}>
          {poseImage ? (
            <Animated.Image source={poseImage} style={[styles.poseImage, { transform: [{ scaleY: bodyScale }] }]} resizeMode="contain" />
          ) : (
            <DrawnHobo look={look} eyesClosed={eyesClosed} bodyScale={bodyScale} />
          )}
          {/* Pose badge, by his hands */}
          <Animated.View pointerEvents="none" style={[styles.badge, { opacity: badgeFade, transform: [{ scale: badgeScale }] }]}>
            <Text style={styles.badgeText}>{lastBadge.current}</Text>
          </Animated.View>
        </Animated.View>
      </Pressable>

      {/* Zzz */}
      {poseId === 'sleep' && <Animated.Text style={[styles.zzz, zzzStyle]}>Z z z</Animated.Text>}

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

// memo: the Bench re-renders every 500 ms while the timer runs; the scene only redraws when its props change.
export default memo(HoboScene);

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

  prop: { position: 'absolute', width: PROP_SIZE, height: PROP_SIZE, alignItems: 'center', justifyContent: 'center' },
  propEmoji: { fontSize: 32 },
  propImage: { width: PROP_SIZE, height: PROP_SIZE },
  propGlow: { position: 'absolute', width: PROP_SIZE + 8, height: PROP_SIZE + 8, borderRadius: (PROP_SIZE + 8) / 2, backgroundColor: '#FFE38A' },
  poseImage: { width: 160, height: 200 },
  badge: { position: 'absolute', bottom: 18, right: -26, width: 34, height: 34, borderRadius: 17, backgroundColor: 'rgba(255,255,255,0.85)', alignItems: 'center', justifyContent: 'center' },
  badgeText: { fontSize: 20 },

  zzz: { position: 'absolute', bottom: 170, left: '58%', fontSize: 20, fontWeight: '800', color: '#FFFFFF' },
  bubble: { position: 'absolute', top: 14, left: 14, right: 80, backgroundColor: '#FFFFFF', borderRadius: 14, padding: 10 },
  bubbleText: { color: '#3B2F25', fontSize: 14, fontWeight: '600' },
  bubbleTail: { position: 'absolute', bottom: -8, left: '55%', width: 16, height: 16, backgroundColor: '#FFFFFF', transform: [{ rotate: '45deg' }] },
});
