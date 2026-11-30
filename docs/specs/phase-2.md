# Phase 2 spec: Sir Reginald Gets Organized

Owner: product-manager. Builders: expo-react-native-expert (logic), ui-designer (visuals), game-developer (numbers; see "Economy numbers" at the end and `src/data/`).
Platform: Android, **Expo Go, SDK 58**. No native modules beyond what Expo Go ships. No backend.
Out of scope: ambient sounds and mixer (Phase 2.5), widgets, app blocking (Phase 3).

Humor rule (from CLAUDE.md): the joke is Sir Reginald's personality: a schemer with fake dignity, big plans, secret luxury taste. Never poverty, suffering, addiction or mental illness.

---

## Build order

**Chunk A: foundations** (nothing else starts until A passes `npm test` + `npm run typecheck`)
1. Save-data migration (section 11). Do this first, so every later field has a safe default.
2. SFX hook layer (section 0).
3. Expo Router migration (section 1).
4. Timer upgrades (section 2).
5. Local notifications (section 3).

**Chunk B: getting things done**
6. Tasks and tags (section 4).
7. Stats with period switcher (section 5). Needs `taskId`/`tagId` on sessions from B6.

**Chunk C: reasons to come back**
8. Achievements, then daily/weekly quests, then monthly goal (section 6). game-developer supplies all numbers first.
9. Weekly cardboard letter (section 7).
10. Hobo buddies (section 8).
11. Mystery boxes and seasonal items (section 9). Must ship before 2026-12-31 to catch December.
12. Style guide doc (section 10), written by ui-designer any time during C.

Each chunk goes through the full CLAUDE.md workflow (test, review, QA gate, commit) before the next starts.

---

## 0. Sound-event hooks (no sound yet)

**Story:** As the team, we want every important moment to call one sound function now, so in Phase 2.5 we only add audio files and never touch features.

**Acceptance criteria**
- New file `src/sound/sfx.ts` exports a `SfxEvent` type and `playSfx(event)`. Right now it does nothing and never throws.
- Events: `session_start`, `session_complete`, `session_fail`, `item_sold`, `item_bought`, `quest_complete`, `achievement_unlocked`, `button_tap`, `tick_last_10s`. Also add `break_end`, `mystery_box_open`, `letter_arrived` (cheap to add now).
- `playSfx` is called at each of those moments (timer engine, sell, buy, quest/achievement unlock, box open, shared button component).
- `tick_last_10s` fires once per second during the last 10 s of a focus or break countdown, not on every 500 ms tick, and never in count-up mode.
- A settings field `settings.sfx: boolean` (default `true`) exists now; `playSfx` checks it. No UI toggle yet (hidden until Phase 2.5).
- Unit test: calling every event does not throw; spy confirms calls on session start/complete/fail, buy, sell.

**Edge cases:** calls during app load before state is ready must be safe; reward modal and quest unlock firing in the same frame is fine (no queueing logic yet).

---

## 1. Navigation: Expo Router with bottom tabs

**Story:** As a user, I switch between Bench, Tasks, Stash, Spot and Log with a normal tab bar, and I can't wander off while focusing.

**Acceptance criteria**
- Expo Router installed per AGENTS.md; routes live in `src/app/`. `App.tsx` either removed or reduced to the router entry, as Expo Router requires.
- `src/app/_layout.tsx` wraps everything in `StoreProvider` and `TimerProvider`, keeps the loading spinner until `state.loaded`, and keeps `RewardModal` global.
- `src/app/(tabs)/_layout.tsx` has 5 tabs in this order: Bench, Tasks, Stash, Spot, Log. Same emoji icons as today plus Tasks (📝 placeholder).
- Top bar (logo + caps) stays visible on every tab.
- While a **focus** session runs (countdown, count-up, or paused): tab presses do nothing and the tab bar looks dimmed, as today. During a break, tabs work.
- Android hardware back button during focus does not leave the Bench.
- Settings and other non-tab screens (letters archive, buddies, quests) open as stack screens above the tabs.
- All existing screens look and behave the same after migration.

**Edge cases:** app opened from a notification tap lands on Bench; app reopened mid-session lands on Bench, not the last tab.

**Twist:** tapping a locked tab shows a toast: "Sir Reginald is in a meeting. With the bench."

---

## 2. Timer upgrades

**Story:** As a user, I can choose how I focus (countdown or stopwatch), keep going when I'm in the zone, pause briefly, and let breaks run themselves.

