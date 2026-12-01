# Hobodoro Style Guide (art brief)

Owner: ui-designer. Use this as the brief for an illustrator or AI image tool (Phase 4 real art).
Code sources: `src/theme.ts`, `src/components/HoboScene.tsx`, `src/data/*.ts`. If data and this guide disagree, the data files win for names/ids; this guide wins for looks.

---

## 1. Art direction

Hobodoro is a small, warm park corner seen through the eyes of a gentleman who believes he owns it.
Think hand-inked storybook: soft rounded shapes, slightly wobbly ink outlines, flat color with one soft shadow tone, a little paper grain.
Everything Sir Reginald owns is humble, but he presents it like a luxury catalog: a pizza-box "Mona Lisa" hangs with museum pride.
The scene is cozy and calm (the user is focusing), the jokes live in the details and expressions.
Cat On Chair is the mood reference (cozy, hand-drawn, rich colors) only. Do not copy its layout, characters, room framing or item designs: our world is outdoors, horizontal (bench + skyline), paper-and-cardboard textured.

**Three adjectives:** cozy, dignified, mischievous.

**Do**
- Fake dignity: straight posture, raised pinky, monocle-squint, chin up.
- Big plans: blueprints on napkins, a "CEO" sign on the bench.
- Secret luxury taste: caviar tin, silk ribbon, gold details on cheap things.
- Clean, cheerful characters. Patches and mismatched clothes are style, not damage.

**Avoid (humor rule)**
- Any joke about poverty, hunger, cold, sickness, suffering or being pitied.
- Dirt, stains, flies, smell lines, rot as the punchline. Trash items look funny-gross at most (a cartoon rat with an attitude), never filthy.
- Bottles, cans of alcohol, cigarettes, pills, needles. Bottle caps are always plain, generic soda-style caps.
- Sad, sunken or scary faces; mental illness jokes; real brand logos (the "Rolex" is spelled ROLECKS).
- Photo-realism, 3D render look, glossy gradients, neon.

---

## 2. Palette

### UI colors (current `src/theme.ts`)
| Token | Hex | Role |
|---|---|---|
| `bg` | `#F4ECDD` | Old-paper app background, also adaptive icon background |
| `card` | `#FFF8EC` | Cards, modals, speech bubbles on light screens |
| `ink` | `#3B2F25` | Main text AND the art outline color (never pure black) |
| `inkSoft` | `#7A6A58` | Secondary text, captions |
| `accent` | `#D9663B` | Rusty orange: main buttons, active tab, highlights |
| `accentDark` | `#A9482A` | Pressed buttons, accent text on light bg |
| `green` | `#6B8F5E` | Success, break mode, "common" rarity |
| `line` | `#E2D5BF` | Dividers, card borders |
| `cap` | `#C9A227` | Bottle-cap coin gold |

Rarity (from `catalog.ts`): trash `#8A8A7A`, common `#6B8F5E`, rare `#3F7CC4`, legendary `#D39A1C`. Use as a soft glow/badge behind item art, never inside the item.

### Scene colors (current `HoboScene.tsx`, plus suggested sunset ground)
| Layer | Day (6-17h) | Sunset (17-20h) | Night (20-6h) |
|---|---|---|---|
| Sky | `#BFE0EE` | `#F2B880` | `#2E3557` |
| Far skyline | `#9DB8C4` | `#B98A6E` | `#1F2440` (+ warm lit windows `#FFD98A`) |
| Grass | `#8BAA6A` | `#9A9A62` (new) | `#4E5A3E` |
| Path | `#CDBB98` | `#D4A982` (new) | `#6E665A` |
| Sun / moon | `#FFE38A` | `#FFB866` (new, low sun) | `#F4ECDD` moon |
| Bench wood | `#9C6840` seat, `#8A5A36` back, `#3D3530` legs | same | same, 20% darker |

