// The park scene with the hobo, drawn with the provisional SVG art (src/art/).
// Layers, back to front: background (sky by time of day) > shelter, extra, floor > seat >
// the hobo > light > placed props > Zzz > speech bubble.
//
// Everything is positioned in "background units": the background art is 1200 x 880 and
// the bench/character frame sits on it at BENCH_PLACEMENT. One number (`s`, dp per unit)
// scales it all, so the scene looks the same at any height (220-320 dp).

import React, { memo, useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Image, LayoutChangeEvent, Pressable, StyleSheet, Text, View } from 'react-native';
import { Defs, LinearGradient, RadialGradient, Rect, Stop, Svg } from 'react-native-svg';
import HoboArt from '../art/HoboArt';
import { BACKGROUND_VIEWBOX, BENCH_PLACEMENT, Background, Bench, DecorArt, FounderPlaque, PropArt, TimeOfDay, timeOfDay } from '../art/SceneArt';
import { BuddyLook, DEFAULT_BUDDY_ID, findBuddy } from '../data/buddies';
import { Slot } from '../data/catalog';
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
  buddyId?: string; // which buddy this is (adds their monocle, tie...). Default: Sir Reginald when no look is passed
  pose?: HoboPose; // default: 'sleep' when sleeping, else 'sit'
  placedProps?: { anchor: AnchorId; prop: PropDef }[];
  activeProp?: { propId: string; anim: PropAnim };
  onPressProp?: (propId: string) => void;
  // ---- Phase 3a (all optional; the Bench keeps today's behavior without them) ----
  time?: TimeOfDay; // override the time of day (wallpaper chips)
  still?: boolean; // no breathing, no body motion, no Zzz (wallpaper capture)
  rounded?: boolean; // default true; false = square corners (wallpaper)
  founderPlaque?: boolean; // Founding Member: gold plaque on the bench (members who finished the ledger only)
  backgroundUri?: string; // custom photo (Pro): replaces the drawn sky/park; decor, bench, buddy and props stay
  hat?: string; // special hat worn instead of the buddy's own (Founder Pack top hat; use hatFor() in src/state/investor.ts)
}

// ---------------------------------------------------------------- layout

const BG_W = BACKGROUND_VIEWBOX.width; // 1200
const BG_H = BACKGROUND_VIEWBOX.height; // 880
/** The 480 x 600 bench/character frame, in background units. */
const FRAME = {
  x: BENCH_PLACEMENT.x,
  y: BENCH_PLACEMENT.y,
  w: 480 * BENCH_PLACEMENT.scale,
  h: 600 * BENCH_PLACEMENT.scale,
};
/** Smallest comfortable tap target, in dp. */
const MIN_TAP = 48;

/** A box in background units: left edge, bottom edge (y grows downward), size. */
type UnitBox = { x: number; yBottom: number; size: number };

/**
 * Where everything goes for a scene of W x H dp.
 * The background is bottom-aligned and fills the scene (cropping the sides on narrow screens),
 * so side items are pulled in to stay visible.
 */
