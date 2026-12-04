# Custom art phone test: drawings instead of emoji

Test on your **Galaxy S10e** with the **dev build you already have** (no new build needed, this change is JS only).
On the computer: `git pull`, then `npm run dev`. Open the Hobodoro dev app on the phone and connect to it.
For each step, do the **Do** part, then check that you **See** the result. If something looks wrong, write down the step number and what you saw.

**What to look for everywhere:** small hand-drawn pictures (same style as Sir Reginald) where colored emoji used to be. No empty boxes, no "?" squares, nothing cut off or overlapping text.

**Before you start:** Settings > **Pro (testing) OFF**, palette **Park Bench**. Keep your data (don't reset).

1. **Bench.** **Do:** Look at the **Timer / Stopwatch** chips and tap each one. **See:** Each chip has a drawn icon next to the word; the icon on the selected (dark) chip is still easy to see. The **The Business Plan** button has a drawn scroll.
2. **Tasks.** **Do:** Open the Tasks tab. **See:** Drawn checkboxes, the repeat icon on repeating tasks, the subtask counter, and the **Tags** button icon. If the list is empty, a drawing shows instead of the clipboard emoji.
3. **Task editor.** **Do:** Open a task, add a subtask, tick it, untick it, remove it (the X), then tap the trash can to delete a test task. **See:** Every button is a drawing and still works.
4. **Spot (shop).** **Do:** Open Spot. **See:** The **Buddies** chip has a drawn icon. Because it's December, the **Holiday Collection** banner shows with a drawn icon on its left and the text fits on screen.
5. **Buy.** **Do:** Buy something cheap you can afford, then tap **Use** on it. **See:** Caps go down, and the button says **Using** with a small drawn check mark.
6. **Stash.** **Do:** Open the Stash tab. **See:** Every item (gifts and trash) is a drawing, not an emoji. Tap **Sell** on one. **See:** It sells and your caps go up.
7. **Reward.** **Do:** On the Bench, run a **1-minute** focus session to the end. **See:** The reward pop-up shows the found item as a drawing.
8. **Mystery box.** **Do:** In Spot, open a mystery box (if you have enough caps). **See:** The pop-up shows the prize as a drawing.
9. **Titles.** **Do:** Log > **Titles**. **See:** Unlocked titles are colorful medals; locked ones are grey medals with a shape in the middle (no padlock emoji). None are blank.
10. **Log.** **Do:** Open Log. **See:** The three buttons (**The Business Plan**, **Titles**, **Letters**) show the **icon on top, word underneath**, all the same height and nothing cut off. If you have unread letters, a small **dot** sits in the top-right corner of Letters. The gear (Settings) and the streak flame are drawings.
11. **Log chart + list.** **Do:** Switch Day / Week / Month. **See:** A small drawn **crown** sits on the best bar. Sessions in the list below show the item as a drawing. Tap **Letters**: letters show a drawing, not an envelope emoji.
12. **Settings.** **Do:** Open Settings. **See:** Drawn icons next to **Looks** and **App blocker**, and the **Timer / Stopwatch** chips. The text now says "Palettes with the **gold monocle** are Pro": check the palettes really show a gold monocle.
13. **Midnight.** **Do:** Turn **Pro (testing) ON**, then Settings > Looks > **Midnight Club**. **See:** The app goes dark.
14. **Midnight check.** **Do:** Repeat a quick look at **Stash**, **Titles** and **Tasks**. **See:** Every drawing has a thin **cream outline** around it, so the black lines don't disappear into the dark background. Check the Log buttons and Settings icons too.
15. **Clean up.** **Do:** Pick **Park Bench** again and turn **Pro (testing) OFF**. **See:** Normal colors are back and nothing crashed.

**Optional (screen reader):** Turn on TalkBack and tap a Stash **Sell** button. **See:** It reads "Sell <item> for <number> bottle caps". Turn TalkBack off.
