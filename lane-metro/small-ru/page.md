## small-ru: iPhone SE (3rd generation), iOS 26.2 (23C54), ru

2026-12-25 20:13 UTC, [run](https://github.com/azuziz/deus-school/actions/runs/51839186920) of lane/metro bfa4b42, the app of lane/metro bfa4b42, Without internet: a phone that hands out its own copy slowly shows the app late, not the browser's error page [skip ci]

| Walk | Result | Seconds |
|---|---|---|
| HomeScreen test1_FromSafariToTheIconAndBackAgain | ✅ passed | 331 |
| Paste test1_TwoSecondsLater | ✅ passed | 151 |
| Paste test2_FortyFiveSecondsLater | ✅ passed | 160 |
| Paste test3_NextToTheBubble | ✅ passed | 39 |
| Paste test4_PutAwayWhileIOSAsks | ✅ passed | 64 |
| Paste test5_TheCode | ❌ failed | 69 |

- ❌ Paste.swift:150 failed - the pasted code didn't lead home
- asked at Safari's first start: Выбор поисковой системы
- first screen in Safari: ip_h
- no answer from https://deus-school.com:8444/look?dark: 0 too slow
- no answer from https://deus-school.com:8444/look?dark: 500 
- Safari's own name for it: «Поделиться»
- «Add to Home Screen» is behind the round button «Еще»
- Safari's own name for it: «Добавить на экран «Домой»»
- the dialog is filled in after 7 s, name: «DEUS Lernen»
- our icon is in the dialog after 20 s
- icon on the Home Screen: «DEUS Lernen»
- the icon on the Home Screen is our own: true
- after «log in with Telegram»: icon app 4, Safari 2 (4 = in front)
- home-12-no-telegram: ОК | Safari не удается открыть страницу, так как адрес недействителен. [ОК]
- home-15-paste: iOS asked after 1.1 s, the finger on «Paste» came 1.5 s later
- the code was pasted
- home-15-paste, the page: 33.10 clipboard asked, a tap: true
- home-15-paste, the page: 41.01 clipboard: 6 characters
- home-15-paste, the page: 41.09 log-in says: Проверяем…
- home-15-paste, the page: 41.11 stood still for 7.6 s
- home-15-paste, the page: 44.16 log-in says: Готово!
- home-15-paste, the page: 44.83 log-in says: none
- Home Screen app closed and opened again: still logged in
- nothing in front after a tap on the icon, says the test tool: ["com.apple.webapp 1", "com.apple.SafariViewService 3", "com.apple.mobilesafari 3"]
- paste-1: home after 5192 ms, 1170 ms of them in the page
- paste-1-no-telegram: ОК | Safari не удается открыть страницу, так как адрес недействителен. [ОК]
- paste-1: «Вставить код» is at (108.0, 178.0, 158.0, 44.0)
- paste-1-1: iOS didn't ask within 8 s. The clipboard answered only when a finger came on the page: 42.67 clipboard refused: NotAllowedError: The request is not allowed by the user agent or the platform in the current context, possibly because the user denied permission.. The page: 42.83 stood still for 26.4 s. The app says: Вставить не вышло. Просто набери шесть цифр.. The page lives
- paste-1-2: iOS asked after 0.7 s, the finger on «Paste» came 2.0 s later. The clipboard answered 8.3 s after the first tap: 52.49 clipboard: 5 characters. The page: 52.52 stood still for 7.7 s. The app says: Код ещё не скопирован. Скопируй его в Telegram или набери здесь.. The page lives
- paste-1-3: iOS asked after 0.7 s, the finger on «Paste» came 2.0 s later. The clipboard answered 8.2 s after the first tap: 63.09 clipboard: 5 characters. The page: 63.10 stood still for 7.6 s. The app says: Код ещё не скопирован. Скопируй его в Telegram или набери здесь.. The page lives
- paste-1-4: iOS asked after 0.7 s, the finger on «Paste» came 2.0 s later. The clipboard answered 8.2 s after the first tap: 73.56 clipboard: 5 characters. The page: 73.58 stood still for 7.5 s. The app says: Код ещё не скопирован. Скопируй его в Telegram или набери здесь.. The page lives
- paste-1-5: iOS asked after 0.7 s, the finger on «Paste» came 2.0 s later. The clipboard answered 8.7 s after the first tap: 84.23 clipboard: 5 characters. The page: 84.27 stood still for 7.7 s. The app says: Код ещё не скопирован. Скопируй его в Telegram или набери здесь.. The page lives
- paste-1-6: iOS asked after 0.7 s, the finger on «Paste» came 2.0 s later. The clipboard answered 8.0 s after the first tap: 94.58 clipboard: 5 characters. The page: 94.58 stood still for 7.3 s. The app says: Код ещё не скопирован. Скопируй его в Telegram или набери здесь.. The page lives
- paste-1-7: iOS asked after 0.6 s, the finger on «Paste» came 2.0 s later. The clipboard answered 8.0 s after the first tap: 104.89 clipboard: 5 characters. The page: 104.90 stood still for 7.3 s. The app says: Код ещё не скопирован. Скопируй его в Telegram или набери здесь.. The page lives
- paste-1-8: iOS asked after 0.7 s, the finger on «Paste» came 2.0 s later. The clipboard answered 8.9 s after the first tap: 115.73 clipboard: 5 characters. The page: 115.76 stood still for 7.8 s. The app says: Код ещё не скопирован. Скопируй его в Telegram или набери здесь.. The page lives2026-12-25 20:07:10.363361+0000 Shots-Runner[25665:83118] [connection] nw_socket_set_connection_idle [C13.1.1:3] setsockopt SO_CONNECTION_IDLE failed [42: Protocol not available]
- paste-1-9: iOS asked after 0.8 s, the finger on «Paste» came 2.0 s later. The clipboard answered 8.4 s after the first tap: 126.79 clipboard: 5 characters. The page: 126.80 stood still for 7.5 s. The app says: Код ещё не скопирован. Скопируй его в Telegram или набери здесь.. The page lives
- paste-1-10: iOS asked after 0.7 s, the finger on «Paste» came 2.0 s later. The clipboard answered 8.3 s after the first tap: 137.50 clipboard: 5 characters. The page: 137.51 stood still for 7.7 s. The app says: Код ещё не скопирован. Скопируй его в Telegram или набери здесь.. The page lives
- paste-1: 0 of 10 dead
- paste-2: the code after 5601 ms, 630 ms of them in the page
- paste-2: «Вставить код» is at (108.0, 178.0, 158.0, 44.0)
- paste-2-1: iOS didn't ask within 8 s. The clipboard answered only when a finger came on the page: 36.43 clipboard refused: NotAllowedError: The request is not allowed by the user agent or the platform in the current context, possibly because the user denied permission.. The page: 36.50 stood still for 26.1 s. The app says: Вставить не вышло. Просто набери шесть цифр.. The page lives
- paste-2-2: iOS asked after 0.7 s, the finger on «Paste» came 45.0 s later. The clipboard answered 51.5 s after the first tap: 89.77 clipboard: 5 characters. The page: 89.80 stood still for 50.8 s. The app says: Код ещё не скопирован. Скопируй его в Telegram или набери здесь.. The page lives
- paste-2-3: iOS asked after 0.7 s, the finger on «Paste» came 45.0 s later. The clipboard answered 51.2 s after the first tap: 143.55 clipboard: 5 characters. The page: 143.56 stood still for 50.8 s. The app says: Код ещё не скопирован. Скопируй его в Telegram или набери здесь.. The page lives
- paste-2: 0 of 3 dead
- paste-3: the code after 3844 ms, 360 ms of them in the page
- paste-3: «Вставить код» is at (108.0, 178.0, 158.0, 44.0)
- paste-3-1: iOS didn't ask. The clipboard answered 8.1 s after the first tap: 16.41 clipboard refused: NotAllowedError: The request is not allowed by the user agent or the platform in the current context, possibly because the user denied permission.. The page: 16.42 stood still for 7.2 s. The app says: Вставить не вышло. Просто набери шесть цифр.. The page lives
- paste-3-2: iOS asked. The clipboard answered 7.9 s after the first tap: 26.36 clipboard refused: NotAllowedError: The request is not allowed by the user agent or the platform in the current context, possibly because the user denied permission.. The page: 26.36 stood still for 7.4 s. The app says: Вставить не вышло. Просто набери шесть цифр.. The page lives
- paste-4: the code after 3388 ms, 390 ms of them in the page
- paste-4: «Вставить код» is at (108.0, 178.0, 158.0, 44.0)
- paste-4-1: iOS didn't ask. The clipboard answered 3.6 s after the first tap: 13.02 clipboard refused: NotAllowedError: The request is not allowed by the user agent or the platform in the current context, possibly because the user denied permission.. The page: 13.03 stood still for 2.4 s. The app says: Вставить не вышло. Просто набери шесть цифр.. The page lives
- paste-4-2: iOS asked. The clipboard answered 3.1 s after the first tap: 25.75 clipboard refused: NotAllowedError: The request is not allowed by the user agent or the platform in the current context, possibly because the user denied permission.. The page: 25.76 stood still for 2.7 s. The app says: Вставить не вышло. Просто набери шесть цифр.. The page lives
- paste-4-typed: the code was typed, home is there
- paste-5: home after 5032 ms, 990 ms of them in the page
- paste-5-no-telegram: ОК | Safari не удается открыть страницу, так как адрес недействителен. [ОК]
- paste-5: «Вставить код» is at (108.0, 178.0, 158.0, 44.0)
- paste-5: iOS didn't ask within 8 s. NOT IN
- paste-5-again: the code after 4261 ms, 500 ms of them in the page
- paste-5-again: the code was typed, home is there
- ❌ called dark, but light (brightness of 255): home-01-safari-dark (235)
- really dark (brightness of 255): home-20-dark (38), home-22-dark-again (38)

![small-ru](small-ru/overview.jpg)

[home-01-safari-dark](small-ru/home-01-safari-dark.jpg) · [home-01-safari](small-ru/home-01-safari.jpg) · [home-02-more](small-ru/home-02-more.jpg) · [home-03-share](small-ru/home-03-share.jpg) · [home-04-share-more](small-ru/home-04-share-more.jpg) · [home-05-entry](small-ru/home-05-entry.jpg) · [home-06-dialog-full](small-ru/home-06-dialog-full.jpg) · [home-06-dialog-icon](small-ru/home-06-dialog-icon.jpg) · [home-06-dialog](small-ru/home-06-dialog.jpg) · [home-07-added](small-ru/home-07-added.jpg) · [home-08-back-in-safari](small-ru/home-08-back-in-safari.jpg) · [home-09-icon](small-ru/home-09-icon.jpg) · [home-10-opening](small-ru/home-10-opening.jpg) · [home-11-login](small-ru/home-11-login.jpg) · [home-12-no-telegram](small-ru/home-12-no-telegram.jpg) · [home-12-to-telegram](small-ru/home-12-to-telegram.jpg) · [home-14-code](small-ru/home-14-code.jpg) · [home-15-paste-asks](small-ru/home-15-paste-asks.jpg) · [home-15-paste-tapped](small-ru/home-15-paste-tapped.jpg) · [home-17-home](small-ru/home-17-home.jpg) · [home-18-opening](small-ru/home-18-opening.jpg) · [home-19-again](small-ru/home-19-again.jpg) · [home-20-dark](small-ru/home-20-dark.jpg) · [home-21-opening](small-ru/home-21-opening.jpg) · [home-22-dark-again](small-ru/home-22-dark-again.jpg) · [home-23-opening](small-ru/home-23-opening.jpg) · [home-24-large-text](small-ru/home-24-large-text.jpg) · [home-25-icon-later](small-ru/home-25-icon-later.jpg) · [lost-webapp-1](small-ru/lost-webapp-1.jpg) · [paste-1-1-after](small-ru/paste-1-1-after.jpg) · [paste-1-1-asks](small-ru/paste-1-1-asks.jpg) · [paste-1-10-after](small-ru/paste-1-10-after.jpg) · [paste-1-10-asks](small-ru/paste-1-10-asks.jpg) · [paste-1-10-tapped](small-ru/paste-1-10-tapped.jpg) · [paste-1-no-telegram](small-ru/paste-1-no-telegram.jpg) · [paste-2-1-after](small-ru/paste-2-1-after.jpg) · [paste-2-1-asks](small-ru/paste-2-1-asks.jpg) · [paste-2-2-after](small-ru/paste-2-2-after.jpg) · [paste-2-2-asks](small-ru/paste-2-2-asks.jpg) · [paste-2-2-tapped](small-ru/paste-2-2-tapped.jpg) · [paste-2-3-after](small-ru/paste-2-3-after.jpg) · [paste-2-3-asks](small-ru/paste-2-3-asks.jpg) · [paste-2-3-tapped](small-ru/paste-2-3-tapped.jpg) · [paste-3-1-after](small-ru/paste-3-1-after.jpg) · [paste-3-1-asks](small-ru/paste-3-1-asks.jpg) · [paste-3-2-after](small-ru/paste-3-2-after.jpg) · [paste-3-2-asks](small-ru/paste-3-2-asks.jpg) · [paste-4-1-after](small-ru/paste-4-1-after.jpg) · [paste-4-1-asks](small-ru/paste-4-1-asks.jpg) · [paste-4-1-back](small-ru/paste-4-1-back.jpg) · [paste-4-2-after](small-ru/paste-4-2-after.jpg) · [paste-4-2-asks](small-ru/paste-4-2-asks.jpg) · [paste-4-2-back](small-ru/paste-4-2-back.jpg) · [paste-4-typed-keyboard](small-ru/paste-4-typed-keyboard.jpg) · [paste-5-again-keyboard](small-ru/paste-5-again-keyboard.jpg) · [paste-5-asks](small-ru/paste-5-asks.jpg) · [paste-5-no-telegram](small-ru/paste-5-no-telegram.jpg) · [paste-5-not-in](small-ru/paste-5-not-in.jpg) · [safaris-question](small-ru/safaris-question.jpg) · [safaris-tip](small-ru/safaris-tip.jpg)