function sceneLayout(W: number, H: number) {
  const s = Math.max(W / BG_W, H / BG_H); // dp per background unit
  const offX = (W - BG_W * s) / 2; // where background x=0 lands (negative = cropped)
  const visLeft = -offX / s; // first visible background x
  const visRight = BG_W - visLeft;

  // Shelter: bottom-left on the grass, shrinks a bit when the screen is narrow so it doesn't hide the bench.
  const shelterX = Math.max(16, visLeft + 10);
  const shelterSize = Math.max(220, Math.min(340, 450 - shelterX));
  const shelter: UnitBox = { x: shelterX, yBottom: 768, size: shelterSize };
  // Light: bottom-right corner, in front.
  const lightSize = 160;
  const light: UnitBox = { x: Math.min(1160, visRight - 12) - lightSize, yBottom: 846, size: lightSize };
  // Extra: right of the bench, on the grass behind the light.
  const extraSize = 140;
  const extra: UnitBox = { x: Math.min(1060, visRight - 90) - extraSize, yBottom: 700, size: extraSize };
  // Floor: under the bench, centered.
  const floorSize = 230;
  const floor: UnitBox = { x: BG_W / 2 - floorSize / 2, yBottom: 898, size: floorSize };

  const anchors: Record<AnchorId, UnitBox> = {
    bench_left: { x: FRAME.x + 6, yBottom: 700, size: 136 },
    bench_right: { x: FRAME.x + FRAME.w - 142, yBottom: 700, size: 136 },
    ground_left: { x: shelterX + shelterSize * 0.5, yBottom: 880, size: 136 },
    ground_right: { x: Math.min(842, light.x - 130), yBottom: 880, size: 130 },
    sky: { x: Math.max(60, visLeft + 30), yBottom: 420, size: 170 },
  };

  /** Turn a unit box into an absolute dp style. */
  const place = (b: UnitBox) => ({
    position: 'absolute' as const,
    left: offX + b.x * s,
    bottom: (BG_H - b.yBottom) * s,
    width: b.size * s,
    height: b.size * s,
  });

  return { s, offX, shelter, light, extra, floor, anchors, place };
}
type Layout = ReturnType<typeof sceneLayout>;

// ---------------------------------------------------------------- pieces

/**
 * The phone's "Remove animations / reduce motion" setting (same pattern as useHoboBehavior).
 * When on, the scene shows still poses: no breathing, no body loops, no prop loops, a static Zzz.
 */
function useReduceMotion() {
  const [reduce, setReduce] = useState(false);
  useEffect(() => {
    let alive = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((on) => alive && setReduce(on))
      .catch(() => {});
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', (on) => alive && setReduce(on));
    return () => {
      alive = false;
      sub?.remove?.();
    };
  }, []);
  return reduce;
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

/** Sky, skyline, trees, lamp and path. Only redraws when the time of day or the size changes. */
const SceneBackground = memo(function SceneBackground({ time, s, offX }: { time: TimeOfDay; s: number; offX: number }) {
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: offX, bottom: 0, width: BG_W * s, height: BG_H * s }}>
      <Background time={time} width={BG_W * s} />
    </View>
  );
});

/** Top color of each park sky (scripts/art/gen_scene.py): fills any sub-pixel gap above the art. */
const SKY_TOP: Record<TimeOfDay, string> = { day: '#BFE0EE', sunset: '#E89F86', night: '#262C4A' };

/**
 * A custom photo behind the bench (cover fit), toned so the character still pops on any photo:
 * a light time-of-day tint, a soft vignette around the bench, and a darker floor band so
 * the bench has something to stand on. Tuned for very bright and very dark photos.
 */
const PHOTO_TONE: Record<TimeOfDay, { tint: string; edge: string; edgeOpacity: number; floorOpacity: number }> = {
  day: { tint: 'rgba(255,236,200,0.15)', edge: '#2A1E14', edgeOpacity: 0.4, floorOpacity: 0.3 },
  sunset: { tint: 'rgba(120,60,20,0.18)', edge: '#3A1E10', edgeOpacity: 0.45, floorOpacity: 0.34 },
  night: { tint: 'rgba(10,14,30,0.25)', edge: '#05070F', edgeOpacity: 0.55, floorOpacity: 0.4 },
};
const PhotoBackground = memo(function PhotoBackground({ uri, time, onError }: { uri: string; time: TimeOfDay; onError: () => void }) {
  const tone = PHOTO_TONE[time];
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Image source={{ uri }} style={StyleSheet.absoluteFill} resizeMode="cover" onError={onError} />
      <View style={[StyleSheet.absoluteFill, { backgroundColor: tone.tint }]} />
      <Svg style={StyleSheet.absoluteFill} width="100%" height="100%" preserveAspectRatio="none">
        <Defs>
          {/* Clear around the bench (center, a bit low), darker toward the corners */}
          <RadialGradient id={`photoVignette-${time}`} cx="50%" cy="62%" rx="75%" ry="85%" fx="50%" fy="62%">
            <Stop offset="0.45" stopColor={tone.edge} stopOpacity={0} />
            <Stop offset="1" stopColor={tone.edge} stopOpacity={tone.edgeOpacity} />
          </RadialGradient>
          <LinearGradient id={`photoFloor-${time}`} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={tone.edge} stopOpacity={0} />
            <Stop offset="1" stopColor={tone.edge} stopOpacity={tone.floorOpacity} />
          </LinearGradient>
        </Defs>
        <Rect x="0" y="0" width="100%" height="100%" fill={`url(#photoVignette-${time})`} />
        <Rect x="0" y="72%" width="100%" height="28%" fill={`url(#photoFloor-${time})`} />
      </Svg>
    </View>
  );
});

