# DEUS Lernen on iPhones: lane/bell

Simulators with Apple's own Safari and Home Screen, made-up data. Not real iPhones: no Telegram app, no real network, no real speed.

## large-en: iPhone 17 Pro Max, iOS 26.5 (23F77), en

2026-12-25 06:17 UTC, [run](https://github.com/azuziz/deus-school/actions/runs/51736321102) of lane/bell 0dc5c02, the app of lane/bell 0dc5c02, Walk Bell: the same message twice is heard twice, and back to the first screen from wherever the app opens [skip ci]

| Walk | Result | Seconds |
|---|---|---|
| HomeScreen test1_FromSafariToTheIconAndBackAgain | ✅ passed | 328 |
| Bell test1_TheFirstQuestionIsUnderAnExercise | – skipped | 2 |
| Bell test2_TheChoiceInTheSettings | ✅ passed | 26 |
| Bell test3_ClosedAndOpenedAgain | ✅ passed | 31 |
| Bell test4_TheQuestionUnderAnExercise | ✅ passed | 63 |
| Bell test5_TheSettingsInLightAndDark | ✅ passed | 39 |

- first screen in Safari: ip_h
- Safari's own name for it: «Share»
- «Add to Home Screen» is behind the round button «View More»
- Safari's own name for it: «Add to Home Screen»
- the dialog is filled in after 6 s, name: «DEUS Lernen»
- our icon is in the dialog after 21 s
- icon on the Home Screen: «DEUS Lernen»
- the icon on the Home Screen is our own: true
- after «log in with Telegram»: icon app 4, Safari 2 (4 = in front)
- home-12-no-telegram: OK | Safari cannot open the page because the address is invalid. [OK]
- iOS asks before pasting: «Paste»
- the code was pasted
- Home Screen app closed and opened again: still logged in
- bell-21-phone: iOS asks: “DEUS Lernen” Would Like to Send You Notifications | Notifications may include alerts, sounds, and icon badges. These can be configured in Settings. [Don’t Allow, Allow]
- bell-21-phone: answered with «Don’t Allow»
- bell-21-phone: telegram, no address
- bell-21-phone: 8.48 reminder, settings: phone grey | telegram chosen grey | off grey, question: none
- bell-21-phone: 8.48 permission asked, a tap: true
- bell-21-phone: 10.18 permission: denied after 1.7 s
- bell-21-phone: 10.23 message: Fine, Sophie will remind you on Telegram.
- bell-21-phone: 10.32 reminder, settings: phone | telegram chosen | off, question: none
- bell-22-phone-again: telegram, no address
- bell-22-phone-again: 13.21 permission: denied after 0.0 s
- bell-22-phone-again: 13.27 message: Fine, Sophie will remind you on Telegram.
- bell-22-phone-again: 13.19 permission asked, a tap: true
- bell-24-off: off, no address
- bell-24-off: 15.77 reminder, settings: phone | telegram | off chosen, question: none
- bell-30: off was chosen; opened again: 20.96 reminder, settings: phone | telegram | off chosen, question: none; new choices: 0
- bell-40-exercise-2: telegram, no address
- bell-40-exercise-2: 18.00 permission: denied after 0.0 s
- bell-40-exercise-2: 18.07 reminder, settings: closed, question: answered with «Fine, Sophie will remind you on Telegram.»
- bell-40-exercise-2: 17.98 permission asked, a tap: true
- bell-40-exercise: after the next exercise: 20.37 reminder, settings: closed, question: none
- really dark (brightness of 255): bell-50-settings-1-dark (28), bell-50-settings-2-dark (29), bell-50-settings-3-dark (29), home-01-safari-dark (26), home-20-dark (36), home-22-dark-again (36)

![large-en](large-en/overview.jpg)

[bell-20-settings](large-en/bell-20-settings.jpg) · [bell-21-phone-answer](large-en/bell-21-phone-answer.jpg) · [bell-21-phone-ios-asks](large-en/bell-21-phone-ios-asks.jpg) · [bell-22-phone-again-answer](large-en/bell-22-phone-again-answer.jpg) · [bell-24-off-answer](large-en/bell-24-off-answer.jpg) · [bell-30-opened-again](large-en/bell-30-opened-again.jpg) · [bell-40-exercise-1-question](large-en/bell-40-exercise-1-question.jpg) · [bell-40-exercise-2-answer](large-en/bell-40-exercise-2-answer.jpg) · [bell-40-exercise-3-next-exercise](large-en/bell-40-exercise-3-next-exercise.jpg) · [bell-50-settings-1-dark](large-en/bell-50-settings-1-dark.jpg) · [bell-50-settings-1](large-en/bell-50-settings-1.jpg) · [bell-50-settings-2-dark](large-en/bell-50-settings-2-dark.jpg) · [bell-50-settings-2](large-en/bell-50-settings-2.jpg) · [bell-50-settings-3-dark](large-en/bell-50-settings-3-dark.jpg) · [bell-50-settings-3](large-en/bell-50-settings-3.jpg) · [home-01-safari-dark](large-en/home-01-safari-dark.jpg) · [home-01-safari](large-en/home-01-safari.jpg) · [home-02-more](large-en/home-02-more.jpg) · [home-03-share](large-en/home-03-share.jpg) · [home-04-share-more](large-en/home-04-share-more.jpg) · [home-05-entry](large-en/home-05-entry.jpg) · [home-06-dialog-full](large-en/home-06-dialog-full.jpg) · [home-06-dialog-icon](large-en/home-06-dialog-icon.jpg) · [home-06-dialog](large-en/home-06-dialog.jpg) · [home-07-added](large-en/home-07-added.jpg) · [home-08-back-in-safari](large-en/home-08-back-in-safari.jpg) · [home-09-icon](large-en/home-09-icon.jpg) · [home-10-opening](large-en/home-10-opening.jpg) · [home-11-login](large-en/home-11-login.jpg) · [home-12-no-telegram](large-en/home-12-no-telegram.jpg) · [home-12-to-telegram](large-en/home-12-to-telegram.jpg) · [home-14-code](large-en/home-14-code.jpg) · [home-15-paste](large-en/home-15-paste.jpg) · [home-17-home](large-en/home-17-home.jpg) · [home-18-opening](large-en/home-18-opening.jpg) · [home-19-again](large-en/home-19-again.jpg) · [home-20-dark](large-en/home-20-dark.jpg) · [home-21-opening](large-en/home-21-opening.jpg) · [home-22-dark-again](large-en/home-22-dark-again.jpg) · [home-23-opening](large-en/home-23-opening.jpg) · [home-24-large-text](large-en/home-24-large-text.jpg) · [home-25-icon-later](large-en/home-25-icon-later.jpg) · [safaris-tip](large-en/safaris-tip.jpg)
## old-en: iPhone 11, iOS 18.5 (22F77), en

2026-12-25 07:05 UTC, [run](https://github.com/azuziz/deus-school/actions/runs/51738917515) of lane/bell 9eb0a7e, the app of lane/bell 9eb0a7e, The reminder on an iPhone: the 15 seconds for Apple only count while the app is awake [skip ci]

| Walk | Result | Seconds |
|---|---|---|
| HomeScreen test1_FromSafariToTheIconAndBackAgain | ✅ passed | 281 |
| ComeBack test1_FiveTimesWithTheWorker | ✅ passed | 379 |
| ComeBack test2_FiveTimesMore | ✅ passed | 438 |
| ComeBackPlain test1_FiveTimesWithoutTheWorker | ✅ passed | 394 |
| ComeBackPlain test2_FiveTimesMore | ✅ passed | 377 |

- first screen in Safari: ip_h
- no answer from https://deus-school.com:8444/look?dark: 0 too slow
- Safari's own name for it: «Share»
- Safari's own name for it: «Add to Home Screen»
- the dialog is filled in after 6 s, name: «DEUS Lernen»
- our icon is in the dialog after 12 s
- icon on the Home Screen: «DEUS Lernen»
- the icon on the Home Screen is our own: true
- after «log in with Telegram»: icon app 4, Safari 3 (4 = in front)
- home-12-no-telegram: OK | Safari cannot open the page because the address is invalid. [OK]
- iOS asks before pasting: «Paste»
- the code was pasted
- Home Screen app closed and opened again: still logged in
- start 1: start: 539 ms (worker yes, offline part yes)
- back-worker-a: round 1, at once: 333 ms (worker yes, offline part yes)
- back-worker-a: round 1, 5 s later: 17 ms (worker yes, offline part yes)
- back-worker-a: round 2, at once: 305 ms (worker yes, offline part yes)
- back-worker-a: round 2, 5 s later: 18 ms (worker yes, offline part yes)
- back-worker-a: round 3, at once: 440 ms (worker yes, offline part yes)
- back-worker-a: round 3, 5 s later: 13 ms (worker yes, offline part yes)
- back-worker-a: round 4, at once: 412 ms (worker yes, offline part yes)
- back-worker-a: round 4, 5 s later: 36 ms (worker yes, offline part yes)
- back-worker-a: round 5, at once: 227 ms (worker yes, offline part yes)
- back-worker-a: round 5, 5 s later: 56 ms (worker yes, offline part yes)
- start 1: start: 64 ms (worker yes, offline part yes)
- back-worker-b: round 1, at once: 988 ms (worker yes, offline part yes)
- back-worker-b: round 1, 5 s later: 44 ms (worker yes, offline part yes)
- back-worker-b: round 2, at once: 335 ms (worker yes, offline part yes)
- back-worker-b: round 2, 5 s later: 31 ms (worker yes, offline part yes)
- back-worker-b: round 3, at once: 455 ms (worker yes, offline part yes)
- back-worker-b: round 3, 5 s later: 36 ms (worker yes, offline part yes)
- back-worker-b: round 4, at once: 562 ms (worker yes, offline part yes)
- back-worker-b: round 4, 5 s later: 64 ms (worker yes, offline part yes)
- back-worker-b: round 5, at once: 309 ms (worker yes, offline part yes)
- back-worker-b: round 5, 5 s later: 16 ms (worker yes, offline part yes)
- start 1: start: 224 ms (worker yes, offline part yes)
- start 2: start: 182 ms (worker no, offline part no)
- back-plain-a: round 1, at once: 295 ms (worker no, offline part no)
- back-plain-a: round 1, 5 s later: 6 ms (worker no, offline part no)
- back-plain-a: round 2, at once: 317 ms (worker no, offline part no)
- back-plain-a: round 2, 5 s later: 32 ms (worker no, offline part no)
- back-plain-a: round 3, at once: 340 ms (worker no, offline part no)
- back-plain-a: round 3, 5 s later: 5 ms (worker no, offline part no)
- back-plain-a: round 4, at once: 245 ms (worker no, offline part no)
- back-plain-a: round 4, 5 s later: 5 ms (worker no, offline part no)
- back-plain-a: round 5, at once: 156 ms (worker no, offline part no)
- back-plain-a: round 5, 5 s later: 10 ms (worker no, offline part no)
- start 1: start: 198 ms (worker no, offline part no)
- back-plain-b: round 1, at once: 380 ms (worker no, offline part no)
- back-plain-b: round 1, 5 s later: 15 ms (worker no, offline part no)
- back-plain-b: round 2, at once: 340 ms (worker no, offline part no)
- back-plain-b: round 2, 5 s later: 8 ms (worker no, offline part no)
- back-plain-b: round 3, at once: 493 ms (worker no, offline part no)
- back-plain-b: round 3, 5 s later: 14 ms (worker no, offline part no)
- back-plain-b: round 4, at once: 445 ms (worker no, offline part no)
- back-plain-b: round 4, 5 s later: 18 ms (worker no, offline part no)
- back-plain-b: round 5, at once: 752 ms (worker no, offline part no)
- back-plain-b: round 5, 5 s later: 73 ms (worker no, offline part no)
- really dark (brightness of 255): home-01-safari-dark (31), home-20-dark (36), home-22-dark-again (36)

![old-en](old-en/overview.jpg)

[back-plain-a-5](old-en/back-plain-a-5.jpg) · [back-plain-a-end](old-en/back-plain-a-end.jpg) · [back-plain-b-5](old-en/back-plain-b-5.jpg) · [back-plain-b-end](old-en/back-plain-b-end.jpg) · [back-worker-a-5](old-en/back-worker-a-5.jpg) · [back-worker-a-end](old-en/back-worker-a-end.jpg) · [back-worker-b-5](old-en/back-worker-b-5.jpg) · [back-worker-b-end](old-en/back-worker-b-end.jpg) · [home-01-safari-dark](old-en/home-01-safari-dark.jpg) · [home-01-safari](old-en/home-01-safari.jpg) · [home-03-share](old-en/home-03-share.jpg) · [home-04-share-down](old-en/home-04-share-down.jpg) · [home-05-entry](old-en/home-05-entry.jpg) · [home-06-dialog-full](old-en/home-06-dialog-full.jpg) · [home-06-dialog-icon](old-en/home-06-dialog-icon.jpg) · [home-06-dialog](old-en/home-06-dialog.jpg) · [home-07-added](old-en/home-07-added.jpg) · [home-08-back-in-safari](old-en/home-08-back-in-safari.jpg) · [home-09-icon](old-en/home-09-icon.jpg) · [home-10-opening](old-en/home-10-opening.jpg) · [home-11-login](old-en/home-11-login.jpg) · [home-12-no-telegram](old-en/home-12-no-telegram.jpg) · [home-12-to-telegram](old-en/home-12-to-telegram.jpg) · [home-14-code](old-en/home-14-code.jpg) · [home-15-paste](old-en/home-15-paste.jpg) · [home-17-home](old-en/home-17-home.jpg) · [home-18-opening](old-en/home-18-opening.jpg) · [home-19-again](old-en/home-19-again.jpg) · [home-20-dark](old-en/home-20-dark.jpg) · [home-21-opening](old-en/home-21-opening.jpg) · [home-22-dark-again](old-en/home-22-dark-again.jpg) · [home-23-opening](old-en/home-23-opening.jpg) · [home-24-large-text](old-en/home-24-large-text.jpg) · [home-25-icon-later](old-en/home-25-icon-later.jpg)
## old-ru: iPhone 11, iOS 18.5 (22F77), ru

2026-12-25 06:26 UTC, [run](https://github.com/azuziz/deus-school/actions/runs/51736770127) of lane/bell ce863fd, the app of lane/bell ce863fd, Stand-in: when the push service refuses an address, the watched page tells what the phone thinks of the permission then [skip ci]

| Walk | Result | Seconds |
|---|---|---|
| HomeScreen test1_FromSafariToTheIconAndBackAgain | ❌ failed | 281 |
| Bell test1_TheFirstQuestionIsUnderAnExercise | ❌ failed | 57 |
| Bell test2_TheChoiceInTheSettings | ❌ failed | 57 |
| Bell test3_ClosedAndOpenedAgain | ❌ failed | 54 |
| Bell test4_TheQuestionUnderAnExercise | – skipped | 0 |
| Bell test5_TheSettingsInLightAndDark | ❌ failed | 52 |

- ❌ Look.swift:101 Failed to get matching snapshot: No matches found for first query match sequence: `Descendants matching type TextField`, given input App element pid: 11208
- ❌ Bell.swift:103 failed - the app opened, but its first screen didn't come
- ❌ Bell.swift:103 failed - the app opened, but its first screen didn't come
- ❌ Bell.swift:103 failed - the app opened, but its first screen didn't come
- ❌ Bell.swift:103 failed - the app opened, but its first screen didn't come
- asked at Safari's first start: Выбор поисковой системы
- first screen in Safari: ip_h
- Safari's own name for it: «Поделиться»
- Safari's own name for it: «На экран «Домой»»
- the dialog is filled in after 4 s, name: «DEUS Lernen»
- our icon is in the dialog after 9 s
- icon on the Home Screen: «DEUS Lernen»
- the icon on the Home Screen is our own: true
- after «log in with Telegram»: icon app 4, Safari 3 (4 = in front)
- home-12-no-telegram: ОК | Safari не удается открыть страницу, так как адрес недействителен. [ОК]
- iOS asks before pasting: «Вставить»
- the code was typed
- really dark (brightness of 255): home-01-safari-dark (31)

![old-ru](old-ru/overview.jpg)

[home-01-safari-dark](old-ru/home-01-safari-dark.jpg) · [home-01-safari](old-ru/home-01-safari.jpg) · [home-03-share](old-ru/home-03-share.jpg) · [home-04-share-down](old-ru/home-04-share-down.jpg) · [home-05-entry](old-ru/home-05-entry.jpg) · [home-06-dialog-full](old-ru/home-06-dialog-full.jpg) · [home-06-dialog-icon](old-ru/home-06-dialog-icon.jpg) · [home-06-dialog](old-ru/home-06-dialog.jpg) · [home-07-added](old-ru/home-07-added.jpg) · [home-08-back-in-safari](old-ru/home-08-back-in-safari.jpg) · [home-09-icon](old-ru/home-09-icon.jpg) · [home-10-opening](old-ru/home-10-opening.jpg) · [home-11-login](old-ru/home-11-login.jpg) · [home-12-no-telegram](old-ru/home-12-no-telegram.jpg) · [home-12-to-telegram](old-ru/home-12-to-telegram.jpg) · [home-14-code](old-ru/home-14-code.jpg) · [home-15-paste](old-ru/home-15-paste.jpg) · [lost-home-screen](old-ru/lost-home-screen.jpg) · [safaris-question](old-ru/safaris-question.jpg)
## small-ru: iPhone SE (3rd generation), iOS 26.5 (23F77), ru

2026-12-25 06:14 UTC, [run](https://github.com/azuziz/deus-school/actions/runs/51734628698) of lane/bell 3d714e6, the app of lane/bell 3d714e6, READMEs: the stand-in's reminder, and the walk Bell [skip ci]

| Walk | Result | Seconds |
|---|---|---|
| HomeScreen test1_FromSafariToTheIconAndBackAgain | ❌ failed | 368 |
| Bell test1_TheFirstQuestionIsUnderAnExercise | – skipped | 1 |
| Bell test2_TheChoiceInTheSettings | ❌ failed | 53 |
| Bell test3_ClosedAndOpenedAgain | ❌ failed | 53 |
| Bell test4_TheQuestionUnderAnExercise | ❌ failed | 56 |
| Bell test5_TheSettingsInLightAndDark | ❌ failed | 55 |

- ❌ Look.swift:101 Failed to get matching snapshot: No matches found for first query match sequence: `Descendants matching type TextField`, given input App element pid: 8446
- ❌ Bell.swift:92 failed - the app opened, but its first screen didn't come
- ❌ Bell.swift:92 failed - the app opened, but its first screen didn't come
- ❌ Bell.swift:92 failed - the app opened, but its first screen didn't come
- ❌ Bell.swift:92 failed - the app opened, but its first screen didn't come
- asked at Safari's first start: Выбор поисковой системы
- first screen in Safari: ip_h
- no answer from https://deus-school.com:8444/look?dark: 0 too slow
- Safari's own name for it: «Поделиться»
- «Add to Home Screen» is behind the round button «Показать больше»
- Safari's own name for it: «Добавить на экран «Домой»»
- the dialog is filled in after 7 s, name: «DEUS Lernen»
- our icon is in the dialog after 12 s
- icon on the Home Screen: «DEUS Lernen»
- the icon on the Home Screen is our own: true
- after «log in with Telegram»: icon app 4, Safari 2 (4 = in front)
- home-12-no-telegram: ОК | Safari не удается открыть страницу, так как адрес недействителен. [ОК]
- iOS asks before pasting: «Вставить»
- the code was typed
- really dark (brightness of 255): home-01-safari-dark (30)

![small-ru](small-ru/overview.jpg)

[home-01-safari-dark](small-ru/home-01-safari-dark.jpg) · [home-01-safari](small-ru/home-01-safari.jpg) · [home-02-more](small-ru/home-02-more.jpg) · [home-03-share](small-ru/home-03-share.jpg) · [home-04-share-more](small-ru/home-04-share-more.jpg) · [home-05-entry](small-ru/home-05-entry.jpg) · [home-06-dialog-full](small-ru/home-06-dialog-full.jpg) · [home-06-dialog-icon](small-ru/home-06-dialog-icon.jpg) · [home-06-dialog](small-ru/home-06-dialog.jpg) · [home-07-added](small-ru/home-07-added.jpg) · [home-08-back-in-safari](small-ru/home-08-back-in-safari.jpg) · [home-09-icon](small-ru/home-09-icon.jpg) · [home-10-opening](small-ru/home-10-opening.jpg) · [home-11-login](small-ru/home-11-login.jpg) · [home-12-no-telegram](small-ru/home-12-no-telegram.jpg) · [home-12-to-telegram](small-ru/home-12-to-telegram.jpg) · [home-14-code](small-ru/home-14-code.jpg) · [home-15-paste](small-ru/home-15-paste.jpg) · [lost-home-screen](small-ru/lost-home-screen.jpg) · [safaris-question](small-ru/safaris-question.jpg) · [safaris-tip](small-ru/safaris-tip.jpg)
