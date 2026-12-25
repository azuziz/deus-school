# DEUS Lernen for Android

A small Capacitor shell around the web app: it opens `https://deus-school.com/app-next/` (the preview) or `/app/`
(the students' build), so almost everything changes on the site and not here.

- `android/app/src/main/`: the manifest, `MainActivity`, the app's own native part (`DeusScreenPlugin`), the evening reminder and the
  widget (`DeusTodayPlugin`, `Today` with the rules, `TodayReminder`, `TodayWidget`; the widget's colours are in `res/values*/today.xml`)
- `android/app/src/test/`: the rules of `Today`, tried without a phone: `./gradlew :app:testDebugUnitTest`
- `www/`: the two pages inside the APK (first start without internet, no connection)
- `capacitor.config.json`: the address it opens
- `tools/make_icons.py`: icons and launch screen pictures
- `test/`: the walk through the app on GitHub's emulators (`.github/workflows/android-test.yml`; Android 8, 10, 14, 17). It starts with a
  push to a lane or app-next that changes something in `apk/`. A change to the web app alone doesn't start it, not even to its log-in
  (`app/app.js`) or its offline part (`app/sw.js`, `app/offline.js`), which work in the Android app too: change a line here along with it.
  The reminder and the widget have emulators of their own (`walk.mjs --part today`, `asleep` and `widget`): those steps set the phone's clock some days ahead and
  start Android anew. The pictures `…-70-widget-….png` on the branch `android-shots` show the widget in every state, size and language.

Built by `.github/workflows/apk.yml`.