/** One decor item at its box (or nothing when the slot is empty). */
function DecorAt({ id, box, layout }: { id?: string; box: UnitBox; layout: Layout }) {
  if (!id) return null;
  const size = box.size * layout.s;
  return (
    <View pointerEvents="none" style={[layout.place(box), styles.center]}>
      <DecorArt id={id} size={size} />
    </View>
  );
}

/** The seat: the bench, or the equipped seat decor in the same 480x600 frame. */
const Seat = memo(function Seat({ id, layout, plaque = false }: { id: string; layout: Layout; plaque?: boolean }) {
  const { s, offX } = layout;
  return (
    <View
      pointerEvents="none"
      style={{ position: 'absolute', left: offX + FRAME.x * s, bottom: (BG_H - FRAME.y - FRAME.h) * s, width: FRAME.w * s, height: FRAME.h * s }}
    >
      {id === 'bench' ? <Bench width={FRAME.w * s} /> : <DecorArt id={id} size={FRAME.h * s} />}
      {/* Same 480x600 frame as the bench, drawn on top of it. Never on other seats, never for non-founders. */}
      {plaque && id === 'bench' && (
        <View testID="founder-plaque" style={StyleSheet.absoluteFill}>
          <FounderPlaque width={FRAME.w * s} />
        </View>
      )}
    </View>
  );
});

/** A placed prop: tappable, with a small animation while the hobo uses it. */
// memo: only re-renders when this prop's own inputs change (the Bench timer ticks every 500 ms).
const PlacedProp = memo(function PlacedProp({
  prop,
  anim,
  box,
  layout,
  onPress,
  calm = false,
}: {
  prop: PropDef;
  anim: PropAnim;
  calm?: boolean; // reduce motion: show the "in use" art, but don't move it
  box: UnitBox;
  layout: Layout;
  onPress?: (id: string) => void;
}) {
  const v = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    v.stopAnimation();
    if (calm) {
      v.setValue(0);
      return;
    }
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
  }, [anim, v, calm]);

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

  const size = box.size * layout.s;
  const slop = Math.max(6, Math.ceil((MIN_TAP - size) / 2) + 4); // tap target always >= 48 dp
  const visual = propVisual(prop, anim !== 'none');
  return (
    <Pressable
      onPress={onPress ? () => onPress(prop.id) : undefined}
      disabled={!onPress}
      hitSlop={slop}
      accessibilityRole="button"
      accessibilityLabel={prop.name}
      style={[layout.place(box), styles.center]}
    >
      {glowOpacity && <Animated.View style={[styles.propGlow, { width: size, height: size, borderRadius: size / 2, opacity: glowOpacity }]} />}
      <Animated.View style={{ transform }}>
        {visual.kind === 'image' ? (
          <Image source={visual.source} style={{ width: size, height: size }} resizeMode="contain" />
        ) : visual.kind === 'svg' ? (
          <PropArt id={visual.id} active={visual.active} size={size} />
        ) : (
          <Text style={{ fontSize: size * 0.66 }}>{visual.emoji}</Text>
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
      { rotate: m.interpolate({ ...r, outputRange: body === 'sway' ? ['-4deg', '0deg', '4deg'] : body === 'lean' ? ['0deg', '0deg', '-5deg'] : ['0deg', '0deg', '0deg'] }) },
    ];
  }, [body, m]);
}

