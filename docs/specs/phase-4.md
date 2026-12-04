# Phase 4: Launch on Google Play (Pro, rewarded ads, release)

Owner: product-manager. Builders: expo-react-native-expert (billing, ads, consent, release config), ui-designer (Club screen, offer buttons, store art). Numbers: game-developer (items marked **TBD-GD**). Copy: ux-microcopy-reviewer. Gate: qa-expert.
Related: `monetization.md` (tiers, prices, paywall rules), `phase-3b.md` (dev build, blocker Play notes), `docs/dev-build.md`.
**Not in Phase 4:** Focus Together rooms and cloud sync. They ship in a **post-launch update** (needs a backend).

## Goals
1. Ship Hobodoro to **Google Play production**, stable, with honest store/privacy paperwork.
2. Real **Pro** (monthly, yearly + 7-day trial, lifetime) and one-time cosmetics through **RevenueCat**.
3. **Optional rewarded videos** for free users. Never during focus, never banners or interstitials. Pro = "No ads".
4. The owner understands each step he must do himself (accounts, money, identity, testers).

## Build order (and a time-saving trick)
4A → 4B → 4C → 4D. But **the owner starts the Play developer account on day 1** (identity checks can take days), and the **14-day closed test starts as soon as 4A is done**. 4B and 4C reach the testers as normal updates during those 14 days, so the waiting time is not wasted.

Rules for every part: AGENTS.md first (SDK 58 docs, `npx expo install`, config plugins only, never hand-edit `android/`). Expo Go must keep working: every native module behind a guard, like 3b. New saved fields go through `migrate()`. Humor rule for all copy.

---

## 4A. Pre-launch hardening + store prep

**Story:** As the owner, I want a release build I trust, so strangers get a stable app and Google accepts it.

**Builder work**
- `eas.json` **`production`** profile: Android App Bundle (`.aab`), auto-incrementing `versionCode`, Play App Signing (Google holds the upload key copy; EAS keeps ours).
- Known follow-ups from CLAUDE.md: reduce-motion also stops the hobo's body motion; in release builds `migrate()` drops any saved Pro with no real store source; the **"Pro (testing)" toggle is hidden in release builds**; remove the broad storage/media permissions `eas init` added (the photo background uses the system photo picker; builder confirms no permission is needed).
- App blocker: **decision: keep `SYSTEM_ALERT_WINDOW`** (it's what makes blocking work on the owner's phone), explained in the disclosure, listing and privacy policy. If Play rejects it, ship notification-only and remove it (one config line, already the fallback).
- Builder confirms the build meets Play's **current target API level** (SDK 58 should).
- Release smoke test on a **preview build** (no dev server): cold start, old save migrates, widget, icons, blocker, notifications.

**Store prep (product-manager + ui-designer)**
- Listing text: app name, short description (80 chars), full description, in Sir Reginald's voice (humor rule). ux-microcopy-reviewer approves.
- Graphics: 512x512 icon, 1024x500 feature graphic, 4-8 phone screenshots (Bench, reward modal, Spot, Stats, Business Plan).
- **Simple website** (free, e.g. GitHub Pages at the root of a user site): home page, **privacy policy**, terms, and later `app-ads.txt` (4C). It must be at the site **root**, so use `yourname.github.io`, not a sub-folder.
- **Art decision (owner):** launch with the provisional art, or wait for real illustrations. Recommend **launch with provisional art**; real art is a free update later.
- **Target audience: 18+ only** at launch. Under-13 would put us under the Families policy (only certified ad SDKs, stricter rules); 13-17 adds teen ad limits. Revisit "16+" later once ads are proven.
- **Optional (owner decision): Spanish UI localization (es).** Recommended before launch, since the owner and the first testers are in Uruguay. i18n with `expo-localization` + simple string tables (English stays the default). Today the app UI is English-only, so the Spanish listing says so ("Nota: por ahora la app está en inglés."); remove that line if this ships.

**Acceptance criteria**
- [ ] `production` profile builds an `.aab` on EAS; `npm test` + typecheck pass.
- [ ] Release build: no "Pro (testing)" toggle; a saved dev Pro is dropped; no storage/media permissions in the merged manifest (plugin/config test).
- [ ] (phone, preview build) smoke test passes; Phase 1-3 saves load with nothing lost.
- [ ] Website live with privacy policy (covers blocker usage data, ads, purchases) and terms; links work.

