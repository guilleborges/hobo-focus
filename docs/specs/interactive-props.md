# Spec: Interactive props (Phase 2.6)

Owner: product-manager. Builders: expo-react-native-expert (state, engine, Spot section, Settings toggle), ui-designer (poses, prop animation, Props UI, Club sheet), game-developer (`src/data/props.ts` content), test-automator (section 9 tests).
Runs in **Expo Go** (no billing yet). Real purchases come in Phase 4 (see `monetization.md`).

**Idea:** the user places objects in the park scene. Sir Reginald (or the active buddy) *uses* them: a pose, a short line, a sound, and a small animation on the object. One prop is free for everyone (a teaser); all others are Pro. Adding a prop later = adding one data entry. Adding a new kind of movement = adding one pose.

---

## 1. Key decisions

1. **No caps for props.** The free teaser is free for everyone. Pro props are free to place for Pro users. Reason: simplest to build and understand, and `monetization.md` says Pro never touches the caps economy. So `PropDef` has **no price** and there is **no `ownedProps`** list: "can use" is worked out from `pro` + `isPro(state)`.
2. **Props are a new layer, separate from decor.** Existing cap decor (Yesterday's News, Fire Barrel, Kevin, Crackly Radio...) stays exactly as it is, free and static. Prop ids must never reuse decor ids ("nothing free becomes Pro").
3. **Pro expires: placed Pro props are hidden, not deleted.** They vanish from the scene, but their spot is remembered and they come back if Pro comes back. Spot shows them with a Pro badge and "Resting until you rejoin the Club." No crash, no lost data (same as the `monetization.md` edge-case rule).
4. **Focus is sacred.** While a focus session runs, props can only do tiny silent sleep moves. No speech, no sound, no paywall.
5. **Pro toggle for testing:** Settings row **"Pro (testing)"**, shown only when `__DEV__` is true (true in Expo Go). Removed when billing ships in Phase 4.

---

## 2. User stories and acceptance criteria

**US1. As a free user, I can place the free prop and watch Sir Reginald use it.**
- Spot tab has a **Props** section listing every prop: emoji, name, blurb.
- The free prop has a **Place** button. Tapping it puts the prop in the scene at its first free allowed anchor.
- Within 40 s of the Bench being idle (no timer, app open), the hobo plays an `idle` interaction of a placed prop, or tapping the prop plays a `tap_prop` interaction right away.
- An interaction shows the pose, a speech line (if any), plays its sound (if sound is on), animates the prop, then returns to the normal pose after `durationMs`.

**US2. As a free user, I see Pro props but they are clearly locked.**
- Pro props show a small gold monocle **Pro** badge and no Place button.
- Tapping a locked prop opens the **"Sir Reginald's Private Club"** sheet (section 6). One tap dismisses it.
- The reducer refuses `PLACE_PROP` for a Pro prop when `isPro(state)` is false (state unchanged).

**US3. As a Pro user, I can place up to 3 props and swap them.**
- Any prop can be placed. At most `MAX_PLACED_PROPS = 3` props, one per anchor, each prop at most once.
- If all allowed anchors of a prop are taken, or 3 props are placed, a dialog asks which placed prop to replace (or Cancel).
- **Remove** takes a prop out of the scene. Placing/removing is instant and saved.

**US4. As anyone focusing, props never distract me.**
- During focus: no speech bubbles from props, no prop sounds, no Club sheet, no idle timer. Only `during_focus` interactions (pose `sleep`), at most once every 3 minutes.
- Tapping a prop during focus does nothing except a tiny wiggle (no sound).
- The Props section is read-only during focus with the note "Rearranging after the session."

**US5. As the owner, I can test Pro without billing.**
- Settings has a "Pro (testing)" switch (dev builds only) with caption "Testing only. Real membership arrives later."
- Turning it off hides placed Pro props; turning it on brings them back in the same spots.

**US6. As the owner, I can add new props easily.** Adding one entry to `PROPS` makes it appear in Spot and work in the scene, with no other code change (section 10).

---

## 3. Types (exact, `src/props/types.ts`)

```ts
import type { PropSound, SfxEvent } from '../sound/sfx';

/** Named spots in the scene. One prop per anchor. */
export type AnchorId =
  | 'ground_left'   // grass in front of the shelter, left of the bench
  | 'ground_right'  // grass right of the bench, in front of the light
  | 'bench_left'    // on the bench seat, left of the hobo
  | 'bench_right'   // on the bench seat, right of the hobo
  | 'sky';          // floating/hanging, top center-left (below the speech bubble area)

export const ANCHORS: AnchorId[] = ['ground_left', 'ground_right', 'bench_left', 'bench_right', 'sky'];

/** When an interaction may play. */
export type Trigger =
  | 'tap_prop'     // user tapped this prop (awake only)
  | 'tap_hobo'     // user tapped the hobo (awake only)
  | 'idle'         // idle timer while awake on the Bench
  | 'focus_start'  // the moment a focus session starts (silent, <= 3000 ms)
  | 'during_focus' // rare, silent, sleep-compatible move while focusing
  | 'break'        // a break starts
  | 'reward'       // reward modal closed after a successful session
  | 'fail';        // fail modal closed after a failed session

/** Body poses. Adding a pose = add it here + one entry in POSES (src/props/poses.ts). */
export type HoboPose =
  | 'sit' | 'sleep' | 'read' | 'play_music' | 'eat' | 'drink' | 'wave' | 'dance'
  | 'stretch' | 'pet' | 'warm_hands' | 'point' | 'celebrate' | 'sulk';

/** Small animation on the prop itself. */
export type PropAnim = 'none' | 'wiggle' | 'bounce' | 'glow' | 'spin' | 'float';

export interface Interaction {
  id: string;            // unique inside the prop, e.g. 'read_headlines'
  trigger: Trigger;
  pose: HoboPose;
  durationMs: number;    // 1500..8000 (focus_start <= 3000)
  lines?: string[];      // first person, <= 70 chars, fits every buddy (no he/she)
  buddyLines?: Partial<Record<string, string[]>>; // buddy id -> lines that replace `lines` for that buddy
  sfx?: SfxEvent | PropSound;
  propAnim?: PropAnim;   // default 'none'
  weight: number;        // > 0, relative chance among eligible interactions
  cooldownMs: number;    // >= 0, this interaction can't play again before this
}

export interface PropDef {
  id: string;            // never reuse a decor id; also the art file key
  name: string;
  emoji: string;         // placeholder art until PROP_ART has an image
  blurb: string;         // <= 60 chars, shown in Spot
  pro: boolean;          // exactly ONE prop in PROPS has pro: false
  anchors: AnchorId[];   // allowed spots, first = preferred
  interactions: Interaction[]; // 2..4, at least one 'tap_prop'
}

/** One entry per pose (src/props/poses.ts, ui-designer). Placeholder look until real art. */
export interface PoseDef {
  awake: boolean;        // false only for 'sleep'
  eyes: 'open' | 'closed';
  badge: string;         // small emoji shown by the hobo, e.g. 'read' -> '📖'
  body: 'none' | 'bob' | 'sway' | 'hop' | 'shake' | 'lean';
}
export type PoseTable = Record<HoboPose, PoseDef>; // TypeScript forces one entry per pose
```

**Files:** `src/props/types.ts` (above), `src/data/props.ts` (`export const PROPS: PropDef[]`, `findProp(id)`, `MAX_PLACED_PROPS = 3`, `FOCUS_PROP_GAP_MS = 180_000`), `src/props/poses.ts` (`POSES: PoseTable`), `src/props/engine.ts` (pure logic, section 4), `src/props/art.ts` (section 10), `src/state/pro.ts` (`isPro(state)`, `canUseProp(state, prop)`).

---

## 4. Behavior engine (`src/props/engine.ts`, pure and testable)

```ts
export interface EngineCtx {
  trigger: Trigger;
  placed: PropDef[];            // only visible props (Pro props hidden if not Pro)
  focusing: boolean;
  now: number;
  lastPlayed: Record<string, number>; // `${propId}:${interactionId}` -> time, in memory only (not saved)
  onlyPropId?: string;          // tap_prop: just this prop
}
export function eligible(ctx: EngineCtx): { prop: PropDef; ix: Interaction }[];
export function pick(list: { prop: PropDef; ix: Interaction }[], rand: () => number): { prop: PropDef; ix: Interaction } | null;
export function lineFor(ix: Interaction, buddyId: string, rand: () => number): string | undefined;
```

Rules:
1. **Eligible** = placed + trigger matches + cooldown passed (`now - lastPlayed >= cooldownMs`). While `focusing`, only `focus_start` and `during_focus` are eligible, and they play with **no line and no sfx** even if data has them.
2. **Pick** = weighted random by `weight`. Nothing eligible = do nothing.
3. **One at a time.** A new interaction never interrupts one that is playing. Exception: `tap_prop` and `tap_hobo` while nothing plays.
4. **Tap a prop (awake):** plays one of that prop's `tap_prop` interactions, ignoring cooldown (taps should always respond). If one is already playing, the tapped prop just wiggles.
5. **Tap the hobo (awake):** if a `tap_hobo` interaction is eligible, 40% chance it plays; otherwise the existing quote/buddy line shows as today.
6. **Idle:** when awake on the Bench with the app in the foreground and no interaction or speech showing, a timer fires every random **20-40 s** and plays an `idle` interaction. Also runs during breaks.
7. **During focus:** at most one `during_focus` interaction every `FOCUS_PROP_GAP_MS` (3 min). Pose must be `sleep`.
8. **End:** after `durationMs`, pose returns to the base pose (`sleep` while focusing, otherwise `sit`), the bubble clears, the prop anim stops.
9. **Lines:** `buddyLines[activeBuddy]` if present, else `lines`, random choice. Works for every buddy: all buddies can use all props.
10. **Reduce motion** (phone accessibility setting): skip prop anim and body motion, keep pose badge and line.
11. Leaving the Bench screen or app stops the current interaction and the idle timer.

The hook `usePropDirector()` (builder) wires the engine to the timer and passes `pose`, `speech`, `propAnims` and `onPressProp` into `HoboScene`.

---

## 5. Placement and state

**State (schema 5)**, added to `State` in `store.tsx`:
```ts
placedProps: Partial<Record<AnchorId, string>>; // anchor -> prop id
entitlements: { pro: boolean; source: 'dev' | null }; // Phase 4 adds store sources
```
**Defaults / `migrate()`:** `placedProps: {}`, `entitlements: { pro: false, source: null }`. When loading, drop entries with an unknown anchor, an unknown prop id, a prop at an anchor it doesn't allow, or a duplicate prop. **Never** drop Pro props because Pro is off (they're just hidden).