### 2a. Count-up (stopwatch) mode
- Settings toggle `timerMode: 'countdown' | 'countup'` (default countdown). Bench shows the selected mode.
- Count-up shows elapsed time, no end, no notification. User taps "Done" to finish.
- Minimum to count as success: **10 min** (`COUNTUP_MIN_SUCCESS_MIN`). Below that, "Done" gives trash, like giving up.
- Reward uses actual minutes. Cap: maximum counted minutes **180** (`MAX_COUNTED_MIN`), then the session auto-finishes as success. Caps = `sessionCaps(min)` (1 per 5 min, as Phase 1).
- Strict mode still applies.

### 2b. "Keep going"
- When a countdown focus hits zero, the result screen offers **"Keep going"** beside the normal reward.
- Keep going: no reward yet; timer switches to counting up from the planned minutes (e.g. 25:00, 25:01...).
- When the user taps "Done", one reward is given for total minutes (planned + extra). Scaling: `keepGoingCaps(planned, extra)` = planned pays 1 cap/5 min, overtime pays **1 cap/4 min**; one gift rolled with `rollGift(planned + extra)`; total capped at 180 min.
- Giving up during the extra part still counts as success for at least the planned minutes (never punish going over).
- Only one session is saved, with total minutes.

### 2c. Pause
- Focus sessions can be paused. Max pause length `settings.maxPauseMin` (default **5**, range **1–10**).
- While paused: countdown frozen, scheduled notification cancelled, a pause countdown is visible.
- If the pause runs out: session fails with a reason message (trash, as today).
- Pauses per session limit: **2** (`PAUSES_PER_SESSION`). After the limit, the Pause button is hidden.
- Breaks can be paused without limit (no penalty).
- Leaving the app while paused does not trigger strict-mode failure, but the pause clock keeps running.

### 2d. Auto cycles and long breaks
- New settings: `longBreakMin` (default 15), `sessionsBeforeLongBreak` (default 4), `autoStartBreaks` (default false), `autoStartFocus` (default false).
- After a successful focus, the next break is long if it's the Nth success in the current cycle; otherwise short.
- With `autoStartBreaks` on, the break starts when the reward modal closes (or after 10 s if left open).
- With `autoStartFocus` on, the next focus starts when the break ends. Default off, because starting focus while the phone is in a pocket is a bad surprise.
- A failed or given-up session resets the cycle counter. The Bench shows cycle progress (e.g. "Session 2 of 4").

**Edge cases (all of section 2)**
- App killed while paused: on reopen, if pause time ran out → fail; else still paused.
- App killed during count-up or keep going with strict off: on reopen, elapsed time is computed from timestamps, not from ticks.
- Phone clock changed mid-session: never give negative minutes; clamp to 0.
- Saved `active` from Phase 1 (no `mode`, no `pausedAt`) must load as a normal countdown.
- Double-tap on "Done" / "Keep going" must not reward twice (keep the `finishedId` guard).

**Twists**
- Keep going: "Overtime! He's billing this to the city."
- Pause: "Sir Reginald steps away to take an important call (from a pigeon)."
- Pause ran out: "He waited so long the bench was given to a more punctual gentleman."
- Long break: "Long lunch. Executives call this 'strategy'."

---

## 3. Local notifications

**Story:** As a user with the screen off or the app in the background (strict off), I get told when focus or break ends.

**Acceptance criteria**
- Uses `expo-notifications`, **local only** (works in Expo Go on Android; no push token needed).
- Ask permission the first time the user starts a timer, with a friendly explanation first. If denied, the app still works; a hint appears in Settings.
- Android notification channel `timer` created once, with default sound.
- On start of countdown focus or break: schedule one notification at `endsAt`. Store its id in state.
- On give up, stop, pause, skip break, or finishing early: cancel it. On resume: reschedule for the new end time.
- Count-up and keep going: no end notification.
- If the app is in the foreground when time ends, no notification is shown (the in-app reward appears instead).
- Tapping the notification opens the app on Bench.
- Settings toggle `notifications` (default true).

**Edge cases:** stale notification from a killed session must be cancelled on reopen; never two notifications for one timer; permission revoked later → fail silently.

**Twist (texts are placeholders for ux-microcopy-reviewer):** focus end: "Sir Reginald has awoken. He found something for you." Break end: "Break's over. The bench misses you."

---

## 4. Tasks

**Story:** As a user, I keep a to-do list with tags and pick what I'm focusing on, so my focus time is linked to my real work.