### Suggested additions (add to `theme.ts` when art lands)
- `night: '#2E3557'` and `cardNight: '#3A4268'` for future dark screens.
- `danger: '#B5473A'` for fail/give-up (distinct from accent).
- `letter: '#C9A47A'` cardboard brown, `letterInk: '#4A3422'` marker text.
- **Tag palette (8, for Tasks):** `#D9663B` rust, `#C9A227` mustard, `#6B8F5E` moss, `#4F9A94` teal, `#3F7CC4` blue, `#7D5BA6` plum, `#C25B7A` rose, `#8A6E52` cocoa. All readable with white text at 14sp bold.

### Typography and spacing
- Text: system font (Roboto) bold for headings, regular for body. Optional later: one rounded hand-lettered display font (e.g. "Fredoka" or "Baloo 2", via `expo-font`) for titles and the letter only.
- Sizes: title 22, heading 18, body 15, caption 12. Spacing scale 4 / 8 / 12 / 16 / 24. Card radius 16, scene radius 24.

### Cardboard letter look
Torn-edge cardboard rectangle (`letter` color, visible corrugation lines at 8% opacity), text in `letterInk` as if written in marker, a wax seal made from a bottle cap, signature "Sir R." with a flourish. Slight 1-2 degree tilt.

### Tone of voice (examples)
- Good: "I am not napping. I am strategizing horizontally." / "Overtime! He's billing this to the city."
- Bad: anything that asks the user to feel sorry for him.

---

## 3. Character sheets

**Shared rules for all characters:** chibi-ish proportions (head ~1/3 of height), seated on the bench by default, same outline weight and light direction as items, big readable silhouette at 120dp tall. Each one has a unique hat/hair shape so they read at thumbnail size.

### Sir Reginald (default, `reginald`)
- **Silhouette:** round body, slouchy red knit beanie with a cream pom-pom, big fluffy grey beard, little round nose. Reads as "pear with a cherry on top".
- **Outfit:** long brown overcoat `#6B5440` with one green elbow patch `#8FA05E`, mismatched buttons, red scarf, fingerless gloves, boots. Beanie `#C44536` with a `#F1E4C8` pom-pom and a pigeon feather tucked in the fold. Skin `#E9B98F`, beard `#9A9184`.
- **Signature prop:** monocle on a string (a bottle-cap rim). Second prop: tiny caviar tin he hides.
- **Expressions:** smug half-lidded, fake-offended (one eyebrow up), delighted (eyes closed, rosy cheeks), plotting (finger-steeple), asleep (mouth open, tiny drool-free smile).
- **Decision (owner):** Sir Reginald keeps the **red beanie** he wears in the app today (`hatStyle: 'beanie'` in `src/data/buddies.ts`). No top hat for him; Duchess Fifi owns the only top hat in the club.

### Little Tony (`tony`)
Small and square, red baseball cap `#C0392B` worn forward, navy suit jacket `#2C3E50` too big at the sleeves, oversized tie, no beard, skin `#C68642`. Prop: a clipboard / "business card" (a cereal box flap). Expressions: hustling grin, finger-guns, frantic pitch, sulky pout.

### Captain Doug (`doug`)
Broad and barrel-chested, white captain's cap `#F5F5F5` with a cap-badge, navy peacoat `#1F4E79`, short white beard `#D9D9D9`, skin `#F1C27D`. Prop: spyglass (paper-towel tube), sometimes a shopping-cart "helm". Expressions: squinting at horizon, saluting, alarmed "man overboard", proud.

### Professor Gus (`gus`)
Tall and thin, no hat, wild white hair and beard `#F0F0F0`, olive cardigan `#7F8C5A`, round glasses, skin `#8D5524`. Prop: pizza-box chalkboard with a nonsense diagram + chalk. Expressions: "eureka" finger up, thinking face, smug lecture, confused.

