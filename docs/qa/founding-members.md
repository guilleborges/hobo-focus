# Phone checklist: Founding Members (closed-test program)

Spec: `docs/specs/founding-members.md`. For each step, do the **Do** part, then check what you **See**. Write down anything different and send it back.
You need: your Windows PC with PowerShell open in the project folder, your Galaxy S10e, both on the same Wi-Fi.

**Read first, 3 warnings:**
- **Order matters.** Once your phone joins the program it stays a member forever (that is the point). So step 1 (the "nothing shows" check) must come first. If you already joined, do Settings > Reset everything first.
- **Date trick.** To test 14 days in one sitting you move the phone's date forward. Afterwards, **always set it back to Automatic**. Your stats, quests and letters will have odd future dates; that's expected. Reset everything at the end if you want clean data.
- **Going back in time is refused on purpose.** If the last claim was "tomorrow", the Ledger won't pay until the real date catches up.

## Part A: Normal dev build shows nothing

1. **Do:** Run `npm run dev` as usual and open Hobodoro on the phone (scan the QR code).
   **See:** No welcome letter, no "The Board has left you something" card on the Bench, and no "Founding Members" section (no Founders' Ledger, no Send feedback) in Settings.

## Part B: Dev build with the program switched on

2. **Do:** Stop the server (Ctrl+C). In PowerShell run: `$env:EXPO_PUBLIC_FOUNDER_PROGRAM="1"; npx expo start --dev-client --clear` and reopen the app.
   **See:** On the Bench (timer not running) the welcome letter from Sir Reginald appears, with the 4-item checklist and an **Open the Ledger** button.
3. **Do:** Tap **Open the Ledger**.
   **See:** Founders' Ledger with 14 cells. Day 1 glows with **Claim**. Days 3, 6, 9, 12 and 14 show an item silhouette.
4. **Do:** Close and reopen the app.
   **See:** The letter does NOT appear again. Settings > Founders' Ledger > **Read the welcome letter** opens it again.
5. **Do:** Tap **Claim** (day 1).
   **See:** Reward pop-up "Day 1 paid" with the welcome caps (50). The cell now says **PAID** and your bottle caps went up.
6. **Do:** Try to claim again the same day. Then go to the Bench.
   **See:** No Claim button; the note "Paid for today. The Board reconvenes tomorrow." The Bench card is gone.
7. **Do:** Start a focus session and look at the Bench, then open the Ledger from Settings.
   **See:** No Bench card during focus. (If a claim is open, the Ledger says "The Board does not meet during focus." and Claim is off.) Give up the session.
8. **Do:** Change the date: phone Settings > General management > Date and time > turn **off** "Automatic date and time" > Set date > **+2 days**. Reopen Hobodoro.
   **See:** The Bench card "The Board has left you something" is back. Claiming gives **Day 2** (20 caps), not day 3. Skipped days don't matter.
9. **Do:** Move the date +1 day and claim again (claim #3).
   **See:** **Day 3: Founding Shareholder Certificate.** Tap **Put it out**.
10. **Do:** Now set the date **back 1 day** and open the Ledger.
    **See:** Claim is refused with "The Board's last meeting is dated after today..." Nothing is paid. Move the date forward again (+2 days from here) to continue.
11. **Do:** Keep doing "+1 day, open app, Claim" until claim #6.
    **See:** Day 4 and 5 = 20 caps each. **Day 6: Ribbon-Cutting Scissors.** Tap Put it out: they appear in the park even with **Pro (testing) OFF** in Settings.
12. **Do:** +1 day, claim #7.
    **See:** 20 caps **plus a free Lost & Found Crate**. The Ledger shows "Open your free Lost & Found Crate". Open it: you get a prize and no caps are spent. The row disappears after.
13. **Do:** Continue to claim #9 and #12.
    **See:** **Day 9: The Boardroom Lamp. Day 12: The Founders' Pavilion.** Days 8, 10, 11, 13 = 20 caps.
14. **Do:** Open **Spot** (tab). Check the slots **Fancy stuff**, **Lighting**, **Shelter**, and the props list.
    **See:** Certificate, Lamp and Pavilion are in their slots and can be placed; Scissors in props. None has a price or Buy button.
15. **Do:** +1 day, claim #14.
    **See:** **Chairman Pemberton** + title **"Founding Member"** + 100 caps. Ledger says "Ledger complete. Founding Member, forever." and has no Claim. Bench card never returns (try +1 more day).
16. **Do:** Look at the Bench, Settings and Spot > Hobo buddies.
    **See:** A **gold plaque** on the bench. "Founding Member" under the hobo name in Settings. Pemberton (top hat) is in Buddies and can be picked; he sits, sleeps etc. like the others.
17. **Do:** Settings > **Send feedback**.
    **See:** Your email app opens, addressed to the feedback email, subject "Hobodoro feedback (v...)". No reward is given. (In this dev test the address is the placeholder feedback@example.com: don't send.)
18. **Do:** Turn "Automatic date and time" back **on**. Stop the server and start again with plain `npm run dev`.
    **See:** You are still a Founding Member: plaque, title and items stay. (Optional: Settings > Reset everything to clear the test data.)

## Part C: The real tester build (do this when you're ready for Play Console)

19. **Do:** Open `eas.json`, find the `closedtest` profile and replace `feedback@example.com` with your real email in `EXPO_PUBLIC_FEEDBACK_EMAIL`. Save. Then run:
    `npx eas-cli@latest build -p android --profile closedtest`
    **See:** The build finishes on expo.dev. It makes an **.aab** file: phones can't install it directly. Upload it to Play Console > Testing > Closed testing (or Internal testing for yourself) and install from the tester link.
20. **Do:** Install it from the Play testing link and open it. Tap Settings > Send feedback.
    **See:** The welcome letter appears like in step 2, and the email goes to **your** address. Later, the normal `production` build must show nothing founder-related on a fresh phone, while testers keep everything.

**Send back:** the step number and what you saw instead (a screenshot helps).