**Acceptance criteria**
- New Tasks tab. A task has: title (required, max 100 chars), tag (optional), due date (optional, date only), subtasks (optional list of title + done), repeat (`none` | `daily` | `weekly`), done flag, created time.
- Actions: add, edit, mark done/undone, delete (with confirm), "Postpone to tomorrow" (sets due date to tomorrow).
- Subtasks can be checked off; task shows "2/5".
- Tags: user creates tags with a name and color from a fixed palette (8 colors, from ui-designer). Rename, recolor, delete. Deleting a tag removes it from tasks but keeps their history in stats as "Untagged".
- List sections: Overdue, Today, Upcoming, No date, Done (collapsed). Filter by tag.
- Repeat: when a repeating task is marked done, it stays in Done and a new copy appears with the next due date (tomorrow / +7 days), subtasks unchecked.
- Bench: a chip "Working on: ..." lets the user pick a task or just a tag before starting. Locked while focusing.
- Each saved session stores `taskId?` and `tagId?`. Choosing a task fills the tag automatically.
- Optional: from a task, "Focus on this" jumps to the Bench with it selected.

**Edge cases:** deleting a task that has sessions keeps the sessions (stats show "Deleted task"); empty title can't be saved; postpone on a task with no due date sets it to tomorrow; repeating task with no due date uses today as base; 500+ tasks must still scroll smoothly (FlatList).

**Twists**
- Empty list: "No tasks. Sir Reginald calls this 'a clear strategic vision'."
- Overdue tasks get a "Fashionably late" label.
- Postpone button label: "Delegate to Tomorrow-Me".

---

## 5. Stats (Log screen)

**Story:** As a user, I see how much I focused per day, week, month and year, and on which tags.

**Acceptance criteria**
- Period switcher: Day / Week / Month / Year, plus arrows to move back and forward (no future).
- Bar chart built from plain Views (no chart library):
  - Day: 24 bars (hours). Week: 7 bars (Mon–Sun). Month: one bar per day. Year: 12 bars.
- Totals for the period: focus minutes, successful sessions, failed sessions.
- Tag breakdown: list of tags with color, minutes and % of total. Sessions with no tag = "Untagged".
- Only successful sessions count toward minutes; failed sessions are counted separately.
- Week starts Monday. Uses the phone's local time zone.
- Existing session list stays below, filtered to the selected period.
- The 500-session cap in the reducer is raised to **TBD (suggest 5000)** or old sessions are rolled up into daily totals, so Year view stays meaningful. expo-react-native-expert decides; must not slow down app start.
- Stats math lives in a pure function (e.g. `src/state/stats.ts`) so test-automator can unit-test it.

**Edge cases:** session crossing midnight counts on its start day; empty period shows a friendly empty state, not a broken chart; DST change days; Phase 1 sessions without tag show as Untagged.

**Twist:** chart header: "Quarterly earnings report" (any period). Best day gets a tiny crown.

---

## 6. Quests, achievements and monthly goal

All rewards, targets and odds live in `src/data/quests.ts`, `achievements.ts` and `goals.ts` (summary at the end of this file).

### 6a. Daily and weekly quests
**Story:** As a user, I get small goals each day and week that pay bottle caps.
- 3 daily quests drawn each day from a pool of **12** (rewards 5–12 caps), 3 weekly quests each Monday from a pool of **10** (rewards 20–45 caps). Pick with `pickQuests(pool, 3, dayKey(date) | weekKey(date))`: deterministic, no repeats in a set.
- Examples: "Focus 50 min today", "Finish 2 sessions without pausing", "Complete 3 tasks", "Sell 5 items", "Focus on 2 different tags".
- Progress updates live; when complete, a "Claim" button gives caps (not automatic, claiming is fun). `playSfx('quest_complete')` on completion.
- Unclaimed rewards are kept until the period ends, then lost.
- New quests appear on first open of a new day/week (no background job needed).
- Same quest is not drawn twice in the same set.
**Edge cases:** user opens the app at 23:59 and 00:01 → new set; time zone change; quest progress counts only events after it was drawn.
**Twist:** quests are "Today's Business Plan", written as his big schemes ("Corner the sandwich market: sell 5 items").