### Lady Marmalade Pemberton (`marmalade`)
Dramatic hourglass silhouette, purple knit beanie `#8E44AD` with a big fake flower, orange feather boa coat `#D35400`, no beard, skin `#FFDBAC`. Prop: opera fan (folded newspaper) and a rolled-up program. Expressions: mid-aria (mouth O, arms wide), bowing, offended diva, dreamy.

### Duchess Fifi (`fifi`)
Elegant and upright, small pink top hat `#F8C8DC` with veil, white long coat `#ECF0F1`, pearl necklace (gumballs), no beard, skin `#E0AC69`. Prop: "crystal" tin can with a straw, pinky raised. Expressions: unimpressed side-eye, gracious wave, scandalised gasp, serene.

### Required poses (every character)
| Pose id | When | Notes |
|---|---|---|
| `idle` | Bench, not focusing | Seated upright, eyes open, slight smirk |
| `sleeping` | Focus running | Head tilted, eyes closed, hat over one eye |
| `celebrating` | Reward modal | Arms up or presenting the gift, eyes sparkling |
| `annoyed` | Give up / trash | Arms crossed, puff of steam, frown (comic, not sad) |
| `break` | Break running | Relaxed, reading a newspaper or sipping from a tin cup |
| `holding` | Shop/Stash preview | One hand out, palm up; item is drawn separately and placed on the palm |

### Animation notes
- **Breathing loop:** whole body scaleY 1.00 to 1.04, sine ease; 1.8 s each way asleep, 1.2 s awake (matches current code). Anchor at the feet so he doesn't float.
- **Zzz:** three "Z"s in hand-lettered `card` color, rising 40dp and drifting right 16dp over 2.4 s, fade in/out. Can stay as code text, or a `zzz.png`.
- **Blink:** awake only, eyes swap to the `sleeping` eye shape for 120 ms every 3-6 s (random). Needs a separate `eyes_closed` overlay or a full blink frame.
- **Celebrate:** one 300 ms hop (translateY -12dp) + item pops in scale 0 to 1.1 to 1.
- Keep everything on `useNativeDriver: true` (transform/opacity only). Respect reduced-motion: skip hops, keep breathing.

---

## 4. Asset list

Sizes are the **@3x master** in px (dp x 3). Export @1x and @2x from it (section 5). "Transp." = transparent background.

### Characters (6 buddies x 6 poses = 36 files)
| Asset | Filename | @3x px | Transp. |
|---|---|---|---|
| Buddy pose | `assets/buddies/<id>_<pose>.png` e.g. `reginald_sleeping.png` | 480x600 | yes |
| Blink overlay | `assets/buddies/<id>_eyes_closed.png` | 480x600 | yes |
| Buddy portrait (shop card) | `assets/buddies/<id>_portrait.png` | 384x384 | yes |
ids: `reginald`, `tony`, `doug`, `gus`, `marmalade`, `fifi`. poses: `idle`, `sleeping`, `celebrating`, `annoyed`, `break`, `holding`.

### Gifts and trash (`assets/items/`, all 384x384, transparent)
| Rarity | Files |
|---|---|
| Common | `sandwich.png`, `sock.png`, `pizza.png`, `duck.png`, `ticket.png`, `umbrella.png` |
| Rare | `airpod.png` (generic white earbud, no logo), `key.png`, `ring.png`, `trophy.png` |
| Legendary | `rolex.png` (spelled ROLECKS on the dial), `feather.png` |
| Trash | `peel.png`, `wetpaper.png`, `rat.png`, `gum.png` |
**Naming rule (decided):** every asset file is named by its **data id** from `src/data/` (e.g. `assets/items/sandwich.png` for id `sandwich`). This lets the code find art with no lookup table.

