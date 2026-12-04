# Founding Members (closed-test program)

Owner: product-manager. Builders: expo-react-native-expert (flag, state, claim logic, screens wiring), ui-designer (welcome letter, Founders' Ledger, badge, item art). Numbers: game-developer (**TBD-GD**). Copy: ux-microcopy-reviewer. Gate: qa-expert.
Related: `phase-4.md` 4D (12+ testers, 14 days), `monetization.md` (the paid "Investor Pack" is a different thing, see Edge cases).

**Story:** As a closed tester, I get a warm welcome, know exactly what Google needs from me, and get a small gift every day plus something rare every 3 days, so I stay opted in and open the app for 14 days. As the owner, I get real daily engagement so Play grants production access.

## 1. How the app knows (decisions)
- **Build-time flag** `EXPO_PUBLIC_FOUNDER_PROGRAM=1`, set only in a new `eas.json` profile **`closedtest`**. `production` does not set it. Read it in one helper, `src/state/founder.ts` (`founderProgramOn()`), nowhere else.
- **Enrollment:** first app start of a flagged build, after the save loads, sets `founder.member = true` and `enrolledAt`. Never un-set.
- **Forever:** once a member, the status, title, badge and items stay in every later build, including production. A member who updates to production can still **finish** unclaimed ledger days. A new user on a production build never sees any of this.
- All local, no server. Clock tampering is an accepted risk (one cheap guard below).

## 2. Welcome letter (one time, re-openable)
Modal styled like the weekly cardboard letter. Shows once, on the first idle Bench after enrollment (never during focus, a break or a countdown; before any other pop-up). Re-open from **Settings > Founders' Ledger > "Read the welcome letter"**. Draft copy (ux-microcopy-reviewer polishes; keep it this short):

> **From the desk of Sir Reginald, Chairman (self-appointed)**
> Dear Founding Shareholder, the Board (me, and Kevin) thanks you for investing in this bench before it was fashionable. The Board requests:
> [ ] Stay on the tester list for 14 days in a row.
> [ ] Open the app every day. A focus session pleases the Board greatly.
> [ ] Don't uninstall. Your Ledger lives on this phone.
> [ ] Tell us what's broken or boring (Settings > Send feedback).
> In return: a gift every day, something rare every third. Yours in tremendous dignity, R.

Button: "Open the Ledger". The checklist is static text (not tracked).
**Send feedback** (Settings row, members only): opens email to `EXPO_PUBLIC_FEEDBACK_EMAIL` with app version in the subject. Feedback is **never rewarded** (Play policy: no rewards for ratings/reviews; also keeps feedback honest).

## 3. Founders' Ledger (daily rewards)
- New stack screen `founders` with a 14-cell ledger (days 1-14). Cells: claimed (stamped "PAID"), today (glowing "Claim"), locked. Specials (3, 6, 9, 12) and the grand day 14 show their item silhouette in advance.
- **Bench card** "The Board has left you something" while today's claim is open; hidden during focus; gone after claiming. Also a Settings row "Founders' Ledger".
- **Claim rule:** one claim per **local calendar day** (`dayKey`), only by opening the app and tapping Claim. Not linked to timers, so it can't be farmed. Missed days are fine: the next claim is simply the next ledger day. **Specials unlock by number of claims, not streak** (claim #3 = day 3 reward, even if it's calendar day 5).
- **Clock guard:** refuse a claim if today's key is earlier than the last claimed key (clock wound back). Forward clock tricks: accepted risk.
- Claim shows the normal reward modal (item + "Put it out" / "Later"). Decor/buddy items are added to `owned` / `ownedBuddies`; the prop becomes placeable.
- After 14 claims: ledger shows "Ledger complete. Founding Member, forever." Bench card never returns.

## 4. Rewards (exclusive, founder-only)
| Claim # | Reward | Kind | Blurb |
|---|---|---|---|
| 1 | Caps (welcome bonus) | caps | "Seed funding. Do not spend it all on sandwiches." |
| 2, 4, 5, 7, 8, 10, 11, 13 | Caps (daily dividend) | caps | "Your daily dividend. The Board is generous today. And every day." |
| 3 | **Founding Shareholder Certificate** | decor, `extra` | "Certifies one share of the bench. The bench was not consulted." |
| 6 | **Ribbon-Cutting Scissors** | interactive prop | "Opens things. Mostly the same bench, every morning, with ceremony." Lines e.g. "I declare this bench... open. Again." |
| 9 | **The Boardroom Lamp** | decor, `light` | "A desk lamp with no desk and no plug. Pure executive ambiance." |
| 12 | **The Founders' Pavilion** | decor, `shelter` | "Cardboard, gold tape, a velvet rope. Members only. Kevin is the bouncer." |
| 14 | **Chairman Pemberton** (buddy) + title **"Founding Member"** + gold bench plaque badge | buddy + title | "Founded the Board. Is the Board. Votes yes on everything, including lunch." |

