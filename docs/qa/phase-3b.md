# Phone checklist: Phase 3b (widget, app icons, app blocker)

For each step, do the **Do** part, then check what you **See**. Write down anything that turns out different and send it back (see the end).
You need: your Windows PC with PowerShell open in the project folder, your Android phone, and both on the same Wi-Fi.
Full build help: `docs/dev-build.md`.

## Part 0: Which app to build, and in what order

- First, a **development build from `main`** (widget + icons). Test Parts A and B with it.
- Then switch to the blocker branch and make a **new development build**. Test Part C with it.
- Last, one **preview build** (a normal app that doesn't need your computer) for the "app closed" and "phone restart" checks in Part D.
- Your progress in Expo Go and in the development build is saved separately, so starting from zero is normal.

1. **Do:** In PowerShell: `git checkout main`, then `npm install`, then `npx eas-cli@latest build --profile development --platform android`. Install the APK from the link (steps 5-7 in docs/dev-build.md).
   **See:** The build finishes and an app called **Hobodoro** appears on your phone. If the build fails, copy the red error text from expo.dev > Builds.
2. **Do:** Run `npm run dev`, open the Hobodoro app on the phone and scan the QR code.
   **See:** The Bench loads with Sir Reginald. Keep `npm run dev` running for Parts A to C.

## Part A: Home screen widget

3. **Do:** Long-press an empty spot on the home screen > Widgets > Hobodoro, and drag it onto the home screen.
   **See:** A park-colored card with Sir Reginald sitting, the text "Sir Reginald is free for a meeting." and a **Start focus** button.
4. **Do:** Press Home (Hobodoro stays in the background) and tap **Start focus** on the widget.
   **See:** Hobodoro opens with a focus session already running. Go back to the home screen: within a few seconds the widget shows him sleeping and "Sir Reginald wakes at HH:MM" (the end time, not a ticking clock).
5. **Do:** In the app, tap Pause and look at the widget. Tap Resume and look again. Then give up the session.
   **See:** First "On a tea break (paused)", then "wakes at ...", then back to "free for a meeting." with Start focus.
6. **Do:** Set the focus length to 1 minute (tap − until it shows 1). Start a focus, let it finish, collect the reward and start the break. Press Home and wait until the break's end time has passed, without opening the app. Then tap **Start focus** on the widget.
   **See:** Once the break time has passed, the widget offers Start focus again, and tapping it opens the app with a **new focus session running**.
7. **Do:** Give up, then pick a different buddy on the Buddies screen.
   **See:** Within a few seconds the widget shows the new buddy's picture and name.

## Part B: App icons (Pro)

8. **Do:** Open Settings (gear on the Log tab) > Looks > **App icon** with **Pro (testing)** OFF, and tap "Night Shift".
   **See:** Classic is selected, the Pro icons have the 🧐 badge, the Private Club sheet opens, and nothing changes.
9. **Do:** Turn **Pro (testing)** ON and tap "Night Shift".
   **See:** A one-time popup, "A new portrait". Tap **Change it** and you see "New portrait goes up when you leave the app." The home-screen icon doesn't change yet.
10. **Do:** Press Home and wait up to 10 seconds. Then open Hobodoro from the new icon.
    **See:** The icon becomes Night Shift and the app opens from it. **Write down** what your phone did: did the shortcut move, disappear for a moment, or did the app close?
11. **Do:** Start a focus, then go to Settings > App icon and tap "Sunday Best".
    **See:** Nothing happens, because the icon can't change during focus. Give up the session afterwards.
12. **Do:** With the Night Shift icon on, tap the widget. Then start a 1-minute focus, press Home, and tap the "time's up" notification when it arrives.
    **See:** Both open Hobodoro normally.
13. **Do:** Turn Pro (testing) OFF. Swipe Hobodoro away in recent apps, open it again, then press Home. Turn Pro ON again and press Home again.
    **See:** When the app opens you get the message "...portrait goes back to Classic. Your choice is kept...", and after Home the icon is Classic again. With Pro back on, Night Shift is still selected and comes back after Home. To finish, choose **Classic** again.

## Part C: App blocker (new build from the blocker branch)

14. **Do:** Stop the server (Ctrl+C). Run `git checkout feature/app-blocker`, `npm install` and `npx eas-cli@latest build --profile development --platform android`. Install it over the old app, then run `npm run dev` and connect.
    **See:** Settings now has an **App blocker** card. If the install fails with a conflict, uninstall the old Hobodoro first.
15. **Do:** Turn on **Block apps while focusing**.
    **See:** A full screen that explains what Hobodoro can see and says that nothing leaves your phone. Your phone's settings do NOT open. Tap **Not now**: you're back and the blocker is still off.
16. **Do:** Turn it on again and tap **I agree, set it up**.
    **See:** Your phone's **Usage access** screen opens. Find Hobodoro, turn it on, and go back. If the switch is greyed out with "Restricted setting", go to phone Settings > Apps > Hobodoro > ⋮ menu > **Allow restricted settings** and try again.
17. **Do:** Search the app list with "Find an app". Pick 2 apps you use (for example YouTube and Chrome), then go back to Settings.
    **See:** Hobodoro, Phone, Settings and your home-screen app are NOT in the list. The card says "2 chosen."
18. **Do:** In phone Settings > Apps > Hobodoro > Notifications, turn notifications OFF. Go back to Hobodoro's Settings.
    **See:** A red warning: "Without notifications, Sir Reginald can't tap you on the shoulder...". Tap it, turn notifications back on and come back: the warning is gone.
19. **Do:** Make sure **Strict mode is OFF** and start a focus.
    **See:** A quiet notification appears: "The bench is guarded."
20. **Do:** Press Home, open one of your blocked apps and wait 3 seconds.
    **See:** ONE of these two things. **Write down which one**:
    **(A)** Hobodoro jumps to the front with "Not on Sir Reginald's watch." and the app's name, OR
    **(B)** you stay in the app and a notification pops up: "[App] is off-limits during focus".
21. **Do:** If you got (B), tap that notification. Then tap **Back to the bench**.
    **See:** First the blocked screen, then the Bench with the timer still running.
22. **Do:** Open an app that is NOT on your list (for example Calculator).
    **See:** It opens normally and nothing pops up.
23. **Do:** Give up. Turn **Strict mode ON**, start a new focus and open a blocked app.
    **See:** If you got (A), the session keeps running. If you got (B), tap the notification within 10 seconds and the session keeps running. Staying in the blocked app for more than 10 seconds ends the session; that's how strict mode works.
24. **Do:** During focus, tap Pause and open a blocked app. Also open Settings > App blocker.
    **See:** The app is still blocked while paused. In Settings the blocker switches are locked ("on duty").
25. **Do:** End the session (give up or let it finish), then start the break and open a blocked app.
    **See:** "The bench is guarded." disappears when the session ends. During the break the blocked app opens normally.
26. **Do:** With Strict mode OFF, start a focus. In phone Settings > Usage access, turn Hobodoro OFF. Open a blocked app, then come back to Hobodoro.
    **See:** The app isn't blocked. Back in Hobodoro you get the message "...lost the view of the park gate...". No crash. Turn Usage access back ON afterwards.
27. **Do:** Start a focus, open recent apps and swipe Hobodoro away. Then open a blocked app.
    **See:** "The bench is guarded." disappears within a few seconds and the app opens normally.

### Part C, round 2: "Pop up over other apps" (after your Galaxy S10e test got B)

Your first test got (B): Android 12 doesn't let an app jump to the front unless you allow "Display over other apps". These steps test the fix. The native code changed, so you need a **new development build** first.

27a. **Do:** Stop the server (Ctrl+C). Run `git pull`, `npm install` and `npx eas-cli@latest build --profile development --platform android`. Install it over the old app, then run `npm run dev` and connect.
     **See:** Settings > App blocker has a new row: **"Let Sir Reginald pop up over other apps"** with an **Allow** button.
27b. **Do:** With **Strict mode OFF**, start a focus, open a blocked app, then switch back to Hobodoro yourself.
     **See:** The blocked screen shows **"Focus still running: mm:ss"** and the time goes down every second. (The timer never stopped; before, the screen just didn't show it.) Give up the session.
27c. **Do:** Tap **Allow**. Your phone opens the "Appear on top" page (in Spanish: **"Mostrar sobre otras apps"**). Turn Hobodoro ON and go back. If the button doesn't open it: phone **Settings > Apps > Hobodoro > Appear on top** ("Mostrar sobre otras apps"), turn it on, and come back.
     **See:** The row now shows a **✓** instead of the button.
27d. **Do:** Re-test step 20: start a focus, press Home, open a blocked app and wait 3 seconds.
     **See:** **(A)** Hobodoro jumps to the front with "Not on Sir Reginald's watch." Write down if you still got (B).
27e. **Do:** Tap **Back to the bench**, then open the SAME blocked app again. Then open the other blocked app.
     **See:** Every time, Hobodoro comes back to the front (about 1-2 seconds). It never flickers back and forth.
27f. **Do:** Give up. In phone Settings > Apps > Hobodoro > Appear on top, turn it OFF. Start a focus and open a blocked app twice (go Home in between).
     **See:** Behavior (B) again: the notification pops up **each time** you open the app, not just the first time. Turn "Appear on top" back ON if you want (A).

## Part D: App closed, restart, battery (preview build)

28. **Do:** On the blocker branch, run `npx eas-cli@latest build --profile preview --platform android` and install it. Stop `npm run dev`. Pick an app icon (with Pro on), swipe Hobodoro away, and tap **Start focus** on the widget.
    **See:** Hobodoro opens with a focus session running, without the computer.
29. **Do:** Restart the phone.
    **See:** The widget draws itself again, and your chosen app icon is still there.
30. **Do:** Run a full 25-minute focus with the blocker on. Afterwards, check phone Settings > Battery > usage by app. Then run `npm start` on the PC and open the app in **Expo Go**.
    **See:** Hobodoro doesn't use an unusual amount of battery. Expo Go runs without crashing, Settings says the blocker is "Available in your Hobodoro app (not in Expo Go)", and there's no App icon row.

## What to send back to Claude

- **Step 20:** did you get (A), Hobodoro jumping to the front, or (B), a notification? This is the most important answer.
- **Step 27d:** with "Appear on top" allowed, did you get (A) now? And in 27e/27f, did it react **every** time?
- Step 10: what your home screen did when the icon changed.
- Your **Android version** (Settings > About phone > Android version) and your **phone model**.
- Any **build error text** (the red part in expo.dev > Builds; never send passwords).
- For any step that didn't match: the step number and what you saw.
