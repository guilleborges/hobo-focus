# Phase 2.6 phone test: Interactive props

Test on your Android phone in **Expo Go** (`npm start`, then scan the QR code).
For each step, do the **Do** part, then check that you **See** the result.
If something looks wrong, write down the step number and what you saw.

**Before you start**
- Use the phone that already has your Phase 2 data. Don't reset.
- On the Bench, tap **−5** until the timer shows **01:00**.

## A. Old data and the free prop
1. **Do:** Open the app. **See:** Your caps, stash, decor, tasks and Log history are all still there.
2. **Do:** Go to **Spot** and scroll below the decor. **See:** A **Props** section. **The Financial Pages** 📰 is first and has a **Place** button. Every other prop has a gold **Pro** badge and no Place button.
3. **Do:** Tap **Place** on The Financial Pages. **See:** It now says **In the park** and its button changes to **Remove**. The newspaper appears in the small park picture at the top of Spot.
4. **Do:** Go to the **Bench** and tap the newspaper. **See:** Right away the hobo gets a 📖 badge, leans, and says a newspaper line (for example "Stocks are up. Mine. Metaphorically."). A few seconds later he goes back to normal.
5. **Do:** Tap the newspaper several more times, quickly. **See:** No new line cuts off one that's still on screen.
6. **Do:** Leave the Bench alone for 40 seconds. **See:** The hobo picks up the newspaper by himself and says a line.

## B. Locked props
7. **Do:** In Spot, tap a Pro prop (for example the Harmonica). **See:** A sheet slides up with "...'s Private Club", the prop's emoji and name, a joke about the doorman, and the buttons **Maybe later** and **Turn on Pro in Settings**.
8. **Do:** Tap **Maybe later**. **See:** The sheet closes with one tap and nothing is placed.

## C. Pro (testing)
9. **Do:** Go to Log, tap the gear (Settings), find **Pro (testing)** and turn it **ON**. **See:** The switch stays on, and the caption says it's for testing and there's no payment.
10. **Do:** Back in Spot, place the **Harmonica** and then the **Marshmallow Fire Pit**. **See:** Both say **In the park**. The park now has 3 props, and the Pro badges are gone.
11. **Do:** Tap **Place** on a 4th prop (for example **Kevin's Bistro**). **See:** A sheet asks which prop makes room, with a **Cancel** button. Pick one. **See:** The new prop takes its place.
12. **Do:** Tap **Remove** on a placed prop. **See:** It disappears from the park picture right away.
13. **Do:** On the Bench, tap each placed prop. **See:** Each one has a different pose badge, its own line, and a small animation on the object.

## D. Turning Pro off and on
14. **Do:** In Settings, turn **Pro (testing) OFF**, then look at the Bench and at Spot. **See:** The Pro props are gone from the park and the newspaper is still there. In Spot the Pro props say **"Resting until you rejoin the Club."** The app doesn't crash.
15. **Do:** Turn **Pro (testing) ON** again. **See:** The same props come back in the same places.

## E. Focus comes first
16. **Do:** Start a 1-minute focus. While the hobo sleeps, tap a prop. **See:** The prop does only a tiny wiggle. No speech bubble, no Club sheet, no pop-ups.
17. *(Optional, takes 4 min)* **Do:** Set the timer to 4 minutes, start it, and watch the sleeping hobo. **See:** At most one small, silent sleep move after about 3 minutes. No words, no sound.
18. **Do:** Let a 1-minute focus finish, collect the reward, and close the pop-up. **See:** The hobo may celebrate with a placed prop, but only after the pop-up is closed.
19. **Do:** Start a focus, tap **Give up** twice, and close the fail pop-up. **See:** No crash. If the Chess Board or the Stock Ticker Radio is placed, he may sulk with it.

## F. Reset
20. **Do:** In Settings, tap **Reset everything** and confirm. Only do this if you're OK losing your test data. **See:** No props are placed, and Pro (testing) is OFF.

---

## How to add a new prop
1. Open `src/data/props.ts`. Copy a whole prop entry (from `{ id: ...` to its closing `},`) and paste it at the end of the `PROPS` list.
2. Change the `id` (it must be new and can't match any decor id), plus `name`, `emoji` and `blurb` (60 characters max). Keep `pro: true`. Set `anchors` to the places it fits: `ground_left`, `ground_right`, `bench_left`, `bench_right`, `sky`.
3. Write 2 to 4 `interactions`: at least one `tap_prop`, and one `idle` or `reward`. For each one, pick a `pose` from `src/props/poses.ts`, add a few `lines` (70 characters max), and optionally a `prop:...` sound. To add a new pose, add one line to `src/props/poses.ts`.
4. Run `npm test` and `npm run typecheck`. If something is wrong, the props tests (`__tests__/props.test.ts`) say exactly what.
5. Run `npm start`, turn on Pro (testing), place your prop in Spot → Props, and tap it on the Bench. When the real art is ready, adding it is one line in `src/props/art.ts`.