Numbers table (game-developer fills; suggestions in brackets):
| Key (`src/data/founders.ts`) | Value |
|---|---|
| `FOUNDER_WELCOME_CAPS` | 50 (claim 1) |
| `FOUNDER_DAILY_CAPS` | 20 (claims 2, 4, 5, 7, 8, 10, 11, 13) |
| `FOUNDER_DAY14_BONUS_CAPS` | 100 (claim 14, with Pemberton + title) |
| `FOUNDER_FREE_BOX_DAY` / `_ID` | claim 7 also gives 1 free Lost & Found Crate (`dumpster`, 25-cap value) |
| Total over 14 claims | 310 caps + crate ≈ 335 value ≈ 3 days of normal play (~110/day). Specials (3, 6, 9, 12) give the item only, no caps |

Full ledger table and item definitions: `src/data/founders.ts` (`FOUNDER_LEDGER`, `FOUNDER_DECOR`, `FOUNDER_PROPS`, `FOUNDER_BUDDIES`, `FOUNDER_TITLE`). Founder items are NOT in `DECOR` / `SEASONAL_DECOR` / `PROPS` / `BUDDIES`; lookups must also try `findFounderDecor` / `findFounderProp` / `findFounderBuddy`.

**Exclusivity rules:** every founder item has `founder: true`. Never in the shop, `rollGift`, mystery box pools or seasonal lists; not sellable; not counted for "own every decor in a slot" achievements (free users can still 100%). The prop is placeable by members **without Pro** (`canPlace` checks `ownsFounderItem`). Chairman Pemberton reuses the character generator (top hat, new colors), all 14 poses. Badge: gold plaque on the bench in the scene + "Founding Member" under the hobo name in Settings.

## 5. State (`migrate()`, schema 9)
`founder: { member: boolean; enrolledAt: number | null; claims: string[] /* day keys, max 14 */; welcomeSeen: boolean }`, default `{ false, null, [], false }`. Actions: `FOUNDER_ENROLL {at}`, `FOUNDER_WELCOME_SEEN`, `FOUNDER_CLAIM {at}` (reward = claim number `claims.length + 1`; no-op if not member, 14 done, already claimed today, or clock guard). `RESET` keeps nothing (same as other data).

## 6. Edge cases
- Uninstall/reinstall or new phone: data is local, so the ledger is lost (the letter warns about this). A flagged build re-enrolls them from day 1; acceptable.
- Tester joins late or the program ends: members keep everything; non-members on production see nothing.
- Claim during focus: Bench card hidden; Ledger screen Claim button disabled with "The Board does not meet during focus."
- Midnight while the app is open: the next `TICK` re-enables Claim.
- Existing dev saves (owner's phone): enroll only if the running build has the flag.
- Name clash: the free title is **"Founding Member"**; the paid Investor Pack keeps **"Founding Investor"**. Never mix their items.

## 7. Acceptance criteria
- [ ] Unit tests: enroll only with flag on; status persists with flag off; one claim per day; missed days don't block; specials by claim count; 14 max; clock guard; migration from schema 8; founder items absent from shop, gifts, boxes, slot achievements; prop placeable without Pro for members only.
- [ ] Production build (flag off), fresh install: no letter, no ledger, no Bench card, no feedback row.
- [ ] `npm test` + `npm run typecheck` pass; ux-microcopy-reviewer approves copy.

**Phone test notes (qa-expert expands in `docs/qa/founding-members.md`):** install `closedtest` build: letter appears once, re-opens from Settings; claim day 1, Claim gone until midnight; set phone date +2 days: claim gives day 2 (not day 3); set date back: claim refused; finish 14 (date trick): Pemberton, title, plaque show; install `production` build over it: everything stays. Fresh production install: nothing founder-related visible.

## 8. Owner note (plain steps)
1. The builder adds this to `eas.json` (closed test = a production build plus the flag):
   `"closedtest": { "extends": "production", "env": { "EXPO_PUBLIC_FOUNDER_PROGRAM": "1", "EXPO_PUBLIC_FEEDBACK_EMAIL": "<your email>" } }`
2. Make the tester build: `eas build -p android --profile closedtest`, then upload the `.aab` to **Closed testing** in Play Console (also set the same feedback email on the track).
3. For the public launch: `eas build -p android --profile production`. That build hides the program from new users; your testers keep their Founding Member status and items forever.
