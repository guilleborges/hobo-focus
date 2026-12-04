# Galaxy Store launch (Samsung first, Google Play second)

Owner: product-manager. Builders: expo-react-native-expert (store variant, billing, EAS), ui-designer (Club screen, Galaxy screenshots, website look). Numbers: game-developer only if prices change. Copy: ux-microcopy-reviewer. Gate: qa-expert (`docs/qa/galaxy-store.md`).
Related: `phase-4.md` (Play plan, still valid for the second launch), `monetization.md` (tiers, prices, paywall rules), `founding-members.md`, `docs/store/listing.md`, `docs/store/privacy-policy.md`.
**Owner decision (2026-12-04):** launch FIRST on Samsung Galaxy Store, then Google Play. Research date: 2026-12-04 (sources at the end).

---

## 0. BLOCKER to read first (owner)

**Samsung does not let a plain individual publish Android apps.** To distribute even a *free* app you need **Commercial Seller status**, and Samsung staff say that means a registered business name plus a **D-U-N-S number** (or local business registration documents if you can't get one). You do not need to be a company: a registered business name (a "DBA" / sole trader) is enough.
- For Uruguay this most likely means registering as a sole trader (e.g. *empresa unipersonal* with a RUT at DGI/BPS) **[CHECK with your accountant: cost, monthly taxes, and whether a monotributo-type regime fits]**, then getting a D-U-N-S number for it (outside the US it may cost money) or asking the Seller Portal team which local documents they accept.
- Documents must be in **English**, your name must match your ID, and the bank (or PayPal) country must match your Seller Portal country.
- Timing: approval "can take several days"; D-U-N-S verification and international bank verification **up to 10 business days each**; contact Samsung after 2-3 weeks of silence.

**Compare with Google Play:** a personal Play account needs no business (just ID + US$25), but needs the 12-tester/14-day closed test. **Recommendation:** keep the Galaxy-first plan, but if the business registration turns out slow or expensive, open the Play account in parallel so you are not stuck. The team builds both stores from the same code (section 2), so nothing is wasted either way.

---

## 1. Decisions

| Topic | Decision | Why |
|---|---|---|
| Package name (Galaxy build) | **`com.guilleborges.hobodoro.galaxy`** | Samsung **recommends a different package name** per store, so a Play update never overwrites the Galaxy build (which has Samsung billing). Play keeps `com.guilleborges.hobodoro`. |
| Build | New EAS profile **`galaxy`**: **signed APK**, release, auto-increment versionCode | Galaxy accepts APK and AAB, but an AAB means Samsung must manage the signing key. APK = we (EAS) keep the key. |
| Test build | Profile **`galaxytest`** (extends `galaxy`, internal distribution, Samsung billing **TEST** mode) | Fake purchases on the owner's Galaxy S10e. Never uploaded for release. |
| Binary rules | Target API **33+**, at least one **64-bit** binary, `debuggable=false` | Samsung requirements. SDK 58 release builds already meet them; builder confirms in the merged manifest/APK. |
| Billing | **RevenueCat**, one abstraction `src/billing/` with store-specific config | RevenueCat's **React Native SDK supports Galaxy Store (v10.3.0+)** via an add-on package. No blocker on the SDK side. |
| Store config | `EXPO_PUBLIC_STORE=galaxy` (or `play`), `EXPO_PUBLIC_RC_GALAXY_KEY`, `EXPO_PUBLIC_GALAXY_BILLING_MODE` (`TEST`/`PRODUCTION`) | Read in one helper `src/billing/store.ts` (`currentStore()`), nowhere else. |
| Founder program | **OFF** in `galaxy` and `galaxytest` (no `EXPO_PUBLIC_FOUNDER_PROGRAM`) | Samsung has **no tester requirement** (none found in Samsung docs). The Founders' Ledger exists to get Google's 12 testers through 14 days; it stays for the later Play `closedtest` build. |
| Beta on Galaxy | Optional **closed beta** with a few Galaxy-owning friends before release | Apps with Samsung IAP can only run **closed** betas; testers need a Samsung account and must be registered. "Licensed testers" are not charged. |
| Pro / items | Same tiers and prices as `monetization.md`: monthly, yearly + 7-day trial, lifetime, Investor Pack (one-time) | Samsung supports subscriptions with a free trial (7-999 days, one per subscription) and one-time items. |
| Ads (4C) | **Still optional, after launch.** AdMob can link a Galaxy-only app | AdMob lists **Samsung Galaxy Store** as a supported store for linking (pick it, enter the exact package name). |
| Age rating (Samsung field: 0/4/12/16/18) | **12** [CHECK in Seller Portal's rating guide] | Mild cartoon humor, but purchases, optional ads and cap-bought mystery boxes. Never the Kids category. |
| App title on Galaxy | **"Hobodoro"** (exactly the name under the icon) | Samsung's self-check: Seller Portal name and icon **must match what the phone shows**. "Hobodoro: Focus Timer" risks a rejection. |
| Language | English default title/description + Spanish (es) translation | Samsung requires English default metadata when publishing in 2+ countries. |
| Website | GitHub Pages **user site root** (`<github-user>.github.io`), source in repo folder **`/website`** | Privacy policy URL is required (app collects data: RevenueCat ID, purchases). Root, not a sub-folder, so `app-ads.txt` works later. |

### Product IDs (copy, never retype)
Samsung subscriptions have **one payment cycle each** (weekly, monthly, 3/6 months, yearly), so monthly and yearly are **two subscription products**. The app buys **packages from the RevenueCat offering `default`**, not product IDs, so the same code works for Play later (where it will be one subscription with two base plans).

| Product ID | Samsung type | RevenueCat type | Price (USD standard) | RevenueCat package | Entitlement |
|---|---|---|---|---|---|
| `pro_monthly` | Subscription, monthly | Subscription | 2.99 | `$rc_monthly` | `pro` |
| `pro_yearly` | Subscription, yearly, **free trial 7 days** | Subscription | 14.99 | `$rc_annual` (highlighted) | `pro` |
| `pro_lifetime` | Item (one-time) | **Non-consumable** | 29.99 | `$rc_lifetime` | `pro` |
| `founder_pack` ("Investor Pack (one-time)" in the app; ID unchanged) | Item (one-time) | **Non-consumable** | 4.99 | (not in offering; bought by product ID) | none (goes to `paidItems`) |
| `buddy_*`, `deluxe_*` | Item | Non-consumable | 1.99 / 2.99 | later | none |

Prices: set the USD standard price, then per-country prices for Uruguay and LatAm about 40-50% lower (`monetization.md` section 3) [CHECK Samsung's price tiers and Samsung's commission in Seller Portal]. Investor Pack: first 90 days **after the Galaxy launch date**, honest end date.

---

## 2. Builder work (can start NOW, no owner accounts needed)

**A. Store variant config** (expo-react-native-expert)
- Add `app.config.ts` that reads `app.json` and, when `EXPO_PUBLIC_STORE=galaxy`, sets `android.package` to `com.guilleborges.hobodoro.galaxy`. Everything else identical.
- Check that nothing hard-codes the package: app-blocker module (`modules/app-blocker`), widget, alternate icons (activity aliases), wallpaper plugin, notifications. Config test proves both packages build their manifests.
- `eas.json`:
  - `galaxy`: `extends: production`, `android.buildType: "apk"`, `autoIncrement: true`, env `EXPO_PUBLIC_STORE=galaxy`, `EXPO_PUBLIC_GALAXY_BILLING_MODE=PRODUCTION`, `EXPO_PUBLIC_RC_GALAXY_KEY=<placeholder until owner gives it>`. **No** founder flag.
  - `galaxytest`: `extends: galaxy`, `distribution: internal`, `EXPO_PUBLIC_GALAXY_BILLING_MODE=TEST`.
  - `production` / `closedtest` add `EXPO_PUBLIC_STORE=play` (Play launch later).
- EAS will create a **new keystore** for the new package on the first `galaxy` build. Owner never handles keys (EAS keeps them; builder explains backup with `eas credentials`).

**B. Billing abstraction `src/billing/`**
- `npx expo install react-native-purchases`, plus `react-native-purchases-store-galaxy` (same version line; must be **10.3.0+**). Builder verifies SDK 58 / new-architecture compatibility before installing (AGENTS.md).
- **Keep Samsung billing out of Play builds:** link the Galaxy add-on natively only when `EXPO_PUBLIC_STORE=galaxy` (e.g. `react-native.config.js` autolinking exclusion), and import it only inside the Galaxy branch (lazy `require`). Config test: Play build has no Samsung IAP permission/library; Galaxy build has it.
- `configureBilling()` once at startup after the save loads:
  - Galaxy: `Purchases.configure({ apiKey: RC_GALAXY_KEY, store: 'GALAXY', galaxyBillingMode: <from env> })`.
  - Play (later): `Purchases.configure({ apiKey: RC_PLAY_KEY })`.
  - Expo Go: RevenueCat's "Preview API mode" mocks everything; the Galaxy add-on is never required there. Buy buttons say "Needs the full Hobodoro app."
  - Missing/placeholder key: billing off, no crash, Club shows "The Club's doors are being painted. Back soon." (ux-microcopy-reviewer polishes).
- Functions (only these touch RevenueCat): `getClubOffer()`, `buyPackage(kind)`, `buyItem(id)`, `restore()`, `refreshEntitlements()`. Refresh on start, on foreground, and on the customer-info listener. Cache the last result for offline.
- Public SDK key only in the app. Never a secret key, never the Samsung service-account key.

**C. State + Pro gate**
- `entitlements: { pro: boolean; source: 'dev' | 'monthly' | 'yearly' | 'trial' | 'lifetime' | null; store?: 'galaxy' | 'play'; checkedAt?: number }`, `paidItems: string[]`. New schema step in `migrate()` (defaults: unchanged pro, `[]`).
- `src/state/proSource.ts`: `STORE_PRO_SOURCES = ['monthly', 'yearly', 'trial', 'lifetime']` (store-neutral; `'dev'` never). Release builds still drop a saved `'dev'` Pro.
- Source mapping from RevenueCat `entitlements.active.pro`: product `pro_lifetime` → `lifetime`; `periodType === TRIAL` → `trial`; `pro_yearly` → `yearly`; `pro_monthly` → `monthly`. Investor Pack → `paidItems` via `ownsPaid(state, id)` in `src/state/pro.ts`. `isPro()` stays the only Pro gate.

**D. Club screen ("Sir Reginald's Private Club")** (ui-designer + builder, rules in `monetization.md` section 4)
- Yearly highlighted with "7-day free trial" and price per year; monthly and lifetime below; Investor Pack card while it's on sale.
- Prices always come from the store (localized strings from RevenueCat), never hard-coded.
- **"Restore purchases"** in the Club and in Settings. Links to Terms and Privacy (website).
- Store-aware text from one helper: Galaxy: "Cancel anytime in Galaxy Store." Play: "Cancel anytime in Google Play." Trial text states price after the trial and how to cancel.
- Never shown during focus/pause/countdown, on reward/failure modals, at cold start, or as a notification (unchanged rules).

**E. Website `/website`** (ui-designer look, product-manager texts)
- `index.html` (what Hobodoro is, store badge link later), `privacy.html` (from `docs/store/privacy-policy.md`), `terms.html` (subscription terms: price, period, trial, cancel, refunds via the store), `app-ads.txt` placeholder (only filled if 4C ships). Plain HTML/CSS, English + Spanish, no trackers, no cookies.
- Privacy policy edits (product-manager, next pass): store-neutral wording ("Google Play **or Samsung Galaxy Store**"), name **Samsung In-App Purchase** as a payment processor, note that Galaxy purchases restore with the same Samsung account; ads section stays "planned/optional".

**F. Listing texts + assets** (section 4) and `docs/qa/galaxy-store.md` (qa-expert).

## 3. What waits on the owner
| Waits for | Blocks |
|---|---|
| Commercial Seller approval | Registering the app, uploading, creating IAP products |
| RevenueCat Galaxy **public SDK key** | Real purchases (builder pastes it into `eas.json` `galaxy` env; it's public, not secret) |
| First Galaxy binary uploaded with the RevenueCat Galaxy SDK | Creating IAP products (Samsung requires the binary first; the upload needs no review) |
| Products created **and activated** in Seller Portal + added in RevenueCat | Club shows real prices; phone purchase tests |
| GitHub account | Website live → privacy policy URL for the listing |

---

## 4. Galaxy Store listing (adapted from `docs/store/listing.md`)

Limits are in **bytes**, not characters (accented letters like á, é, ñ count as 2).
| Field | Limit | English | Spanish (es) |
|---|---|---|---|
| App title | 100 bytes | **Hobodoro** | **Hobodoro** |
| Short description | **40 bytes, one sentence** | `Pomodoro timer with a napping gentleman` (39) | `Pomodoro con un caballero dormilón` (35) |
| Long description | 4000 bytes | Play English text, with the changes below | Play Spanish text, with the changes below, **trimmed to ≤4000 bytes** (today ~3,860 characters + accents is over: drop the "Colecciones de temporada" bullet and shorten the privacy paragraph first) |

Changes to both long descriptions: "Cancel anytime in Google Play." → "Cancel anytime in Galaxy Store." / "Cancela cuando quieras en Galaxy Store."; ads paragraph stays only if 4C ships (otherwise delete it and "No ads" from the Pro list); never use "beta", "trial version" or "test" for the app itself (Samsung rejects trial/beta binaries; "free trial" of Pro is fine).

**Review comment for Samsung (paste in the review comments field):**
"No login needed. Optional app blocker: uses Usage access to see which app is open during a focus session only, on the device, nothing stored or sent; optional 'Display over other apps' only to bring Hobodoro back to the front. Both are explained in-app before the user turns them on. Pro and items use Samsung In-App Purchase. Alternate app icons are a user choice inside the app; the default icon matches the listing."

**Assets (ui-designer makes, real app screens, provisional art OK)**
- Icon: **512x512 PNG, max 1024 KB**, same as the launcher icon (classic).
- Screenshots: **4 to 8**, JPG/PNG, sides 320-3840 px, max 2:1 ratio. Reuse the 8 captions in `listing.md` section 4 (portrait 1080x2160 fits). First 3: Bench focusing, reward modal, Tasks.
- No hero image needed (only for the Games category). Category: Productivity [CHECK the exact category name in Seller Portal].
- Support email, privacy policy URL (website), support site URL (website).
- **Data Safety tab:** "Device or other IDs" (required because Samsung IAP is on, plus the RevenueCat random ID); purchase history (RevenueCat/Samsung). Blocker usage data and tasks: not collected (on device). Add AdMob rows only if 4C ships. Mirror `phase-4.md` 4D table.

---

## 5. Acceptance criteria
- [ ] `eas build -p android --profile galaxy` produces a **signed release APK** with package `com.guilleborges.hobodoro.galaxy`, targetSdk ≥ 33, arm64-v8a included, not debuggable.
- [ ] Config tests: Galaxy build contains Samsung IAP; Play build (`production`) does not; both packages work for widget, alternate icons, app blocker.
- [ ] Unit tests: `currentStore()`; source mapping (monthly/yearly/trial/lifetime); `isPro`/`ownsPaid`; `STORE_PRO_SOURCES` excludes `'dev'`; migration from the current schema; offline cache; "Pro doesn't change caps"; missing key → billing off, no crash; Founder program never enrolls in `galaxy` builds.
- [ ] Expo Go: app opens, Club opens, buy shows "Needs the full Hobodoro app", no crash.
- [ ] (phone, `galaxytest` on the S10e, TEST mode, products active) buy monthly, yearly with trial, lifetime, Investor Pack; restore after reinstall; Pro ends → Pro items rest, nothing deleted; no network → cached Pro still works.
- [ ] (phone, `galaxy` build from Galaxy Store closed beta or release, licensed tester) one real-mode purchase works and restores.
- [ ] Club texts say "Galaxy Store" in Galaxy builds; prices are localized from the store.
- [ ] Website live at the root URL with privacy and terms (English + Spanish); links from Club and Settings open it.
- [ ] Samsung self-check: no crash on back key, screens fit the display, store name/icon match the phone, no audio during calls (relevant once Phase 2.5 sound ships).
- [ ] `npm test` + `npm run typecheck` pass; code-reviewer + ux-microcopy-reviewer approve; qa-expert signs `docs/qa/galaxy-store.md`.

## 6. Edge cases
- **Galaxy and Play builds are separate apps** (different packages): saves don't move between them, and purchases don't either (Samsung account vs Google account). Say so in the website FAQ: "Bought Pro on Galaxy Store? Keep using the Galaxy Store version."
- Product not activated in Seller Portal → RevenueCat can't see it → Club hides that option, no crash.
- Samsung test purchases don't work on emulators: test only on the S10e (or Samsung's Remote Test Lab).
- Trial used once: a user who cancels and re-buys gets no second trial (Samsung rule); the Club must not promise one (show trial text only if RevenueCat says eligible, else plain yearly price) [CHECK RevenueCat trial eligibility on Galaxy during the phone test].
- Purchase pending / interrupted: nothing granted until RevenueCat confirms; listener grants later.
- Refund / subscription end: Pro off on next refresh; Pro items rest, nothing deleted.

---

## 7. OWNER CHECKLIST (things only you can do)

Never paste keys or passwords into chat. Public SDK keys are fine to give the builder.

**Step 1: Business + Samsung account (start today, slowest part)**
1. Ask an accountant in Montevideo how to register as a sole trader (*empresa unipersonal*, RUT) and what it costs per month. Decide if it's worth it (see section 0).
2. Create a **Samsung account** with a personal-domain or normal email you'll keep forever.
3. Go to **seller.samsungapps.com**, sign up for **Seller Portal**. Fill your profile in English, name exactly as on your ID, country Uruguay.
4. Get a **D-U-N-S number** for the registered business (Dun & Bradstreet's local office/partner), or ask the Seller Portal team (Seller Portal > Help/Contact) which Uruguayan business documents they accept instead.
5. In Seller Portal, **Request Commercial Seller Status**: upload the business documents/D-U-N-S, add **PayPal** (easiest) or a bank account in Uruguay in the same name. Wait (days to 2-3 weeks). Optional: email your Seller Portal email to Samsung's onboarding contact listed in RevenueCat's Galaxy onboarding guide to speed it up.

**Step 2: Website (any time)**
6. Make a GitHub account. Create a repository named exactly `<your-username>.github.io`. The builder gives you the `/website` files and the 3 clicks to turn on Pages. Fill `[CONTACT EMAIL]` and `[DATE]` first.

**Step 3: RevenueCat (any time)**
7. Create a free **RevenueCat** account and a project "Hobodoro".
8. Add an app of type **Galaxy Store**: name "Hobodoro (Galaxy)", package **`com.guilleborges.hobodoro.galaxy`**.
9. After Step 1 is approved: in Seller Portal create a **service account** for API access [CHECK the menu name, builder helps], then in RevenueCat paste the **service account ID** and upload its **private key file** yourself.
10. Copy the Galaxy app's **public SDK API key** from RevenueCat > API keys and give it to the builder; it goes in `eas.json` → `build.galaxy.env.EXPO_PUBLIC_RC_GALAXY_KEY`.
11. In RevenueCat create entitlement **`pro`** and offering **`default`** (builder gives clicks).

**Step 4: Register the app (after Commercial Seller approval)**
12. Seller Portal > **Add New App** > Android, default language English, title **Hobodoro**.
13. **Binary** tab: upload the `galaxy` APK the builder made (`eas build -p android --profile galaxy`). Mark it 64-bit if asked.
14. **In-App Purchase** tab: create these, copying IDs from the table in section 1: `pro_monthly` (Subscription, monthly, 2.99), `pro_yearly` (Subscription, yearly, 14.99, free trial 7 days), `pro_lifetime` (Item, 29.99), `founder_pack` (Item, 4.99). Then select each one and click **Activate**. Set Uruguay/LatAm prices lower (section 1).
15. In RevenueCat > Product catalog > **Galaxy Store** tab: add the same 4 IDs (types as in the table), attach `pro_monthly`, `pro_yearly`, `pro_lifetime` to entitlement `pro`, and put them in offering `default` as monthly / annual / lifetime.
16. Seller Portal profile: add yourself (and helpers) as **licensed testers**. Install the `galaxytest` build on your S10e and run the phone checklist `docs/qa/galaxy-store.md`.

**Step 5: Fill the listing and submit**
17. App Information: English + Spanish texts from section 4, category Productivity, age rating **12** [CHECK], support email, **privacy policy URL** (your website).
18. Display: icon 512x512 + 4-8 screenshots (ui-designer gives you the files).
19. **Data Safety** tab: answers from section 4. Countries: start with all available or Uruguay + LatAm + US/EU (EU needs your business registration number). Price: free (with in-app purchases).
20. Optional: run a **closed beta** with 3-5 friends who have Galaxy phones (their Samsung account emails).
21. Paste the review comment (section 4) and **Submit**. Wait for review; fix anything Samsung reports with the builder.

**Later (Google Play second):** `phase-4.md` stays the plan: Play personal account, `closedtest` with the Founders' Ledger, 12 testers x 14 days, a **Play app** in the same RevenueCat project (its own key), same product IDs for items, subscription `pro` with monthly/yearly base plans.

---

## Sources
- [Samsung: Prepare (seller types, Commercial Seller status, D-U-N-S, timelines)](https://developer.samsung.com/galaxy-store/prepare.html)
- [Samsung: How to distribute (prerequisites, approval timing)](https://developer.samsung.com/galaxy-store/how-to-distribute.html)
- [Samsung forum: publishing as a private seller needs Commercial Seller + D-U-N-S](https://forum.developer.samsung.com/t/upload-an-android-app-game-as-a-private-seller/41239)
- [Samsung forum: registered business name (DBA) + D-U-N-S is enough, no corporation needed](https://forum.developer.samsung.com/t/register-as-a-private-seller/29337)
- [Samsung forum: APK and AAB both accepted; D-U-N-S or business documents](https://forum.developer.samsung.com/t/can-i-just-upload-my-google-play-version-to-galaxy-store/33355)
- [Samsung Galaxy Games FAQ: target API 33+, 64-bit binary, AAB → universal APK](https://developer.samsung.com/galaxy-games/faq.html)
- [Samsung: Launch (AAB signing, open/closed beta, IAP apps closed beta only, licensed testers)](https://developer.samsung.com/galaxy-store/launch.html)
- [Samsung: Cross-store updates (different package name recommended)](https://developer.samsung.com/galaxy-store/cross-store-updates.html)
- [Samsung: Content Publish API reference (icon 512x512, 4-8 screenshots, 40-byte short description, 4000-byte description, age ratings 0/4/12/16/18)](https://developer.samsung.com/galaxy-store/galaxy-store-developer-api/content-publish-api/reference.html)
- [Samsung: App Distribution Guide (IAP recommended, privacy policy URL, English default metadata, no beta binaries)](https://developer.samsung.com/galaxy/distribute/distribution-guide)
- [Samsung: Self-check list (name/icon must match device, debuggable false, stability)](https://developer.samsung.com/galaxy-store/self-check-list-galaxy.html)
- [Samsung IAP: subscription pricing options (free trial 7-999 days, payment cycles)](https://developer.samsung.com/iap/subscription-guide/subscription-pricing-options.html)
- [Samsung IAP: add in-app products (Item vs Subscription, USD or local prices)](https://developer.samsung.com/iap/seller-portal-features/add-in-app-product.html)
- [Samsung blog (2026-08-13): Integrating RevenueCat with Samsung IAP](https://developer.samsung.com/galaxy-store/blog/en-us/2026/08/13/integrating-revenuecat-with-samsung-in-app-purchase-for-galaxy-store-applications)
- [RevenueCat: React Native install (Galaxy Store, v10.3.0+, `store: 'GALAXY'`, billing modes)](https://www.revenuecat.com/docs/getting-started/installation/reactnative.md)
- [RevenueCat: Expo install (Galaxy config, Expo Go preview mode)](https://www.revenuecat.com/docs/getting-started/installation/expo.md)
- [RevenueCat: Galaxy Store onboarding (Commercial Seller, product types, free trials, Data Safety)](https://www.revenuecat.com/docs/platform-resources/galaxy-platform-resources/galaxy-store-onboarding)
- [RevenueCat: Galaxy products (Item/Subscription, activate first, IDs must match)](https://www.revenuecat.com/docs/getting-started/entitlements/galaxy-products.md)
- [AdMob: link apps to supported stores (Samsung Galaxy Store supported)](https://support.google.com/admob/answer/10037806)
