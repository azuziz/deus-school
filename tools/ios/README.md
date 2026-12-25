# iPhones in the simulator

Looks at the app with Apple's own Safari, Home Screen and web view on one of GitHub's Macs (`.github/workflows/ios-test.yml`),
with made-up data from `tools/mock`. It is not a real iPhone: no Telegram app, no real network, no real speed. Of notifications only
the way there can be seen (iOS's question, what Apple's push service answers, what the app says then: `Shots/Bell.swift`).

**Start:** push to `lane/ios`, `lane/iphone`, `lane/checks`, `lane/next` or `app-next` (anything under `app/`, `apk/ios/`, `tools/mock/`, `tools/ios/`); every branch looks
at its own app. `[skip ci]` in the commit message starts nothing. A line `iphones: large:de small:uz` in the message chooses the iPhones
and languages; without it `large:en small:ru@macos-15 old:ru`. `small:ru@macos-15/Paste+Shell` runs only these walks on that iPhone (`HomeScreen1`: its
`test1` alone, `Metro4+Metro5`: these two), which saves a lot of a Mac's time when one thing is looked into. A test has ten minutes, a group of walks 25. Every iPhone gets a Mac of its own; a newer push replaces the older run of the
same iPhone. Macs are in short supply: after 15 minutes without one a job is dropped («cancelled»), then push again. `macos-26` has the
newest iOS and is the scarcest; `macos-15` comes sooner and has iOS 26.2 and 18.5. The Home Screen walk comes first, its pictures too.

`large` is the newest Pro Max and `small` the SE, both with the newest iOS. `old` is an XR or 11 with iOS 18: it can't have iOS 26, and its
Safari has the Share button in the middle of the bar below. It runs on another kind of Mac (`macos-15`) and only through the website.

**Results:** on the branch `ios-shots`, one folder per branch and in it one per iPhone, renewed after every group of walks. An iPhone that
wasn't in the last run keeps its older pictures (the page says from when they are):

    git fetch origin ios-shots && git show origin/ios-shots:lane-ios/README.md          # the table
    git show origin/ios-shots:lane-ios/large-en/overview.jpg > overview.jpg              # all pictures on one sheet

`log/` next to the pictures has the test's own log, and `*.tree.txt`: what the phone calls the things on the screen. `mock.log` is what the
app asked the stand-in, and when the phone fetched the icon and the launch pictures (`[file] …`); after `mock("watch=on")` also what reached the page (`[page] …`: taps, focus, clipboard, how long it stood still), which screen the
student sees, what waits to be sent and what is on the phone; `[walk] …` is a word of the walk in between (`mark`).

| File | |
|---|---|
| `run.sh` | everything on the Mac: the stand-in as https://deus-school.com, each iPhone from its first start, the walks |
| `phone.mjs` | a fresh iPhone in a language: `small`, `large` or `old` |
| `hand.mjs` | what only the Mac can do to the phone: light and dark, text size, clipboard; `/burst?name` takes pictures for twelve seconds while the test goes on |
| `certificate.sh` | a throwaway certificate for deus-school.com that only these simulators trust |
| `texts.mjs` | the app's texts in the phone's language, so that a changed text needs no change in a walk |
| `shell.sh` | builds the native app (`apk/ios`) for the simulator; every step has a time limit, so that a hanging one can't keep a Mac for an hour |
| `Shots/HomeScreen.swift` | Safari, Share, «Add to Home Screen», the icon (is it ours?), the login behind it, closed and opened again, dark, large text, the first seconds after a tap on the icon |
| `Shots/Guide.swift` | the guide onto the Home Screen: its steps, the other ways, «Stay in the browser» |
| `Shots/Icon.swift` | only on request (`large:en@macos-26/Icon`): why a letter and not our icon on the Home Screen? First the real, public preview (`Icon1`: only that), without the stand-in and without its certificate; the bot and the visitor counter are kept out. Then the stand-in's pages that differ in one line (`tools/mock/README.md`) |
| `Shots/Behind.swift` | what the walks in the app behind the icon share: closing it and opening it by its icon (with the milliseconds until the first screen), the log-in, an exercise, what waits on the phone and what has arrived |
| `Shots/Metro.swift` | without internet: how soon the phone is ready, home from the phone, an exercise that waits and arrives once, a line that dies in the middle or hangs, «Download my level». Only by name, after the icon is there: `old:ru@macos-15/HomeScreen1+Metro` |
| `Shots/Release.swift` | a new version of the app comes while an exercise of the old one waits on the phone, and the off switch of the part without internet, there and back (`HomeScreen1+Release`). `Restart` in the same file: an exercise waits, the phone is switched off and on, it is still there |
| `Shots/Paste.swift` | «Paste the code» in the app behind the icon and iOS's own «Paste» over it: tapped after two seconds, after 45, a finger next to it, the app put away meanwhile. Does the page live afterwards? Only by name: `small:ru@macos-15/HomeScreen1+Paste`. The page stands still while iOS asks, and Apple's test tool hangs with it at every question; so the walk only touches places on the screen then, looks at pictures, and reads the rest in the page's own words |
| `Shots/SafariWalk.swift` | the guide, the login and home in Safari itself; `app/get/` |
| `Shots/Shell.swift` | the native app: without internet, login, home, its own functions, the cover over a protected test |
| `Shots/ComeBack.swift` | the app comes back after a minute on the Home Screen, ten times: how soon does a finished exercise arrive, with the service worker and without it? Only by name, after the icon is there: `small:ru@macos-15/HomeScreen1+ComeBack+ComeBackPlain`. The answer stands in the table as «back-worker-a: round 3, at once: 84 ms» |
| `Shots/Bell.swift` | the evening reminder: iOS's question answered with yes and with no, the choice in the settings, the question under an exercise, closed and opened again. Does the app say how it stands every time, whatever Apple answers? Only by name, after the icon is there: `small:ru@macos-15/HomeScreen1+Bell`. The English iPhone says no to iOS, the others yes; the one with iOS 18 is asked under an exercise first, the others in the settings |
| `results.py`, `publish.sh` | pictures made smaller, the table, the branch `ios-shots` |

**A new walk:** a method `test…` in one of the classes in `Shots/`, or a new file with a class `…: Look`; nothing else to register. `HomeScreen`
runs first, so Safari has already been on our page: `start(login: false)` leads from any screen to the guide, `start(login: true)` to the login. `Look.swift` has the tools:
In the app behind the icon it is a class `…: Behind`, and a line in `run.sh` when it should only run by name.
`see("login_btn", in: safari)` waits for a text of the app by its key in `app/i18n.js`, `press`, `shot("name")`, `dark()`, `mock("answer=slow&seconds=6")`.
