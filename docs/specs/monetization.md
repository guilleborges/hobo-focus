# Monetization spec: Free vs Pro ("Sir Reginald's Private Club")

Owner: product-manager. Phase: **4** (real-money purchases need a development build + Google Play Billing).
Builders: expo-react-native-expert (billing, state, gating), ui-designer (paywall, lock badges), game-developer (confirms economy section 5).
Decisions already made with the owner: Pro subscription + a few one-time purchases. **Optional rewarded videos only** for free users (never during focus, never banners or interstitials); **"No ads" is a Pro perk.** **Never sell mystery boxes or bottle-cap packs for real money.** Google Play only. RevenueCat for billing. Launch plan, ads details and numbers: `phase-4.md`.

---

## 1. Principles

- **Free is the full game.** A free user can focus, earn caps, buy every cap item, collect every cap buddy, do quests, read letters and see stats. Nobody should feel the free app is a demo.
- **Never pay-to-focus.** Anything that helps you focus (timer modes, strict mode, app blocking, notifications) is free. Pro is comfort, cosmetics and insight.
- **Earnable stays earnable.** Everything that costs caps today keeps costing caps only. Real money buys *separate* exclusive cosmetics, never caps, boxes, or shortcuts.
- **Nothing free today becomes Pro.** Every feature already shipped in Phases 1–2 stays free forever (existing users never lose anything).
- **Pro never touches the caps economy.** Pro users earn exactly the same caps as a free user who takes every rewarded offer (Pro claims the same offers with one tap, same daily limits, no video).
- **Ads are always optional.** Only rewarded videos the user chooses to watch, for a small capped bonus. Never during a focus session, pause or countdown, never on the failure modal, never banners or interstitials.

---

## 2. Feature table

| Feature | Tier | Why |
|---|---|---|
| Focus timer, breaks, strict mode | Free | Core focusing tool |
| Gifts, trash, bottle caps, selling | Free | Core reward loop |
| Shop, decor, cap buddies (Tony to Fifi) | Free | Earnable content stays earnable |
| Basic stats (day/week/month/year, by tag) | Free | Already shipped free |
| Settings, notifications | Free | Basic comfort, already shipped |
| Count-up, keep going, pause, auto cycles, long breaks | Free | Focus tools, already shipped |
| Tasks (tags, due dates, subtasks, repeats) | Free | Already shipped; no limit on tasks or tags |
| Quests, achievements, monthly goal, weekly letter | Free | Reasons to come back; core fun |
| Seasonal items (caps) | Free | Earnable with caps |
| Mystery boxes (caps) | Free | Caps only, never real money |
| Rewarded videos: "Double the take" (after a successful session) and one free Lost & Found Crate a day, max 3/day | Free (optional) | Lets free users progress a bit faster; limits in `phase-4.md` 4C |
| **No ads**: same rewarded offers claimed with one tap ("Club courtesy"), ads SDK never started | Pro | Comfort perk; same limits, so no economy advantage |
| Sound effects, sound on/off | Free | Basic feedback |
| Ambient sounds: play any ONE at a time | Free | All 4 sounds stay usable |
| Ambient mixer (layer sounds), saved presets, sleep-timer fade | Pro | Comfort extra (same as Cat On Chair) |
| Home screen widget: one small timer widget | Free | Helps focus |
| Extra widget sizes and styles | Pro | Cosmetic comfort |
| App blocking (basic block list) | Free | Pay-to-focus rule |
| App blocking presets and schedules | Pro | Comfort extra |
| Floating timer | Free | Helps focus |
| Export scene as wallpaper (small "Hobodoro" watermark) | Free | Free advertising; see `phase-3a.md` |
| Export scene as wallpaper without watermark | Pro | Cosmetic |
| Custom backgrounds and color palettes | Pro | Cosmetic |
| Alternate app icons | Pro | Cosmetic |
| Advanced insights (best hour of day, year heatmap, streak history, CSV export) | Pro | Insight; new, not taken from free |
| Focus Together rooms: join and create small rooms (up to 4) | Free | Social growth helps everyone |
| Focus Together: bigger/private rooms with custom names | Pro | Costs server money |
| Cloud sync and backup | Pro | Costs server money; free keeps local saves + manual backup file |
| Real illustrations | Free | Everyone gets the nice art |
| Interactive props (Phase 2.6): 1 free teaser prop | Free | Shows everyone the feature |
| Interactive props: all other props (hobo uses them: pose, line, sound) | Pro | New cosmetic fun, never sold for caps; existing cap decor stays free and static. See `interactive-props.md` |
| Wardrobe and tools (hats, coats, props): base set for caps | Free | Earnable |
| Wardrobe: "Sunday Best" line (monocle, velvet cape, gold cane) | Pro | Exclusive cosmetic, not for caps |
| Pro-only outfits for every buddy (1 each) | Pro | Cosmetic |
| Premium buddies (new characters, never sold for caps) | One-time | Pure cosmetic collectible |
| Seasonal "Deluxe" bundles (extra skins, not the cap items) | One-time | Cosmetic; cap seasonal items stay caps-only |
| Investor Pack | One-time | Thank-you for early supporters |

