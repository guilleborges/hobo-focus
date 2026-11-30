# Hobodoro: Claude instructions

Funny Android focus timer (Expo SDK 58, React Native, TypeScript) inspired by Cat On Chair.
Star: **Sir Reginald**, a lovable hobo who naps on a park bench while the user focuses.
Technical rules for Expo live in @AGENTS.md: follow them.

The owner (Guillermo) is a first-time coder. Explain things in plain language, keep reports short, and never leave the app broken.

## Humor rule
The joke is Sir Reginald's personality: a schemer with fake dignity, big plans and secret luxury taste. Never make the joke about poverty, suffering, addiction or mental illness.

## The team

Each agent lives in `.claude/agents/`. Use the right one for each job; don't do another agent's job.

| Agent | Role | Edits code? |
|---|---|---|
| `product-manager` | Plans features, writes specs in `docs/specs/`, owns the roadmap below | Specs only |
| `expo-react-native-expert` | Lead builder: logic, state, screens, native config | Yes |
| `ui-designer` | Look and feel: theme, HoboScene, layouts, animation, art assets | Yes |
| `game-developer` | Reward economy: loot odds, prices, quests, achievements, progression | `src/data/` |
| `test-automator` | Writes and runs automated tests in `__tests__/` | Tests only |
| `debugger` | Finds root causes of bugs and fixes them (systematic-debugging skill) | Yes |
| `qa-expert` | Release gate: checks acceptance criteria, writes phone test checklists in `docs/qa/` | No |
| `code-reviewer` | Reviews every change before commit | No |
| `ux-microcopy-reviewer` | Reviews all user-facing text for clarity and humor | No |

## Workflow for every feature

1. **Plan:** `product-manager` writes `docs/specs/<feature>.md`. For economy features, `game-developer` adds the numbers.
2. **Build:** `expo-react-native-expert` (logic) and `ui-designer` (visuals).
3. **Test:** `test-automator` adds tests and runs `npm test` + `npm run typecheck`.
4. **Fix:** any failure goes to `debugger`, which reproduces it, finds the root cause, adds a failing test, fixes it, and re-runs everything.
5. **Review:** `code-reviewer`, plus `ux-microcopy-reviewer` if any text changed.
6. **Gate:** `qa-expert` approves and writes the checklist the owner tries on his phone.
7. Commit with a clear message, then push.

Skills in `.claude/skills/` support this flow: brainstorming, writing-plans, executing-plans, subagent-driven-development, test-driven-development, systematic-debugging, verification-before-completion, requesting-code-review, finishing-a-development-branch, using-git-worktrees, frontend-design.

## Commands
```
npm start            # dev server, scan the QR code with Expo Go
npm test             # run all tests
npm run typecheck    # TypeScript check
```
Nothing is "done" until `npm test` and `npm run typecheck` both pass.

## Code map
- `src/app/`: routes (Expo Router). `_layout.tsx` = providers, top bar, global modals; `(tabs)/` = Bench, Tasks, Stash, Spot, Log; stack screens: quests (The Business Plan), achievements, buddies, letters, settings
- `src/screens/`: the screen components the routes render
- `src/components/`: HoboScene (placeholder art), modals (reward, achievement, mystery box, letter), task editor, pickers
- `src/state/store.tsx`: saved state (reducer + AsyncStorage, `migrate()` for old saves, never saves before a successful load)
- `src/state/timer.tsx`: timer engine (countdown, stopwatch, keep going, pause, breaks), rewards, strict mode
- `src/state/notify.ts`: local notifications; `progress.ts`: quests, achievements, goal, letters; `buddy.ts`, `decor.ts`: helpers
- `src/data/`: game data (catalog, seasonal, mystery boxes, buddies, quests, achievements, goals, tuning numbers, quotes, letters)
- `src/stats/aggregate.ts`: stats math; `src/tasks/logic.ts`: task dates and repeats
- `src/sound/sfx.ts`: THE place where sound gets added (all sound events already call `playSfx`)
- `src/props/`: interactive props engine, poses, art map; `src/data/props.ts`: the props (add new ones here, recipe in `docs/qa/phase-2.6.md`); `src/state/pro.ts`: Pro checks
- `docs/specs/`: feature specs; `docs/style-guide.md`: art brief for the illustration phase

## Roadmap (parity with Cat On Chair)
- [x] **Phase 1:** focus timer, breaks, strict mode, gifts and trash, bottle caps, shop and decor, basic stats, settings
- [x] **Phase 2 (Expo Go):** timer-end notifications, count-up and "keep going" modes, auto cycles and long breaks, pause; to-do list with tags, due dates and subtasks; stats by day/week/month/year and by tag; daily and weekly quests, achievements, monthly goal; weekly cardboard letter; collectible hobo buddies; seasonal items and mystery boxes; style guide
- [ ] **Phase 2.5 (sound):** sound effects through `src/sound/sfx.ts` (expo-audio), ambient sounds (snoring, harmonica, rain on cardboard, pigeons) with mixer and presets, sleep-timer fade, sound on/off in Settings
- [x] **Phase 2.6 (interactive props):** data-driven props placed in the scene that the hobo uses (poses, lines, sounds), 1 free teaser + Pro props, `isPro` entitlement with a "Pro (testing)" toggle in Settings (spec: `docs/specs/interactive-props.md`)
- [ ] **Phase 3 (development build):** home screen widgets, app blocking, floating timer, export scene as wallpaper, custom backgrounds and color palettes, alternate app icons
- [ ] **Phase 4:** Focus Together rooms and cloud sync (backend), Pro subscription and paid items (Google Play Billing), real illustrations, Play Store release

## Known follow-ups (before Play Store / Phase 4)
- Reduce-motion setting should also stop the hobo's body motion (`src/components/HoboScene.tsx`) — ui-designer
- In release builds, drop any saved Pro without a real store source (`src/state/store.tsx` migrate) — expo-react-native-expert
- Align `docs/specs/interactive-props.md` wording with the shipped copy — product-manager
