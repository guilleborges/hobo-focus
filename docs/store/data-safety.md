# Google Play Data safety form: filled-in guide (launch build)

Owner: product-manager. For: the owner, filling in Play Console > App content > **Data safety**.
Assumes the launch build has **Google AdMob rewarded videos (with UMP consent)** and **RevenueCat + Google Play Billing** (see `docs/specs/phase-4.md`). If either is dropped, remove its rows here and in `privacy-policy.md`.
Rule of thumb from Google: data that **only stays and is processed on the phone** is NOT "collected". Data that leaves the phone (to us or an SDK) IS collected. SDK data counts as ours. Anything marked [CHECK] must be confirmed against the final build and the SDKs' current disclosure pages before submitting.

Sources: [AdMob Play data disclosure](https://developers.google.com/admob/android/privacy/play-data-disclosure), [RevenueCat Data safety guide](https://www.revenuecat.com/docs/platform-resources/google-platform-resources/google-plays-data-safety), [Play: declare data use](https://developer.android.com/privacy-and-security/declare-data-use).

---

## 1. Data collection and security (first page)

| Question | Answer | Note |
|---|---|---|
| Does your app collect or share any of the required user data types? | **Yes** | Only because of AdMob and RevenueCat. Without them it would be "No". |
| Is all of the user data collected by your app encrypted in transit? | **Yes** | AdMob and RevenueCat both send data over TLS. We have no server of our own. |
| Do you provide a way for users to request that their data be deleted? | **Yes** | Via email [CONTACT EMAIL] for RevenueCat data (delete the customer in the RevenueCat dashboard); on-device data is deleted with "Reset everything" or uninstall. No account, so no account-deletion URL is required. [CHECK: Play may still show a "delete data URL" field; the privacy policy section 10 link can be used.] |
| Account creation | **My app does not allow users to create an account** | No sign-in. |
| Independent security review | **No** | Optional; skip. |
| Families policy | Not applicable | Target audience is **18+** (`phase-4.md` decision). |

## 2. Data types: what to tick

### Collected (tick these)

| Data type (Play wording) | Collected | Shared | Ephemeral? | Required or optional | Purposes | Who / why (note) |
|---|---|---|---|---|---|---|
| **Financial info > Purchase history** | Yes | No | No | **Required** | App functionality, Analytics | RevenueCat: receipts and active purchases so Pro unlocks and restores. RevenueCat is a service provider, so "Shared" = No (per RevenueCat's guide). |
| **Device or other IDs** | Yes | **Yes** | No | **Required** | App functionality, Advertising or marketing, Analytics, Fraud prevention, security and compliance | RevenueCat app user ID created at startup for all users; AdMob IDs only for free users who watch an ad. (AdMob: advertising ID and app set ID, sent to Google for ads, so tick "Shared".) |
| **Location > Approximate location** | Yes | **Yes** | No | **Optional** [CHECK] | Advertising or marketing, Analytics, Fraud prevention, security and compliance | AdMob derives it from the IP address. We never ask for location permission. |
| **App activity > App interactions** | Yes | **Yes** | No | **Optional** [CHECK] | Advertising or marketing, Analytics, Fraud prevention, security and compliance | AdMob: ad taps, video views, app launches. |
| **App info and performance > Crash logs** | Yes | **Yes** | No | **Optional** [CHECK] | Analytics, Fraud prevention, security and compliance | AdMob diagnostic data. |
| **App info and performance > Diagnostics** | Yes | **Yes** | No | **Optional** [CHECK] | Analytics, Fraud prevention, security and compliance | AdMob: launch time, hang rate, energy use. |

**Why Device or other IDs is Required:** RevenueCat checks Pro at every app start for all users, using a random app user ID. **The other AdMob rows are "Optional" only because the ads SDK starts lazily:** `phase-4.md` 4C (planned behavior, now an acceptance criterion): Pro users never start the ads SDK; free users may see Google's UMP consent form at app start, but the Mobile Ads SDK itself starts only on the first rewarded-offer tap. If the final build starts the ads SDK on every launch, change those rows to **Required**. Purchase history is always Required (RevenueCat runs at startup to check Pro). [CHECK RevenueCat: if it also sends IP / device model, Play usually doesn't need extra types for that; RevenueCat's guide lists only Purchase history.]

### Not collected (leave unticked), with the reason

| Data type | Why it's not "collected" |
|---|---|
| **App activity > Installed apps / Other app activity** (app blocker) | Usage access and the app list are processed **only on the phone**, in the moment, never sent anywhere. Only the user's block list is saved, locally. Mention it in the listing + privacy policy anyway (already done). |
| **Photos and videos** | Background photo is copied into app storage on the phone; wallpaper is saved to the gallery. Nothing uploaded. |
| **Personal info** (name, email, phone, address) | No account, no sign-in. Don't use RevenueCat "customer attributes" for email. |
| **Location > Precise location** | Never requested. |
| **Messages, contacts, calendar, health, files and docs, audio** | Not used. Tasks and stats stay on the phone. |
| **App activity > In-app search, other user-generated content** | Task names stay on the phone. |
| **Web browsing** | Not used. |

## 3. Other Play Console declarations (same "App content" page, not Data safety)

| Declaration | Answer | Note |
|---|---|---|
| **Ads** | **Yes, my app contains ads** | Shows the "Contains ads" label on the listing. True even though ads are optional. |
| **Advertising ID** | **Yes**, purposes: Advertising or marketing, Analytics, Fraud prevention | The Ads SDK adds the `AD_ID` permission. |
| **In-app purchases** | Yes (automatic once billing products exist) | Listing shows "In-app purchases". |
| **Foreground service permissions** | `FOREGROUND_SERVICE_SPECIAL_USE`: app blocker during focus | Short video showing: disclosure screen, start focus, open blocked app, sent back to Hobodoro. Reuse the subtype text from `modules/app-blocker/app.plugin.js`. |
| **Usage access / "Display over other apps"** | No separate form expected [CHECK] | Reviewers may ask; the in-app disclosure (`BlockerDisclosureScreen.tsx`) + privacy policy section 4 cover it. If Play rejects `SYSTEM_ALERT_WINDOW`, drop it and keep notification-only (CLAUDE.md follow-up). |
| **Photo and video permissions** | **None needed** | Broad storage/media permissions were trimmed (only `WRITE_EXTERNAL_STORAGE` up to Android 10 remains). [CHECK] the release manifest has no `READ_MEDIA_IMAGES`; if it does, Play requires a declaration and will likely reject. |
| **Target audience** | **18+ only** | `phase-4.md` decision. Avoids Families policy and teen ad limits. |
| **Privacy policy URL** | The published `privacy-policy.md` page | Same URL in the app (Club screen + Settings). |

## 4. Before submitting: checklist
- [ ] Final build's permissions match this file (run `npx expo config --type introspect` or check the build's manifest).
- [ ] AdMob SDK version's disclosure page re-read (Google updates it per version).
- [ ] AdMob starts lazily (4C acceptance criterion passed) so its rows stay "Optional"; otherwise switch them to Required. Device or other IDs stays Required either way (RevenueCat).
- [ ] UMP consent form and "Privacy choices" option in Settings work.
- [ ] Privacy policy published, URL pasted, [CONTACT EMAIL] and [DATE] filled.
- [ ] When cloud sync or Focus Together rooms ship (later Phase 4), redo this form: they add personal info / user IDs / user content.