**Actions:**
- `PLACE_PROP { propId; anchor?: AnchorId; replace?: AnchorId }`: refused if prop unknown, Pro without `isPro`, focusing, or no room. No `anchor` = first free allowed anchor. `replace` removes that anchor's prop first.
- `REMOVE_PROP { anchor }`: refused while focusing.
- `SET_PRO { on: boolean }`: dev toggle only (`source: 'dev'`).

**Visible props** = `placedProps` filtered by `canUseProp(state, prop)`. "Placed count" for the 3-prop limit counts **visible** props only, so an ex-Pro user can still place the free prop.

**Spot UI (ui-designer):** a "Props" section after decor. Order: free prop first, then Pro. Each row: emoji, name, blurb, button **Place** / **Remove** / **Pro** badge. Placed props show a small "In the park" tag. `RESET` clears everything, Pro toggle included.

---

## 6. Pro gating UX

- Locked props always visible with the gold monocle Pro badge (same badge as `monetization.md`).
- Tap locked prop -> bottom sheet **"Sir Reginald's Private Club"**: prop emoji + name, then: "Members only. The doorman is a pigeon, but he is very strict." Small grey note: "Pro (testing): real membership arrives later." Buttons: **Maybe later** (closes) and, in dev only, **Open Settings**.
- Never shown during focus, pause, auto-start countdown, or on reward/fail modals (Props section is read-only then anyway).
- Ex-Pro placed props: shown in Spot with "Resting until you rejoin the Club."

