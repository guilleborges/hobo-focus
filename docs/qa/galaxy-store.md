# Phone check: Galaxy Store launch (billing, Investor Pack, wardrobe, store packages)

Spec: `docs/specs/galaxy-store.md`. Your account steps (Samsung, RevenueCat, website): `docs/galaxy-owner-guide.md`.
Phone: Galaxy S10e. Tick each box. If something looks wrong, take a screenshot and say which step number.

Gate status (2026-12-04): automatic checks pass (731 tests, typecheck, Android bundle). Part A and B can be done now.
Part C waits until Seller Portal + RevenueCat are set up (owner guide Pasos 2-6) and the team pastes the public key. Part C is owner guide **Paso 7**.

---

## A. New development build (needed: the app blocker's native code changed)

Ask the builder for a fresh dev build (`docs/dev-build.md`) and install it over the old one.

- [ ] 1. The app opens, your progress is still there (caps, tasks, buddies).
- [ ] 2. **App blocker:** turn it on, block one app (for example Chrome), start a 5-minute focus, open Chrome. Hobodoro jumps back to the front and shows the "blocked" screen. Stop the session; Chrome opens normally again.
- [ ] 3. **Widget:** on the home screen, tap the widget's picture: Hobodoro opens on the Bench. Tap "Start focus": a focus session starts. (Remove and re-add the widget if it looks stuck.)

## B. Without RevenueCat keys (same dev build, nothing to buy yet)

- [ ] 4. Settings > Sir Reginald's Private Club: the Club opens, no crash. Instead of prices it says the doors are being painted (or "Needs the full Hobodoro app" in Expo Go).
- [ ] 5. Tap **Restore purchases** (in the Club and in Settings): a friendly message, no crash.
- [ ] 6. Settings > **Pro (testing)** switch ON: Pro props/palettes unlock. OFF: they lock again, nothing is deleted.
- [ ] 7. "Sir Reginald's wardrobe" is **not** shown in Settings (you don't own the Investor Pack).
- [ ] 8. Press the phone's **Back** button on every screen and on the Club sheet: it closes or goes back, never crashes (Samsung tests this).

## C. `galaxytest` build (only after Seller Portal + RevenueCat exist, products **Activated**, you are a licensed tester)

Install the `galaxytest` build. It is a separate app ("Hobodoro" with its own progress). Purchases here are fake (TEST mode): no money is taken.

- [ ] 9. Open the Club: prices come from the store (in your currency), yearly is highlighted with "7-day free trial", and the small text says **"Galaxy Store"** (never "Google Play").
- [ ] 10. Buy **monthly**: Samsung's payment screen appears, then Pro is on. Then buy **yearly with trial** (or test it on another Samsung test account): Pro on, Club shows you are a member.
- [ ] 11. Buy **lifetime**: Pro on.
- [ ] 12. Buy the **Investor Pack**: you get the "Founding Investor" title, the gold-plated bench plaque in the scene, and the wardrobe appears in Settings. Pick the **top hat**: Sir Reginald wears it. Pick the classic beanie: it switches back.
- [ ] 13. **Cancel path:** open Galaxy Store and find where subscriptions are cancelled. Write down the exact menu path you see. The app says "Menu > Subscriptions"; tell the team if it's different (this is a TODO in the code). Cancel the monthly/yearly there.
- [ ] 14. **Restore:** uninstall the `galaxytest` app, install it again, open the Club, tap **Restore purchases**: lifetime / Investor Pack (and any still-active subscription) come back.
- [ ] 15. **Refund / Pro ends:** refund one purchase from Seller Portal (or wait for a cancelled test subscription to run out). Reopen the app: Pro turns off, Pro props go to rest, **nothing is deleted** (decor, caps, tasks stay).
- [ ] 16. **Offline:** with Pro on, turn on Airplane mode, close and reopen the app: Pro still works. Turn Airplane mode off.
- [ ] 17. **Reset all progress** (Settings, bottom): caps, tasks etc. reset, but Pro and the Investor Pack (title, plaque, wardrobe) **stay**.
- [ ] 18. Interrupt a purchase (press Back on Samsung's payment screen): nothing is granted, no crash, a calm message.
- [ ] 19. **Both apps side by side:** if the dev build (Play version) is still installed, the widget and the blocker of each app open **its own** app, not the other one.
- [ ] 20. The app name under the icon is exactly **Hobodoro**, and the icon matches `assets/store/galaxy/icon-512.png`.

When all boxes are ticked, tell the team "Galaxy phone check passed" and continue with **Paso 8** (fill the listing and submit) in `docs/galaxy-owner-guide.md`.
