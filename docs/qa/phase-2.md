# Phase 2 phone test: Hobodoro

Test on your Android phone in **Expo Go** (`npm start`, then scan the QR code).
For each step, do the **Do** part, then check that you **See** the result.
If something looks wrong, write down the step number and what you saw.

**Before you start**
- Go to Log, tap the gear (Settings), and set **Long break after: 2 sessions** and **Longest pause: 1 min**.
- On the Bench, tap **−5** until the timer shows **01:00**. One-minute sessions make testing fast.

## A. Tabs and navigation
1. **Do:** Tap each tab at the bottom. **See:** Bench, Tasks, Stash, Spot, Log, in that order. The labels aren't cut off. The Hobodoro logo and your caps stay at the top on every tab.
2. **Do:** Start a focus session, then tap another tab. **See:** Nothing happens. The tab bar is faded and a short message says the tabs are locked.
3. **Do:** While focusing, press the phone's Back button (or swipe back). **See:** You stay on the Bench. Tap **Give up**, then **Give up** again to end the session.

## B. Notifications
4. **Do:** Start your first focus ever. **See:** First a friendly message from the bench, then Android asks for permission. Tap **Allow**.
5. **Do:** Turn **Strict mode OFF** in Settings. Start a 1-minute focus and press Home right away. Wait. **See:** About 1 minute later, a notification says your buddy "has awoken".
6. **Do:** Tap that notification. **See:** The app opens on the Bench with **Collect reward** and **Keep going** buttons.
7. **Do:** Start a 1-minute focus and stay in the app until it ends. **See:** No notification. The Collect / Keep going buttons appear in the app.
8. **Do:** Finish a focus session, take the break, press Home and wait for the break to end. **See:** A "Break's over" notification.

## C. Strict mode and leaving the app
9. **Do:** Turn **Strict mode ON**. Start a 1-minute focus, press Home, and come back within 5 seconds. **See:** The session is still running. It didn't fail.
10. **Do:** Start a 1-minute focus, press Home and wait 20 seconds. **See:** A "come back" notification. When you return, the session has failed with trash and a jogger message.
11. **Do:** With strict mode ON, start a focus and lock the phone with the power button for 20 seconds. **See:** When you're back in the app, the session has failed. This is on purpose: locking the phone counts as leaving.
12. **Do:** With strict mode OFF, start a focus, lock the phone for 20 seconds, then unlock. **See:** The timer kept counting the right time and nothing failed.
13. **Do:** With strict mode ON, start a 1-minute focus, open recent apps, and swipe Hobodoro away. Wait 20 seconds and reopen. **See:** The app opens on the Bench and the session has failed ("You closed the app...").
14. **Do:** With strict mode OFF, start a focus, swipe the app away from recent apps, and reopen it after 2 minutes. **See:** The Bench says time's up, with Collect / Keep going. You don't get two notifications.

## D. Timer modes
15. **Do:** On the Bench, tap **Stopwatch**, start, and tap **Done** after 1 minute. **See:** It counts as giving up (trash), because anything under 10 minutes doesn't count.
16. *(Optional, takes 11 min)* **Do:** Use the stopwatch, wait 11 minutes, and tap **Done**. **See:** Success, with caps for about 11 minutes.
17. **Do:** Back on **Timer**, let a 1-minute focus end and tap **Keep going**. **See:** The clock counts up from 01:00 (01:01, 01:02...) and the status talks about overtime.
18. **Do:** After 2 extra minutes, tap **Done**. **See:** One reward for about 3 minutes. Log shows one new session, not two.
19. **Do:** On another finished session, tap **Collect reward** twice very fast. **See:** You get only one reward and your caps go up only once.

## E. Pause
20. **Do:** Start a focus and tap **Pause**. **See:** The clock freezes and "Resume within 01:00" counts down. Tap **Resume** and the clock continues.
21. **Do:** Pause a second time, then resume. **See:** The **Pause** button is gone (2 pauses max).
22. **Do:** Start a new focus, pause, and wait more than 1 minute. **See:** The session fails with the "more punctual gentleman" message.
23. **Do:** During a break, pause and resume several times. **See:** There's no limit and no penalty.

## F. Breaks and cycles
24. **Do:** Finish 2 focus sessions in a row (1 minute each). **See:** "Session 1 of 2", then "Session 2 of 2". The second break is the long one ("long lunch").
25. **Do:** Turn on **Auto-start breaks**, finish a focus session, and leave the reward pop-up open. **See:** After about 10 seconds the break starts by itself.
26. **Do:** Turn on **Auto-start focus**. During a break, go to the **Tasks** tab and wait for the break to end. **See:** The app takes you back to the Bench and the new focus session starts there. You can still give up. Turn this option OFF again afterwards.

## G. Tasks and tags
27. **Do:** Open Tasks with no tasks yet. **See:** "No tasks. Sir Reginald calls this 'a clear strategic vision'."
28. **Do:** Create a tag and pick a color. Add a task with that tag, a due date of yesterday, and 3 subtasks. **See:** The task shows under **Overdue** with "0/3".
29. **Do:** Tick 2 subtasks, then tap **Delegate to Tomorrow-Me**. **See:** It shows "2/3" and the task moves to **Upcoming**.
30. **Do:** Make a task repeat **Daily** and mark it done. **See:** It goes to **Done** (collapsed; tap to open) and a new copy appears for tomorrow.
31. **Do:** Tap **Focus on this** on a task. **See:** You jump to the Bench and the "Working on" chip shows the task. Finish a 1-minute session.
32. **Do:** Delete a task and then a tag. **See:** Each one asks you to confirm first. Your old sessions still show in Log, and the deleted tag appears as "Untagged".

## H. Log, quests, goal, titles
33. **Do:** Open Log, switch between Day / Week / Month / Year, and use the arrows. **See:** The bars change. You can go back in time but not forward past today. The best bar has a 👑. Minutes and % per tag show below.
34. **Do:** On the Bench, tap **The Business Plan**. **See:** 3 daily and 3 weekly quests with progress. Complete one and tap **Claim**. Your caps go up once.
35. **Do:** Look at the monthly goal card on the Bench and on Log. **See:** A progress bar toward 1200 minutes (or the target you set).
36. **Do:** Open **Titles** from Log. **See:** Earned titles show the date you got them; the rest are greyed out with a hint. Your first session should have unlocked one, with a pop-up.

## I. Spot, boxes, buddies
37. **Do:** On Spot, buy a **Lost & Found Crate** (25 caps) by double-tapping fast. **See:** Only one box is bought, then it opens and shows a gift or a decoration.
38. **Do:** Open **Buddies** from Spot. **See:** Sir Reginald (already yours) and 5 others with prices. You can't buy one you can't afford. Pick a different buddy: the bench, the name and the texts change (including "she" for the lady buddies).
39. **Do (on or after 1 December):** Look in Spot. **See:** The Holiday Collection, marked "Limited", with "Leaves in X days". In November it should NOT be there.

## J. Weekly letter (just watch for it)
40. **Do:** Open the app next Monday. **See:** A cardboard letter about this week pops up once. It's also under Log, then Letters, with an unread dot until you read it.

When everything passes, tell the team. If something fails, tell them the step number.
