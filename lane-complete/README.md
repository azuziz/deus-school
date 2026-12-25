# DEUS Lernen on iPhones: lane/complete

Simulators with Apple's own Safari and Home Screen, made-up data. Not real iPhones: no Telegram app, no real network, no real speed.

## large-en: iPhone 17 Pro Max, iOS 26.5 (23F77), en

2026-12-24 22:13 UTC, [run](https://github.com/azuziz/deus-school/actions/runs/51669125662) of lane/complete b181e52, the app of lane/complete b181e52, Offline part: a result on a phone that was away for more than two weeks goes out too, and a new day begins without internet as well

| Walk | Result | Seconds |
|---|---|---|
| HomeScreen test1_FromSafariToTheIconAndBackAgain | ❌ failed | 572 |
| ComeBack test1_FiveTimesWithTheWorker | ✅ passed | 380 |
| ComeBack test2_FiveTimesMore | ✅ passed | 376 |
| ComeBackPlain test1_FiveTimesWithoutTheWorker | ✅ passed | 414 |
| ComeBackPlain test2_FiveTimesMore | ✅ passed | 378 |

- ❌ HomeScreen.swift:150 XCTAssertTrue failed - the icon on the Home Screen is not ours, but iOS's own letter
- first screen in Safari: ip_h
- no answer from https://deus-school.com:8444/look?dark: 0 too slow
- Safari's own name for it: «Share»
- «Add to Home Screen» is behind the round button «View More»
- Safari's own name for it: «Add to Home Screen»
- the dialog is filled in after 8 s, name: «DEUS Lernen»
- our icon never showed up in the dialog after 119 s
- icon on the Home Screen: «DEUS Lernen»
- the icon on the Home Screen is our own: false
- after «log in with Telegram»: icon app 4, Safari 3 (4 = in front)
- home-12-no-telegram: OK | Safari cannot open the page because the address is invalid. [OK]
- iOS asks before pasting: «Paste»
- the code was pasted
- Home Screen app closed and opened again: still logged in
- start 1: start: 862 ms (worker yes, offline part yes)
- back-worker-a: round 1, at once: 498 ms (worker yes, offline part yes)
- back-worker-a: round 1, 5 s later: 20 ms (worker yes, offline part yes)
- back-worker-a: round 2, at once: 281 ms (worker yes, offline part yes)
- back-worker-a: round 2, 5 s later: 37 ms (worker yes, offline part yes)
- back-worker-a: round 3, at once: 592 ms (worker yes, offline part yes)
- back-worker-a: round 3, 5 s later: 30 ms (worker yes, offline part yes)
- back-worker-a: round 4, at once: 282 ms (worker yes, offline part yes)
- back-worker-a: round 4, 5 s later: 52 ms (worker yes, offline part yes)
- back-worker-a: round 5, at once: 360 ms (worker yes, offline part yes)
- back-worker-a: round 5, 5 s later: 58 ms (worker yes, offline part yes)
- start 1: start: 476 ms (worker yes, offline part yes)
- back-worker-b: round 1, at once: 217 ms (worker yes, offline part yes)
- back-worker-b: round 1, 5 s later: 13 ms (worker yes, offline part yes)
- back-worker-b: round 2, at once: 290 ms (worker yes, offline part yes)
- back-worker-b: round 2, 5 s later: 11 ms (worker yes, offline part yes)
- back-worker-b: round 3, at once: 256 ms (worker yes, offline part yes)
- back-worker-b: round 3, 5 s later: 17 ms (worker yes, offline part yes)
- back-worker-b: round 4, at once: 393 ms (worker yes, offline part yes)
- back-worker-b: round 4, 5 s later: 11 ms (worker yes, offline part yes)
- back-worker-b: round 5, at once: 462 ms (worker yes, offline part yes)
- back-worker-b: round 5, 5 s later: 23 ms (worker yes, offline part yes)
- start 1: start: 545 ms (worker yes, offline part yes)
- start 2: start: 27 ms (worker yes, offline part no)
- start 3: start: 120 ms (worker no, offline part no)
- back-plain-a: round 1, at once: 306 ms (worker no, offline part no)
- back-plain-a: round 1, 5 s later: 13 ms (worker no, offline part no)
- back-plain-a: round 2, at once: 182 ms (worker no, offline part no)
- back-plain-a: round 2, 5 s later: 18 ms (worker no, offline part no)
- back-plain-a: round 3, at once: 326 ms (worker no, offline part no)
- back-plain-a: round 3, 5 s later: 13 ms (worker no, offline part no)
- back-plain-a: round 4, at once: 312 ms (worker no, offline part no)
- back-plain-a: round 4, 5 s later: 15 ms (worker no, offline part no)
- back-plain-a: round 5, at once: 418 ms (worker no, offline part no)
- back-plain-a: round 5, 5 s later: 15 ms (worker no, offline part no)
- start 1: start: 69 ms (worker no, offline part no)
- back-plain-b: round 1, at once: 348 ms (worker no, offline part no)
- back-plain-b: round 1, 5 s later: 16 ms (worker no, offline part no)
- back-plain-b: round 2, at once: 518 ms (worker no, offline part no)
- back-plain-b: round 2, 5 s later: 24 ms (worker no, offline part no)
- back-plain-b: round 3, at once: 272 ms (worker no, offline part no)
- back-plain-b: round 3, 5 s later: 17 ms (worker no, offline part no)
- back-plain-b: round 4, at once: 355 ms (worker no, offline part no)
- back-plain-b: round 4, 5 s later: 28 ms (worker no, offline part no)
- back-plain-b: round 5, at once: 391 ms (worker no, offline part no)
- back-plain-b: round 5, 5 s later: 17 ms (worker no, offline part no)
- really dark (brightness of 255): home-01-safari-dark (26), home-20-dark (36), home-22-dark-again (36)

![large-en](large-en/overview.jpg)

[back-plain-a-5](large-en/back-plain-a-5.jpg) · [back-plain-a-end](large-en/back-plain-a-end.jpg) · [back-plain-b-5](large-en/back-plain-b-5.jpg) · [back-plain-b-end](large-en/back-plain-b-end.jpg) · [back-worker-a-5](large-en/back-worker-a-5.jpg) · [back-worker-a-end](large-en/back-worker-a-end.jpg) · [back-worker-b-5](large-en/back-worker-b-5.jpg) · [back-worker-b-end](large-en/back-worker-b-end.jpg) · [home-01-safari-dark](large-en/home-01-safari-dark.jpg) · [home-01-safari](large-en/home-01-safari.jpg) · [home-02-more](large-en/home-02-more.jpg) · [home-03-share](large-en/home-03-share.jpg) · [home-04-share-more](large-en/home-04-share-more.jpg) · [home-05-entry](large-en/home-05-entry.jpg) · [home-06-dialog-full](large-en/home-06-dialog-full.jpg) · [home-06-dialog-icon](large-en/home-06-dialog-icon.jpg) · [home-06-dialog](large-en/home-06-dialog.jpg) · [home-07-added](large-en/home-07-added.jpg) · [home-08-back-in-safari](large-en/home-08-back-in-safari.jpg) · [home-09-icon](large-en/home-09-icon.jpg) · [home-10-opening](large-en/home-10-opening.jpg) · [home-11-login](large-en/home-11-login.jpg) · [home-12-no-telegram](large-en/home-12-no-telegram.jpg) · [home-12-to-telegram](large-en/home-12-to-telegram.jpg) · [home-14-code](large-en/home-14-code.jpg) · [home-15-paste](large-en/home-15-paste.jpg) · [home-17-home](large-en/home-17-home.jpg) · [home-18-opening](large-en/home-18-opening.jpg) · [home-19-again](large-en/home-19-again.jpg) · [home-20-dark](large-en/home-20-dark.jpg) · [home-21-opening](large-en/home-21-opening.jpg) · [home-22-dark-again](large-en/home-22-dark-again.jpg) · [home-23-opening](large-en/home-23-opening.jpg) · [home-24-large-text](large-en/home-24-large-text.jpg) · [home-25-icon-later](large-en/home-25-icon-later.jpg) · [safaris-tip](large-en/safaris-tip.jpg)
