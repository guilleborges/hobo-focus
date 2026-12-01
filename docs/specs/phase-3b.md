# Phase 3b: Development build features (widget, app icons, app blocker)

Owner: product-manager. Builders: expo-react-native-expert (native modules, plugins, state, EAS), ui-designer (widget look, blocked screen, icon art). Copy: ux-microcopy-reviewer. Gate: qa-expert.
Scope: the Phase 3 parts that **cannot run in Expo Go**. Phase 3a (`phase-3a.md`) already ships the always-visible timer note, wallpaper export, backgrounds and palettes.
**Tiers (`monetization.md`):** one small widget = Free; app blocking (basic list) = Free; alternate icons = **Pro**. Not in 3b: Pro widget sizes/styles, blocker presets/schedules (later, Pro).
**Floating overlay timer: deferred to Phase 3c.** It needs "Display over other apps" and a native overlay; the 3a timer note already covers the need. Revisit after the blocker ships (it may need the same permission).

**Rules for every part**
- AGENTS.md first: read SDK 58 docs, install with `npx expo install`, never hand-edit `android/` (config plugins only).
- **Expo Go must keep working.** Each native feature sits behind a JS wrapper that checks if its native module exists (`requireOptionalNativeModule` or similar). In Expo Go the feature is hidden or shows "Needs the full Hobodoro app" and nothing crashes.
- All new saved fields go through `migrate()` with safe defaults (next `SCHEMA_VERSION`).
- Humor rule applies to all copy: Sir Reginald's fake dignity, never poverty.

---

## 0. Testing strategy (applies to all parts)
Our cloud workspace has no Android SDK, so Kotlin can't be compiled here. EAS Build is the compile check.
1. **JS logic: unit tests with mocks.** Pure functions (widget model, block-list rules, icon choice, deep-link handling) get Jest tests; native modules are mocked in `jest.setup.js`.
2. **Config plugins: run them on a sample config, no prebuild.** Each plugin exports its pure transform (e.g. `addBlockerToManifest(manifest)`), tested on a sample `AndroidManifest` JSON: permissions, `<queries>`, services, aliases are added once (running twice adds nothing twice). Optional extra check: `npx expo config --type introspect`.
3. **Native behavior: the owner's phone.** qa-expert writes `docs/qa/phase-3b.md`; every "(phone)" criterion below is checked there.
Done = `npm test` + `npm run typecheck` pass **and** the EAS development build succeeds.

## 1. Build order (highest risk last)
1. EAS + development build setup (section 2). Nothing else starts until the owner has the dev build running on his phone.
2. Home screen widget (section 3).
3. Alternate app icons (section 4).
4. App blocker (section 5). Riskiest: Android restrictions + Play policy.
Each step is its own branch, review and owner phone check. A new EAS build is needed after each step (native code changed).

---

## 2. EAS and the development build
**Story:** As the owner, I want my own Hobodoro "Expo Go" on my phone, so features with native code can run.

**Builder adds:** `eas.json` with a `development` profile: `developmentClient: true`, `distribution: "internal"`, `android.buildType: "apk"` (plus a `preview` APK profile without the dev client, for friends later). Install `expo-dev-client`. Add script `"dev": "expo start --dev-client"`; keep `npm start` for Expo Go. `android.package` is already `com.guilleborges.hobodoro`; keep it (changing it later breaks updates).

