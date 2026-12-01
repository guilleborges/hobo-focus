# Phase 3A phone test: Wallpaper, your photo, palettes, timer note

Test on your Android phone in **Expo Go** (`npm start`, then scan the QR code).
For each step, do the **Do** part, then check that you **See** the result.
If something looks wrong, write down the step number and what you saw.

**Before you start**
- Use the phone that already has your data. Don't reset.
- In Settings: **Notifications ON**, **Show the timer in notifications ON**, **Strict mode OFF**, **Pro (testing) OFF**.
- In Expo Go, the phone asks for permission for **Expo Go**, not "Hobodoro". That's normal.

## A. Wallpaper (free)
1. **Do:** Settings > **Looks** > **Make a wallpaper**. **See:** A tall portrait with sky across the top and the park at the bottom. Your active buddy is **sitting awake** (no Zzz), with your decor and props, and a small **"Hobodoro"** in the bottom-right corner.
2. **Do:** Tap **Day**, then **Sunset**, then **Night**. **See:** The sky and the park change each time.
3. **Do:** Tap **Save to gallery**, and tap **Allow** if the phone asks for access to photos. **See:** The message "Framed and hung in your gallery." Then open **Photos** or **Gallery**: the portrait is the newest picture, and it isn't stretched.
4. **Do:** In Photos/Gallery, open the portrait and tap **⋮** > **Set as wallpaper** (in Google Photos: **Use as** > Wallpaper), then choose **Lock screen**. **See:** The lock-screen clock sits on the empty sky, and Sir Reginald and the bench show below it.
5. **Do:** Back in the app, tap **Share**. **See:** The Android share menu opens with the picture. Send it to yourself (email or WhatsApp) or close the menu. The app doesn't crash.
6. **Do:** Go to the phone's **Settings** > Apps > **Expo Go** > Permissions > **Photos and videos** > **Don't allow**. Go back to the app and tap **Save to gallery**. **See:** A "No gallery access" message with **Share instead** (and maybe **Open settings**). Tap **Share instead**. **See:** The share menu opens. Afterwards, set the permission back to **Allow**.

## B. Pro looks
7. **Do:** In Looks, tap **Your photo**, then tap a colored palette (for example **Midnight Club**). **See:** Both open the **Private Club** sheet. Close it. Nothing changed.
8. **Do:** Turn **Pro (testing) ON** and open **Make a wallpaper** again. **See:** The "Hobodoro" watermark is gone. Close it.
9. **Do:** Tap each of the **5 palettes**, one at a time. **See:** The top bar, tab bar, Settings and Bench change color right away, with no restart, and the text is easy to read in every palette. With **Midnight Club**, the icons in the phone's top bar (clock, battery) are light and readable. Take a quick look at Tasks, Stash, Spot and Log too. Leave **Library** selected.
10. **Do:** Tap **Your photo**, pick a **very bright** photo and crop it. **See:** The photo appears behind the bench on the Bench screen, and the buddy and the bench are easy to see. Tap **Change photo** and pick a **very dark** photo. **See:** The buddy and the bench are still easy to see.
11. **Do:** Close the app completely (swipe it away in recent apps) and open it again. **See:** Your photo and the Library colors are still there.
12. **Do:** Turn **Pro (testing) OFF**. **See:** The park and the normal colors come back. Turn it **ON** again. **See:** Your photo and Library come back.
13. **Do:** Tap **The park**, then choose the **Park Bench** colors. **See:** The drawn park and the normal colors are back.

## C. Timer note in the notification bar
14. **Do:** On the Bench, set **25 minutes**, check the time, and start focusing. Pull down the notification shade. **See:** "**Sir Reginald wakes up at** ..." with a time 25 minutes from now. No sound and no pop-up.
15. **Do:** Tap **Pause** and look at the shade. **See:** "...is on a tea break (paused)". Wait about 2 minutes, tap **Resume**, and look again. **See:** The wake-up time moved about 2 minutes later.
16. **Do:** Tap the note in the shade. **See:** The app opens on the Bench and the timer keeps running. Tap **Give up** (twice) and check the shade. **See:** The note disappears within a second.
17. **Do:** Set **1 minute**, start focusing, and press the phone's **Home** button right away. Wait 1.5 minutes and pull down the shade. **See:** The "wakes up at" note has been **replaced** by the time's-up note ("...has awoken"). There's only one Hobodoro note, not two. Open the app and collect your reward.
18. **Do:** Turn **Strict mode ON**. Start a 1-minute focus, pull down the shade, look at the note, and close the shade **without leaving the app**. **See:** The session did NOT fail. Let it finish, then turn Strict mode OFF.
19. **Do:** In Settings, turn **Show the timer in notifications OFF**, start focusing and check the shade. **See:** No "wakes up at" note. Give up, then turn the switch back **ON**.
20. **Do:** Turn the main **Notifications** switch **OFF**. **See:** "Show the timer in notifications" turns grey and can't be tapped. Start focusing and give up. **See:** No notes and no errors. Turn **Notifications** back ON.
