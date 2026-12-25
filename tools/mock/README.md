# A stand-in for the bot

Opens DEUS Lernen in a simulator, an emulator or a browser without the real bot: a small Node server (no packages,
Node 18 or newer) that serves this repository like the website does and answers the app's questions with a
**made-up** student. It never talks to the real bot, and pages opened through it don't count as visitors.

    node tools/mock/server.mjs

- `http://localhost:8793/app/` - straight to the home screen (the app skips the login on localhost)
- `http://localhost:8793/app/?login` - the log-in screen, as outside Telegram; the code is **123456**
- `/app-next/` is the same app, for a shell that opens the preview's address

Every device that logs in gets its own student: progress adds up while the server runs, a restart starts afresh
(and logs nobody out). The app is in the browser's language if that is ru, uz, de or en, else in Russian.

## Codes
| Code | What happens |
|---|---|
| 123456 | in: Dilnoza, a DEUS student (level A2.1, lesson 4, 9 days in a row) |
| 111111 | a guest: no course, the locks |
| 555555 | the very first start: name, level, goal, then the overview |
| 999999 | the teacher (tests without screenshots are only switched on for them) |
| 222222 | already uses another phone: waits, the teacher says yes after 6 seconds |
| 333333 | the same, and the teacher says no |
| 404404 | the code has run out |
| any other | wrong: 4, 3, 2, 1 tries left, then run out |

## Switches while it runs
By address, so that a test, `curl` or a finger can use them; `then` leads on to a page:

    /mock/set?answer=slow&seconds=8&then=/app/     every answer 8 seconds late
    /mock/set?answer=error                         every answer is a server error
    /mock/set?answer=silent                        no answer ever comes (the app gives up after 25 s)
    /mock/set?answer=down                          the connection breaks: no internet for the app's questions
    /mock/set?answer=down&for=all                  ... and for the pages too: only what is stored on the phone opens
    /mock/set?answer=silent&for=all                a line that hangs, for the pages too; it breaks off when the line is back
    /mock/set?answer=error&for=wk_result           only this question (or several, with commas)
    /mock/set?login=closed                         the code login isn't open for this person yet
    /mock/set?answer=ok                            all is well again
    /mock/set?watch=on                             the page says which taps reach it, where the focus goes, what the clipboard
                                                   answers and how long it stood still: here as «[page] …», and in /mock/log
                                                   ... and for the evening reminder: what `requestPermission`, `getSubscription`
                                                   and `subscribe` answered and after how many seconds (of an address only whose
                                                   it is), how the choice and the question look, and the message at the bottom
                                                   ... and for the part without internet: which screen the student sees, the mark
                                                   «offline», the words under an exercise, what waits to be sent (with its `rid`),
                                                   the days in a row, which app.js runs, whether a worker is there, and what lies
                                                   on the phone. «opened …» says when the page began
    /mock/set?remind=ask                           this bot knows the evening reminder on the phone: the question comes under the
                                                   next exercise, and the settings have «Phone / Telegram / Off». It answers a phone
                                                   that can show it: Android's app, or an iPhone's icon after a login
    /mock/set?remind=on                            the same, but the question was asked on another day: only the settings
    /mock/set?remind=none                          the usual: this bot doesn't know the reminder, the app shows nothing of it
    /mock/set?work=on                              the page finishes an exercise by itself whenever it is looked at again, at once
                                                   and five seconds later; /mock/work says when each arrived, in milliseconds
    /mock/set?offline=off                          the off switch of the app's offline part (app/offline-switch.js) is on
    /mock/set?release=2                            a new version of the app is out: the same files under other ?v= numbers, as
                                                   tools/publish_app_next.sh makes them. release=1: the first one again
    /mock/out                                      every login has run out, except those given from now on
    (always: «[file] …» says who fetches the icon, the manifest and the launch pictures, and when; «[tls] …» is a
     connection that broke off before the first request, for example because the phone doesn't trust the certificate)
    /mock/set?hold=3                               a page itself comes three seconds later, as on a slow line
    /mock/set?page=phone&then=/app/                in the app's place a page with buttons: what can this phone do? (haptics,
                                                   saving a picture, microphone, service worker, screenshots off, links out;
                                                   plus what app/platform.js thinks it is running in). page=app: the app again
    /mock/reset                                    everything as at the start (progress is gone, nobody is logged out)
    /mock/note?text=...                            a line of whoever is testing, «[walk] …» between the others
    /mock/log                                      what the app asked for, as JSON (a finished exercise has its `rid`), what a
                                                   watched page has told («heard») and its last word about each thing («last»).
                                                   /mock/log?since=2026-12-25T07:00:00.000Z: only what is new since then
                                                   A choice for the reminder (`remind_set`) stands there with what was chosen, and
                                                   of the phone's address only the name of its push service

The same as options at the start: `--answer slow --seconds 8 --for start --login closed --remind ask`, and also `--port 8793`,
`--host 127.0.0.1`, `--who student|guest|new|teacher` (for the page without a login), `--lang ru|uz|de|en`,
`--app DIR` (another copy of `app/`), `--hermetic` (leaves out fonts and scripts from other sites),
`--cert FILE --key FILE` (https instead of http; with `--secure 443` next to it), `--quiet`.

The stand-in never sends a reminder. The key for push is a new one at every start, and the choice is forgotten with the student.

## From an emulator or a simulator
- iPhone simulator: it uses the Mac's network, `http://localhost:8793/...` just works.
- Android emulator: `adb reverse tcp:8793 tcp:8793`, then `http://localhost:8793/...` works there too. (With
  `http://10.0.2.2:8793` the app doesn't know it is on localhost: it shows the login first, like in real life.)

## The example data
`data.mjs`: lighthouses, tree houses and a flea market. **Nothing from the course belongs in here**, this repository is
public: invent new words when you need more. `student.mjs` has the answers; a question the app asks and the stand-in
doesn't know gets a 404 `unknown action`, like from the bot. `node tools/mock/check.mjs` checks the lot in a second.

## A letter or our icon on the Home Screen?
Why does an iPhone sometimes put a letter there? Pages that differ in one line of their head, for «Add to Home Screen»:
`/app/icon-alone/` (only our icon), `/app/icon-manifest/` (and our manifest), `/app/icon-svg/` (and the SVG favicon), `/app/icon-rgb/` (our icon as
ordinary RGB instead of a palette), `/app/icon-plain/` (like the first, meant for http without a certificate). Each name begins with another letter.
