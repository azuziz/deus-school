## old-ru: iPhone 11, iOS 18.5 (22F77), ru

2026-12-24 00:51 UTC, [run](https://github.com/azuziz/deus-school/actions/runs/51467365294) of lane/ios eeb3300, the app of lane/ios eeb3300, iPhone simulator: a slow start in pictures (iOS's black, launch picture, the app's own start screen, by day and by night), equal pictures are left out; the paste walk doesn't wait a minute for Apple's test tool any more

| Walk | Result | Seconds |
|---|---|---|
| HomeScreen test1_FromSafariToTheIconAndBackAgain | ❌ failed | 290 |
| HomeScreen test2_WhatTheIconAppCanDo | ✅ passed | 38 |
| HomeScreen test3_LaunchPictures | ✅ passed | 105 |
| Paste test1_CodeIsThere | ❌ failed | 234 |

- ❌ HomeScreen.swift:190 XCTAssertTrue failed - the icon on the Home Screen is not ours, but iOS's own letter
- ❌ Paste.swift:53 Failed to get matching snapshot: Failed to resolve remote element AX element pid: 10234, elementOrHash.elementID: 8418458019346291942.9999. (Underlying Error: XCTPerformOnMainRunLoop work timed out after 60.0s)
- ❌ Look.swift:150 failed - the page did not open
- asked at Safari's first start: Выбор поисковой системы
- first screen in Safari: ip_h
- Safari's own name for it: «Поделиться»
- Safari's own name for it: «На экран «Домой»»
- the dialog is filled in after 5 s, name: «DEUS Lernen»
- icon on the Home Screen: «DEUS Lernen»
- red dots in the icon: 0 of 3600
- the icon on the Home Screen is our own: false
- after «log in with Telegram»: icon app 4, Safari 3 (4 = in front)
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
- paste-no-telegram: ОК | Safari не удается открыть страницу, так как адрес недействителен. [ОК]
- really dark (brightness of 255): home-01-safari-dark (31), home-20-dark (37), home-22-dark-again (20)

![old-ru](old-ru/overview.jpg)

[home-01-safari-dark](old-ru/home-01-safari-dark.jpg) · [home-01-safari](old-ru/home-01-safari.jpg) · [home-03-share](old-ru/home-03-share.jpg) · [home-04-share-down](old-ru/home-04-share-down.jpg) · [home-05-entry](old-ru/home-05-entry.jpg) · [home-06-dialog-full](old-ru/home-06-dialog-full.jpg) · [home-06-dialog](old-ru/home-06-dialog.jpg) · [home-07-added](old-ru/home-07-added.jpg) · [home-08-back-in-safari](old-ru/home-08-back-in-safari.jpg) · [home-09-icon](old-ru/home-09-icon.jpg) · [home-10-opening](old-ru/home-10-opening.jpg) · [home-11-login](old-ru/home-11-login.jpg) · [home-12-no-telegram](old-ru/home-12-no-telegram.jpg) · [home-12-to-telegram](old-ru/home-12-to-telegram.jpg) · [home-14-code](old-ru/home-14-code.jpg) · [home-15-paste](old-ru/home-15-paste.jpg) · [home-17-home](old-ru/home-17-home.jpg) · [home-18-opening](old-ru/home-18-opening.jpg) · [home-19-again](old-ru/home-19-again.jpg) · [home-20-dark](old-ru/home-20-dark.jpg) · [home-21-opening](old-ru/home-21-opening.jpg) · [home-22-dark-again](old-ru/home-22-dark-again.jpg) · [home-23-opening](old-ru/home-23-opening.jpg) · [home-24-large-text](old-ru/home-24-large-text.jpg) · [home-25-icon-later](old-ru/home-25-icon-later.jpg) · [home-30-opening](old-ru/home-30-opening.jpg) · [home-31-functions](old-ru/home-31-functions.jpg) · [home-32-question](old-ru/home-32-question.jpg) · [home-33-microphone](old-ru/home-33-microphone.jpg) · [home-34-save-picture](old-ru/home-34-save-picture.jpg) · [home-35-answers](old-ru/home-35-answers.jpg) · [lost-page](old-ru/lost-page.jpg) · [paste-1-before](old-ru/paste-1-before.jpg) · [paste-1-tapped](old-ru/paste-1-tapped.jpg) · [paste-no-telegram](old-ru/paste-no-telegram.jpg) · [safaris-question](old-ru/safaris-question.jpg) · [start-2-night-01](old-ru/start-2-night-01.jpg) · [start-2-night-02](old-ru/start-2-night-02.jpg) · [start-3-night-again-01](old-ru/start-3-night-again-01.jpg) · [start-3-night-again-03](old-ru/start-3-night-again-03.jpg) · [start-3-night-again-09](old-ru/start-3-night-again-09.jpg) · [start-4-day-again-01](old-ru/start-4-day-again-01.jpg) · [start-4-day-again-05](old-ru/start-4-day-again-05.jpg) · [start-4-day-again-09](old-ru/start-4-day-again-09.jpg)
