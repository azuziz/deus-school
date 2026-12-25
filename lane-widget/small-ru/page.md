## small-ru: iPhone SE (3rd generation), iOS 26.2 (23C54), ru

2026-12-25 05:01 UTC, [run](https://github.com/azuziz/deus-school/actions/runs/51723684849) of lane/widget 1bf297b, the app of lane/widget 1bf297b, The test run cancels an older one again [skip ci]

| Walk | Result | Seconds |
|---|---|---|
| HomeScreen test1_FromSafariToTheIconAndBackAgain | ✅ passed | 329 |
| HomeScreen test2_WhatTheIconAppCanDo | ✅ passed | 62 |
| HomeScreen test3_LaunchPictures | ✅ passed | 106 |
| Guide test1_ThreeStepsAndWhatIsBehindThem | ✅ passed | 62 |
| Guide test2_BackAgain | ✅ passed | 13 |
| Guide test3_StayInTheBrowser | ✅ passed | 106 |
| Paste test1_CodeIsThere | ❌ failed | 228 |
| Paste test3_AfterAnotherTap | ❌ failed | 228 |

- ❌ Look.swift:109 Failed to get matching snapshot: Failed to resolve remote element AX element pid: 30836, elementOrHash.elementID: 16452357011271891744.9999. (Underlying Error: XCTPerformOnMainRunLoop work timed out after 60.0s)
- ❌ Look.swift:109 Failed to get matching snapshot: Failed to resolve remote element AX element pid: 32146, elementOrHash.elementID: 4789862532488348446.9999. (Underlying Error: XCTPerformOnMainRunLoop work timed out after 60.0s)
- asked at Safari's first start: Выбор поисковой системы
- first screen in Safari: ip_h
- no answer from https://deus-school.com:8444/look?dark: 0 too slow
- no answer from https://deus-school.com:8444/look?dark: 500 
- Safari's own name for it: «Поделиться»
- «Add to Home Screen» is behind the round button «Еще»
- Safari's own name for it: «Добавить на экран «Домой»»
- the dialog is filled in after 5 s, name: «DEUS Lernen»
- our icon is in the dialog after 20 s
- icon on the Home Screen: «DEUS Lernen»
- the icon on the Home Screen is our own: true
- after «log in with Telegram»: icon app 4, Safari 2 (4 = in front)
- home-12-no-telegram: ОК | Safari не удается открыть страницу, так как адрес недействителен. [ОК]
- iOS asks before pasting: «Вставить»
- the code was pasted
- Home Screen app closed and opened again: still logged in
- Home Screen app: inTelegram = false
- Home Screen app: nativeApp = false
- Home Screen app: iphone = true
- Home Screen app: ipad = false
- Home Screen app: standalone = true
- Home Screen app: inApp = true
- Home Screen app: browser = Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.2 Mobile/15E148 Safari/604.1
- Home Screen app: safariVersion = 26
- Home Screen app: covered = false
- Home Screen app: cloud = null
- Home Screen app: language = ru
- Home Screen app: languages = ru
- Home Screen app: display-mode standalone = true
- Home Screen app: screen = 375 x 667, window 375 x 667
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
- Home Screen app answers: save: false
- on the Home Screen, Safari is 3 (2, 3 = behind)
- Safari asks before pasting: «Вставить»
- after «Paste the code»: ip_paste_none
- ❌ called dark, but light (brightness of 255): home-01-safari-dark (235)
- really dark (brightness of 255): guide-03-steps-dark (31), home-20-dark (38), home-22-dark-again (38)

![small-ru](small-ru/overview.jpg)

[guide-01-first-visit](small-ru/guide-01-first-visit.jpg) · [guide-02-steps](small-ru/guide-02-steps.jpg) · [guide-03-steps-dark](small-ru/guide-03-steps-dark.jpg) · [guide-04-which](small-ru/guide-04-which.jpg) · [guide-05-over-to-safari](small-ru/guide-05-over-to-safari.jpg) · [guide-06-back-again](small-ru/guide-06-back-again.jpg) · [guide-07-stay](small-ru/guide-07-stay.jpg) · [guide-08-telegram-page](small-ru/guide-08-telegram-page.jpg) · [guide-09-paste](small-ru/guide-09-paste.jpg) · [guide-10-no-code](small-ru/guide-10-no-code.jpg) · [guide-11-keyboard](small-ru/guide-11-keyboard.jpg) · [home-01-safari-dark](small-ru/home-01-safari-dark.jpg) · [home-01-safari](small-ru/home-01-safari.jpg) · [home-02-more](small-ru/home-02-more.jpg) · [home-03-share](small-ru/home-03-share.jpg) · [home-04-share-more](small-ru/home-04-share-more.jpg) · [home-05-entry](small-ru/home-05-entry.jpg) · [home-06-dialog-full](small-ru/home-06-dialog-full.jpg) · [home-06-dialog-icon](small-ru/home-06-dialog-icon.jpg) · [home-06-dialog](small-ru/home-06-dialog.jpg) · [home-07-added](small-ru/home-07-added.jpg) · [home-08-back-in-safari](small-ru/home-08-back-in-safari.jpg) · [home-09-icon](small-ru/home-09-icon.jpg) · [home-10-opening](small-ru/home-10-opening.jpg) · [home-11-login](small-ru/home-11-login.jpg) · [home-12-no-telegram](small-ru/home-12-no-telegram.jpg) · [home-12-to-telegram](small-ru/home-12-to-telegram.jpg) · [home-14-code](small-ru/home-14-code.jpg) · [home-15-paste](small-ru/home-15-paste.jpg) · [home-17-home](small-ru/home-17-home.jpg) · [home-18-opening](small-ru/home-18-opening.jpg) · [home-19-again](small-ru/home-19-again.jpg) · [home-20-dark](small-ru/home-20-dark.jpg) · [home-21-opening](small-ru/home-21-opening.jpg) · [home-22-dark-again](small-ru/home-22-dark-again.jpg) · [home-23-opening](small-ru/home-23-opening.jpg) · [home-24-large-text](small-ru/home-24-large-text.jpg) · [home-25-icon-later](small-ru/home-25-icon-later.jpg) · [home-29-opening](small-ru/home-29-opening.jpg) · [home-30-opening](small-ru/home-30-opening.jpg) · [home-31-functions](small-ru/home-31-functions.jpg) · [home-32-question](small-ru/home-32-question.jpg) · [home-33-microphone](small-ru/home-33-microphone.jpg) · [home-34-save-picture](small-ru/home-34-save-picture.jpg) · [home-35-answers](small-ru/home-35-answers.jpg) · [paste-1-before](small-ru/paste-1-before.jpg) · [paste-1-tapped](small-ru/paste-1-tapped.jpg) · [paste-3-before](small-ru/paste-3-before.jpg) · [paste-3-tapped](small-ru/paste-3-tapped.jpg) · [safaris-question](small-ru/safaris-question.jpg) · [safaris-tip](small-ru/safaris-tip.jpg) · [start-1-day-01](small-ru/start-1-day-01.jpg) · [start-1-day-02](small-ru/start-1-day-02.jpg) · [start-1-day-04](small-ru/start-1-day-04.jpg) · [start-1-day-05](small-ru/start-1-day-05.jpg) · [start-1-day-10](small-ru/start-1-day-10.jpg) · [start-2-night-01](small-ru/start-2-night-01.jpg) · [start-2-night-07](small-ru/start-2-night-07.jpg) · [start-2-night-16](small-ru/start-2-night-16.jpg) · [start-3-night-again-01](small-ru/start-3-night-again-01.jpg) · [start-3-night-again-04](small-ru/start-3-night-again-04.jpg) · [start-4-day-again-01](small-ru/start-4-day-again-01.jpg) · [start-4-day-again-04](small-ru/start-4-day-again-04.jpg)
