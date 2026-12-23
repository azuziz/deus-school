# DEUS Lernen for Android

A small Capacitor shell around the web app: it opens `https://deus-school.com/app-next/` (the preview) or `/app/`
(the students' build), so almost everything changes on the site and not here.

- `android/app/src/main/`: the manifest, `MainActivity`, the app's own native part (`DeusScreenPlugin`)
- `www/`: the two pages inside the APK (first start without internet, no connection)
- `capacitor.config.json`: the address it opens
- `tools/make_icons.py`: icons and launch screen pictures

Built by `.github/workflows/apk.yml`.
