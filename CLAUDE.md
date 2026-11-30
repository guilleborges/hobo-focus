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
- `App.tsx`: top bar plus a simple tab switcher (move to Expo Router when screens are added in Phase 2)
- `src/data/catalog.ts`: items, decor, prices, loot odds
- `src/data/quotes.ts`: hobo lines
- `src/state/store.tsx`: saved state (reducer + AsyncStorage)
- `src/state/timer.tsx`: timer engine, rewards, strict mode
- `src/components/`: HoboScene (placeholder art), RewardModal
- `src/screens/`: Bench (Focus), Stash, Spot (Shop), Log

## Roadmap (parity with Cat On Chair)
- [x] **Phase 1:** focus timer, breaks, strict mode, gifts and trash, bottle caps, shop and decor, basic stats, settings
- [ ] **Phase 2 (Expo Go):** timer-end notifications, count-up and "keep going" modes, auto cycles and long breaks, pause; to-do list with tags, due dates and subtasks; stats by day/week/month/year and by tag; daily and weekly quests, achievements, monthly goal; weekly cardboard letter; ambient sounds with mixer; collectible hobo buddies; seasonal items and mystery boxes
- [ ] **Phase 3 (development build):** home screen widgets, app blocking, floating timer, export scene as wallpaper, custom backgrounds and color palettes, alternate app icons
- [ ] **Phase 4:** Focus Together rooms and cloud sync (backend), Pro subscription and paid items (Google Play Billing), real illustrations, Play Store release