### Decor (`assets/decor/`, transparent)
| Slot (scene size) | Files | @3x px |
|---|---|---|
| Shelter (behind bench, left) | `box.png`, `tent.png`, `mansion.png`, `s_giftmansion.png`, `s_castle.png` | 540x540 |
| Seat (center) | `bench.png`, `cart.png`, `armchair.png`, `s_flamingo.png` | 600x360 |
| Light (right) | `candle.png`, `barrel.png`, `lights.png`, `s_chestnuts.png`, `s_pumpkin.png` | 240x300 |
| Floor (under bench) | `newspaper.png`, `rug.png`, `persian.png` | 540x180 |
| Extra (right, raised) | `pigeon.png`, `plant.png`, `radio.png`, `painting.png`, `s_tinsel.png`, `s_snowman.png`, `s_furcoat.png`, `s_parasol.png` | 300x300 |
| Shop thumbnail (every decor) | `assets/decor/thumbs/<id>.png` | 384x384 |
Same rule: file name = data id. `s_` prefix = seasonal (it is part of the id). Note: Tinsel Scarf and Fake Fur Coat are "extra" decor; draw them on a little coat stand so they make sense in the scene.

### Mystery boxes (`assets/boxes/`, transparent)
| Asset | Filename | @3x px |
|---|---|---|
| Dumpster Surprise closed / open | `dumpster.png`, `dumpster_open.png` (cartoon mini-bin with a bow, clean) | 384x384 |
| Fancy Hamper closed / open | `hamper.png`, `hamper_open.png` (wicker, silk ribbon) | 384x384 |

### Scene layers (`assets/scene/`, stacked back to front)
| Layer | Filename | @3x px | Transp. |
|---|---|---|---|
| Sky | `sky_day.png`, `sky_sunset.png`, `sky_night.png` | 1290x960 | no |
| Sun / moon | `sun.png`, `sun_low.png`, `moon.png` | 180x180 | yes |
| Stars (night only) | `stars.png` | 1290x480 | yes |
| Skyline | `skyline_day.png`, `skyline_sunset.png`, `skyline_night.png` | 1290x420 | yes |
| Ground (grass + path) | `ground_day.png`, `ground_sunset.png`, `ground_night.png` | 1290x260 | yes (top edge) |
| Zzz | `zzz.png` | 120x120 | yes |
Scene is ~430x320dp; keep the important stuff in the middle 360dp (phones crop the sides).

### UI and brand
| Asset | Filename | @3x px | Transp. |
|---|---|---|---|
| Tab icons | `assets/ui/tab_bench.png`, `tab_tasks.png`, `tab_stash.png`, `tab_spot.png`, `tab_log.png` | 72x72 | yes, single color `ink` (tinted in code) |
| Bottle-cap coin | `assets/ui/cap_coin.png` (+ `cap_coin_large.png` 288x288 for rewards) | 72x72 | yes |
| Letter background | `assets/ui/cardboard_letter.png` | 1080x1440 | yes (torn edges) |
| Wax seal | `assets/ui/cap_seal.png` | 180x180 | yes |
| App icon (+ 3 Pro alternates) | `assets/icons/<id>.png` (`classic`, `night`, `sunday`, `doorman`; made by `scripts/art/gen_icons.py`) | 1024x1024 | no |
| Adaptive icon foreground | `assets/icons/<id>-foreground.png` | 1024x1024 | yes (keep inside the 66 dp safe circle) |
| Adaptive icon background | `assets/icons/<id>-background.png` | 1024x1024 | no |
| Adaptive icon monochrome | `assets/icons/<id>-monochrome.png` | 1024x1024 | yes, white shape only |
| Splash image | `assets/splash-icon.png` | 1024x1024 | yes (shown on `#F4ECDD`) |
| Play Store icon | `store/play_icon_512.png` | 512x512 | no |
| Play feature graphic | `store/feature_graphic.png` | 1024x500 | no (JPG/PNG, no alpha) |
| Favicon (web only) | `assets/favicon.png` | 48x48 | yes |
App icon idea: Sir Reginald's head with red beanie + monocle, asleep, a tiny tomato-timer "Z" bubble. No text.

