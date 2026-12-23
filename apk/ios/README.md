# DEUS Lernen for iPhone

The web app from deus-school.com in a native frame, the sister of the Android app (`../README.md`): the same Capacitor
project (`../capacitor.config.json`, `../package.json`), the same id `com.deusschool.lernen`, the same offline page. It is
ready for the day there is an Apple Developer account; until then students use the web app from the Home Screen.

| File in `App/App/` | What it does |
|---|---|
| `DeusViewController.swift` | the one screen: Capacitor's web view, the launch picture until the page is there, haptics, text size |
| `DeusScreenPlugin.swift` | `DeusScreen`, the app's own functions, the same names as on Android: `setBackground`, `saveImage`, `secure`, `haptic` |
| `ScreenGuard.swift` | tasks without screenshots, as far as iOS allows it (read its first lines: iOS has no switch for that) |
| `LaunchCover.swift`, `Backdrop.swift` | the launch picture over the page, the page's colour kept for the next start |
| `Dialogs.swift` | the web app's questions with buttons in the phone's language |
| `Info.plist`, `*.lproj/` | name, permissions and their words in four languages, the domains the app may show |
| `PrivacyInfo.xcprivacy` | what Apple wants to know about data |

`make_icons.py` draws the icon (light, dark, tinted) and the mark on the launch screen.

## Building
Needs a Mac with Xcode 26. From `apk/`: `npm ci && npx cap sync ios && open ios/App/App.xcodeproj`. No CocoaPods: Capacitor
comes as a Swift package. `cap sync` writes `App/App/public`, `App/App/capacitor.config.json` and `CapApp-SPM/Package.swift`;
only the last one is in the repository.

Without a Mac: every push to `lane/ios`, `lane/iphone` or `app-next` builds it for the simulator, installs it next to Safari and
takes pictures (`.github/workflows/ios-test.yml`, `tools/ios/`, results on the branch `ios-shots`).

## Good to know
- The address the app opens is `server.url` in `../capacitor.config.json`: the teacher's preview. For students it becomes `/app/`
  in the same way as in the Android workflow.
- `WKAppBoundDomains` in `Info.plist`: only the site and the offline page may run in the app's web view. That is what lets a
  service worker run there. A new address inside the app has to be added (ten at most).
- Version: `MARKETING_VERSION` and `CURRENT_PROJECT_VERSION` in the project; a release sets them from outside.
