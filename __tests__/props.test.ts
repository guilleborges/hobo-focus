// Interactive props (Phase 2.6): data, engine, Pro helpers, reducer, migrate, art.
// Spec: docs/specs/interactive-props.md section 9.

import { ALL_ITEMS, DECOR } from '../src/data/catalog';
import { BUDDIES } from '../src/data/buddies';
import { FOCUS_PROP_GAP_MS, MAX_PLACED_PROPS, PROPS, findProp } from '../src/data/props';
import { SEASONAL_DECOR } from '../src/data/seasonal';
import { POSE_ART, PROP_ART, poseArt, propVisual } from '../src/props/art';
import {
  Candidate,
  EngineCtx,
  IDLE_MAX_MS,
  IDLE_MIN_MS,
  basePose,
  decide,
  eligible,
  focusMoveAllowed,
  lineFor,
  markPlayed,
  nextIdleDelay,
  pick,
  playKey,
} from '../src/props/engine';
import { POSES } from '../src/props/poses';
import { ANCHORS, HoboPose, Interaction, PropDef } from '../src/props/types';
import { anchorOf, canUseProp, freeAnchorFor, isPro, visibleProps } from '../src/state/pro';
import { State, initialState, migrate, reducer } from '../src/state/store';

const FREE = PROPS.find((p) => !p.pro)!;
const T0 = new Date(2026, 10, 30, 9, 0, 0).getTime();

