# Your own Hobodoro app (the development build)

Expo Go can't run the new features (home screen widget, app icons, app blocker) because they need extra native code.
The fix is a **development build**: your own copy of Hobodoro, built in Expo's cloud, that you install on your phone once.
After that it works like Expo Go: you start the dev server on your computer and the app loads your latest code.

Good to know before you start:
- The dev build is a **separate app** with **its own saves**. Progress in Expo Go doesn't carry over (and Expo Go keeps its own).
- You only need a **new build** when native things change (new libraries with native code, or the `plugins` in `app.json`). Normal code and text changes just reload, like in Expo Go.
- Expo Go still works for everything else: `npm start` as before.

## One-time setup (Windows, PowerShell in the project folder)

1. **Create a free account** at https://expo.dev (your own email and password).
2. **Log in from the computer:**
   ```
   npx eas-cli@latest login
   ```
   Type your email and password **yourself** in PowerShell. Never paste passwords or tokens into a chat with Claude.
3. **Link the project** (first time only):
   ```
   npx eas-cli@latest init
   ```
   Answer **Yes** when it asks to create the project. It adds a small `extra.eas.projectId` entry to `app.json`. Keep that change and commit it.

## Make the build

4. Start the cloud build:
   ```
   npx eas-cli@latest build --profile development --platform android
   ```
   - "Generate a new Android Keystore?" -> answer **Yes** (Expo keeps it safe for you; don't delete it later).
   - The free plan may wait in a queue for a while. That's normal. It usually takes 10 to 30 minutes.
   - When it finishes, PowerShell shows a **link and a QR code**.

## Install it on the phone

5. Open the link on the phone (or scan the QR code with the camera) and download the APK.
6. Android will ask to allow installs from this source: tap **Settings**, turn on **Allow from this source** for your browser, go back and tap **Install**.
   If Play Protect warns "unknown app", tap **Install anyway** (it's your own app).
   On newer Android it may say **"Unsafe app blocked"** or **"App scanning recommended"**: tap **More details** -> **Install anyway**.
7. You now have an app called **Hobodoro** on the phone.

## Use it every day

8. On the computer:
   ```
   npm run start:dev
   ```
   (`npm run dev` does the same.)
9. Open the installed **Hobodoro** on the phone and tap **Scan QR code** in the launcher, or scan the QR code in PowerShell with the phone camera.
   (Your computer's server may also show up in a list there: tapping it works too.)
   Phone and computer must be on the **same Wi-Fi**.

## Trying the widget (after the build)

- Long-press an empty spot on the home screen -> **Widgets** -> find **Hobodoro** -> drag it to the home screen.
- "Start focus" on the widget opens the app and starts a focus (only if no session or pop-up is in the way).
- The widget changes when you start, pause or end a session, or change buddy. It shows end times, not a ticking clock.
- **In the development build the widget gets its drawing code from the dev server.** With `npm run dev` stopped it won't draw or update, and tapping it while the app is closed may open the dev launcher instead of the Bench. That's normal for a dev build.
- To check the widget with the app **closed** or after a **phone restart**, use a **preview build** instead (a normal app that doesn't need the computer):
  ```
  npx eas-cli@latest build --profile preview --platform android
  ```
  Install it the same way (steps 5 to 7).

## Troubleshooting

| Problem | What to do |
|---|---|
| `npx eas-cli` says you're not logged in | Run `npx eas-cli@latest login` again and type your details. |
| The build failed | Open expo.dev -> your project -> **Builds** -> the failed build. Copy the red error part of the log into the chat (no passwords). |
| The build failed at a "codegen" step or mentions `NativeAndroidWidgetSpec` | Paste that error to Claude. Known risk: the widget library (react-native-android-widget 0.26.0) has no `codegenConfig`, and the fix depends on the exact error. |
| The widget is blank or doesn't change (dev build) | Is `npm run dev` running? In a dev build the widget needs it. For closed-app tests use a preview build (see "Trying the widget"). |
| The phone won't install the APK | Allow "Install unknown apps" for the browser you used (step 6). If an old Hobodoro dev build is there with a different signature, uninstall it first. |
| The app opens but can't find the server | Same Wi-Fi on both? Try `npx expo start --dev-client --tunnel`, then scan the QR code again. If it asks to install `@expo/ngrok`, answer **Yes**. Windows Firewall may ask to allow Node.js: allow it on private networks. |
| "Something went wrong" / red screen after pulling new code | Stop the server (Ctrl+C), run `npm install`, then `npm run start:dev` again. If the code added a native library, you need a new build (step 4). |
| The widget isn't in the widget list | You're probably in Expo Go, or using a build made before the widget was added. Make a new build (step 4) and install it. |
| I want to go back to Expo Go | `npm start` and open Expo Go, like before. Both apps can live on the phone. |