One-time purchases are **not** included in Pro (keeps it simple, like Cat On Chair).

---

## 3. Pricing (USD, Google Play)

| Product | Price | Notes |
|---|---|---|
| Pro Monthly | **$2.99** | Same as Cat On Chair |
| **Pro Yearly (highlighted default)** | **$14.99** | "Save 58%". Cheaper than Cat On Chair ($19.99) because we're new |
| Pro Lifetime | **$29.99** | One payment, forever. Many people hate subscriptions |
| Free trial | **7 days, yearly plan only** | Short enough to remember; Play sends reminders |
| Premium buddy (each) | **$1.99** | e.g. "Baron von Crumpet", "Madame Ledger" |
| Seasonal Deluxe bundle | **$2.99** | Released in season, stays buyable afterwards |
| Investor Pack (one-time; product ID stays `founder_pack`) | **$4.99** | First 90 days only: "Founding Investor" top hat, gold-plated bench plaque, title "Founding Investor" |

**Regional pricing (Uruguay / LatAm):** in Play Console, set the USD base price, then use **Google Play's suggested local prices** (or a pricing template) so each country gets a rounded local price. Then lower LatAm countries (Uruguay, Argentina, Brazil, Mexico, Colombia, etc.) by about **40–50%** (e.g. yearly ≈ $7–9 equivalent). Uruguay is our home market, so friends and early reviewers will see it. Save the prices as a template so changes apply to all products at once.

Reference: Google keeps 15% of subscription revenue (and 15% on the first $1M/year of other sales for enrolled developers). A $14.99 yearly ≈ $12.70 to us before taxes.

---

## 4. Paywall moments

Name: **"Sir Reginald's Private Club."** Tone: his fake dignity and secret luxury taste (humor rule: never about poverty).

**Where Pro shows up (soft, always dismissible with one tap):**
1. **Settings:** a "Private Club" row at the top. Always there, never pushy.
2. **Locked items:** Pro items appear in Spot/Wardrobe with a small gold monocle badge. Tapping one opens the club screen. Copy: "Members only. The doorman is a pigeon, but he is very strict."
3. **Locked features:** tapping the mixer's second sound slot, a Pro widget style, etc. Copy: "Layering sounds is a privilege of the Club. Sir Reginald insists on velvet ropes."
4. **One gentle invite** after the user's **7th successful session ever**, shown on the Bench when idle (not on the reward modal). Then at most **once every 14 days**, and never again after 3 dismissals. Copy: "You've proven yourself a person of focus. The Club would be honored. (Membership includes a monocle. Figuratively.)"
5. **Weekly letter P.S.**, at most once a month: "P.S. The Club is accepting new members. I put in a word for you. The word was 'splendid'."

**Never:**
- During a focus session, pause, or the countdown to auto-start.
- On the reward or failure modal, or right after a failed session.
- On app launch / cold start, or as a push notification.
- Blocking a feature the user already had for free.
- Fake urgency or countdown timers (Investor Pack shows its real end date only).

**Club screen:** yearly highlighted, monthly and lifetime below, "Restore purchases", links to Terms and Privacy, and plain text: "Cancel anytime in Google Play."

---

## 5. Impact on bottle caps

