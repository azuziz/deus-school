# iPhones in the simulator

Looks at the app with Apple's own Safari, Home Screen and web view on one of GitHub's Macs (`.github/workflows/ios-test.yml`),
with made-up data from `tools/mock`. It is not a real iPhone: no Telegram app, no real network, no real speed, nothing about
notifications.

**Start:** push to `lane/ios`, `lane/iphone` or `app-next` (anything under `app/`, `apk/ios/`, `tools/mock/`, `tools/ios/`). `[skip ci]` in the
commit message starts nothing. A line `iphones: large:de small:uz` in the message chooses the iPhones and languages; without it
`large:en small:ru@macos-15 old:ru`. Every iPhone gets a Mac of its own; a newer push replaces the older run of the same iPhone.
Macs are in short supply: after 15 minutes without one a job is dropped («cancelled»), then push again. `macos-26` has the newest
iOS and is the scarcest; `macos-15` comes sooner and has iOS 26.2 and 18.5. The Home Screen walk comes first, its pictures too.

`large` is the newest Pro Max and `small` the SE, both with the newest iOS. `old` is an XR or 11 with iOS 18: it can't have iOS 26, and its
Safari has the Share button in the middle of the bar below. It runs on another kind of Mac (`macos-15`) and only through the website.

**Results:** on the branch `ios-shots`, one folder per branch and in it one per iPhone, renewed after every group of walks. An iPhone that
wasn't in the last run keeps its older pictures (the page says from when they are):

    git fetch origin ios-shots && git show origin/ios-shots:lane-ios/README.md          # the table
    git show origin/ios-shots:lane-ios/large-en/overview.jpg > overview.jpg              # all pictures on one sheet

`log/` next to the pictures has the test's own log, and `*.tree.txt`: what the phone calls the things on the screen.

| File | |
|---|---|
| `run.sh` | everything on the Mac: the stand-in as https://deus-school.com, each iPhone from its first start, the walks |
| `phone.mjs` | a fresh iPhone in a language: `small`, `large` or `old` |
| `hand.mjs` | what only the Mac can do to the phone: light and dark, text size, clipboard |
| `certificate.sh` | a throwaway certificate for deus-school.com that only these simulators trust |
| `texts.mjs` | the app's texts in the phone's language, so that a changed text needs no change in a walk |
| `shell.sh` | builds the native app (`apk/ios`) for the simulator |
| `Shots/HomeScreen.swift` | Safari, Share, «Add to Home Screen», the icon, the login behind it, closed and opened again, dark, large text |
| `Shots/SafariWalk.swift` | the guide, the login and home in Safari itself; `app/get/` |
| `Shots/Shell.swift` | the native app: without internet, login, home, its own functions, the cover over a protected test |
| `results.py`, `publish.sh` | pictures made smaller, the table, the branch `ios-shots` |

**A new walk:** a method `test…` in one of the classes in `Shots/`, or a new file with a class `…: Look`; nothing else to register. `HomeScreen`
runs first, so Safari has already been on our page: `start(login: false)` leads from any screen to the guide, `start(login: true)` to the login. `Look.swift` has the tools:
`see("login_btn", in: safari)` waits for a text of the app by its key in `app/i18n.js`, `press`, `shot("name")`, `dark()`, `mock("answer=slow&seconds=6")`.
