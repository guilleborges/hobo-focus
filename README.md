# Hobodoro 🧢

A funny focus timer for Android. Sir Reginald naps on his park bench while you work.
Finish a session and he brings back something he "found". Give up and you get trash.
Sell the stuff for bottle caps and fix up his corner of the park.

## Run it on your phone

1. Install **Expo Go** from the Play Store.
2. In PowerShell, inside this folder:
   ```
   npm install
   npx expo start
   ```
3. Scan the QR code with Expo Go. Your phone and PC must be on the same Wi-Fi.
   If it doesn't connect, try `npx expo start --tunnel`.

Save any file and the app on your phone updates instantly.

## Features (Phase 2)

- **Bench:** focus timer or stopwatch, "Keep going" overtime, pause (limited), short and long breaks, auto-start, strict mode, notifications when time's up
- **Tasks:** to-do list with colored tags, due dates, subtasks, daily/weekly repeats; pick what you're working on
- **Rewards:** gifts and trash, bottle caps, daily and weekly quests (The Business Plan), Honorary Titles, monthly goal, weekly cardboard letter
- **Spot:** decorations, mystery boxes, seasonal collections, collectible hobo buddies
- **Log:** stats by day, week, month and year, and by tag; settings behind the gear

## Testing

```
npm test             # 210 automated tests
npm run typecheck    # TypeScript check
```
Phone checklist: `docs/qa/phase-2.md`.

## For Claude / the agent team

See `CLAUDE.md` (team, workflow, code map, roadmap), `docs/specs/` and `docs/style-guide.md`.