**Owner must do (plain steps)**
1. Go to play.google.com/console, sign in with the Google account that will own the app, pick **Personal** account, pay the **US$25 one-time fee**.
2. Verify identity: Google may ask for a **government ID and a credit card in your legal name**. Then install the **Play Console app** on your phone to verify you own an Android device.
3. Make the GitHub account (or similar) for the website; product-manager gives you the page texts.
4. Start collecting **at least 12 testers** now (friends, students' parents, colleagues): you need their Gmail addresses, and they must stay opted in 14 days in a row. Ask 15-20 to be safe.

**Risks:** identity check delays (start early); Play questions the overlay permission (fallback ready); provisional art looks unfinished (honest "early access" wording is fine).

---

## 4B. RevenueCat Pro + one-time purchases

**Story:** As a free user, I want to join the Private Club with a real purchase, so I get the Pro cosmetics and "No ads", and keep them on a new phone.

**Builder work** (full checklist in `monetization.md` section 6)
- `npx expo install react-native-purchases` (+ `react-native-purchases-ui` only if we use their paywall; same version). In Expo Go the SDK runs in a mock "preview" mode, so it doesn't crash; real purchases need the dev build.
- State: replace `entitlements.source: 'dev' | null` with the store source (`'monthly'|'yearly'|'lifetime'|'trial'|'dev'`), add `paidItems: string[]`, `checkedAt`. `isPro()` in `src/state/pro.ts` stays the **only** gate; add `ownsPaid(state, id)`.
- `Purchases.configure` once at startup (public Android key, never a secret key in the app). Update `entitlements.pro` from customer info on start, on foreground, and on the update listener. Cache for offline.
- Club screen (ui-designer) with yearly highlighted, "Restore purchases", Terms/Privacy links, "Cancel anytime in Google Play".
- First paid items: Pro (monthly, yearly + 7-day trial, lifetime) and the Investor Pack. Premium buddies and Deluxe bundles can come right after launch.

**Acceptance criteria**
- [ ] Unit tests: `isPro`/`ownsPaid`, migration from 3b saves, offline cache, "Pro doesn't change caps" (still true, see 4C), paid items never in box/gift rolls.
- [ ] (phone, license tester) buy monthly, yearly with trial, lifetime, Investor Pack; cancel; restore after reinstall; trial end; refund removes access. Pro ending hides Pro items (nothing deleted).
- [ ] Expo Go still opens the Club screen without crashing (buy button shows "Needs the full Hobodoro app").

**Owner must do**
1. Play Console > **Payments profile**: create the merchant account, add your **bank account** and **tax info** (talk to a local accountant about Uruguay taxes on app income).
2. Make a free **RevenueCat** account and project; add the Android app (package `com.guilleborges.hobodoro`).
3. In Google Cloud make a **service account**, invite it in Play Console with financial + order permissions, upload its key file to RevenueCat **yourself** (never paste keys into chat). The builder gives a click-by-click list.
4. Upload one build with billing to **internal testing**, then create the products and prices in Play Console (IDs in `monetization.md`).
5. Add yourself and helpers as **license testers** so test purchases cost nothing.

**Risks:** products can't be created before a billing build is uploaded (do step 4 early); service-account permissions take up to ~a day to work; wrong product IDs (copy them from the spec, never retype).

---

## 4C. Rewarded ads + consent

**Story:** As a free user, I can choose to watch a short video for a small bonus, so I can grow my bench faster without paying. As a Pro member, I get the same bonus with one tap and never see a video.

**The two offers (defaults, TBD-GD to confirm)**
| Offer | Where it appears | Reward |
|---|---|---|
| **"Double the take"** | Reward modal after a **successful** session only (secondary button under "Collect") | +100% of that session's caps, **max +10 caps** (gifts not doubled) |
| **"Free Lost & Found Crate"** | Stash/shop, on the crate card, while today's crate is unclaimed | One Lost & Found Crate (normal odds, `rollMystery(DUMPSTER)`) |

**Limits:** max **3 rewarded per day** in total, of which **max 1 crate**. Day resets at local midnight. Never shown: during focus, pause, break countdown, auto-start countdown, on the failure modal, at cold start, or as a notification. No ad loads while a session is running. The offer is always optional; closing it changes nothing.

**Pro rule (decision):** Pro users see the same offers labeled "Club courtesy" and claim them **with one tap, same limits**. So "Pro never touches the caps economy" becomes: **Pro earns the same as a free user who takes every offer.** Pro users never start the ads SDK at all (no ads data collected).

**Economy impact (TBD-GD confirms):** today's model is ~110 caps/day (`phase-2.md`). A 25-min session pays 5 caps (`sessionCaps`), so doubling is small; the +10 cap is for long sessions. Worst case per day: 2 x +10 caps + 1 crate (EV ≈ 20 caps, `mystery.ts`) ≈ **+40 caps/day (~35%)**; a typical user taking 1-2 offers ≈ +10-25 (~10-20%). Proposal: keep shop prices unchanged; if game-developer finds it too fast, lower the cap to +8 or make the crate offer every 2 days. Crate from a video counts for quests/achievements like a bought one. Put the numbers in `src/data/tuning.ts` (`REWARDED_PER_DAY`, `REWARDED_CRATES_PER_DAY`, `DOUBLE_CAPS_MAX_BONUS`).

**Builder work**
- `npx expo install react-native-google-mobile-ads`; add its config plugin with `androidAppId` in `app.json`. Builder **verifies** the current version supports SDK 58 / the new architecture before installing. Not in Expo Go: guard it, hide offers there (Pro "Club courtesy" still works).
- Dev and preview builds use the library's **test ad unit IDs** (`TestIds.REWARDED`). Real IDs only in the `production` profile.
- **Consent (Google UMP, built into the library):** on start (free users only) call `requestConsentInfoUpdate()` and, where required, the consent form may show at start (`loadAndShowConsentFormIfRequired()`; call it again before the first ad if it wasn't shown); only request ads when `canRequestAds()` is true.
- **Lazy ads SDK (planned behavior, privacy depends on it):** the Mobile Ads SDK (`mobileAds().initialize()`) starts **only on the user's first rewarded-offer tap** in that app run, never at app start, never for Pro. UMP at start is fine; the ads SDK itself is not. Settings > "Privacy choices" row appears only when `getPrivacyOptionsRequirementStatus()` says REQUIRED, and opens `showPrivacyOptionsForm()`.
- Reward is granted **only** on the earned-reward event, once (guard against double taps and double events). Saved state: `rewarded: { day: string; count: number; crates: number }` via `migrate()`.
- Ad didn't load in ~8 s, offline or no fill: "The sponsor is running late. Try later." No reward, no count used.
- Sound: pause our music/background sounds while the video plays, resume after.

**Acceptance criteria**
- [ ] Unit tests: daily limits and midnight reset, +10 max, "no offer while a session is active", failed session has no offer, reward granted once, Pro claim without ads, migration.
- [ ] Config test: plugin adds the app ID once; no banner/interstitial code anywhere (code-reviewer checks).
- [ ] **Ads SDK starts lazily:** unit test + code review confirm `mobileAds().initialize()` (or any ad load) runs only after the first rewarded-offer tap; cold start of a free user calls UMP only; Pro never calls either ads function. (Privacy policy and Data safety rely on this.)
- [ ] (phone, test ads) watch to the end → bonus; close early → nothing; airplane mode → friendly message; 4th offer of the day hidden.
- [ ] (phone, EEA test geography via debug settings) consent form shows before the first ad; Privacy choices row reopens it.
- [ ] (phone) Pro (testing) on: no video ever, "Club courtesy" claims work, same limits.

**Owner must do**
1. Create an **AdMob** account (same Google account is fine), add the app, create **one rewarded ad unit**. Give the builder the App ID and ad unit ID (these are not secret).
2. AdMob > **Privacy & messaging**: create the **GDPR (EEA/UK) message** (and the US states message), using the website's privacy policy link.
3. Put the line AdMob gives you into **`app-ads.txt`** at the website root, and add the website as "developer website" in the Play listing contact details. AdMob checks it after the app is live (can take a day).
4. AdMob payments: address, tax info, bank. Google may mail a PIN letter to your address to confirm it.
5. **Never tap real ads on your own phone.** Add your phone as a test device (builder shows how). Invalid clicks can get the AdMob account suspended.

**Risks:** AdMob account limits on new apps (low fill early: offers just say "running late"); consent mistakes in the EEA (use UMP as-is, don't build our own); Google's new "Next-Gen" Android ads SDK may change the library later (keep all ads code in one file, `src/ads/rewarded.ts`); economy inflation (limits in `tuning.ts`, easy to change).

---

## 4D. Play Console: closed testing → production

**Story:** As the owner, I want Hobodoro on the Play Store, so anyone can download it.

**Steps (owner, with product-manager's texts)**
1. Upload the `production` `.aab` to **Closed testing**, add the testers' emails (or a Google Group), share the opt-in link. Testers install from Play and **use the app now and then**; Google looks at real engagement.
2. Fill **App content**: privacy policy URL, **Ads: yes**, app access (no login needed), **content rating** questionnaire, **target audience 18+**, **Data safety** (below), foreground service declaration (short video of the blocker, see `phase-3b.md`), permissions declarations if asked (usage access, display over other apps).
3. Main store listing (texts and graphics from 4A).
4. After **12+ testers have stayed opted in for 14 days in a row**, apply for production on the Dashboard (questions about the test, the app and readiness). Review usually takes up to ~7 days.
5. Release to production with a **staged rollout** (e.g. 20% → 100% after a few days with no crashes).

**Data safety (draft; verify Play's current wording)**
| Data | Collected/shared | Why | Notes |
|---|---|---|---|
| Device or other IDs | Collected + shared (AdMob), **Required** | App functionality, advertising | RevenueCat random app user ID at every start, all users; AdMob IDs only for free users who watch an ad (consent via UMP) |
| App interactions, diagnostics, approximate location (from IP) | Collected (AdMob) | Advertising, fraud prevention | Per Google's AdMob data disclosure |
| Purchase history, app user ID | Collected (RevenueCat, Google Play) | App functionality | Needed for Pro/restore |
| Installed apps, app usage (blocker) | **Not collected**: processed on-device only, never leaves the phone | App functionality | Say it plainly in listing + policy |
| Tasks, stats, saves | Not collected: stored on the phone | | Changes when cloud sync arrives post-launch |
Data encrypted in transit: yes (SDKs use HTTPS). Deletion request: explain that local data is deleted by uninstalling; purchases are tied to the Google account.

**Acceptance criteria**
- [ ] qa-expert writes `docs/qa/phase-4.md` (purchases, ads, consent, release smoke test) and the owner passes it on the closed-test build.
- [ ] All App content sections green in Play Console; no policy warnings.
- [ ] Production access approved; staged rollout live; crash-free over the first week (Play Console vitals).

**Risks:** production access refused for low tester activity (ask testers to open it a few times a week; re-apply after fixing); policy rejection for blocker permissions (fallback ready); a bug in production (staged rollout + quick fix update).

---

## Privacy summary
- AdMob collects device identifiers and more → Data safety form, consent (UMP), privacy policy, `app-ads.txt`. Only free users who use offers; Pro users never load ads.
- RevenueCat/Google Play: purchase history + a random app user ID; RevenueCat checks Pro at every app start for all users.
- App blocker usage data **stays on the phone**. Nothing else leaves the phone until cloud sync (post-launch, needs a privacy policy update).

## Open decisions for the owner
1. Launch with provisional art? Recommend **yes**.
2. Target audience **18+** at launch? Recommend **yes**.
3. Rewarded limits (3/day, max 1 crate, +10 caps max)? Recommend **yes**, pending game-developer.

## Sources
- [react-native-google-mobile-ads docs (Expo config plugin, not in Expo Go)](https://cdn.jsdelivr.net/npm/react-native-google-mobile-ads@16.3.3/docs/index.mdx)
- [Google: Set up UMP SDK for React Native](https://developers.google.com/admob/react-native/privacy)
- [AdMob: set up app-ads.txt](https://support.google.com/admob/answer/9363762?hl=en)
- [Google: Next-Gen Mobile Ads SDK for Android (2026)](https://developers.google.com/ads/blog/posts/2026/01/announcing-google-mobile-ads-next-gen?m=0)
- [RevenueCat: Expo installation](https://www.revenuecat.com/docs/getting-started/installation/expo)
- [Play Console: testing requirements for new personal accounts](https://support.google.com/googleplay/android-developer/answer/14151465?hl=en)
- [Play Console: register a developer account](https://support.google.com/googleplay/android-developer/answer/6112435?hl=en)
