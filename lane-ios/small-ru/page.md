## small-ru: iPhone SE (3rd generation), iOS 26.2 (23C54), ru

2026-12-24 00:11 UTC, [run](https://github.com/azuziz/deus-school/actions/runs/51466169631) of lane/ios ea0889d, the app of lane/ios ea0889d, README of the iPhone simulator: the icon's check and who fetches what

| Walk | Result | Seconds |
|---|---|---|
| HomeScreen test1_FromSafariToTheIconAndBackAgain | ❌ failed | 311 |
| HomeScreen test2_WhatTheIconAppCanDo | ✅ passed | 38 |
| HomeScreen test3_LaunchPictures | ✅ passed | 63 |
| Paste test1_CodeIsThere | ✅ passed | 172 |
| Paste test2_CodeIsNotThereYet | ❌ failed | 222 |
| Paste test3_AfterAnotherTap | ❌ failed | 13 |
| Paste test4_BackFromAnotherApp | ✅ passed | 82 |
| Paste test5_WithTheKeyboard | ✅ passed | 138 |
| Paste test6_TheCode | ✅ passed | 72 |

- ❌ HomeScreen.swift:40 failed - no program known to us is in front after a tap on the icon
- ❌ Paste.swift:38 failed - «Paste the code» says nothing (paste-2)
- ❌ Paste.swift:38 failed - «Paste the code» says nothing (paste-2b)
- ❌ Look.swift:98 Failed to get matching snapshot: No matches found for first query match sequence: `Descendants matching type Any` -> `Elements matching predicate 'label CONTAINS "Sophie пришлёт тебе код из 6 цифр. Он действует 5"'`, given input App element pid: 27799
- asked at Safari's first start: Выбор поисковой системы
- first screen in Safari: ip_h
- Safari's own name for it: «Поделиться»
- «Add to Home Screen» is behind the round button «Еще»
- Safari's own name for it: «Добавить на экран «Домой»»
- the dialog is filled in after 8 s, name: «DEUS Lernen»
- icon on the Home Screen: «DEUS Lernen»
- red dots in the icon: 102 of 3600
- the icon on the Home Screen is our own: true
- after «log in with Telegram»: icon app 4, Safari 3 (4 = in front)
- home-12-no-telegram: ОК | Safari не удается открыть страницу, так как адрес недействителен. [ОК]
- iOS asks before pasting: «Вставить»
- the code was pasted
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
- paste paste-1: iOS asks: true, then: ip_paste_none
- paste paste-1b: iOS asks: true, then: ip_paste_none
- paste paste-2: iOS asks: true, then: nothing
- paste paste-2b: iOS asks: true, then: nothing
- paste paste-4: iOS asks: true, then: ip_paste_none
- keyboard: true
- the finger goes to 187, 201; the phone says the button is at (108.0, 178.0, 158.0, 44.0)
- paste paste-5-keyboard: iOS asks: true, then: ip_paste_none
- paste paste-6: iOS asks: true, then: login_done
- really dark (brightness of 255): home-01-safari-dark (31)

![small-ru](small-ru/overview.jpg)

[home-01-safari-dark](small-ru/home-01-safari-dark.jpg) · [home-01-safari](small-ru/home-01-safari.jpg) · [home-02-more](small-ru/home-02-more.jpg) · [home-03-share](small-ru/home-03-share.jpg) · [home-04-share-more](small-ru/home-04-share-more.jpg) · [home-05-entry](small-ru/home-05-entry.jpg) · [home-06-dialog-full](small-ru/home-06-dialog-full.jpg) · [home-06-dialog](small-ru/home-06-dialog.jpg) · [home-07-added](small-ru/home-07-added.jpg) · [home-08-back-in-safari](small-ru/home-08-back-in-safari.jpg) · [home-09-icon](small-ru/home-09-icon.jpg) · [home-10-opening](small-ru/home-10-opening.jpg) · [home-11-login](small-ru/home-11-login.jpg) · [home-12-no-telegram](small-ru/home-12-no-telegram.jpg) · [home-12-to-telegram](small-ru/home-12-to-telegram.jpg) · [home-14-code](small-ru/home-14-code.jpg) · [home-15-paste](small-ru/home-15-paste.jpg) · [home-17-home](small-ru/home-17-home.jpg) · [home-18-opening](small-ru/home-18-opening.jpg) · [home-30-opening](small-ru/home-30-opening.jpg) · [home-31-functions](small-ru/home-31-functions.jpg) · [home-32-question](small-ru/home-32-question.jpg) · [home-33-microphone](small-ru/home-33-microphone.jpg) · [home-34-save-picture](small-ru/home-34-save-picture.jpg) · [home-35-answers](small-ru/home-35-answers.jpg) · [lost-webapp](small-ru/lost-webapp.jpg) · [paste-1-after](small-ru/paste-1-after.jpg) · [paste-1-before](small-ru/paste-1-before.jpg) · [paste-1-tapped](small-ru/paste-1-tapped.jpg) · [paste-1b-after](small-ru/paste-1b-after.jpg) · [paste-1b-before](small-ru/paste-1b-before.jpg) · [paste-1b-tapped](small-ru/paste-1b-tapped.jpg) · [paste-2-after](small-ru/paste-2-after.jpg) · [paste-2-before](small-ru/paste-2-before.jpg) · [paste-2-tapped](small-ru/paste-2-tapped.jpg) · [paste-2b-after](small-ru/paste-2b-after.jpg) · [paste-2b-before](small-ru/paste-2b-before.jpg) · [paste-2b-tapped](small-ru/paste-2b-tapped.jpg) · [paste-4-after](small-ru/paste-4-after.jpg) · [paste-4-before](small-ru/paste-4-before.jpg) · [paste-4-tapped](small-ru/paste-4-tapped.jpg) · [paste-5-keyboard-after](small-ru/paste-5-keyboard-after.jpg) · [paste-5-keyboard-before](small-ru/paste-5-keyboard-before.jpg) · [paste-5-keyboard-tapped](small-ru/paste-5-keyboard-tapped.jpg) · [paste-6-after](small-ru/paste-6-after.jpg) · [paste-6-before](small-ru/paste-6-before.jpg) · [paste-6-tapped](small-ru/paste-6-tapped.jpg) · [safaris-question](small-ru/safaris-question.jpg) · [safaris-tip](small-ru/safaris-tip.jpg) · [start-1-day-02](small-ru/start-1-day-02.jpg) · [start-2-night-02](small-ru/start-2-night-02.jpg) · [start-3-night-again-01](small-ru/start-3-night-again-01.jpg) · [start-3-night-again-02](small-ru/start-3-night-again-02.jpg) · [start-3-night-again-03](small-ru/start-3-night-again-03.jpg) · [start-3-night-again-04](small-ru/start-3-night-again-04.jpg) · [start-4-day-again-02](small-ru/start-4-day-again-02.jpg)
