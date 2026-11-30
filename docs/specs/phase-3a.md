# Phase 3a: Looks and the always-visible timer (Expo Go)

Owner: product-manager. Builders: expo-react-native-expert (logic, state, files, notifications), ui-designer (composition, palettes, Settings layout). Copy: ux-microcopy-reviewer.
Scope: the part of Phase 3 that works in **Expo Go**. Widgets, app blocking, the real floating overlay and app icons need a development build (Phase 3b).

**Tiers (per `monetization.md`):** custom backgrounds and palettes = **Pro**. Always-visible timer = **Free** (it helps focus, same as "Floating timer"). Wallpaper export: **Free with a small "Hobodoro" watermark, Pro saves it without one.** This is more generous than the old table (which said Pro), breaks no principle, and every free wallpaper advertises the app. Update the `monetization.md` row to match.

## New packages (all in Expo Go; install with `npx expo install`)
`react-native-view-shot`, `expo-media-library`, `expo-sharing`, `expo-image-picker`, `expo-file-system`. The builder confirms exact function names from `node_modules/*/build/*.d.ts` (SDK 58), uses the non-deprecated APIs only, and adds the config plugin text (photo/media permission messages) to `app.json`.

## State and migration (`src/state/store.tsx`, SCHEMA_VERSION 5 -> 6)
New `Settings` fields: `palette: PaletteId` (default `'park'`), `bgUri: string | null` (default `null` = the park), `ongoingNotif: boolean` (default `true`).
- `migrate()`: unknown palette id -> `'park'`; `bgUri` not a non-empty string -> `null`; `ongoingNotif` not boolean -> `true`. Old saves load with the default look.
- If Pro ends, the saved palette and photo **stay saved but are not shown** (park look returns). Turning Pro back on brings them back. Nothing is deleted (same rule as Pro props).
- Reducer ignores palette/background changes while a focus session runs.
- `RESET` also deletes the copied background file.

---

## 1. Export scene as wallpaper
**Story:** As a user, I want my park scene as my phone wallpaper so Sir Reginald keeps me company all day.

**Flow:** Settings > Looks > "Make a wallpaper" opens a preview screen: the portrait image, a Day / Sunset / Night chip row (default: current time of day), "Save to gallery", "Share", "Close".

**Composition (ui-designer):** 1080 x 2340 px portrait. Top ~45% is clear sky (a solid/gradient filler matching the chosen time of day) so the lock-screen clock sits on empty space. The scene band fills the bottom ~55%: active buddy in the **awake 'sit' pose**, equipped decor, visible placed props (`visibleProps()`, so ex-Pro props stay hidden). No speech bubble, no Zzz, no animation, no rounded corners. With a custom background, the photo replaces the park art in the band and the sky filler uses a dark blurred version of it (`Image` `blurRadius`). Watermark: small "Hobodoro" text, bottom right (about 3% of the image height), readable but quiet; omitted for Pro.
- `HoboScene` gets optional props for this: `time` (override), `still` (no motion, no breathing), `rounded={false}`, `bgUri`. The Bench keeps today's behavior when they're absent.

**Capture:** `captureRef` on the composition with `{ format: 'png', width: 1080, height: 2340 }` (pixels, not dp). Recommended: the on-screen preview **is** the capture target (it keeps the 1080:2340 shape, scaled to fit), because off-screen views on Android sometimes don't draw. If the builder uses an off-screen copy instead, it must have `collapsable={false}` and be tested on the phone.