- **Rewarded offers** add a small capped bonus (defaults: +100% of a session's caps up to +10, one free crate a day, 3 offers/day; TBD-GD in `phase-4.md`). Pro gets the same offers without videos.
- **Pro changes nothing in the caps economy** beyond that. Same session caps, gifts, quest slots, quest rewards, achievement rewards, monthly goal, box odds and shop prices (`src/data/tuning.ts`, `quests.ts`, `mystery.ts` untouched).
- Pro and paid items are **not** in the cap shop, **cannot be sold** for caps, and **never drop** from mystery boxes or `rollGift`.
- Paid items don't count toward cap-based achievements like "own every decor in a slot" (those use the cap catalog only), so free users can always 100% the achievements.
- Result: the ~110 caps/day model in `phase-2.md` stays valid for everyone. **game-developer to confirm** with one test: Pro flag on/off gives identical rewards.

---

## 6. Phase 4 build checklist

**App (expo-react-native-expert)**
- [ ] Switch to a **development build** (EAS). Billing doesn't really work in Expo Go.
- [ ] State: `entitlements: { pro: boolean; proSource?: 'monthly'|'yearly'|'lifetime'|'trial'; checkedAt?: number }` and `paidItems: string[]`. Add a `migrate()` step (defaults: false, `[]`).
- [ ] Helper `src/state/pro.ts`: `isPro(state)` and `ownsPaid(state, id)`. All gating goes through these, nowhere else.
- [ ] Cache the last known status so Pro keeps working offline. Re-check on app open and when the app comes back to the foreground.
- [ ] Data: add `tier: 'free'|'pro'|'paid'` to Pro/paid cosmetic entries; cap items unchanged.
- [ ] Club screen + lock badges (ui-designer), "Restore purchases" in Club and in Settings.
- [ ] Tests: gating helper, migration, "Pro doesn't change caps", locked items never in box/gift rolls.

**RevenueCat setup**
- [ ] Create a free RevenueCat account and project. Add an Android app with package name.
- [ ] In Google Cloud, create a **service account**, give it access in Play Console (view financial data, manage orders/subscriptions), upload its JSON key to RevenueCat.
- [ ] Create entitlement **`pro`**. Attach monthly, yearly, lifetime products. Create offering **`default`**.
- [ ] Install `react-native-purchases` (and `react-native-purchases-ui` if we use their paywall). Call `Purchases.configure` once at startup with the **public Android key**.
- [ ] Listen for customer info updates; set `entitlements.pro` from `customerInfo.entitlements.active.pro`.

**Google Play Console**
- [ ] Developer account ($25 once) and identity checks. New personal accounts must run a **closed test (12+ testers for 14 days)** before production.
- [ ] **Payments profile / merchant account**, bank account, **tax info**. Ask a local accountant about Uruguay taxes on app income.
- [ ] Upload a build that includes billing, then create: subscription `pro` (base plans monthly + yearly, 7-day trial offer on yearly), in-app products `pro_lifetime`, `buddy_*`, `deluxe_*`, `founder_pack`.
- [ ] Set prices with local templates (section 3).
- [ ] Add **license testers** (owner + friends' Gmail) so test purchases are free; test buy, cancel, restore, trial end, refund, and reinstall.

**Legal**
- [ ] Privacy policy page (simple hosted page) linked in Play Console and the Club screen.
- [ ] **Data safety form**: declare purchase history and an app user ID (via RevenueCat/Google), AdMob's device identifiers and ad data (rewarded videos, with UMP consent), plus anything cloud sync or rooms add later. Draft table in `phase-4.md` 4D.
- [ ] Terms of use link; subscription text says price, period, trial and how to cancel.

**Edge cases:** offline purchase pending; subscription expires (Pro cosmetics stay owned but go back to default look, nothing deleted); refund removes the item; same Google account on a new phone restores everything; Pro user downgrades: mixer keeps playing one sound, no crash.

---

## 7. Open decisions for the owner

1. **Yearly price: $14.99 or $19.99?** Recommend **$14.99** at launch; raise later for new users only.
2. **Free trial: 7 days on yearly only, or none?** Recommend **7 days on yearly**. It lifts sign-ups and costs nothing.
3. **Offer Lifetime at launch?** Recommend **yes, $29.99**. Focus-app users like it, and it's easy money early on.
4. **Investor Pack limited to the first 90 days?** Recommend **yes**, with an honest end date and no pressure.
5. **Cloud sync: Pro-only?** Recommend **Pro-only**, because servers cost money every month; free users get a manual backup file so nobody loses their stuff.

---

## Sources

- [Cat On Chair, App Store listing (Pro features and prices)](https://apps.apple.com/us/app/id6746562271)
- [Focus Friend paywall (Adapty paywall library)](https://adapty.io/paywall-library/focus-friend/)
- [TechCrunch on Focus Friend's model (no ads, paid skins, subscription)](https://techcrunch.com/2025/08/18/hank-greens-focus-friend-app-is-climbing-the-app-store-charts-and-its-extremely-cute)
- [Forest pricing (Toolradar)](https://toolradar.com/tools/forest/pricing), [Forest on AppBrain (Android)](https://www.appbrain.com/app/forest-focus-for-productivity/cc.forestapp)