---

## 7. Content request for game-developer (`src/data/props.ts`)

**8 props: 1 free teaser + 7 Pro**, each with 2-4 interactions, at least one `tap_prop`, and at least one of `idle` or `reward`. At most 3 props should have a `during_focus` interaction. Free teaser should be simple and charming so users "get it" (suggested: a newspaper).

Humor rule: schemer, fake dignity, big plans, secret luxury taste. **Never** poverty, hunger, cold, suffering, addiction, illness. **No alcohol**: "drink" is tea, lemonade or "vintage tap water". Fire props are cozy luxury (marshmallows, "fireside chat"), never "I'm freezing".

Ideas (game-developer picks, renames, writes lines; ux-microcopy-reviewer checks):
- **The Financial Pages** (free): `read` "Stocks are up. Mine. Metaphorically."
- **Harmonica**: `play_music` + `prop:harmonica`, `celebrate` on reward.
- **Pigeon Feeder** (Kevin's restaurant): `pet`, "Kevin, the tasting menu."
- **Chess Board vs Himself**: `point` "Checkmate. I let me win."
- **Stock Ticker Radio** (fake): `dance` / `sulk` on fail ("Markets dipped. Not my fault.").
- **Tiny Tea Set**: `drink` with raised pinky.
- **Branch Gym**: `stretch`, "Membership: free. Results: priceless."
- **Marshmallow Fire Pit**: `warm_hands` framed as toasting, "Golden brown. Like my future."

game-developer also lists the new `prop:*` sound keys used (section 8).

---

## 8. Sound

`src/sound/sfx.ts` stays the single place for sound:
```ts
export type PropSound = `prop:${string}`; // e.g. 'prop:harmonica', 'prop:pigeon_coo'
export function playSfx(event: SfxEvent | PropSound): void
```
- Data can use any `prop:` key without editing `sfx.ts`. In Phase 2.5, `sfx.ts` gets a map from keys to sound files; a key with no file is **silent, never a crash**.
- Prop sounds obey the Settings sound switch and are never played during focus (engine rule 1).

---

## 9. Tests (test-automator)

- Data: unique prop ids; no id equals a decor/seasonal id; exactly one `pro: false`; 2-4 interactions each with unique ids; every prop has a `tap_prop`; `weight > 0`; `cooldownMs >= 0`; `durationMs` 1500-8000 (`focus_start` <= 3000); every `during_focus` has pose `sleep`; lines <= 70 chars; `anchors` non-empty and valid; `buddyLines` keys are real buddy ids.
- Every `HoboPose` has a `POSES` entry (typecheck covers this).
- Engine: cooldown respected; weights respected (seeded rand); while focusing only focus triggers, with no line/sfx; `buddyLines` win for that buddy.
- Reducer: Pro prop refused when not Pro; max 3; one prop per anchor; no duplicates; place/remove refused while focusing; `replace` works; toggling Pro hides/shows without changing `placedProps`.
- `migrate()`: old save gets defaults; garbage entries dropped; Pro props kept when Pro is off.
- **Pro on/off gives identical caps** for the same session (monetization rule).

---

## 10. Recipe: add a new prop later (for the owner)

1. Open `src/data/props.ts` and copy an existing prop entry.
2. Give it a new `id`, `name`, `emoji`, `blurb`, `pro: true`, and the `anchors` it fits.
3. Write 2-4 `interactions` (pick a `trigger`, a `pose` from the list, a few `lines`, an optional `prop:` sound).
4. Run `npm test` and `npm run typecheck`. The data tests tell you exactly what's wrong.
5. Open the app, Spot -> Props, place it, tap it. Done.

**New pose:** add the name to `HoboPose`, then one entry in `POSES` (TypeScript shows an error until you do).

**Real art (Phase 4):** `src/props/art.ts` holds `PROP_ART: Partial<Record<string, ImageSourcePropType>>` (key = prop id, file `assets/props/<id>.png`) and `POSE_ART: Partial<Record<HoboPose, ImageSourcePropType>>` (file `assets/poses/<pose>.png`, later per buddy). If an image is missing, the emoji / placeholder pose is used, so art can arrive one piece at a time.

---

## 11. Out of scope

Walking between anchors, props reacting to each other, dragging props freely, caps prices for props, real billing (Phase 4), prop-specific achievements.