**Saving:** ask for **write-only** media permission (`requestPermissionsAsync(true)` or the SDK 58 equivalent), then save the temp file to the gallery. **Share** uses `expo-sharing` with the same file (no permission needed).
**After saving:** "Saved to your gallery. To set it: open Gallery, tap the picture, then 'Set as wallpaper'." (Android doesn't let apps quietly set the wallpaper without a native module.)

**Acceptance criteria**
- [ ] Preview shows the active buddy sitting awake, the equipped decor and visible props; switching Day/Sunset/Night redraws it.
- [ ] Saved image is exactly 1080 x 2340 and appears in the gallery app.
- [ ] Free: watermark visible. Pro (testing on): no watermark.
- [ ] Share opens the Android share sheet with the image.
- [ ] Button disabled during a focus session (hint: "Sir Reginald doesn't pose while on duty.").

**Edge cases:** permission denied -> message with "Share instead" button (sharing still works); denied forever -> tell them to allow photos in phone settings. Capture fails or low storage -> "The portrait painter dropped his brush. Try again." and nothing crashes. Tapping Save twice -> second tap ignored while saving. Temp file cleaned up after save/share.

---

## 2. Custom backgrounds (Pro)
**Story:** As a Pro member, I want my own photo behind the bench, so Sir Reginald can "visit" my favorite place.

**Flow:** Settings > Looks > Background: "The park" (default) or "Your photo". "Your photo" opens the system picker (`launchImageLibraryAsync`, images only, `allowsEditing: true`, aspect **4:3** to match the Bench scene, quality ~0.8). On Android the system photo picker needs no permission.
- Copy the picked file into the app's document folder (`expo-file-system`, new `File`/`Paths.document` API), e.g. `backgrounds/bg-<timestamp>.jpg`. Save that URI as `bgUri`. Delete the previous copy after the new one is saved.
- Scene: photo with `cover` fit behind the bench (replaces sky/skyline/trees; decor, bench, buddy, props stay), plus a soft overlay (dark ~25% at night, warm ~15% by day) so the character still pops. ui-designer tunes it on the phone.
- "Back to the park" sets `bgUri: null` and deletes the file.

**Acceptance criteria**
- [ ] Free user taps "Your photo" -> Private Club sheet (same pattern as Pro props); nothing changes.
- [ ] Pro user picks + crops a photo -> it shows on the Bench and survives closing and reopening the app.
- [ ] Buddy and bench are clearly visible on a very bright and a very dark photo.
- [ ] "Back to the park" restores the park; the copied file is gone.
- [ ] Pro off -> park shows; Pro on again -> photo returns.

**Edge cases:** user cancels the picker -> nothing changes, no message. Copy fails / low storage -> keep the old background, show "No room on the bench for that one. Free up some space and try again." Saved file missing at startup (deleted, app data cleared) -> park shows, `bgUri` reset to `null`, one gentle toast. Huge photo -> picker quality setting keeps it small. Never changeable during focus.

---

## 3. Color palettes (Pro)
**Story:** As a Pro member, I want to recolor the app to match my mood.

**Palettes** (ui-designer picks hex values; same keys as today's `C` plus `statusBar: 'dark' | 'light'`):
1. **Park Bench** (default, today's colors, free for everyone)
2. **Midnight Club**: dark navy and brass, light text (status bar light)
3. **Tea Room**: cream, rose and sage
4. **Monopoly Money**: mint green and gold
5. **Library**: leather brown, deep green and parchment

**How:** `src/theme.ts` keeps `C` as the Park Bench palette and adds `PALETTES` + `usePalette()` (a small context set up in `_layout.tsx` from `state.settings.palette` and `isPro`). Screens build styles from the hook (e.g. `useMemo(() => makeStyles(c), [c])`). The scene art and `TAG_COLORS` don't change.
**Migrate incrementally, in this order** (everything else keeps static `C` for now, listed as a follow-up):
1. `src/app/_layout.tsx`: root background, top bar, caps pill, Stack `contentStyle`, loading cover, `StatusBar` style
2. `src/app/(tabs)/_layout.tsx`: tab bar colors and scene background
3. `src/screens/SettingsScreen.tsx`: cards, chips, switches, buttons
4. The Bench screen: cards and the main start/stop buttons
5. Shared card/button components used by Tasks, Stash, Spot, Log

**Acceptance criteria**
- [ ] Picking a palette recolors top bar, tab bar, Settings and Bench right away, no restart.
- [ ] Every palette: body text vs background contrast at least 4.5:1 (test checks this from the palette data).
- [ ] Midnight Club: status bar icons are light and readable.
- [ ] Free user sees the palettes as swatches with the monocle badge; tapping one opens the Private Club sheet.
- [ ] Unknown/old saved palette loads as Park Bench.

---

## 4. Always-visible timer notification (Free)
**Story:** As a user, I want to see when my session ends without opening the app.

**Behavior:** when a focus countdown starts, post one notification: "**Sir Reginald wakes up at 14:35**" (active buddy's name; time in the phone's 12/24h format). It shows the **end time**, not a live countdown (our JS doesn't run in the background). Body ideas below.
- Fixed identifier (e.g. `hobodoro-ongoing`) so posting again replaces it. Its own channel `ongoing`, **low importance** (no sound, no pop-up banner).
- Pause -> update to "Sir Reginald is on a tea break (paused)". Resume -> update with the new end time.
- Remove it when: time's up (the existing time's-up notification takes over), session succeeds, fails, is given up, or the app starts with no active session.
- Count-up / keep going: "Sir Reginald is napping on the clock. Started 14:10." Breaks: no ongoing notification (keep scope small).
- **Builder must check** `expo-notifications` types: if Android content supports `sticky` (and `autoDismiss: false`), use it. If not, post a normal immediate notification and remove it with `dismissNotificationAsync(id)` (use `getPresentedNotificationsAsync` at startup to clean leftovers).
- **Important:** `setupNotifications()` currently hides the list entry while the app is open (`shouldShowList: !inApp`). The handler must return `shouldShowList: true` (banner false) for the ongoing notification, or it will never appear.
- Note: Android 14+ lets users swipe away even sticky notifications. That's fine; we don't re-post it until the next state change.

**Acceptance criteria**
- [ ] Start a 25-min focus at 14:10 -> notification "... wakes up at 14:35" appears, no sound.
- [ ] Pause -> text changes to paused; resume after 3 min -> end time moves to 14:38.
- [ ] Give up, fail (strict), or success -> it's gone within a second.
- [ ] Time's up -> ongoing note gone, normal time's-up notification still arrives (existing behavior unchanged).
- [ ] Strict mode: posting/updating the notification never counts as leaving the app; tapping it opens the Bench.
- [ ] Setting "Show the timer in notifications" off -> never posted; turning it off mid-session removes it.
- [ ] Main "Notifications" off or permission denied -> nothing posted, no errors, timer works.
- [ ] Existing tests still pass; new tests cover the "which ongoing notification should exist" helper (like `wantedNotif`).

---

## 5. Settings layout
- New card **"Looks"** below the timer card: "Make a wallpaper" (row button), Background (The park / Your photo, with a small thumbnail), Palette (5 swatches). Pro items show the gold monocle badge for free users and open the Private Club sheet. The whole card is disabled during focus.
- In the timer card, under "Notifications": toggle **"Show the timer in notifications"** (hint: "A quiet note with the time Sir Reginald wakes up."). Disabled (greyed) when Notifications is off.
- No paywall moments beyond these taps (`monetization.md` section 4 rules apply: never during focus).

## Copy ideas (humor rule: his fake dignity and luxury taste)
- Wallpaper title: "Commission a portrait". Save done: "Framed and hung in your gallery."
- Background picker: "Sir Reginald is willing to relocate. Temporarily. For the view."
- Back to park: "Return to the estate."
- Palette header: "Redecorate the club".
- Ongoing body: "Do not disturb. He is in an important meeting with the bench."
- Pro lock: "Members only. The doorman is a pigeon, but he is very strict."

## Out of scope (Phase 3b, development build)
Home screen widgets, app blocking, a real floating overlay timer, alternate app icons, a live countdown in the notification.
