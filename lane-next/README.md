# DEUS Lernen on iPhones: lane/next

Simulators with Apple's own Safari and Home Screen, made-up data. Not real iPhones: no Telegram app, no real network, no real speed.

## large-en: iPhone 17 Pro Max, iOS 26.5 (23F77), en

2026-12-24 19:58 UTC, [run](https://github.com/azuziz/deus-school/actions/runs/51561863441) of lane/next 8960872, the app of lane/next 8960872, iPhone simulator: a log-in on a bad line goes on with «Try again», like a student's

| Walk | Result | Seconds |
|---|---|---|
| HomeScreen test1_FromSafariToTheIconAndBackAgain | ❌ failed | 477 |
| HomeScreen test2_WhatTheIconAppCanDo | ❌ failed | 50 |
| HomeScreen test3_LaunchPictures | ✅ passed | 82 |
| Guide test1_ThreeStepsAndWhatIsBehindThem | ✅ passed | 67 |
| Guide test2_BackAgain | ✅ passed | 15 |
| Guide test3_StayInTheBrowser | ✅ passed | 115 |
| Paste test1_CodeIsThere | ❌ failed | 227 |
| Paste test3_AfterAnotherTap | ❌ failed | 217 |

- ❌ HomeScreen.swift:200 XCTAssertTrue failed - the icon on the Home Screen is not ours, but iOS's own letter
- ❌ HomeScreen.swift:244 failed - the page for the phone's functions did not open
- ❌ Paste.swift:53 Failed to get matching snapshot: Failed to resolve remote element AX element pid: 26063, elementOrHash.elementID: 14715886958121423306.9999. (Underlying Error: XCTPerformOnMainRunLoop work timed out after 60.0s)
- ❌ Paste.swift:53 Failed to get matching snapshot: Failed to resolve remote element AX element pid: 27532, elementOrHash.elementID: 16053522147005263664.9999. (Underlying Error: XCTPerformOnMainRunLoop work timed out after 60.0s)
- first screen in Safari: ip_h
- no answer from https://deus-school.com:8444/look?dark: 0 too slow
- Safari's own name for it: «Share»
- «Add to Home Screen» is behind the round button «View More»
- Safari's own name for it: «Add to Home Screen»
- the dialog is filled in after 9 s, name: «DEUS Lernen»
- our icon never showed up in the dialog after 88 s
- icon on the Home Screen: «DEUS Lernen»
- the icon on the Home Screen is our own: false
- after «log in with Telegram»: icon app 4, Safari 3 (4 = in front)
- home-12-no-telegram: OK | Safari cannot open the page because the address is invalid. [OK]
- iOS asks before pasting: «Paste»
- the code was pasted
- Home Screen app closed and opened again: still logged in
- no answer from https://deus-school.com:8444/look?dark: 500 
- on the Home Screen, Safari is 3 (2, 3 = behind)
- no answer from https://deus-school.com:8444/paste?hallo: 500 
- Safari asks before pasting: «Paste»
- after «Paste the code»: ip_paste_none
- ❌ called dark, but light (brightness of 255): guide-03-steps-dark (237)
- really dark (brightness of 255): home-01-safari-dark (26), home-20-dark (36), home-22-dark-again (36)

![large-en](large-en/overview.jpg)

[guide-01-first-visit](large-en/guide-01-first-visit.jpg) · [guide-02-steps](large-en/guide-02-steps.jpg) · [guide-03-steps-dark](large-en/guide-03-steps-dark.jpg) · [guide-04-which](large-en/guide-04-which.jpg) · [guide-05-over-to-safari](large-en/guide-05-over-to-safari.jpg) · [guide-06-back-again](large-en/guide-06-back-again.jpg) · [guide-07-stay](large-en/guide-07-stay.jpg) · [guide-08-telegram-page](large-en/guide-08-telegram-page.jpg) · [guide-09-paste](large-en/guide-09-paste.jpg) · [guide-10-no-code](large-en/guide-10-no-code.jpg) · [guide-11-keyboard](large-en/guide-11-keyboard.jpg) · [home-01-safari-dark](large-en/home-01-safari-dark.jpg) · [home-01-safari](large-en/home-01-safari.jpg) · [home-02-more](large-en/home-02-more.jpg) · [home-03-share](large-en/home-03-share.jpg) · [home-04-share-more](large-en/home-04-share-more.jpg) · [home-05-entry](large-en/home-05-entry.jpg) · [home-06-dialog-full](large-en/home-06-dialog-full.jpg) · [home-06-dialog-icon](large-en/home-06-dialog-icon.jpg) · [home-06-dialog](large-en/home-06-dialog.jpg) · [home-07-added](large-en/home-07-added.jpg) · [home-08-back-in-safari](large-en/home-08-back-in-safari.jpg) · [home-09-icon](large-en/home-09-icon.jpg) · [home-10-opening](large-en/home-10-opening.jpg) · [home-11-login](large-en/home-11-login.jpg) · [home-12-no-telegram](large-en/home-12-no-telegram.jpg) · [home-12-to-telegram](large-en/home-12-to-telegram.jpg) · [home-14-code](large-en/home-14-code.jpg) · [home-15-paste](large-en/home-15-paste.jpg) · [home-17-home](large-en/home-17-home.jpg) · [home-18-opening](large-en/home-18-opening.jpg) · [home-19-again](large-en/home-19-again.jpg) · [home-20-dark](large-en/home-20-dark.jpg) · [home-21-opening](large-en/home-21-opening.jpg) · [home-22-dark-again](large-en/home-22-dark-again.jpg) · [home-23-opening](large-en/home-23-opening.jpg) · [home-24-large-text](large-en/home-24-large-text.jpg) · [home-25-icon-later](large-en/home-25-icon-later.jpg) · [home-30-opening](large-en/home-30-opening.jpg) · [lost-icon-phone-page](large-en/lost-icon-phone-page.jpg) · [paste-1-before](large-en/paste-1-before.jpg) · [paste-1-tapped](large-en/paste-1-tapped.jpg) · [paste-3-before](large-en/paste-3-before.jpg) · [paste-3-tapped](large-en/paste-3-tapped.jpg) · [safaris-tip](large-en/safaris-tip.jpg) · [start-1-day-01](large-en/start-1-day-01.jpg) · [start-1-day-03](large-en/start-1-day-03.jpg) · [start-2-night-01](large-en/start-2-night-01.jpg) · [start-2-night-05](large-en/start-2-night-05.jpg) · [start-2-night-07](large-en/start-2-night-07.jpg) · [start-3-night-again-01](large-en/start-3-night-again-01.jpg) · [start-3-night-again-04](large-en/start-3-night-again-04.jpg) · [start-3-night-again-05](large-en/start-3-night-again-05.jpg) · [start-4-day-again-01](large-en/start-4-day-again-01.jpg) · [start-4-day-again-06](large-en/start-4-day-again-06.jpg) · [start-4-day-again-07](large-en/start-4-day-again-07.jpg)
## old-ru: iPhone 11, iOS 18.5 (22F77), ru

2026-12-24 19:53 UTC, [run](https://github.com/azuziz/deus-school/actions/runs/51561863441) of lane/next 8960872, the app of lane/next 8960872, iPhone simulator: a log-in on a bad line goes on with «Try again», like a student's

| Walk | Result | Seconds |
|---|---|---|
| HomeScreen test1_FromSafariToTheIconAndBackAgain | ✅ passed | 254 |
| HomeScreen test2_WhatTheIconAppCanDo | ❌ failed | 50 |
| HomeScreen test3_LaunchPictures | ✅ passed | 86 |
| Guide test1_ThreeStepsAndWhatIsBehindThem | ✅ passed | 46 |
| Guide test2_BackAgain | ✅ passed | 16 |
| Guide test3_StayInTheBrowser | ✅ passed | 109 |
| Paste test1_CodeIsThere | ❌ failed | 227 |
| Paste test3_AfterAnotherTap | ❌ failed | 223 |

- ❌ HomeScreen.swift:244 failed - the page for the phone's functions did not open
- ❌ Paste.swift:53 Failed to get matching snapshot: Failed to resolve remote element AX element pid: 24687, elementOrHash.elementID: 10522538633740170973.9999. (Underlying Error: XCTPerformOnMainRunLoop work timed out after 60.0s)
- ❌ Paste.swift:53 Failed to get matching snapshot: Failed to resolve remote element AX element pid: 26009, elementOrHash.elementID: 7527824859717660469.9999. (Underlying Error: XCTPerformOnMainRunLoop work timed out after 60.0s)
- asked at Safari's first start: Выбор поисковой системы
- first screen in Safari: ip_h
- Safari's own name for it: «Поделиться»
- Safari's own name for it: «На экран «Домой»»
- the dialog is filled in after 6 s, name: «DEUS Lernen»
- our icon is in the dialog after 11 s
- icon on the Home Screen: «DEUS Lernen»
- the icon on the Home Screen is our own: true
- after «log in with Telegram»: icon app 4, Safari 3 (4 = in front)
- home-12-no-telegram: ОК | Safari не удается открыть страницу, так как адрес недействителен. [ОК]
- iOS asks before pasting: «Вставить»
- the code was pasted
- Home Screen app closed and opened again: still logged in
- on the Home Screen, Safari is 3 (2, 3 = behind)
- Safari asks before pasting: «Вставить»
- after «Paste the code»: ip_paste_none
- paste-no-telegram: ОК | Safari не удается открыть страницу, так как адрес недействителен. [ОК]
- really dark (brightness of 255): guide-03-steps-dark (31), home-01-safari-dark (31), home-20-dark (37), home-22-dark-again (37)

![old-ru](old-ru/overview.jpg)

[guide-01-first-visit](old-ru/guide-01-first-visit.jpg) · [guide-02-steps](old-ru/guide-02-steps.jpg) · [guide-03-steps-dark](old-ru/guide-03-steps-dark.jpg) · [guide-04-which](old-ru/guide-04-which.jpg) · [guide-05-over-to-safari](old-ru/guide-05-over-to-safari.jpg) · [guide-06-back-again](old-ru/guide-06-back-again.jpg) · [guide-07-stay](old-ru/guide-07-stay.jpg) · [guide-08-telegram-page](old-ru/guide-08-telegram-page.jpg) · [guide-09-paste](old-ru/guide-09-paste.jpg) · [guide-10-no-code](old-ru/guide-10-no-code.jpg) · [guide-11-keyboard](old-ru/guide-11-keyboard.jpg) · [home-01-safari-dark](old-ru/home-01-safari-dark.jpg) · [home-01-safari](old-ru/home-01-safari.jpg) · [home-03-share](old-ru/home-03-share.jpg) · [home-04-share-down](old-ru/home-04-share-down.jpg) · [home-05-entry](old-ru/home-05-entry.jpg) · [home-06-dialog-full](old-ru/home-06-dialog-full.jpg) · [home-06-dialog-icon](old-ru/home-06-dialog-icon.jpg) · [home-06-dialog](old-ru/home-06-dialog.jpg) · [home-07-added](old-ru/home-07-added.jpg) · [home-08-back-in-safari](old-ru/home-08-back-in-safari.jpg) · [home-09-icon](old-ru/home-09-icon.jpg) · [home-10-opening](old-ru/home-10-opening.jpg) · [home-11-login](old-ru/home-11-login.jpg) · [home-12-no-telegram](old-ru/home-12-no-telegram.jpg) · [home-12-to-telegram](old-ru/home-12-to-telegram.jpg) · [home-14-code](old-ru/home-14-code.jpg) · [home-15-paste](old-ru/home-15-paste.jpg) · [home-17-home](old-ru/home-17-home.jpg) · [home-18-opening](old-ru/home-18-opening.jpg) · [home-19-again](old-ru/home-19-again.jpg) · [home-20-dark](old-ru/home-20-dark.jpg) · [home-21-opening](old-ru/home-21-opening.jpg) · [home-22-dark-again](old-ru/home-22-dark-again.jpg) · [home-23-opening](old-ru/home-23-opening.jpg) · [home-24-large-text](old-ru/home-24-large-text.jpg) · [home-25-icon-later](old-ru/home-25-icon-later.jpg) · [home-30-opening](old-ru/home-30-opening.jpg) · [lost-icon-phone-page](old-ru/lost-icon-phone-page.jpg) · [paste-1-before](old-ru/paste-1-before.jpg) · [paste-1-tapped](old-ru/paste-1-tapped.jpg) · [paste-3-before](old-ru/paste-3-before.jpg) · [paste-3-tapped](old-ru/paste-3-tapped.jpg) · [paste-no-telegram](old-ru/paste-no-telegram.jpg) · [safaris-question](old-ru/safaris-question.jpg) · [start-2-night-01](old-ru/start-2-night-01.jpg) · [start-2-night-03](old-ru/start-2-night-03.jpg) · [start-2-night-05](old-ru/start-2-night-05.jpg) · [start-3-night-again-01](old-ru/start-3-night-again-01.jpg) · [start-3-night-again-02](old-ru/start-3-night-again-02.jpg) · [start-4-day-again-01](old-ru/start-4-day-again-01.jpg) · [start-4-day-again-04](old-ru/start-4-day-again-04.jpg)
## small-ru: iPhone SE (3rd generation), iOS 26.2 (23C54), ru

2026-12-24 20:47 UTC, [run](https://github.com/azuziz/deus-school/actions/runs/51561863441) of lane/next 8960872, the app of lane/next 8960872, iPhone simulator: a log-in on a bad line goes on with «Try again», like a student's

| Walk | Result | Seconds |
|---|---|---|
| HomeScreen test1_FromSafariToTheIconAndBackAgain | ❌ failed | 398 |
| ComeBack test1_FiveTimesWithTheWorker | ❌ failed | 216 |
| ComeBack test2_FiveTimesMore | ❌ failed | 211 |
| ComeBackPlain test1_FiveTimesWithoutTheWorker | ❌ failed | 211 |
| ComeBackPlain test2_FiveTimesMore | ❌ failed | 210 |

- ❌ Look.swift:100 Failed to get matching snapshot: No matches found for first query match sequence: `Descendants matching type TextField`, given input App element pid: 14538
- ❌ ComeBack.swift:64 failed - the app didn't start with the worker
- ❌ ComeBack.swift:64 failed - the app didn't start with the worker
- ❌ ComeBack.swift:64 failed - the app didn't start without the worker
- ❌ ComeBack.swift:64 failed - the app didn't start without the worker
- asked at Safari's first start: Выбор поисковой системы
- first screen in Safari: ip_h
- no answer from https://deus-school.com:8444/look?dark: 0 too slow
- no answer from https://deus-school.com:8444/look?dark: 500 
- Safari's own name for it: «Поделиться»
- «Add to Home Screen» is behind the round button «Еще»
- Safari's own name for it: «Добавить на экран «Домой»»
- the dialog is filled in after 7 s, name: «DEUS Lernen»
- our icon never showed up in the dialog after 72 s
- icon on the Home Screen: «DEUS Lernen»
- the icon on the Home Screen is our own: true
- after «log in with Telegram»: icon app 4, Safari 3 (4 = in front)
- home-12-no-telegram: ОК | Safari не удается открыть страницу, так как адрес недействителен. [ОК]
- iOS asks before pasting: «Вставить»
- the code was typed
- start 1: no exercise yet
- start 2: no exercise yet
- start 3: no exercise yet
- start 4: no exercise yet
- start 5: no exercise yet
- start 6: no exercise yet
- ❌ called dark, but light (brightness of 255): home-01-safari-dark (235)

![small-ru](small-ru/overview.jpg)

[home-01-safari-dark](small-ru/home-01-safari-dark.jpg) · [home-01-safari](small-ru/home-01-safari.jpg) · [home-02-more](small-ru/home-02-more.jpg) · [home-03-share](small-ru/home-03-share.jpg) · [home-04-share-more](small-ru/home-04-share-more.jpg) · [home-05-entry](small-ru/home-05-entry.jpg) · [home-06-dialog-full](small-ru/home-06-dialog-full.jpg) · [home-06-dialog-icon](small-ru/home-06-dialog-icon.jpg) · [home-06-dialog](small-ru/home-06-dialog.jpg) · [home-07-added](small-ru/home-07-added.jpg) · [home-08-back-in-safari](small-ru/home-08-back-in-safari.jpg) · [home-09-icon](small-ru/home-09-icon.jpg) · [home-10-opening](small-ru/home-10-opening.jpg) · [home-11-login](small-ru/home-11-login.jpg) · [home-12-no-telegram](small-ru/home-12-no-telegram.jpg) · [home-12-to-telegram](small-ru/home-12-to-telegram.jpg) · [home-14-code](small-ru/home-14-code.jpg) · [home-15-paste](small-ru/home-15-paste.jpg) · [lost-coming-back](small-ru/lost-coming-back.jpg) · [safaris-question](small-ru/safaris-question.jpg) · [safaris-tip](small-ru/safaris-tip.jpg)
