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

## What's in Phase 1

- Focus timer (15/25/45/60 minutes, or adjust by ±5), plus breaks
- Strict mode: leave the app for more than 10 seconds and the session fails
- Gifts (common / rare / legendary) for finished sessions; trash for failed ones
- Bottle caps currency: sell your stash, buy decorations
- The Spot: 16 decorations in 5 slots (shelter, seat, lighting, floor, extras)
- Hustle Log: minutes today and this week, streak, success rate, history
- Settings: hobo name, break length, strict mode
- Everything is saved on the phone

## Where things live

| File | What it does |
|---|---|
| `src/data/catalog.ts` | All items, decorations, prices and loot odds |
| `src/data/quotes.ts` | Everything the hobo says (add your own jokes here!) |
| `src/components/HoboScene.tsx` | The drawing of the park and the hobo (placeholder art) |
| `src/state/store.tsx` | Saved data: caps, stash, decorations, sessions |
| `src/state/timer.tsx` | Timer, rewards, strict mode |
| `src/screens/` | The 4 tabs: Bench, Stash, Spot, Log |

## Roadmap

- **Phase 2:** to-do list with tags, detailed stats, quests and achievements, weekly cardboard letter, ambient sounds (snoring, harmonica, rain), notification when the timer ends
- **Phase 3:** home screen widget, app blocking (needs a development build)
- **Phase 4:** Focus Together rooms (backend), Pro subscription (Google Play billing), real illustrations, Play Store release