### 6b. Achievements (~15)
**Story:** As a user, I unlock one-time badges for milestones.
- **17** achievements in `src/data/achievements.ts` (rewards 10–1000 caps). Streak = consecutive local days with ≥1 successful session. Suggested themes: first session, 10/100/500 sessions, 10/100/1000 hours, 7-day streak, first legendary item, own every decor in a slot, first buddy, first mystery box, 100 tasks done, keep going 60+ min extra, a session before 7:00, a session after 23:00.
- Unlock is checked after relevant actions; a toast/modal shows it once; `playSfx('achievement_unlocked')`; caps are paid once.
- Achievement screen: locked (greyed, hint shown) and unlocked (date).
- Existing users: on first Phase 2 launch, achievements are checked against old data and unlocked silently (one summary toast, rewards paid).
**Twist:** they're "Honorary Titles": "Baron of the Bench", "Duke of Overtime", "Lord High Sandwich Broker".

### 6c. Monthly focus goal
- User sets a target in minutes (default **1200**, range 300–6000 in steps of 100; `suggestMonthlyGoal(lastMonth)` = last month +10%). Progress bar on Log and Bench.
- Reward once when reached: `monthlyGoalReward(goal)` = goal ÷ 6, clamped 50–500 caps (default goal → **200** caps). Resets on the 1st. Changing the goal mid-month after claiming does not pay again.
**Twist:** "Monthly Board Meeting target". Reached: "The board (Kevin the pigeon) approves."

---

## 7. Weekly cardboard letter

**Story:** As a user, every new week Sir Reginald sends me a funny letter about how last week went.

**Acceptance criteria**
- On first open on or after Monday of a new week, if the user had any session last week, a letter is created for that week (at most one per week) and shown as a modal on cardboard.
- Content from templates (`src/data/letters.ts`), filled with last week's numbers: total minutes, sessions, best day, top tag, best item found, change vs previous week.
- Tone picked by result: great week / ok week / quiet week. Never shaming.
- Letters archive screen (from Log): list by week, tap to reread. Unread dot.
- Skipped weeks (app not opened) don't generate a pile of letters: only the most recent missed week gets one.
- Letter reward: **none** (`LETTER_REWARD_CAPS = 0`), pure fun.
- `playSfx('letter_arrived')`.

**Edge cases:** user with zero sessions last week → no letter (or a short "I held the bench for you" note, ux-microcopy-reviewer to decide); a brand-new user gets no letter the first week.

**Twist:** signed "Yours in commerce, Sir R." with P.S. jokes ("P.S. I have invested your bottle caps in a promising rubber duck venture.").

---

## 8. Collectible hobo buddies

**Story:** As a user, I collect other hobo characters with caps and choose who sits on the bench.

**Acceptance criteria**
- Buddy catalog in `src/data/buddies.ts`: id, default name, look (placeholder emoji/colors now), personality line, price (see `src/data/buddies.ts`: Tony 600, Doug 1200, Gus 1600, Marmalade 3000, Fifi 5000). Sir Reginald is free and owned.
- 5–6 buddies to start. Ideas: Lady Marmalade Pemberton (retired "opera star"), Professor Gus (has a theory about everything), Captain Doug (sails a shopping cart), Duchess Fifi (only drinks tap water "from a crystal can"), Little Tony (tiny, ambitious, wears a tie). All jokes about personality and schemes.
- Buddies screen (from Spot): buy, select active buddy.
- State: `ownedBuddies`, `activeBuddy`, `buddyNames: Record<buddyId, string>`.
- The name shown everywhere (top text, rewards, letter signature, notifications) is the active buddy's custom name or default name. Renaming changes only the active buddy's name.
- Migration: existing `hoboName` becomes the custom name for Sir Reginald.
- Switching buddy is locked while focusing.
- Optional per-buddy quote lines in `quotes.ts`; fall back to shared lines.

**Edge cases:** catalog later removes a buddy that a user owns → fall back to Sir Reginald; rename to empty → revert to default name.

---

## 9. Mystery boxes and seasonal items

### 9a. Mystery boxes
**Story:** As a user, I spend caps on a box and get a surprise item.
- Shop section "Mystery Boxes". 1–3 box types (e.g. "Dumpster Surprise", "Fancy Hamper"), price and drop tables in `src/data/mystery.ts`: **Dumpster Surprise 25 caps** (10% decor from items ≤70 caps), **Fancy Hamper 110 caps** (25% decor from items 90–400 caps). Expected value ≈ 80% of price: a mild caps sink with jackpots.
- Box can give a gift (goes to Stash) or a decor item. If it rolls a decor already owned, convert to caps, never a wasted roll. Rule: the decor roll always picks an unowned decor from the box pool; only if the whole pool is owned, refund **50%** of a pool decor's price. Use `rollMystery(box, owned, rng)`.
- Opening animation by ui-designer; `playSfx('mystery_box_open')`.
- Roll logic is a pure function taking a random source, so tests can control it.
- Can't buy without enough caps; double-tap must not buy twice.