**Owner steps (Windows, PowerShell in the project folder):**
1. Create a free account at expo.dev (your own email and password).
2. `npx eas-cli@latest login` and type your login **yourself**. Never paste passwords or tokens into a chat with Claude.
3. First time only: `npx eas-cli@latest init` (links the project; answer Yes). Commit the small `app.json` change it makes.
4. `npx eas-cli@latest build --profile development --platform android`. When asked "Generate a new Android Keystore?" answer **Yes** (Expo keeps it safe for you). Wait for the cloud build (free tier may queue; that's normal).
5. Open the build link (or scan its QR) on the phone, download the APK, allow "Install unknown apps" for your browser, install "Hobodoro".
6. On the computer: `npm run dev` (= `npx expo start --dev-client`), then open the installed Hobodoro and pick the server (or scan the QR).
7. If a build fails, copy the error part of the build log (expo.dev > project > Builds) into the chat.

**From now on:**
| Works in Expo Go | Needs the dev build |
|---|---|
| Everything from Phases 1, 2, 2.6, 3a; all JS/screen/text changes | Widget, alternate icons, app blocker, later billing (Phase 4) |
| Quick hot reload | A **new EAS build** only when native code, config plugins or `app.json` plugins change; JS changes just reload |

**Acceptance criteria**
- [ ] `eas.json` exists with the profiles above; `npm test` and typecheck pass.
- [ ] (phone) Dev build installs, connects to `npm run dev`, and the app works like in Expo Go. Owner is told first: the dev build is a separate app with its own saves (Expo Go progress doesn't carry over).
- [ ] (phone) `npm start` + Expo Go still runs the app with no crash.

---

## 3. Home screen widget (Free)
**Story:** As a user, I want Sir Reginald on my home screen showing my timer, so I remember to focus and can start with one tap.

**Library decision: `react-native-android-widget`.** Reasons: mature, Android-only (our only platform), has a config plugin and works in a dev build, and it can draw **SVG strings**, which is exactly what our art pipeline produces (`composeHoboSvg`), so the widget shows the real buddy with no new image files. Widgets are written with its RN-like widget components and rendered to an image; click actions can open a URI. `expo-widgets` is the Expo-native option, but Android support is opt-in and newer, with only a subset of Compose components; revisit it later. **Builder verifies** on npm that the library supports SDK 58 / RN 0.88 before installing; if it doesn't, fall back to `expo-widgets` (`enableAndroid`) and tell product-manager.

**Widget (one size, ~4x2, resizable down to 3x2):** park-colored card (current palette is NOT needed in 3b), active buddy art on the left, text + button on the right.
| State | Art pose | Text | Button |
|---|---|---|---|
| Idle | awake `sit` | "{Name} is free for a meeting." | "Start focus" |
| Focus, countdown | sleeping pose | "{Name} wakes at 14:35" | none (tap card opens app) |
| Focus, count-up | sleeping pose | "Napping on the clock since 14:10" | none |
| Paused | awake `sit` | "On a tea break (paused)" | none |
| Break | awake `sit` | "Break until 14:45" | none |
| Time up (needs collecting) | awake `sit` | "Loot is waiting on the bench." | "Collect" (opens app) |
Use the existing pose names in `src/props/poses.ts`. Text shows **end times, never a ticking countdown** (widgets can't tick every second; same idea as the 3a note).

**Logic:** a pure function `widgetModel(state, now)` in `src/widget/model.ts` returns `{ pose, title, button }`; reuse `formatClock`. The app pushes a widget update whenever a session starts, pauses, resumes, ends, a break starts/ends, or the active buddy changes. The widget task handler reads the saved state (AsyncStorage) and draws `widgetModel`. Registering the handler needs a custom entry file that still loads `expo-router/entry`; guarded so Expo Go ignores it.
**Deep links (scheme `hobodoro`):** tap card -> opens the Bench. "Start focus" -> `hobodoro://` Bench route with `?start=focus` (builder confirms the exact route). The app starts a focus **only if** the store is loaded, no session is active and no reward/fail modal is open; otherwise it just opens the Bench.

**Acceptance criteria**
- [ ] Unit tests: `widgetModel` for all 6 states, buddy name/pronouns, 12h/24h clock; deep-link handler starts focus only when allowed.
- [ ] Plugin/config test: widget receiver + provider info are in the manifest once.
- [ ] (phone) Widget can be added from the launcher's widget list; shows the active buddy.
- [ ] (phone) "Start focus" on the widget opens the app with a focus running, from a closed app and from background.
- [ ] (phone) Starting/pausing/ending in the app updates the widget within a few seconds.
- [ ] (phone) Expo Go still runs (no widget, no crash).

**Edge cases:** app never opened yet / no save -> idle state with Sir Reginald. Time passes the end time while the app sleeps -> widget may still say "wakes at 14:35" until the next update (acceptable, still true-ish); next app open refreshes it. Phone restart -> widget redraws from saved state. Buddy deleted/locked -> default buddy. Widget added twice -> both update. Strict mode on: tapping the widget during focus is "coming back", not leaving.

---

## 4. Alternate app icons (Pro)
**Story:** As a Pro member, I want to pick Hobodoro's home screen icon, so my phone shows Sir Reginald in his finest.

**How:** Android `activity-alias` entries (one per icon) added by a config plugin; switching enables one alias and disables the others. **Prefer a maintained library** that supports Android and SDK 58 (builder checks npm, e.g. `expo-alternate-app-icons` or similar; read its Android notes). If none fits: a small local config plugin + a tiny Expo module in `modules/app-icon/` (`setIcon(id)`, `getIcon()`).
**Icons (4, drawn by ui-designer with the existing art pipeline, exported as adaptive-icon PNG layers):** "Classic" (default, today's icon), "Night Shift" (bench under the lamp, stars), "Sunday Best" (monocle + top hat, gold background), "The Doorman" (the strict pigeon from the Club). Names are draft; ux-microcopy-reviewer polishes.
**UI:** Settings > Looks > "App icon": 4 tiles. Free users see the Pro lock badge; tapping opens the Private Club sheet (same pattern as Pro props). State: `settings.appIcon: 'classic' | 'night' | 'sunday' | 'doorman'` (default `'classic'`; unknown -> `'classic'`).
Before switching show once: "Sir Reginald is changing his portrait. Your home screen shortcut may move or vanish for a moment; find Hobodoro in your app list."

**Acceptance criteria**
- [ ] Unit tests: icon choice gating (free can't set non-classic), migration default, Pro lapse rule.
- [ ] Plugin test: 4 aliases added once, exactly one enabled by default (classic), launcher intent only on aliases.
- [ ] (phone) Pro (testing) on: picking an icon changes the launcher icon; app still opens from it; choice survives restart.
- [ ] (phone) Pro off: on next app open the icon returns to Classic with a short toast; Pro on again restores the choice (saved, not deleted).
- [ ] (phone) Notifications and the widget still open the app after a switch.

**Edge cases:** switch during a focus session -> not allowed ("Sir Reginald doesn't sit for portraits while on duty."). Some launchers take seconds to refresh or close the app on switch -> apply the switch when the app goes to the background if the library allows; document what the phone does. Dev build and Expo Go -> Expo Go hides the row.

---

## 5. App blocker (Free, basic block list)
**Story:** As a user, I want distracting apps blocked while I focus, so Sir Reginald's nap isn't wasted on scrolling.

**Approach: UsageStats, not Accessibility.** Google Play's AccessibilityService policy is strict for apps that aren't accessibility tools (prominent disclosure, Permission Declaration Form, approval), so we avoid it. Instead a local Expo Module in Kotlin, `modules/app-blocker/`, with its own config plugin:
- **Usage access** (`PACKAGE_USAGE_STATS`, a special access the user turns on in phone Settings; checked with `AppOpsManager`). Module API (draft): `hasUsageAccess()`, `openUsageAccessSettings()`, `listLaunchableApps()`, `start(blockList, sessionInfo)`, `stop()`, `isRunning()`.
- A **foreground service** that runs **only during a focus session** (including paused; not during breaks), polls `UsageStatsManager` about once a second for the foreground app, and stops on session end/fail/give up/break, and when the app task is removed (strict mode fails the session then anyway). It shows a quiet ongoing notification ("The bench is guarded.").
- Android 14+: foreground services must declare a **type** and its matching permission (likely `specialUse` + `FOREGROUND_SERVICE_SPECIAL_USE` with a subtype property, plus `FOREGROUND_SERVICE` and `POST_NOTIFICATIONS`). **Builder verifies the exact names** in current Android docs.
- **App list without `QUERY_ALL_PACKAGES`:** the plugin adds a `<queries>` entry for the launcher intent (`MAIN` + `LAUNCHER`); `listLaunchableApps()` returns `{ packageName, label }` (icon optional, small). Never listed or blockable: Hobodoro itself, the phone's launcher, Settings, phone/dialer and emergency apps.
- **Blocking screen:** when a blocked app comes to the front, the service brings **Hobodoro** forward on a new route `src/app/blocked.tsx` (deep link with the app's label). It's a normal RN screen: buddy art (awake `sit`), "The bench is waiting." / "{Name} has reviewed {App} and found it beneath you." and one button "Back to the bench". This keeps the UI in React (HoboArt works) and counts as returning to the app, so strict mode does not fail the session. A translucent native activity is the fallback only if this proves unreliable.
- **Big risk: Android limits starting activities from the background.** A foreground service alone may not be allowed to bring the app forward; it may also need "Display over other apps" (`SYSTEM_ALERT_WINDOW`). Builder tests this first in a throwaway spike build. If it's needed, add it to the disclosure as a second step. If the user refuses it, fallback: a heads-up notification "The bench is waiting. {App} can wait too." with vibration.

**Disclosure (prominent, required before any system settings screen):** Settings > Focus > "Block apps while focusing". Full screen, plain words: what we read (the list of your apps, and which app is open **only during focus sessions**), why (to send you back to the bench), that **nothing leaves your phone**, and how to turn it off. Buttons "I agree, set it up" / "Not now". Only after "I agree" do we open the Usage access screen. State: `settings.blocker: { enabled: boolean; list: string[]; disclosureAccepted: boolean }` (defaults: false, [], false).

**Acceptance criteria**
- [ ] Unit tests: block-list rules (own app/launcher/settings/dialer never added, uninstalled apps dropped, duplicates removed); "should the service run" for each session state (focus, paused, break, idle, time up); migration defaults; blocker hidden when the module is missing.
- [ ] Plugin test: service with its type, permissions and `<queries>` added once; **no** `QUERY_ALL_PACKAGES`, **no** AccessibilityService.
- [ ] (phone) Disclosure shows before Usage access; "Not now" changes nothing.
- [ ] (phone) During focus, opening a blocked app shows the blocked screen within ~2 s; "Back to the bench" returns to the Bench and the session keeps running.
- [ ] (phone) Breaks, idle and after the session: blocked apps open normally; the service notification is gone.
- [ ] (phone) Usage access turned off mid-session -> blocking stops, a gentle note appears next time the app is open; no crash.
- [ ] (phone) Battery: a 25-min session with the blocker shows no unusual drain in phone battery settings.

**Edge cases:** empty block list -> service doesn't start. User blocks every app -> fine (system apps above are never blockable). Strict mode off -> blocker still works (it's separate). App killed or phone restarted mid-session -> service gone (session already failed by strict mode / closed app rules). Split screen / picture-in-picture -> best effort, document what happens. Hobodoro updated -> block list kept.

**Play Store later (Phase 4, owner + product-manager):** foreground-service type declaration in Play Console (with a short video), Usage access explained in the store listing and privacy policy, Data safety form (installed apps / app usage, processed on-device only; verify Play's wording), and "Display over other apps" justification if used.

---

## 6. Risks
| Risk | Plan |
|---|---|
| Kotlin errors only show in EAS builds (no local compile) | Small native code, spike build first, owner pastes build-log errors |
| Background activity start blocked (section 5) | Spike first; overlay permission step; notification fallback |
| Play rejects blocker permissions | No Accessibility, no QUERY_ALL_PACKAGES, clear disclosure, on-device only |
| Widget library falls behind Expo SDKs | Verify first; `expo-widgets` fallback; widget logic kept in pure `widgetModel` |
| Icon switch makes the app vanish from the home screen | Warning copy, switch on background, Classic always restorable |
| EAS free-tier queues / build limits | Batch native changes; JS-only work keeps using Expo Go |
| Owner confusion between Expo Go and dev build | Section 2 table; QA checklist says which app to open |
