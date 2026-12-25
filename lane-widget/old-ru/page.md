## old-ru: iPhone 11, iOS 18.5 (22F77), ru

2026-12-25 05:00 UTC, [run](https://github.com/azuziz/deus-school/actions/runs/51723684849) of lane/widget 1bf297b, the app of lane/widget 1bf297b, The test run cancels an older one again [skip ci]

| Walk | Result | Seconds |
|---|---|---|
| HomeScreen test1_FromSafariToTheIconAndBackAgain | ✅ passed | 290 |
| HomeScreen test2_WhatTheIconAppCanDo | ✅ passed | 63 |
| HomeScreen test3_LaunchPictures | ✅ passed | 100 |
| Guide test1_ThreeStepsAndWhatIsBehindThem | ✅ passed | 37 |
| Guide test2_BackAgain | ✅ passed | 12 |
| Guide test3_StayInTheBrowser | ✅ passed | 105 |
| Paste test1_CodeIsThere | ❌ failed | 226 |
| Paste test3_AfterAnotherTap | ❌ failed | 218 |

- ❌ Look.swift:109 Failed to get matching snapshot: Failed to resolve remote element AX element pid: 27100, elementOrHash.elementID: 12022035357657913319.9999. (Underlying Error: XCTPerformOnMainRunLoop work timed out after 60.0s)
- ❌ Look.swift:109 Failed to get matching snapshot: Failed to resolve remote element AX element pid: 28879, elementOrHash.elementID: 8620952056077054055.9999. (Underlying Error: XCTPerformOnMainRunLoop work timed out after 60.0s)
- asked at Safari's first start: Выбор поисковой системы
- first screen in Safari: ip_h
- Safari's own name for it: «Поделиться»
- Safari's own name for it: «На экран «Домой»»
- the dialog is filled in after 5 s, name: «DEUS Lernen»
- our icon is in the dialog after 11 s
- icon on the Home Screen: «DEUS Lernen»
- the icon on the Home Screen is our own: true
- after «log in with Telegram»: icon app 4, Safari 3 (4 = in front)
- home-12-no-telegram: ОК | Safari не удается открыть страницу, так как адрес недействителен. [ОК]
- iOS asks before pasting: «Вставить»
- the code was pasted
- nothing in front after a tap on the icon, says the test tool: ["com.apple.webapp 1", "com.apple.SafariViewService 3", "com.apple.mobilesafari 2"]
- Home Screen app closed and opened again: still logged in
- Home Screen app: inTelegram = false
- Home Screen app: nativeApp = false
- Home Screen app: iphone = true
- Home Screen app: ipad = false
- Home Screen app: standalone = true
- Home Screen app: inApp = true
- Home Screen app: browser = Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1
- Home Screen app: safariVersion = 18
- Home Screen app: covered = false
- Home Screen app: cloud = null
- Home Screen app: language = ru
- Home Screen app: languages = ru
- Home Screen app: display-mode standalone = true
- Home Screen app: screen = 414 x 896, window 414 x 848
- Home Screen app: insets = top 0, bottom 0
- Home Screen app: text size = auto
- Home Screen app: service worker = true
- Home Screen app: microphone = true
- Home Screen app: capacitor = no
- Home Screen app: address = https://deus-school.com/app/
- home-32-question: Отменить | ОК | Finish the test now? [Отменить, ОК]
- home-33-microphone: Приложение «‎deus-school.com» запрашивает доступ к микрофону. [Отменить, Разрешить]
- Home Screen app answers: worker: a service worker answered
- Home Screen app answers: ask: yes
- Home Screen app answers: mic: 1 track, Mock audio device 1
- on the Home Screen, Safari is 3 (2, 3 = behind)
- Safari asks before pasting: «Вставить»
- after «Paste the code»: ip_paste_none
- paste-no-telegram: ОК | Safari не удается открыть страницу, так как адрес недействителен. [ОК]
- really dark (brightness of 255): guide-03-steps-dark (31), home-01-safari-dark (31), home-20-dark (37), home-22-dark-again (21)

![old-ru](old-ru/overview.jpg)

[guide-01-first-visit](old-ru/guide-01-first-visit.jpg) · [guide-02-steps](old-ru/guide-02-steps.jpg) · [guide-03-steps-dark](old-ru/guide-03-steps-dark.jpg) · [guide-04-which](old-ru/guide-04-which.jpg) · [guide-05-over-to-safari](old-ru/guide-05-over-to-safari.jpg) · [guide-06-back-again](old-ru/guide-06-back-again.jpg) · [guide-07-stay](old-ru/guide-07-stay.jpg) · [guide-08-telegram-page](old-ru/guide-08-telegram-page.jpg) · [guide-09-paste](old-ru/guide-09-paste.jpg) · [guide-10-no-code](old-ru/guide-10-no-code.jpg) · [guide-11-keyboard](old-ru/guide-11-keyboard.jpg) · [home-01-safari-dark](old-ru/home-01-safari-dark.jpg) · [home-01-safari](old-ru/home-01-safari.jpg) · [home-03-share](old-ru/home-03-share.jpg) · [home-04-share-down](old-ru/home-04-share-down.jpg) · [home-05-entry](old-ru/home-05-entry.jpg) · [home-06-dialog-full](old-ru/home-06-dialog-full.jpg) · [home-06-dialog-icon](old-ru/home-06-dialog-icon.jpg) · [home-06-dialog](old-ru/home-06-dialog.jpg) · [home-07-added](old-ru/home-07-added.jpg) · [home-08-back-in-safari](old-ru/home-08-back-in-safari.jpg) · [home-09-icon](old-ru/home-09-icon.jpg) · [home-10-opening](old-ru/home-10-opening.jpg) · [home-11-login](old-ru/home-11-login.jpg) · [home-12-no-telegram](old-ru/home-12-no-telegram.jpg) · [home-12-to-telegram](old-ru/home-12-to-telegram.jpg) · [home-14-code](old-ru/home-14-code.jpg) · [home-15-paste](old-ru/home-15-paste.jpg) · [home-17-home](old-ru/home-17-home.jpg) · [home-18-opening](old-ru/home-18-opening.jpg) · [home-19-again](old-ru/home-19-again.jpg) · [home-20-dark](old-ru/home-20-dark.jpg) · [home-21-opening](old-ru/home-21-opening.jpg) · [home-22-dark-again](old-ru/home-22-dark-again.jpg) · [home-23-opening](old-ru/home-23-opening.jpg) · [home-24-large-text](old-ru/home-24-large-text.jpg) · [home-25-icon-later](old-ru/home-25-icon-later.jpg) · [home-29-opening](old-ru/home-29-opening.jpg) · [home-30-opening](old-ru/home-30-opening.jpg) · [home-31-functions](old-ru/home-31-functions.jpg) · [home-32-question](old-ru/home-32-question.jpg) · [home-33-microphone](old-ru/home-33-microphone.jpg) · [home-34-save-picture](old-ru/home-34-save-picture.jpg) · [home-35-answers](old-ru/home-35-answers.jpg) · [lost-webapp-1](old-ru/lost-webapp-1.jpg) · [paste-1-before](old-ru/paste-1-before.jpg) · [paste-1-tapped](old-ru/paste-1-tapped.jpg) · [paste-3-before](old-ru/paste-3-before.jpg) · [paste-3-tapped](old-ru/paste-3-tapped.jpg) · [paste-no-telegram](old-ru/paste-no-telegram.jpg) · [safaris-question](old-ru/safaris-question.jpg) · [start-1-day-02](old-ru/start-1-day-02.jpg) · [start-2-night-01](old-ru/start-2-night-01.jpg) · [start-2-night-02](old-ru/start-2-night-02.jpg) · [start-2-night-06](old-ru/start-2-night-06.jpg) · [start-3-night-again-01](old-ru/start-3-night-again-01.jpg) · [start-3-night-again-04](old-ru/start-3-night-again-04.jpg) · [start-3-night-again-06](old-ru/start-3-night-again-06.jpg) · [start-4-day-again-01](old-ru/start-4-day-again-01.jpg) · [start-4-day-again-03](old-ru/start-4-day-again-03.jpg)