// The character's tappable area inside the 480x600 frame (his body, not the empty bench ends,
// so bench props next to him stay easy to tap).
const HIT = { x: 120, y: 30, w: 240, h: 570 };

// ---------------------------------------------------------------- the scene

function HoboScene({
  sleeping,
  equipped,
  speech,
  onPressHobo,
  height = 300,
  look,
  buddyId: buddyIdProp,
  pose,
  placedProps,
  activeProp,
  onPressProp,
  time: timeProp,
  still = false,
  rounded = true,
  founderPlaque = false,
  backgroundUri,
  hat,
}: Props) {
  const reduceMotion = useReduceMotion();
  const calm = still || reduceMotion; // no motion loops at all
  const breathe = useRef(new Animated.Value(0)).current;
  const zzz = useRef(new Animated.Value(0)).current;

  // Width comes from layout; until then assume a typical phone shape.
  const [width, setWidth] = useState(Math.round(height * 1.2));
  const onLayout = (e: LayoutChangeEvent) => {
    const w = Math.round(e.nativeEvent.layout.width);
    if (w > 0 && w !== width) setWidth(w);
  };
  const layout = useMemo(() => sceneLayout(width, height), [width, height]);
  const { s, offX } = layout;

  const poseId: HoboPose = pose ?? (sleeping ? 'sleep' : 'sit');
  const poseDef: PoseDef = POSES[poseId];
  const bodyMotion = useBodyMotion(calm ? 'none' : poseDef.body);
  const poseImage = poseArt(poseId);
  // No look and no buddy given: it's Sir Reginald. A look without an id gets no signature extras.
  const buddyId = buddyIdProp ?? (look ? undefined : DEFAULT_BUDDY_ID);
  const hoboLook = look ?? DEFAULT_LOOK;
  const hoboName = (buddyId && findBuddy(buddyId)?.name) || 'The hobo';

  useEffect(() => {
    if (calm) {
      breathe.setValue(0);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(breathe, { toValue: 1, duration: sleeping ? 1800 : 1200, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(breathe, { toValue: 0, duration: sleeping ? 1800 : 1200, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [sleeping, breathe, calm]);

  useEffect(() => {
    if (poseId !== 'sleep' || calm) return;
    zzz.setValue(0);
    const loop = Animated.loop(Animated.timing(zzz, { toValue: 1, duration: 2400, useNativeDriver: true }));
    loop.start();
    return () => loop.stop();
  }, [poseId, zzz, calm]);

  const hourTime = timeOfDay(useHour());
  const time = timeProp ?? hourTime;
  // A missing or broken photo falls back to the park (tried again if the photo changes)
  const [failedUri, setFailedUri] = useState<string | null>(null);
  const photo = backgroundUri && backgroundUri !== failedUri ? backgroundUri : undefined;

  // Animated nodes built once (not on every render)
  const bodyScale = useMemo(() => breathe.interpolate({ inputRange: [0, 1], outputRange: [1, 1.025] }), [breathe]);
  const hoboTransform = useMemo(() => [...bodyMotion, { scaleY: bodyScale }], [bodyMotion, bodyScale]);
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

  const frameW = FRAME.w * s;
  const frameH = FRAME.h * s;
  const k = BENCH_PLACEMENT.scale * s; // dp per character-frame unit

  return (
    <View style={[styles.scene, { height, backgroundColor: SKY_TOP[time] }, !rounded && { borderRadius: 0 }]} onLayout={onLayout} collapsable={false}>
      {photo ? (
        <PhotoBackground uri={photo} time={time} onError={() => setFailedUri(photo)} />
      ) : (
        <SceneBackground time={time} s={s} offX={offX} />
      )}

      {/* Behind the bench: shelter, extra, floor */}
      <DecorAt id={equipped.shelter} box={layout.shelter} layout={layout} />
      <DecorAt id={equipped.extra} box={layout.extra} layout={layout} />
      <DecorAt id={equipped.floor} box={layout.floor} layout={layout} />

      <Seat id={equipped.seat ?? 'bench'} layout={layout} plaque={founderPlaque} />

      {/* The hobo: tap area = his body; the drawing hangs out of it to fill the frame */}
      <Pressable
        onPress={onPressHobo}
        hitSlop={8}
        accessibilityRole="button"
        accessibilityLabel={hoboName}
        style={{
          position: 'absolute',
          left: offX + FRAME.x * s + HIT.x * k,
          bottom: (BG_H - FRAME.y - FRAME.h) * s,
          width: HIT.w * k,
          height: HIT.h * k,
        }}
      >
        <Animated.View
          pointerEvents="none"
          style={{
            position: 'absolute',
            left: -HIT.x * k,
            bottom: 0,
            width: frameW,
            height: frameH,
            transformOrigin: '50% 67%', // breathe and sway around the seat, so he stays on the bench
            transform: hoboTransform,
          }}
        >
          {poseImage ? (
            <Image source={poseImage} style={{ width: frameW, height: frameH }} resizeMode="contain" />
          ) : (
            <HoboArt pose={poseId} look={hoboLook} buddyId={buddyId} hat={hat} width={frameW} />
          )}
        </Animated.View>
      </Pressable>

      {/* In front: the light, then props */}
      <DecorAt id={equipped.light} box={layout.light} layout={layout} />
      {placedProps?.map(({ anchor, prop }) => (
        <PlacedProp
          key={anchor}
          prop={prop}
          box={layout.anchors[anchor]}
          layout={layout}
          anim={activeProp?.propId === prop.id ? activeProp.anim : 'none'}
          onPress={onPressProp}
          calm={calm}
        />
      ))}

      {/* Zzz, from his head */}
      {poseId === 'sleep' && !still && (
        <Animated.Text
          pointerEvents="none"
          style={[
            styles.zzz,
            { left: offX + (FRAME.x + 330 * BENCH_PLACEMENT.scale) * s, bottom: (BG_H - FRAME.y - 70 * BENCH_PLACEMENT.scale) * s, fontSize: Math.max(14, 64 * s) },
            reduceMotion ? zzzStaticStyle(Math.max(14, 64 * s)) : zzzStyle,
          ]}
        >
          Z z z
        </Animated.Text>
      )}

      {/* Speech bubble */}
      {!!speech && (
        <View style={styles.bubble} pointerEvents="none">
          <Text style={styles.bubbleText}>{speech}</Text>
          <View style={styles.bubbleTail} />
        </View>
      )}
    </View>
  );
}

/** Reduce motion: one still Zzz, nudged down and right so it sits beside his hat, not clipped by the scene top. */
const zzzStaticStyle = (fontSize: number) => ({ opacity: 0.9, transform: [{ translateY: fontSize * 0.9 }, { translateX: fontSize * 0.9 }] });

// memo: the Bench re-renders every 500 ms while the timer runs; the scene only redraws when its props change.
export default memo(HoboScene);

const styles = StyleSheet.create({
  scene: { width: '100%', borderRadius: 24, overflow: 'hidden', backgroundColor: '#BFE0EE' },
  center: { alignItems: 'center', justifyContent: 'center' },
  propGlow: { position: 'absolute', backgroundColor: '#FFE38A' },
  zzz: { position: 'absolute', fontWeight: '800', color: '#FFFFFF', textShadowColor: 'rgba(59,47,37,0.45)', textShadowRadius: 3 },
  bubble: { position: 'absolute', top: 12, left: 12, right: 72, backgroundColor: '#FFF8EC', borderRadius: 14, padding: 10, borderWidth: 2, borderColor: '#3B2F25' },
  bubbleText: { color: '#3B2F25', fontSize: 14, fontWeight: '600' },
  bubbleTail: { position: 'absolute', bottom: -9, left: '55%', width: 16, height: 16, backgroundColor: '#FFF8EC', borderRightWidth: 2, borderBottomWidth: 2, borderColor: '#3B2F25', transform: [{ rotate: '45deg' }] },
});