### 9b. Seasonal items
**Story:** As a user, I can buy special items only in certain months.
- Decor/gift entries get optional `season: { months: number[] }`. Shown in the shop only in those months, with a "Limited" badge and "Leaves in X days".
- Once owned, seasonal items stay forever and stay equippable all year.
- December set ready for launch: **5 items, 80–600 caps** (`src/data/seasonal.ts`, plus 2 Halloween and 2 summer Jan–Feb). Use `isAvailable(item, date)`. Ideas: "Tinsel Scarf", "Fire Barrel Chestnuts", "Gift-Wrapped Box Mansion", "Snowman Butler", "Fake Fur Coat (very real-looking)".
- Optional seasonal mystery box in December.
- Month check uses the phone's local date.

**Edge cases:** user changes phone date to buy out-of-season → acceptable, don't fight it; item listed at 23:59 on Dec 31 and bought at 00:00 Jan 1 → purchase allowed if the screen was open (simple rule: check at purchase time, show "Sold out for the season" if not).

**Twist:** "Holiday Collection, now in stores (the store is a bench)."

---

## 10. Style guide (deliverable only)

- Owner: **ui-designer**. File: `docs/style-guide.md`.
- Covers: palette, typography, spacing, Sir Reginald and buddies character sheets, item art rules (size, outline, rarity colors), cardboard letter look, tone of voice examples. Used as the brief for real illustrations in Phase 4.

---

## 11. Save-data migration

**Story:** As an existing user, I update the app and keep all my caps, items, decor and history.

**Acceptance criteria**
- `LOAD` no longer does a shallow merge. A `migrate(raw)` pure function in `src/state/` returns a full `State`:
  - Missing top-level fields get defaults (`tasks: []`, `tags: []`, `quests`, `achievements`, `letters`, `ownedBuddies: ['reginald']`, etc.).
  - `settings` is deep-merged: `{ ...initialState.settings, ...raw.settings }`, so new settings get defaults while old ones are kept.
  - `hoboName` → `buddyNames.reginald` (section 8).
  - `active` from Phase 1 gets missing fields (mode countdown, not paused).
  - Unknown item/decor ids are kept (not deleted) but ignored by the UI.
- A `version` number is saved in state (Phase 1 data = version 1, Phase 2 = 2). `migrate` runs steps in order, so future versions add steps.
- Storage key stays `hobodoro-state-v1` (changing it would lose data).
- Corrupt JSON → start fresh but **do not overwrite** the bad copy until the user does something (keep a backup key, e.g. `hobodoro-state-backup`).
- Tests (required): Phase 1 saved state fixture loads with all values intact; empty storage loads defaults; partial settings get deep-merged; corrupt JSON doesn't crash.

---

## Economy numbers (game-developer)

Data files: `src/data/tuning.ts`, `quests.ts`, `achievements.ts`, `buddies.ts`, `mystery.ts`, `seasonal.ts`, `goals.ts`.

**Income model (from the real Phase 1 code):** a 25-min session pays 5 caps + one gift. Most gifts sell for 4–8 caps, but rare (27%) and legendary (4.5%) drops lift the average gift to ~20 caps, so a session averages ~25 caps. A daily player (3 sessions) earns ~75 caps; daily quests add ~25 (≈33%) and weekly quests ~13/day (≈17%), so ~110 caps/day, ~780/week.

| Thing | Price / reward | Time for a daily player |
|---|---|---|
| Cheap decor (catalog 15–70, seasonal 80–150) | 15–150 | under 1 to ~1.5 days |
| Buddies: Tony / Doug / Gus / Marmalade / Fifi | 600 / 1200 / 1600 / 3000 / 5000 | ~5 days / ~11 days / ~2 weeks / ~4 weeks / ~6.5 weeks |
| December set (5 items) | 1430 total | ~2 weeks |
| Mystery boxes | 25 / 110 | EV ≈ 80% of price |
| Monthly goal (default 1200 min) | 200 caps | once a month |
| Achievements (17, one-time) | 10–1000 each | — |

**Note for the team:** if `rollGift` odds are ever lowered so the average gift is ~6 caps, income drops to ~45 caps/day and buddy prices should be cut by ~half. Don't change one without the other.