### Props & poses (interactive props, spec `docs/specs/interactive-props.md`)
Props sit at 5 scene anchors (ground left/right, bench left/right, sky) in a 48dp box; poses swap the whole character. Until a file exists the code shows the prop emoji / the drawn placeholder hobo (`src/props/art.ts`), so art can arrive one piece at a time.

| Asset | Filename | @3x px | Transp. |
|---|---|---|---|
| Prop, idle frame | `assets/props/<propId>.png` e.g. `harmonica.png` | 144x144 | yes |
| Prop, in-use frame (optional: glowing, open, lit...) | `assets/props/<propId>_active.png` | 144x144 | yes |
| Pose (full character) | `assets/poses/<pose>.png` e.g. `read.png` (later per buddy: `<buddyId>_<pose>.png`) | 480x600 | yes |
| Spot list thumbnail | `assets/props/thumbs/<propId>.png` | 384x384 | yes |

- **Prop ids:** exactly the `id` in `src/data/props.ts`. Draw the prop "sitting" on the canvas bottom (ground/bench props) or centered (sky props), with the small ground shadow for ground/bench.
- **Poses (14):** `sit`, `sleep`, `read`, `play_music`, `eat`, `drink`, `wave`, `dance`, `stretch`, `pet`, `warm_hands`, `point`, `celebrate`, `sulk`. Same canvas and seat line (85% down) as buddy poses so swaps don't jump. Hands should be empty or hold a generic shape: the prop itself is drawn separately. Keep `sulk` comic (arms crossed, puff of steam), never sad.
- **Motion is code, not art:** body bob/sway/hop/shake/lean and prop wiggle/bounce/glow/spin/float are transforms, so one still frame per pose/prop is enough.
- After adding a file, add one `require` line in `src/props/art.ts` (`PROP_ART` / `POSE_ART`).

### Provisional art pipeline (what the app draws today)

Until the final PNGs exist, every picture in the app is an SVG drawn by small Python scripts in `scripts/art/`, in one shared style. Nothing in this folder ships with the app: the scripts write TypeScript files that the app imports.

- `scripts/art/common.py`: the shared style (ink `#3B2F25`, outline widths, palette, one shadow tone, light from the top-left, drawing helpers). Change the look here and every drawing follows.
- `scripts/art/gen_characters.py` writes `src/art/characters/poses.generated.ts`: 14 poses on a 480x600 canvas (no bench, seat line at y≈400), with color tokens that `src/art/characters/compose.ts` fills in from each buddy's `look`, plus each buddy's extras (monocle, tie...). Drawn by `<HoboArt pose look buddyId width />`.
- `scripts/art/gen_scene.py` writes `src/art/scene/scene.generated.ts`: the 3 park backgrounds (1200x880, by time of day), the bench, every decor item, every prop (idle + active) and the mystery boxes. Drawn by `<Background>`, `<Bench>`, `<DecorArt>`, `<PropArt>`, `<MysteryArt>` in `src/art/SceneArt.tsx`.
- Regenerate after editing a script (from anywhere):
  ```
  python3 -I scripts/art/gen_characters.py
  python3 -I scripts/art/gen_scene.py
  ```
  `gen_scene.py` also checks the ids against `src/data/` and lists any item without a drawing.