/** Small seeded random generator (mulberry32), so "random" tests always give the same result. */
function seeded(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const ix = (over: Partial<Interaction> & Pick<Interaction, 'id' | 'trigger'>): Interaction => ({
  pose: 'read',
  durationMs: 2000,
  weight: 1,
  cooldownMs: 0,
  ...over,
});
const fakeProp = (id: string, interactions: Interaction[], pro = true): PropDef => ({
  id,
  name: id,
  emoji: '🧪',
  blurb: 'test',
  pro,
  anchors: ['ground_left'],
  interactions,
});
const ctx = (over: Partial<EngineCtx>): EngineCtx => ({ trigger: 'idle', placed: [], focusing: false, now: T0, lastPlayed: {}, ...over });

const loaded: State = { ...initialState, loaded: true };
const pro = (s: State) => reducer(s, { type: 'SET_PRO', on: true });
const place = (s: State, propId: string, anchor?: any, replace?: any) => reducer(s, { type: 'PLACE_PROP', propId, anchor, replace });
const focusing = (s: State): State =>
  reducer(s, { type: 'START', timer: { kind: 'focus', startedAt: T0, endsAt: T0 + 25 * 60_000, minutes: 25 } });

// ---------------------------------------------------------------- data
describe('props data', () => {
  it('has exactly one free prop', () => {
    expect(PROPS.filter((p) => !p.pro)).toHaveLength(1);
  });

  it('prop ids are unique and never reuse a decor, seasonal or gift id', () => {
    const ids = PROPS.map((p) => p.id);
    expect(new Set(ids).size).toBe(ids.length);
    const taken = new Set([...DECOR, ...SEASONAL_DECOR, ...ALL_ITEMS].map((d) => d.id));
    for (const id of ids) expect(taken.has(id)).toBe(false);
  });

  it('findProp finds every prop and nothing else', () => {
    for (const p of PROPS) expect(findProp(p.id)).toBe(p);
    expect(findProp('nope')).toBeUndefined();
  });

  it('constants match the spec', () => {
    expect(MAX_PLACED_PROPS).toBe(3);
    expect(FOCUS_PROP_GAP_MS).toBe(180_000);
  });

  it('at most 3 props have a during_focus move', () => {
    expect(PROPS.filter((p) => p.interactions.some((i) => i.trigger === 'during_focus')).length).toBeLessThanOrEqual(3);
  });

  const buddyIds = new Set(BUDDIES.map((b) => b.id));
  describe.each(PROPS.map((p) => [p.id, p] as const))('%s', (_id, p) => {
    it('has a name, emoji and a short blurb (<= 60 chars)', () => {
      expect(p.name.trim()).not.toBe('');
      expect(p.emoji.trim()).not.toBe('');
      expect(p.blurb.length).toBeGreaterThan(0);
      expect(p.blurb.length).toBeLessThanOrEqual(60);
    });

    it('has valid, unique anchors', () => {
      expect(p.anchors.length).toBeGreaterThan(0);
      for (const a of p.anchors) expect(ANCHORS).toContain(a);
      expect(new Set(p.anchors).size).toBe(p.anchors.length);
    });

    it('has 2-4 interactions with unique ids, a tap_prop, and an idle or reward', () => {
      expect(p.interactions.length).toBeGreaterThanOrEqual(2);
      expect(p.interactions.length).toBeLessThanOrEqual(4);
      expect(new Set(p.interactions.map((i) => i.id)).size).toBe(p.interactions.length);
      expect(p.interactions.some((i) => i.trigger === 'tap_prop')).toBe(true);
      expect(p.interactions.some((i) => i.trigger === 'idle' || i.trigger === 'reward')).toBe(true);
    });

    it('every interaction has sane numbers, a real pose and short lines', () => {
      for (const i of p.interactions) {
        expect(POSES[i.pose]).toBeDefined();
        expect(i.weight).toBeGreaterThan(0);
        expect(i.cooldownMs).toBeGreaterThanOrEqual(0);
        expect(i.durationMs).toBeGreaterThanOrEqual(1500);
        expect(i.durationMs).toBeLessThanOrEqual(i.trigger === 'focus_start' ? 3000 : 8000);
        const all = [...(i.lines ?? []), ...Object.values(i.buddyLines ?? {}).flat()] as string[];
        for (const line of all) {
          expect(line.trim()).not.toBe('');
          expect(line.length).toBeLessThanOrEqual(70);
        }
        for (const buddy of Object.keys(i.buddyLines ?? {})) expect(buddyIds.has(buddy)).toBe(true);
        if (i.sfx) expect(typeof i.sfx).toBe('string');
      }
    });

    it('focus moves are silent sleep moves', () => {
      for (const i of p.interactions.filter((x) => x.trigger === 'during_focus' || x.trigger === 'focus_start')) {
        if (i.trigger === 'during_focus') expect(i.pose).toBe('sleep');
        expect(i.lines ?? []).toHaveLength(0);
        expect(i.buddyLines).toBeUndefined();
        expect(i.sfx).toBeUndefined();
      }
    });
  });

  it('every pose has a POSES entry, and only sleep is asleep', () => {
    const poses: HoboPose[] = ['sit', 'sleep', 'read', 'play_music', 'eat', 'drink', 'wave', 'dance', 'stretch', 'pet', 'warm_hands', 'point', 'celebrate', 'sulk', 'cut_ribbon'];
    for (const pose of poses) expect(POSES[pose]).toBeDefined();
    expect(Object.keys(POSES).sort()).toEqual([...poses].sort());
    for (const [pose, def] of Object.entries(POSES)) expect(def.awake).toBe(pose !== 'sleep');
  });
});

// ---------------------------------------------------------------- engine
describe('engine', () => {
  const A = fakeProp('a', [
    ix({ id: 'tap', trigger: 'tap_prop', lines: ['hi'], sfx: 'prop:x' }),
    ix({ id: 'idle1', trigger: 'idle', weight: 1, cooldownMs: 5000 }),
    ix({ id: 'idle3', trigger: 'idle', weight: 3 }),
    ix({ id: 'nap', trigger: 'during_focus', pose: 'sleep', lines: ['should never be said'], sfx: 'prop:snore' }),
  ]);
  const B = fakeProp('b', [
    ix({ id: 'tap', trigger: 'tap_prop' }),
    ix({ id: 'bad_focus', trigger: 'during_focus', pose: 'dance' }),
    ix({ id: 'start', trigger: 'focus_start', pose: 'sleep', lines: ['shh'], sfx: 'prop:y' }),
  ]);

  it('only placed props with a matching trigger are eligible', () => {
    expect(eligible(ctx({ trigger: 'idle', placed: [] }))).toEqual([]);
    expect(eligible(ctx({ trigger: 'idle', placed: [A, B] })).map((c) => c.ix.id)).toEqual(['idle1', 'idle3']);
    expect(eligible(ctx({ trigger: 'tap_prop', placed: [A, B], onlyPropId: 'b' })).map((c) => c.prop.id)).toEqual(['b']);
  });

  it('respects cooldowns unless told to ignore them', () => {
    const lastPlayed = { [playKey('a', 'idle1')]: T0 - 1000 };
    expect(eligible(ctx({ placed: [A], lastPlayed })).map((c) => c.ix.id)).toEqual(['idle3']);
    expect(eligible(ctx({ placed: [A], lastPlayed, now: T0 + 4000 })).map((c) => c.ix.id)).toEqual(['idle1', 'idle3']);
    expect(eligible(ctx({ placed: [A], lastPlayed, ignoreCooldown: true })).map((c) => c.ix.id)).toEqual(['idle1', 'idle3']);
  });

  it('markPlayed records the time without changing the old map', () => {
    const before = {};
    const p = decide(ctx({ trigger: 'tap_prop', placed: [A] }), 'reginald', () => 0)!;
    const after = markPlayed(before, p, T0);
    expect(before).toEqual({});
    expect(after).toEqual({ 'a:tap': T0 });
  });

  it('while focusing only focus triggers are eligible, and during_focus must be sleep', () => {
    for (const t of ['idle', 'tap_prop', 'tap_hobo', 'break', 'reward', 'fail'] as const) {
      expect(eligible(ctx({ trigger: t, placed: [A, B], focusing: true }))).toEqual([]);
    }
    expect(eligible(ctx({ trigger: 'during_focus', placed: [A, B], focusing: true })).map((c) => `${c.prop.id}:${c.ix.id}`)).toEqual(['a:nap']);
  });

  it('focus moves play with no line and no sound, even if the data has them', () => {
    const nap = decide(ctx({ trigger: 'during_focus', placed: [A], focusing: true }), 'reginald', () => 0)!;
    expect(nap).toMatchObject({ pose: 'sleep', line: undefined, sfx: undefined });
    const start = decide(ctx({ trigger: 'focus_start', placed: [B], focusing: true }), 'reginald', () => 0)!;
    expect(start).toMatchObject({ line: undefined, sfx: undefined });
  });

  it('awake interactions keep their line, sound and anim (default anim none)', () => {
    const p = decide(ctx({ trigger: 'tap_prop', placed: [A] }), 'reginald', () => 0)!;
    expect(p).toMatchObject({ propId: 'a', pose: 'read', line: 'hi', sfx: 'prop:x', anim: 'none', durationMs: 2000 });
  });

  it('nothing eligible = nothing happens', () => {
    expect(decide(ctx({ trigger: 'reward', placed: [A] }), 'reginald', Math.random)).toBeNull();
    expect(pick([], Math.random)).toBeNull();
  });

  it('pick is weighted (deterministic edges)', () => {
    const list = eligible(ctx({ placed: [A] })); // idle1 (w1), idle3 (w3)
    expect(pick(list, () => 0)!.ix.id).toBe('idle1');
    expect(pick(list, () => 0.24)!.ix.id).toBe('idle1');
    expect(pick(list, () => 0.26)!.ix.id).toBe('idle3');
    expect(pick(list, () => 0.999999)!.ix.id).toBe('idle3');
    expect(pick(list, () => 1)!.ix.id).toBe('idle3'); // out-of-range rand is clamped
  });

  it('pick follows weights over many seeded rolls (about 25% / 75%)', () => {
    const list: Candidate[] = eligible(ctx({ placed: [A] }));
    const rand = seeded(42);
    let heavy = 0;
    const N = 10_000;
    for (let i = 0; i < N; i++) if (pick(list, rand)!.ix.id === 'idle3') heavy++;
    expect(heavy / N).toBeGreaterThan(0.72);
    expect(heavy / N).toBeLessThan(0.78);
  });

  it('pick skips zero-weight items', () => {
    const Z = fakeProp('z', [ix({ id: 'zero', trigger: 'idle', weight: 0 }), ix({ id: 'one', trigger: 'idle' })]);
    expect(pick(eligible(ctx({ placed: [Z] })), () => 0)!.ix.id).toBe('one');
  });

  it('lineFor: buddy lines win for that buddy, others get shared lines', () => {
    const i = ix({ id: 'x', trigger: 'idle', lines: ['shared 1', 'shared 2'], buddyLines: { fifi: ['fifi line'], gus: [] } });
    expect(lineFor(i, 'fifi', () => 0.9)).toBe('fifi line');
    expect(lineFor(i, 'reginald', () => 0)).toBe('shared 1');
    expect(lineFor(i, 'reginald', () => 0.99)).toBe('shared 2');
    expect(lineFor(i, 'gus', () => 0)).toBe('shared 1'); // empty buddy list falls back
    expect(lineFor(ix({ id: 'y', trigger: 'idle' }), 'reginald', () => 0)).toBeUndefined();
  });

  it('works with the real free prop for every buddy', () => {
    for (const b of BUDDIES) {
      const p = decide(ctx({ trigger: 'tap_prop', placed: [FREE], onlyPropId: FREE.id }), b.id, seeded(1));
      expect(p?.line).toBeTruthy();
    }
  });

  it('idle delay is 20-40 s, focus gap and base pose rules', () => {
    expect(nextIdleDelay(() => 0)).toBe(IDLE_MIN_MS);
    expect(nextIdleDelay(() => 1)).toBe(IDLE_MAX_MS);
    expect(nextIdleDelay(() => 0.5)).toBe(30_000);
    expect(IDLE_MIN_MS).toBe(20_000);
    expect(IDLE_MAX_MS).toBe(40_000);
    expect(focusMoveAllowed(null, T0, FOCUS_PROP_GAP_MS)).toBe(true);
    expect(focusMoveAllowed(T0, T0 + FOCUS_PROP_GAP_MS - 1, FOCUS_PROP_GAP_MS)).toBe(false);
    expect(focusMoveAllowed(T0, T0 + FOCUS_PROP_GAP_MS, FOCUS_PROP_GAP_MS)).toBe(true);
    expect(basePose(true)).toBe('sleep');
    expect(basePose(false)).toBe('sit');
  });
});

// ---------------------------------------------------------------- pro.ts
describe('pro helpers', () => {
  const harmonica = findProp('harmonica')!;

  it('isPro and canUseProp', () => {
    expect(isPro(loaded)).toBe(false);
    expect(canUseProp(loaded, FREE)).toBe(true);
    expect(canUseProp(loaded, harmonica)).toBe(false);
    const p = pro(loaded);
    expect(isPro(p)).toBe(true);
    expect(canUseProp(p, harmonica)).toBe(true);
    expect(isPro({ placedProps: {} } as any)).toBe(false); // missing entitlements never crash
  });

  it('Pro props are hidden but remembered when Pro is off', () => {
    let s = place(pro(loaded), 'harmonica');
    s = place(s, FREE.id);
    expect(visibleProps(s).map((v) => v.prop.id).sort()).toEqual(['financial_pages', 'harmonica']);
    const off = reducer(s, { type: 'SET_PRO', on: false });
    expect(off.placedProps).toEqual(s.placedProps);
    expect(visibleProps(off).map((v) => v.prop.id)).toEqual([FREE.id]);
    expect(anchorOf(off, 'harmonica')).toBe('bench_right');
    // The resting prop still holds its spot
    expect(freeAnchorFor(off, harmonica)).toBeNull();
    const on = reducer(off, { type: 'SET_PRO', on: true });
    expect(visibleProps(on)).toEqual(visibleProps(s));
  });

  it('visibleProps ignores unknown ids', () => {
    expect(visibleProps({ ...loaded, placedProps: { sky: 'ghost' } })).toEqual([]);
  });
});

// ---------------------------------------------------------------- reducer
describe('reducer: props', () => {
  it('free prop goes to its first free allowed anchor', () => {
    const s = place(loaded, FREE.id);
    expect(s.placedProps).toEqual({ [FREE.anchors[0]]: FREE.id });
  });

  it('refuses a Pro prop without Pro, and unknown props', () => {
    expect(place(loaded, 'harmonica')).toBe(loaded);
    expect(place(loaded, 'ghost')).toBe(loaded);
  });

  it('places only into an allowed, empty anchor, each prop once', () => {
    const p = pro(loaded);
    expect(place(p, 'harmonica', 'sky')).toBe(p); // not allowed there
    const s = place(p, 'harmonica', 'bench_left');
    expect(s.placedProps.bench_left).toBe('harmonica');
    expect(place(s, 'chess_board', 'bench_left')).toBe(s); // anchor taken
    expect(place(s, 'harmonica', 'bench_right')).toBe(s); // already placed
  });

  it('allows at most 3 visible props', () => {
    let s = pro(loaded);
    for (const id of ['financial_pages', 'harmonica', 'pigeon_bistro']) s = place(s, id);
    expect(Object.keys(s.placedProps)).toHaveLength(3);
    expect(place(s, 'branch_gym', 'sky')).toBe(s);
  });

  it('an ex-Pro user with 3 resting props can still place the free prop', () => {
    let s = pro(loaded);
    for (const id of ['harmonica', 'pigeon_bistro', 'branch_gym']) s = place(s, id);
    s = reducer(s, { type: 'SET_PRO', on: false });
    const next = place(s, FREE.id);
    expect(next).not.toBe(s);
    expect(visibleProps(next).map((v) => v.prop.id)).toEqual([FREE.id]);
  });

  it('replace swaps a placed prop for another', () => {
    let s = pro(loaded);
    s = place(s, 'harmonica', 'bench_left');
    const r = place(s, 'chess_board', undefined, 'bench_left');
    expect(r.placedProps).toEqual({ bench_left: 'chess_board' });
    expect(place(s, 'chess_board', undefined, 'sky')).toBe(s); // nothing to replace there
  });

  it('remove takes a prop out; removing an empty anchor does nothing', () => {
    const s = place(loaded, FREE.id);
    const r = reducer(s, { type: 'REMOVE_PROP', anchor: FREE.anchors[0] });
    expect(r.placedProps).toEqual({});
    expect(reducer(r, { type: 'REMOVE_PROP', anchor: 'sky' })).toBe(r);
  });

  it('place and remove are refused while focusing', () => {
    const s = focusing(place(loaded, FREE.id));
    expect(s.active?.kind).toBe('focus');
    expect(place(s, 'nothing')).toBe(s);
    expect(reducer(s, { type: 'REMOVE_PROP', anchor: FREE.anchors[0] })).toBe(s);
    const p = focusing(pro(loaded));
    expect(place(p, 'harmonica')).toBe(p);
  });

  it('SET_PRO toggles entitlements only; same value is a no-op', () => {
    const s = place(pro(loaded), 'harmonica');
    expect(s.entitlements).toEqual({ pro: true, source: 'dev' });
    const off = reducer(s, { type: 'SET_PRO', on: false });
    expect(off.entitlements).toEqual({ pro: false, source: null });
    expect(off.placedProps).toBe(s.placedProps);
    expect(reducer(off, { type: 'SET_PRO', on: false })).toBe(off);
  });

  it('RESET clears placed props and Pro', () => {
    const s = reducer(place(pro(loaded), 'harmonica'), { type: 'RESET' });
    expect(s.placedProps).toEqual({});
    expect(s.entitlements).toEqual({ pro: false, source: null });
  });

  it('Pro on/off gives identical caps for the same session', () => {
    const run = (s: State) => reducer(focusing(s), { type: 'FINISH_FOCUS', success: true, itemId: 'sock', caps: 5 } as any);
    const free = run(place(loaded, FREE.id));
    const member = run(place(place(pro(loaded), FREE.id), 'harmonica'));
    expect(member.caps).toBe(free.caps);
    expect(free.caps).toBeGreaterThan(loaded.caps);
  });
});

// ---------------------------------------------------------------- migrate
describe('migrate v4 -> v5', () => {
  it('an old v4 save gets prop defaults and keeps its data', () => {
    const s = migrate({ schemaVersion: 4, caps: 123, hoboName: 'Lord Bob' });
    expect(s.schemaVersion).toBeGreaterThanOrEqual(5); // later versions bump it (v6: Phase 3a looks)
    expect(s.caps).toBe(123);
    expect(s.placedProps).toEqual({});
    expect(s.entitlements).toEqual({ pro: false, source: null });
  });

  it('garbage placements are dropped', () => {
    const s = migrate({
      schemaVersion: 5,
      placedProps: {
        moon: 'harmonica', // unknown anchor
        sky: 'ghost', // unknown prop
        ground_right: 'financial_pages', // not allowed at this anchor
        bench_left: 'harmonica',
        bench_right: 'harmonica', // duplicate
        ground_left: 42, // not a string
      },
    });
    expect(s.placedProps).toEqual({ bench_left: 'harmonica' });
    expect(migrate({ placedProps: 'nope' }).placedProps).toEqual({});
  });

  it('Pro props are kept when Pro is off', () => {
    const s = migrate({ placedProps: { bench_right: 'harmonica', bench_left: 'financial_pages' }, entitlements: { pro: false } });
    expect(s.placedProps).toEqual({ bench_right: 'harmonica', bench_left: 'financial_pages' });
    expect(visibleProps(s).map((v) => v.prop.id)).toEqual(['financial_pages']);
  });

  it('entitlements are cleaned', () => {
    expect(migrate({ entitlements: { pro: true, source: 'dev' } }).entitlements).toEqual({ pro: true, source: 'dev' });
    expect(migrate({ entitlements: { pro: 'yes', source: 'dev' } }).entitlements).toEqual({ pro: false, source: null });
    expect(migrate({ entitlements: { pro: true, source: 'hacker' } }).entitlements).toEqual({ pro: true, source: null });
    expect(migrate(null).entitlements).toEqual({ pro: false, source: null });
  });
});

// ---------------------------------------------------------------- art
describe('art fallback', () => {
  afterEach(() => {
    for (const k of Object.keys(PROP_ART)) delete PROP_ART[k];
    for (const k of Object.keys(POSE_ART)) delete POSE_ART[k as HoboPose];
  });

  it('uses the SVG drawing when there is no image (every prop has one)', () => {
    for (const p of PROPS) {
      expect(propVisual(p)).toEqual({ kind: 'svg', id: p.id, active: false });
      expect(propVisual(p, true)).toEqual({ kind: 'svg', id: p.id, active: true });
    }
    expect(poseArt('read')).toBeUndefined();
  });

  it('falls back to the emoji when a prop has no drawing', () => {
    const made = { ...findProp('harmonica')!, id: 'no_art_yet' };
    expect(propVisual(made)).toEqual({ kind: 'emoji', emoji: made.emoji });
  });

  it('uses the image when added: active frame first, then idle frame', () => {
    PROP_ART.harmonica = 1;
    const h = findProp('harmonica')!;
    expect(propVisual(h)).toEqual({ kind: 'image', source: 1 });
    expect(propVisual(h, true)).toEqual({ kind: 'image', source: 1 });
    PROP_ART.harmonica_active = 2;
    expect(propVisual(h, true)).toEqual({ kind: 'image', source: 2 });
    expect(propVisual(h, false)).toEqual({ kind: 'image', source: 1 });
    POSE_ART.read = 3;
    expect(poseArt('read')).toBe(3);
  });
});
