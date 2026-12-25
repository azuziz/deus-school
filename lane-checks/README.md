# DEUS Lernen on iPhones: lane/checks

Simulators with Apple's own Safari and Home Screen, made-up data. Not real iPhones: no Telegram app, no real network, no real speed.

## large-en: iPhone 17 Pro Max, iOS 26.5 (23F77), en

2026-12-24 06:05 UTC, [run](https://github.com/azuziz/deus-school/actions/runs/51517259337) of lane/checks 873a344, the app of lane/checks 873a344, The iPhone walks also run for the complete version (lane/checks, lane/next)

| Walk | Result | Seconds |
|---|---|---|
| HomeScreen test1_FromSafariToTheIconAndBackAgain | ❌ failed | 398 |
| HomeScreen test2_WhatTheIconAppCanDo | ✅ passed | 46 |
| HomeScreen test3_LaunchPictures | ✅ passed | 90 |
| Guide test1_ThreeStepsAndWhatIsBehindThem | ✅ passed | 69 |
| Guide test2_BackAgain | ✅ passed | 15 |
| Guide test3_StayInTheBrowser | ✅ passed | 107 |
| Paste test1_CodeIsThere | ❌ failed | 225 |

- ❌ Look.swift:92 failed - «Progress» (tab_progress) did not appear
- ❌ Paste.swift:53 Failed to get matching snapshot: Failed to resolve remote element AX element pid: 29206, elementOrHash.elementID: 15957429608886616745.9999. (Underlying Error: XCTPerformOnMainRunLoop work timed out after 60.0s)
- first screen in Safari: ip_h
- no answer from https://deus-school.com:8444/look?dark: 0 too slow
- Safari's own name for it: «Share»
- «Add to Home Screen» is behind the round button «View More»
- Safari's own name for it: «Add to Home Screen»
- the dialog is filled in after 13 s, name: «DEUS Lernen»
- our icon never showed up in the dialog after 83 s
- icon on the Home Screen: «DEUS Lernen»
- the icon on the Home Screen is our own: true
- after «log in with Telegram»: icon app 4, Safari 3 (4 = in front)
- home-12-no-telegram: OK | Safari cannot open the page because the address is invalid. [OK]
- iOS asks before pasting: «Paste»
- the code was typed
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
- Home Screen app: screen = 440 x 956, window 440 x 956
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
- no answer from https://deus-school.com:8444/look?dark: 500 
- on the Home Screen, Safari is 3 (2, 3 = behind)
- Safari asks before pasting: «Paste»
- after «Paste the code»: ip_paste_none
- ❌ called dark, but light (brightness of 255): home-01-safari-dark (237)
- really dark (brightness of 255): guide-03-steps-dark (26)

![large-en](large-en/overview.jpg)

[guide-01-first-visit](large-en/guide-01-first-visit.jpg) · [guide-02-steps](large-en/guide-02-steps.jpg) · [guide-03-steps-dark](large-en/guide-03-steps-dark.jpg) · [guide-04-which](large-en/guide-04-which.jpg) · [guide-05-over-to-safari](large-en/guide-05-over-to-safari.jpg) · [guide-06-back-again](large-en/guide-06-back-again.jpg) · [guide-07-stay](large-en/guide-07-stay.jpg) · [guide-08-telegram-page](large-en/guide-08-telegram-page.jpg) · [guide-09-paste](large-en/guide-09-paste.jpg) · [guide-10-no-code](large-en/guide-10-no-code.jpg) · [guide-11-keyboard](large-en/guide-11-keyboard.jpg) · [home-01-safari-dark](large-en/home-01-safari-dark.jpg) · [home-01-safari](large-en/home-01-safari.jpg) · [home-02-more](large-en/home-02-more.jpg) · [home-03-share](large-en/home-03-share.jpg) · [home-04-share-more](large-en/home-04-share-more.jpg) · [home-05-entry](large-en/home-05-entry.jpg) · [home-06-dialog-full](large-en/home-06-dialog-full.jpg) · [home-06-dialog-icon](large-en/home-06-dialog-icon.jpg) · [home-06-dialog](large-en/home-06-dialog.jpg) · [home-07-added](large-en/home-07-added.jpg) · [home-08-back-in-safari](large-en/home-08-back-in-safari.jpg) · [home-09-icon](large-en/home-09-icon.jpg) · [home-10-opening](large-en/home-10-opening.jpg) · [home-11-login](large-en/home-11-login.jpg) · [home-12-no-telegram](large-en/home-12-no-telegram.jpg) · [home-12-to-telegram](large-en/home-12-to-telegram.jpg) · [home-14-code](large-en/home-14-code.jpg) · [home-15-paste](large-en/home-15-paste.jpg) · [home-16-keyboard](large-en/home-16-keyboard.jpg) · [home-30-opening](large-en/home-30-opening.jpg) · [home-31-functions](large-en/home-31-functions.jpg) · [home-32-question](large-en/home-32-question.jpg) · [home-33-microphone](large-en/home-33-microphone.jpg) · [home-34-save-picture](large-en/home-34-save-picture.jpg) · [home-35-answers](large-en/home-35-answers.jpg) · [lost-tab_progress](large-en/lost-tab_progress.jpg) · [paste-1-before](large-en/paste-1-before.jpg) · [paste-1-tapped](large-en/paste-1-tapped.jpg) · [paste-3-before](large-en/paste-3-before.jpg) · [paste-3-tapped](large-en/paste-3-tapped.jpg) · [safaris-tip](large-en/safaris-tip.jpg) · [start-1-day-01](large-en/start-1-day-01.jpg) · [start-1-day-05](large-en/start-1-day-05.jpg) · [start-1-day-08](large-en/start-1-day-08.jpg) · [start-1-day-18](large-en/start-1-day-18.jpg) · [start-1-day-21](large-en/start-1-day-21.jpg) · [start-2-night-01](large-en/start-2-night-01.jpg) · [start-2-night-04](large-en/start-2-night-04.jpg) · [start-2-night-07](large-en/start-2-night-07.jpg) · [start-3-night-again-01](large-en/start-3-night-again-01.jpg) · [start-3-night-again-05](large-en/start-3-night-again-05.jpg) · [start-3-night-again-09](large-en/start-3-night-again-09.jpg) · [start-3-night-again-10](large-en/start-3-night-again-10.jpg) · [start-4-day-again-01](large-en/start-4-day-again-01.jpg) · [start-4-day-again-06](large-en/start-4-day-again-06.jpg) · [start-4-day-again-08](large-en/start-4-day-again-08.jpg) · [start-4-day-again-09](large-en/start-4-day-again-09.jpg)
## old-ru: iPhone 11, iOS 18.5 (22F77), ru

2026-12-24 06:01 UTC, [run](https://github.com/azuziz/deus-school/actions/runs/51517259337) of lane/checks 873a344, the app of lane/checks 873a344, The iPhone walks also run for the complete version (lane/checks, lane/next)

| Walk | Result | Seconds |
|---|---|---|
| HomeScreen test1_FromSafariToTheIconAndBackAgain | ❌ failed | 104 |
| HomeScreen test2_WhatTheIconAppCanDo | ❌ failed | 12 |
| HomeScreen test3_LaunchPictures | ❌ failed | 14 |
| Guide test1_ThreeStepsAndWhatIsBehindThem | ❌ failed | 121 |
| Guide test2_BackAgain | ❌ failed | 43 |
| Guide test3_StayInTheBrowser | ❌ failed | 42 |
| Paste test1_CodeIsThere | ❌ failed | 131 |
| Paste test2_CodeIsNotThereYet | ❌ failed | 213 |
| Paste test3_AfterAnotherTap | ❌ failed | 216 |
| Paste test4_BackFromAnotherApp | ❌ failed | 214 |
| Paste test5_WithTheKeyboard | ❌ failed | 213 |
| Paste test6_TheCode | ❌ failed | 212 |

- ❌ Look.swift:150 failed - the page did not open
- ❌ HomeScreen.swift:29 failed - no DEUS icon on the Home Screen
- ❌ HomeScreen.swift:227 failed - no DEUS icon on the Home Screen
- ❌ Look.swift:92 failed - «Три шага — и приложение твоё» (ip_h) did not appear
- ❌ Look.swift:92 failed - «Три шага — и приложение твоё» (ip_h) did not appear
- ❌ Look.swift:92 failed - «Три шага — и приложение твоё» (ip_h) did not appear
- ❌ Look.swift:150 failed - the page did not open
- ❌ Look.swift:92 failed - «Войти через Telegram» (login_btn) did not appear
- ❌ Look.swift:98 Failed to get matching snapshot: No matches found for first query match sequence: `Descendants matching type Any` -> `Elements matching predicate 'label CONTAINS "Войти через Telegram"'`, given input App element pid: 11719
- ❌ Look.swift:150 failed - the page did not open
- ❌ Look.swift:92 failed - «Войти через Telegram» (login_btn) did not appear
- ❌ Look.swift:98 Failed to get matching snapshot: No matches found for first query match sequence: `Descendants matching type Any` -> `Elements matching predicate 'label CONTAINS "Войти через Telegram"'`, given input App element pid: 11719
- ❌ Look.swift:150 failed - the page did not open
- ❌ Look.swift:92 failed - «Войти через Telegram» (login_btn) did not appear
- ❌ Look.swift:98 Failed to get matching snapshot: No matches found for first query match sequence: `Descendants matching type Any` -> `Elements matching predicate 'label CONTAINS "Войти через Telegram"'`, given input App element pid: 11719
- ❌ Look.swift:150 failed - the page did not open
- ❌ Look.swift:92 failed - «Войти через Telegram» (login_btn) did not appear
- ❌ Look.swift:98 Failed to get matching snapshot: No matches found for first query match sequence: `Descendants matching type Any` -> `Elements matching predicate 'label CONTAINS "Войти через Telegram"'`, given input App element pid: 11719
- ❌ Look.swift:150 failed - the page did not open
- ❌ Look.swift:92 failed - «Войти через Telegram» (login_btn) did not appear
- ❌ Look.swift:98 Failed to get matching snapshot: No matches found for first query match sequence: `Descendants matching type Any` -> `Elements matching predicate 'label CONTAINS "Войти через Telegram"'`, given input App element pid: 11719
- ❌ Look.swift:150 failed - the page did not open
- ❌ Look.swift:92 failed - «Войти через Telegram» (login_btn) did not appear
- ❌ Look.swift:98 Failed to get matching snapshot: No matches found for first query match sequence: `Descendants matching type Any` -> `Elements matching predicate 'label CONTAINS "Войти через Telegram"'`, given input App element pid: 11719

![old-ru](old-ru/overview.jpg)

[lost-icon](old-ru/lost-icon.jpg) · [lost-ip_h](old-ru/lost-ip_h.jpg) · [lost-login_btn](old-ru/lost-login_btn.jpg) · [lost-page](old-ru/lost-page.jpg)