- **Adding art for a new decor item or prop:** first add it to `src/data/` (catalog, seasonal or props). Then in `gen_scene.py` write a small drawing function and add one line to the registry: `DECOR_FNS` (`'id': (SQUARE, fn)`, or `SHELTER` for shelters), `SEAT_FNS` for seats, `PROP_FNS` (`'id': (idle_fn, active_fn)`) or `MYSTERY_FNS`. Regenerate. Until then the app shows the item's emoji, so nothing breaks.
- **Where things sit in the scene:** `src/components/HoboScene.tsx` (`sceneLayout`) places everything in background units, so the scene looks the same at any height. Shelter bottom-left, extra on the grass right of the bench, light bottom-right in front, floor under the bench, seat + character in the bench frame, props at the 5 anchors.
- **Rules for drawn text:** no `&` in text on drawings (the app's SVG renderer shows `&amp;` literally); the generator swaps it for `+`.
- **Replacing with final art later:** either edit/paste the SVG under the same id, or switch to PNGs (`src/props/art.ts` explains both for props and poses). Web previews draw each SVG as one image; phones use react-native-svg.

---

## 5. Technical export rules (Expo / Android)

- **Format:** PNG-24 with transparency. WebP (lossless or quality 90) is fine for big backgrounds to save space. No SVG for illustrations.
- **Density files:** React Native picks the right one automatically: `half_sandwich.png` (@1x), `half_sandwich@2x.png`, `half_sandwich@3x.png` side by side; code uses `require('../../assets/items/half_sandwich.png')`. Draw at @3x (or bigger, then scale down), export @2x = 66.7%, @1x = 33.3%.
- **Not density-scaled:** icon, adaptive icons, splash, store images: one file each at the size in the table.
- **Max sizes:** no single image above 1290px wide or 500 KB; items under 80 KB at @3x. Whole `assets/` folder target under 15 MB. Run through TinyPNG/Squoosh before committing.
- **Canvas rules:** every item centered on its square canvas with ~8% empty margin; characters share one canvas size with the feet/seat line at the same y (85% down) so poses swap without jumping.
- **Adaptive icon safe zone:** Android crops the 1024 canvas into circles/squircles. Keep the important art inside the central **66% circle (~676px diameter)**; the outer area may be cut off or used for parallax. Foreground must not include the background color.
- **Monochrome icon:** pure white silhouette on transparent, same safe zone (used for Android 13+ themed icons).
- **Light direction:** always from the **top-left**. One shadow tone (multiply ~20% with `ink`) on the bottom-right of shapes. Small ground shadow ellipse under objects that sit on the ground (separate from item thumbnails).
- **Outline:** `ink` `#3B2F25`, ~6px at @3x (2dp) for objects, ~9px for characters, slightly uneven (hand-inked). Inner details 3px. No pure black anywhere.
- **Texture:** light paper grain, max 10% opacity, same texture file on everything.
- **Naming:** file name = the item's data id (see section 4); otherwise lowercase snake_case, no spaces/accents, English. Never rename a file after code uses it without telling expo-react-native-expert.

---

## 6. AI image prompt template

Generate one item per image. Keep the **style block** identical every time; only change the **subject** line. Save the first good result and attach it as a style reference for every later image if the tool allows.

```
SUBJECT: [a single lucky sock with a small heart patch, slightly floppy]

STYLE: cozy hand-drawn storybook illustration for a mobile game, soft rounded
shapes, slightly wobbly dark-brown ink outline (#3B2F25, medium weight, no black),
flat warm colors with one soft shadow tone, light coming from the top-left,
subtle paper grain texture, cheerful and clean, gently funny, palette of old
paper cream, rusty orange #D9663B, moss green #6B8F5E, mustard gold #C9A227,
warm browns. Single object centered, three-quarter front view, full object
visible with empty margin, plain transparent background (or flat pure white if
transparency is not supported), no text, no logos, no watermark.

AVOID: photorealism, 3D render, glossy gradients, neon, dirt, stains, flies,
smell lines, alcohol, cigarettes, sadness, brand logos, drop shadow on the
background, cropped edges.
```

For characters, replace SUBJECT with the character sheet text, e.g.:
`SUBJECT: Sir Reginald, a chubby cheerful old gentleman with a slouchy red knit beanie with a cream pom-pom and a pigeon feather, big fluffy grey beard, round red nose, monocle, long brown overcoat with a green elbow patch, red scarf, sitting upright on a wooden park bench, pose: sleeping peacefully, head tilted, hat over one eye, tiny smile.`
Then add: `character design sheet consistency, same proportions as reference image`.

**Checklist before accepting an image:** outline color brown, light top-left, no text/logos, fits the canvas size, background removed (use remove.bg or Photoshop if needed), passes the humor rule.
