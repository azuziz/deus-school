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
