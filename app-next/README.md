# DEUS Lernen on iPhones: app-next

Simulators with Apple's own Safari and Home Screen, made-up data. Not real iPhones: no Telegram app, no real network, no real speed.

## large-en: iPhone 17 Pro Max, iOS 26.5 (23F77), en

2026-12-25 11:11 UTC, [run](https://github.com/azuziz/deus-school/actions/runs/51772855618) of app-next f57fb2c, the app of app-next f57fb2c, Kaskade: writing between the cards and the test, open once the level's cards were gone through to the end

| Walk | Result | Seconds |
|---|---|---|
| HomeScreen test1_FromSafariToTheIconAndBackAgain | ✅ passed | 337 |
| HomeScreen test2_WhatTheIconAppCanDo | ✅ passed | 36 |
| Guide test1_ThreeStepsAndWhatIsBehindThem | ✅ passed | 72 |
| Guide test2_BackAgain | ✅ passed | 14 |
| Guide test3_StayInTheBrowser | ❌ failed | 41 |
| SafariWalk test1_LoginToHome | ✅ passed | 73 |
| SafariWalk test2_TheLinkForEverybody | ✅ passed | 22 |
| SafariWalk test3_OpenInSafariFromAnotherApp | ✅ passed | 31 |

- ❌ Guide.swift:64 failed - «Paste the code» says nothing
- first screen in Safari: ip_h
- no answer from https://deus-school.com:8444/look?dark: 0 too slow
- no answer from https://deus-school.com:8444/look?dark: 500 
- Safari's own name for it: «Share»
- «Add to Home Screen» is behind the round button «View More»
- Safari's own name for it: «Add to Home Screen»
- icon on the Home Screen: «DEUS Lernen»
- after «log in with Telegram»: icon app 4, Safari 3 (4 = in front)
- home-12-no-telegram: OK | Safari cannot open the page because the address is invalid. [OK]
- iOS asks before pasting: «Paste»
- the code was pasted
- Home Screen app closed and opened again: still logged in
- Home Screen app: inTelegram = false
- Home Screen app: nativeApp = false
- Home Screen app: iphone = true
- Home Screen app: ipad = false
- Home Screen app: standalone = true
- Home Screen app: inApp = true
- Home Screen app: browser = Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.5 Mobile/15E148 Safari/604.1
- Home Screen app: safariVersion = 26
- Home Screen app: covered = false
- Home Screen app: cloud = null
- Home Screen app: language = en-US
- Home Screen app: languages = en-US
- Home Screen app: display-mode standalone = true
- Home Screen app: screen = 440 x 956, window 440 x 894
- Home Screen app: insets = top 0, bottom 0
- Home Screen app: text size = auto
- Home Screen app: service worker = true
- Home Screen app: microphone = true
- Home Screen app: capacitor = no
- Home Screen app: address = https://deus-school.com/app/
- home-32-question: Cancel | OK | Finish the test now? [Cancel, OK]
- home-33-microphone: “‎deus-school.com” Would Like to Access the Microphone [Cancel, Allow]
- Home Screen app answers: worker: a service worker answered
- Home Screen app answers: ask: yes
- Home Screen app answers: mic: 1 track, Mock audio device 1
- Home Screen app answers: save: false
- on the Home Screen, Safari is 3 (2, 3 = behind)
- app/get/ on an iPhone shows: ip_h
- x-safari-https opens Safari with: ip_h
- ❌ called dark, but light (brightness of 255): home-01-safari-dark (237)
- really dark (brightness of 255): guide-03-steps-dark (27), home-20-dark (36), home-22-dark-again (36), safari-02-login-dark (35), safari-07-home-dark (36)

![large-en](large-en/overview.jpg)

[guide-01-first-visit](large-en/guide-01-first-visit.jpg) · [guide-02-steps](large-en/guide-02-steps.jpg) · [guide-03-steps-dark](large-en/guide-03-steps-dark.jpg) · [guide-04-which](large-en/guide-04-which.jpg) · [guide-05-over-to-safari](large-en/guide-05-over-to-safari.jpg) · [guide-06-back-again](large-en/guide-06-back-again.jpg) · [guide-07-stay](large-en/guide-07-stay.jpg) · [guide-08-telegram-page](large-en/guide-08-telegram-page.jpg) · [guide-09-paste](large-en/guide-09-paste.jpg) · [home-01-safari-dark](large-en/home-01-safari-dark.jpg) · [home-01-safari](large-en/home-01-safari.jpg) · [home-02-more](large-en/home-02-more.jpg) · [home-03-share](large-en/home-03-share.jpg) · [home-04-share-more](large-en/home-04-share-more.jpg) · [home-05-entry](large-en/home-05-entry.jpg) · [home-06-dialog](large-en/home-06-dialog.jpg) · [home-07-added](large-en/home-07-added.jpg) · [home-08-back-in-safari](large-en/home-08-back-in-safari.jpg) · [home-09-icon](large-en/home-09-icon.jpg) · [home-10-opening](large-en/home-10-opening.jpg) · [home-11-login](large-en/home-11-login.jpg) · [home-12-no-telegram](large-en/home-12-no-telegram.jpg) · [home-12-to-telegram](large-en/home-12-to-telegram.jpg) · [home-14-code](large-en/home-14-code.jpg) · [home-15-paste](large-en/home-15-paste.jpg) · [home-17-home](large-en/home-17-home.jpg) · [home-18-opening](large-en/home-18-opening.jpg) · [home-19-again](large-en/home-19-again.jpg) · [home-20-dark](large-en/home-20-dark.jpg) · [home-21-opening](large-en/home-21-opening.jpg) · [home-22-dark-again](large-en/home-22-dark-again.jpg) · [home-23-opening](large-en/home-23-opening.jpg) · [home-24-large-text](large-en/home-24-large-text.jpg) · [home-30-opening](large-en/home-30-opening.jpg) · [home-31-functions](large-en/home-31-functions.jpg) · [home-32-question](large-en/home-32-question.jpg) · [home-33-microphone](large-en/home-33-microphone.jpg) · [home-34-save-picture](large-en/home-34-save-picture.jpg) · [home-35-answers](large-en/home-35-answers.jpg) · [lost-ip_paste_none](large-en/lost-ip_paste_none.jpg) · [safari-00-first-screen](large-en/safari-00-first-screen.jpg) · [safari-01-login](large-en/safari-01-login.jpg) · [safari-02-login-dark](large-en/safari-02-login-dark.jpg) · [safari-03-to-telegram](large-en/safari-03-to-telegram.jpg) · [safari-04-code](large-en/safari-04-code.jpg) · [safari-05-wrong-code](large-en/safari-05-wrong-code.jpg) · [safari-06-home](large-en/safari-06-home.jpg) · [safari-07-home-dark](large-en/safari-07-home-dark.jpg) · [safari-10-get](large-en/safari-10-get.jpg) · [safari-11-get-later](large-en/safari-11-get-later.jpg) · [safari-20-from-another-app](large-en/safari-20-from-another-app.jpg) · [safaris-tip](large-en/safaris-tip.jpg)
## old-ru: iPhone 11, iOS 18.5 (22F77), ru

2026-12-25 10:59 UTC, [run](https://github.com/azuziz/deus-school/actions/runs/51772855618) of app-next f57fb2c, the app of app-next f57fb2c, Kaskade: writing between the cards and the test, open once the level's cards were gone through to the end

| Walk | Result | Seconds |
|---|---|---|
| HomeScreen test1_FromSafariToTheIconAndBackAgain | ✅ passed | 237 |
| HomeScreen test2_WhatTheIconAppCanDo | ✅ passed | 33 |
| Guide test1_ThreeStepsAndWhatIsBehindThem | ✅ passed | 37 |
| Guide test2_BackAgain | ✅ passed | 12 |
| Guide test3_StayInTheBrowser | ❌ failed | 39 |
| SafariWalk test1_LoginToHome | ✅ passed | 60 |
| SafariWalk test2_TheLinkForEverybody | ✅ passed | 17 |
| SafariWalk test3_OpenInSafariFromAnotherApp | ✅ passed | 10 |

- ❌ Guide.swift:64 failed - «Paste the code» says nothing
- asked at Safari's first start: Выбор поисковой системы
- first screen in Safari: ip_h
- no answer from https://deus-school.com:8444/look?dark: 0 too slow
- Safari's own name for it: «Поделиться»
- Safari's own name for it: «На экран «Домой»»
- icon on the Home Screen: «DEUS Lernen»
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
- on the Home Screen, Safari is 3 (2, 3 = behind)
- safari-03-no-telegram: ОК | Safari не удается открыть страницу, так как адрес недействителен. [ОК]
- app/get/ on an iPhone shows: ip_h
- x-safari-https opens Safari with: ip_h
- ❌ called dark, but light (brightness of 255): guide-03-steps-dark (236)
- really dark (brightness of 255): home-01-safari-dark (31), home-20-dark (37), home-22-dark-again (37), safari-02-login-dark (41), safari-07-home-dark (40)

![old-ru](old-ru/overview.jpg)

[guide-01-first-visit](old-ru/guide-01-first-visit.jpg) · [guide-02-steps](old-ru/guide-02-steps.jpg) · [guide-03-steps-dark](old-ru/guide-03-steps-dark.jpg) · [guide-04-which](old-ru/guide-04-which.jpg) · [guide-05-over-to-safari](old-ru/guide-05-over-to-safari.jpg) · [guide-06-back-again](old-ru/guide-06-back-again.jpg) · [guide-07-stay](old-ru/guide-07-stay.jpg) · [guide-08-telegram-page](old-ru/guide-08-telegram-page.jpg) · [guide-09-paste](old-ru/guide-09-paste.jpg) · [home-01-safari-dark](old-ru/home-01-safari-dark.jpg) · [home-01-safari](old-ru/home-01-safari.jpg) · [home-03-share](old-ru/home-03-share.jpg) · [home-04-share-down](old-ru/home-04-share-down.jpg) · [home-05-entry](old-ru/home-05-entry.jpg) · [home-06-dialog](old-ru/home-06-dialog.jpg) · [home-07-added](old-ru/home-07-added.jpg) · [home-08-back-in-safari](old-ru/home-08-back-in-safari.jpg) · [home-09-icon](old-ru/home-09-icon.jpg) · [home-10-opening](old-ru/home-10-opening.jpg) · [home-11-login](old-ru/home-11-login.jpg) · [home-12-no-telegram](old-ru/home-12-no-telegram.jpg) · [home-12-to-telegram](old-ru/home-12-to-telegram.jpg) · [home-14-code](old-ru/home-14-code.jpg) · [home-15-paste](old-ru/home-15-paste.jpg) · [home-17-home](old-ru/home-17-home.jpg) · [home-18-opening](old-ru/home-18-opening.jpg) · [home-19-again](old-ru/home-19-again.jpg) · [home-20-dark](old-ru/home-20-dark.jpg) · [home-21-opening](old-ru/home-21-opening.jpg) · [home-22-dark-again](old-ru/home-22-dark-again.jpg) · [home-23-opening](old-ru/home-23-opening.jpg) · [home-24-large-text](old-ru/home-24-large-text.jpg) · [home-30-opening](old-ru/home-30-opening.jpg) · [home-31-functions](old-ru/home-31-functions.jpg) · [home-32-question](old-ru/home-32-question.jpg) · [home-33-microphone](old-ru/home-33-microphone.jpg) · [home-34-save-picture](old-ru/home-34-save-picture.jpg) · [home-35-answers](old-ru/home-35-answers.jpg) · [lost-ip_paste_none](old-ru/lost-ip_paste_none.jpg) · [safari-00-first-screen](old-ru/safari-00-first-screen.jpg) · [safari-01-login](old-ru/safari-01-login.jpg) · [safari-02-login-dark](old-ru/safari-02-login-dark.jpg) · [safari-03-no-telegram](old-ru/safari-03-no-telegram.jpg) · [safari-03-to-telegram](old-ru/safari-03-to-telegram.jpg) · [safari-04-code](old-ru/safari-04-code.jpg) · [safari-05-wrong-code](old-ru/safari-05-wrong-code.jpg) · [safari-06-home](old-ru/safari-06-home.jpg) · [safari-07-home-dark](old-ru/safari-07-home-dark.jpg) · [safari-10-get](old-ru/safari-10-get.jpg) · [safari-11-get-later](old-ru/safari-11-get-later.jpg) · [safari-20-from-another-app](old-ru/safari-20-from-another-app.jpg) · [safaris-question](old-ru/safaris-question.jpg)
## small-ru: iPhone SE (3rd generation), iOS 26.2 (23C54), ru

2026-12-23 20:28 UTC, [run](https://github.com/azuziz/deus-school/actions/runs/51418794370) of app-next 6ce477b, the app of app-next 6ce477b, Teacher statistics: «Sophie (AI suhbat)» in Uzbek

| Walk | Result | Seconds |
|---|---|---|
| HomeScreen test1_FromSafariToTheIconAndBackAgain | ✅ passed | 292 |
| HomeScreen test2_WhatTheIconAppCanDo | ✅ passed | 40 |
| Guide test1_ThreeStepsAndWhatIsBehindThem | ✅ passed | 36 |
| Guide test2_BackAgain | ✅ passed | 13 |
| Guide test3_StayInTheBrowser | ❌ failed | 39 |
| SafariWalk test1_LoginToHome | ✅ passed | 71 |
| SafariWalk test2_TheLinkForEverybody | ✅ passed | 16 |
| SafariWalk test3_OpenInSafariFromAnotherApp | ✅ passed | 11 |

- ❌ Guide.swift:64 failed - «Paste the code» says nothing
- asked at Safari's first start: Выбор поисковой системы
- first screen in Safari: ip_h
- no answer from https://deus-school.com:8444/look?dark: 0 too slow
- Safari's own name for it: «Поделиться»
- «Add to Home Screen» is behind the round button «Еще»
- Safari's own name for it: «Добавить на экран «Домой»»
- icon on the Home Screen: «DEUS Lernen»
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
- app/get/ on an iPhone shows: ip_h
- x-safari-https opens Safari with: ip_h
- really dark (brightness of 255): guide-03-steps-dark (31), home-01-safari-dark (31), home-20-dark (38), home-22-dark-again (38), safari-02-login-dark (44), safari-07-home-dark (38)

![small-ru](small-ru/overview.jpg)

[guide-01-first-visit](small-ru/guide-01-first-visit.jpg) · [guide-02-steps](small-ru/guide-02-steps.jpg) · [guide-03-steps-dark](small-ru/guide-03-steps-dark.jpg) · [guide-04-which](small-ru/guide-04-which.jpg) · [guide-05-over-to-safari](small-ru/guide-05-over-to-safari.jpg) · [guide-06-back-again](small-ru/guide-06-back-again.jpg) · [guide-07-stay](small-ru/guide-07-stay.jpg) · [guide-08-telegram-page](small-ru/guide-08-telegram-page.jpg) · [guide-09-paste](small-ru/guide-09-paste.jpg) · [home-01-safari-dark](small-ru/home-01-safari-dark.jpg) · [home-01-safari](small-ru/home-01-safari.jpg) · [home-02-more](small-ru/home-02-more.jpg) · [home-03-share](small-ru/home-03-share.jpg) · [home-04-share-more](small-ru/home-04-share-more.jpg) · [home-05-entry](small-ru/home-05-entry.jpg) · [home-06-dialog](small-ru/home-06-dialog.jpg) · [home-07-added](small-ru/home-07-added.jpg) · [home-08-back-in-safari](small-ru/home-08-back-in-safari.jpg) · [home-09-icon](small-ru/home-09-icon.jpg) · [home-10-opening](small-ru/home-10-opening.jpg) · [home-11-login](small-ru/home-11-login.jpg) · [home-12-no-telegram](small-ru/home-12-no-telegram.jpg) · [home-12-to-telegram](small-ru/home-12-to-telegram.jpg) · [home-14-code](small-ru/home-14-code.jpg) · [home-15-paste](small-ru/home-15-paste.jpg) · [home-17-home](small-ru/home-17-home.jpg) · [home-18-opening](small-ru/home-18-opening.jpg) · [home-19-again](small-ru/home-19-again.jpg) · [home-20-dark](small-ru/home-20-dark.jpg) · [home-21-opening](small-ru/home-21-opening.jpg) · [home-22-dark-again](small-ru/home-22-dark-again.jpg) · [home-23-opening](small-ru/home-23-opening.jpg) · [home-24-large-text](small-ru/home-24-large-text.jpg) · [home-30-opening](small-ru/home-30-opening.jpg) · [home-31-functions](small-ru/home-31-functions.jpg) · [home-32-question](small-ru/home-32-question.jpg) · [home-33-microphone](small-ru/home-33-microphone.jpg) · [home-34-save-picture](small-ru/home-34-save-picture.jpg) · [home-35-answers](small-ru/home-35-answers.jpg) · [lost-ip_paste_none](small-ru/lost-ip_paste_none.jpg) · [safari-00-first-screen](small-ru/safari-00-first-screen.jpg) · [safari-01-login](small-ru/safari-01-login.jpg) · [safari-02-login-dark](small-ru/safari-02-login-dark.jpg) · [safari-03-to-telegram](small-ru/safari-03-to-telegram.jpg) · [safari-04-code](small-ru/safari-04-code.jpg) · [safari-05-wrong-code](small-ru/safari-05-wrong-code.jpg) · [safari-06-home](small-ru/safari-06-home.jpg) · [safari-07-home-dark](small-ru/safari-07-home-dark.jpg) · [safari-10-get](small-ru/safari-10-get.jpg) · [safari-11-get-later](small-ru/safari-11-get-later.jpg) · [safari-20-from-another-app](small-ru/safari-20-from-another-app.jpg) · [safaris-question](small-ru/safaris-question.jpg) · [safaris-tip](small-ru/safaris-tip.jpg)
