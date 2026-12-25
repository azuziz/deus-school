# Android test of lane/widget 4a7248b

https://github.com/azuziz/deus-school/actions/runs/51701731735

An emulator, not a real phone; the bot and its data are made up (apk/test/).

| | Android 8.0.0<br>WebView 69.0.3497.100 | Android 10<br>WebView 74.0.3729.185 | Android 14<br>WebView 113.0.5672.136 | Android 17<br>WebView 149.0.7827.5 |
|---|---|---|---|---|
| A phone without a WebView: a page that says what to do | ✅ another old WebView steps in here: «Обнови один компонент» | ✅ «Ein Teil von Android fehlt», button «Installieren» | ✅ «Не хватает одной части Android», button «Установить» | ✅ NOT CHECKED: this Android doesn't let its WebView be switched off, the app simply runs |
| A WebView that is too old: a page that says what to do | ✅ «Обнови один компонент DEUS Lernen работает на компоненте «Android System WebView», а на эт…», the button leads to android | – | – | – |
| The evening reminder: Android asks only after the tap; with the app closed it comes at its time, and a tap leads to the exercise | – | ✅ «🔥 5 дней подряд. Ещё одно упражнение, и огонь горит дальше!» 3 s after its time, in the channel «Напоминания»; one question to the bot; after the tap the exercise is on the screen (0.6 s to paint it); no second one that day | ✅ «🔥 5 дней подряд. Ещё одно упражнение, и огонь горит дальше!» 59 s after its time, in the channel «Напоминания»; one question to the bot; after the tap the exercise is on the screen (0.5 s to paint it); no second one that day | ✅ «🔥 Ketma-ket 5 kun. Yana bitta mashq, va olov yonaveradi!» 59 s after its time, in the channel «Eslatmalar»; one question to the bot; after the tap the exercise is on the screen (1.8 s to paint it); no second one that day |
| No reminder while the app is open or after an exercise, whatever the bot says; set again after a restart; nothing left after the log-out | – | ✅ not while the app is open, later yes; gone with the exercise, silent the rest of the day; back after the restart; after the log-out no alarm and no question | ✅ not while the app is open, later yes; gone with the exercise, silent the rest of the day; back after the restart; after the log-out no alarm and no question | ✅ not while the app is open, later yes; gone with the exercise, silent the rest of the day; back after the restart; after the log-out no alarm and no question |
| Today's fire on the home screen: from the settings, in every state, also without internet; a tap leads to the exercise | – | ✅ 234 x 436 pixels, pulled wider 500, with words; after midnight (UTC) «not yet» within 2 s, without internet and with the app closed | ✅ 246 x 404 pixels, pulled wider 510, with words; after midnight (UTC) «not yet» within 12 s, without internet and with the app closed | ✅ 314 x 353 pixels, pulled wider 654, with words; after midnight (UTC) «not yet» within 12 s, without internet and with the app closed |
| The widget in every state and size, light and dark | – | ✅ ru | ✅ ru, uz, de, en, also with the phone's text at 130 % | ✅ uz |
| First start: the log-in screen | – | ✅ «Willkommen bei DEUS Lernen», start 2751 ms, the page knows the app's version: 1.0.0-test | ✅ «Добро пожаловать в DEUS Lernen», start 1950 ms, the page knows the app's version: 1.0.0-test | ✅ «DEUS Lernen'ga xush kelibsiz», start 1699 ms, the page knows the app's version: 1.0.0-test |
| «Log in with Telegram» opens Telegram, the code logs in | – | ✅ tg://resolve?domain=attemptobot&start=…; the bot sees the device as «DEUS app · Android» | ✅ tg://resolve?domain=attemptobot&start=…; the bot sees the device as «DEUS app · Android» | ✅ tg://resolve?domain=attemptobot&start=…; the bot sees the device as «DEUS app · Android» |
| The start without a flash, light and dark | – | ✅ light: 27 pictures of the start, no flash; dark in the app on a light phone: 15 pictures of the start, no flash (before them 8 of the launch screen in the phone's own light: this Android can't do better) | ✅ light: 19 pictures of the start, no flash; dark in the app on a light phone: 19 pictures of the start, no flash | ✅ light: 20 pictures of the start, no flash; dark in the app on a light phone: 20 pictures of the start, no flash |
| Dark theme | – | ✅ follows the phone | ✅ follows the phone | ✅ follows the phone |
| An exercise is done and saved once | – | ✅ stored once | ✅ stored once | ✅ stored once |
| Back button: screen by screen, then to the background, then open again | – | ✅ Уровень 1 > Глаголы > DEUS Lernen > com.google.android.apps.nexuslauncher, the same page after opening again | ✅ Уровень 1 > Глаголы > DEUS Lernen > com.google.android.apps.nexuslauncher, the same page after opening again | ✅ Уровень 1 > Глаголы > DEUS Lernen > com.google.android.apps.nexuslauncher, the same page after opening again |
| Text at 130 % | – | ✅  | ✅  | ✅  |
| Internet gone in the middle: the exercise waits and is counted once later | – | ✅ «Сохранено на телефоне. Засчитаем, когда появится интернет.», the app closed at once (the WebView's own storage had forgotten it), stored once after the next start | ✅ «Сохранено на телефоне. Засчитаем, когда появится интернет.», the app closed at once (the WebView's own storage had forgotten it), stored once after the next start | ✅ «Сохранено на телефоне. Засчитаем, когда появится интернет.», the app closed at once (the WebView's own storage had forgotten it), stored once after the next start |
| Start without internet, the page still kept from the last time | – | ✅ «DEUS Lernen Офлайн 🔥 4 Привет, Nodira! 🔥 4 Цель дня выполнена ✓ · уп…» (deus-school.com), back leaves the app, 0 s after the internet is back the home screen is there without a tap | ✅ «DEUS Lernen Офлайн 🔥 4 Привет, Nodira! 🔥 4 Цель дня выполнена ✓ · уп…» (deus-school.com), back leaves the app, 0 s after the internet is back the home screen is there without a tap | ✅ «DEUS Lernen Офлайн 🔥 4 Привет, Nodira! 🔥 4 Цель дня выполнена ✓ · уп…» (deus-school.com), back leaves the app, 0 s after the internet is back the home screen is there without a tap |
| Start without internet, nothing kept | – | ✅ «DEUS Lernen Офлайн 🔥 4 Привет, Nodira! 🔥 4 Цель дня выполнена ✓ · уп…» (deus-school.com), back leaves the app, 0 s after the internet is back the home screen is there without a tap | ✅ «DEUS Lernen Офлайн 🔥 4 Привет, Nodira! 🔥 4 Цель дня выполнена ✓ · уп…» (deus-school.com), back leaves the app, 0 s after the internet is back the home screen is there without a tap | ✅ «Internet yo'q DEUS Lernen uchun internet kerak. Barcha natijalaringiz …» (localhost), back leaves the app, 0 s after the internet is back the home screen is there without a tap |
| Practising with no internet from the start (the web app's service worker in the WebView) | – | ✅ home screen and an exercise without internet, stored once when it was back, without a tap | ✅ home screen and an exercise without internet, stored once when it was back, without a tap | ✅ home screen and an exercise without internet, stored once when it was back, without a tap |
| A protected test: the screenshot is black, elsewhere it isn't | – | ✅ the page shows «die Straße», the picture is 100 % black; after leaving 0 % | ✅ the page shows «стол», the picture is 100 % black; after leaving 0 % | ✅ the page shows «Lampe», the picture is 100 % black; after leaving 0 % |
| Microphone, «don't allow»: the app says what to do, the button leads there | – | ✅ «Телефон не пускает DEUS Lernen к микрофону. Открой настройки, нажми «Разрешения», потом «Микрофон» и разреши его. После этого начни запись ещё раз.», then the settings of the app, there «Berechtigungen» > «Mikrofon» > «Zulassen», and it records | ✅ «Телефон не пускает DEUS Lernen к микрофону. Открой настройки, нажми «Разрешения», потом «Микрофон» и разреши его. После этого начни запись ещё раз.», then the settings of the app, there «Разрешения» > «Микрофон» > «Разрешить только во время использования приложения», and it records | ✅ «Телефон не пускает DEUS Lernen к микрофону. Открой настройки, нажми «Разрешения», потом «Микрофон» и разреши его. После этого начни запись ещё раз.», then the settings of the app, there «Ruxsatlar» > «Mikrofon» > «allow», and it records |
| Microphone: the phone asks at the first recording, after «allow» the talk is recorded and sent | – | ✅ «Zulassen, dass DEUS Lernen Audioaufnahmen macht?», clock at 0:09, 10 s of mp3 (41 KB) arrived; goes on while the phone is turned, the screen stays on until the end, the buttons say «OK» | ✅ «Разрешить приложению DEUS Lernen записывать аудио?», clock at 0:09, 11 s of mp3 (43 KB) arrived; goes on while the phone is turned, the screen stays on until the end, the buttons say «ОК» | ✅ «DEUS Lernen uchun audio yozib olish ruxsati berilsinmi?», clock at 0:09, 11 s of mp3 (43 KB) arrived; goes on while the phone is turned, the screen stays on until the end, the buttons say «OK» |
| Turned sideways and in a small window: the same page, nothing cut | – | ✅  | ✅  | ✅  |
| Links: Telegram opens Telegram (or the browser), the website the browser, and the app stays as it was | – | ✅ channel > Telegram; channel > com.android.chrome; site /results/ > com.android.chrome; Telegram got tg://resolve?domain=deutschesbuch | ✅ channel > Telegram; channel > com.android.chrome; site /results/ > com.android.chrome; Telegram got tg://resolve?domain=deutschesbuch | ✅ channel > Telegram; channel > com.android.chrome; site /results/ > com.android.chrome; Telegram got tg://resolve?domain=deutschesbuch |
| A link to the app opens the app at its section, the download page stays in the browser | – | ✅ closed: «Wortkiste · A1.1», open: the progress tab without loading again; /get/ and /kurse/ go to com.android.chrome | ✅ closed: «Wortkiste · A1.1», open: the progress tab without loading again; /get/ and /kurse/ go to com.android.chrome | ✅ closed: «Wortkiste · A1.1», open: the progress tab without loading again; /get/ and /kurse/ go to com.android.chrome |
| Long press on the icon: three sections in the phone's language | – | ✅ Wortkiste, Verben, Fortschritt | ✅ Wortkiste, Глаголы, Прогресс | ✅ Wortkiste, Fe'llar, Natijalar; folded up under «Tezkor tugmalar» |
| A new version: a line and one quiet hint, a full page only when the old one no longer works | – | ✅ «Готова новая версия приложения» once; «⬆️ Готова новая версия Обычно ничего делать не нужно: новое приходит само. А эту версию надо скачать.»; «Пора обновить приложение» | ✅ «Готова новая версия приложения» once; «⬆️ Готова новая версия Обычно ничего делать не нужно: новое приходит само. А эту версию надо скачать.»; «Пора обновить приложение» | ✅ «Готова новая версия приложения» once; «⬆️ Готова новая версия Обычно ничего делать не нужно: новое приходит само. А эту версию надо скачать.»; «Ilovani yangilash vaqti keldi» |
| The new version is installed over the old one: still logged in, a waiting exercise goes out | – | ✅ no new log-in, the exercise from before is stored once | ✅ no new log-in, the exercise from before is stored once | ✅ no new log-in, the exercise from before is stored once |
| The page's own process dies: the app loads it again by itself | – | ✅ «Уровень 3» again | ✅ «Уровень 3» again | ✅ «Уровень 3» again |
| The keyboard: the field and its button stay in sight above it, «back» closes only the keyboard | – | ✅ both fields and their buttons above the keyboard (room 776 > 527, 776 > 527), the question was answered | ✅ both fields and their buttons above the keyboard (room 776 > 525, 776 > 525), the question was answered | ✅ both fields and their buttons above the keyboard (room 800 > 549, 800 > 549), the question was answered |
| Sound without a tap, copying, a picture into the gallery | – | ✅ sound plays, copies, the picture is in the gallery (Pictures/DEUS Lernen/) | ✅ sound plays, copies, the picture is in the gallery (Pictures/DEUS Lernen/) | ✅ sound plays, copies, the picture is in the gallery (Pictures/DEUS Lernen/) |
| The phone throws the app out while the student fetches the code in Telegram | – | ✅ the screen for the code is there again, the code logs in | ✅ the screen for the code is there again, the code logs in | ✅ the screen for the code is there again, the code logs in |
| The backup doesn't take the login to another phone | – | ✅ backup: «Backup is not allowed»; a new installation starts at the log-in screen | ✅ backup: «Backup is not allowed», from phone to phone: «Transport rejected package because it wasn't able to process it at the time»; a new installation starts at the log-in screen | ✅ backup: «Backup is not allowed», from phone to phone: «Transport rejected package because it wasn't able to process it at the time»; a new installation starts at the log-in screen |
| Practised in Telegram, the app closed, the phone in deep sleep with the battery saver on: it asks the bot and stays silent | – | – | ✅ asked 55 s after the reminder's time, and no reminder | ❌ waited 300 s for: the phone to ask the bot |
| The reminder with the battery saver on and the phone in deep sleep | – | – | ✅ 57 s after its time; the bot was asked 1 times | ❌ it came without asking the bot |

The stand-in for the bot had no answer to: redemittel

Errors in the page, Android 14:
- remind-elsewhere: console: Error injecting safe area CSS: TypeError: Cannot read properties of null (reading 'style') at <anonymous>:2:28
- widget: console: Error injecting safe area CSS: TypeError: Cannot read properties of null (reading 'style') at <anonymous>:2:28
- launch: console: Error injecting safe area CSS: TypeError: Cannot read properties of null (reading 'style') at <anonymous>:2:28
- away: console: Error injecting safe area CSS: TypeError: Cannot read properties of null (reading 'style') at <anonymous>:2:28

The stand-in for the bot had no answer to: redemittel

Errors in the page, Android 17:
- offline-start: console: Error injecting safe area CSS: TypeError: Cannot read properties of null (reading 'style') at <anonymous>:2:28

The stand-in for the bot had no answer to: redemittel

Pictures:

- [8-01-old-webview.png](8-01-old-webview.png)
- [8-02-old-webview-update.png](8-02-old-webview-update.png)
- [8-36-no-webview.png](8-36-no-webview.png)
- [10-01-login.png](10-01-login.png)
- [10-02-telegram-opened.png](10-02-telegram-opened.png)
- [10-03-code.png](10-03-code.png)
- [10-04-home.png](10-04-home.png)
- [10-05-start-light.png](10-05-start-light.png)
- [10-06-start-dark.png](10-06-start-dark.png)
- [10-07-home-dark.png](10-07-home-dark.png)
- [10-08-card.png](10-08-card.png)
- [10-09-done.png](10-09-done.png)
- [10-10-back-to-background.png](10-10-back-to-background.png)
- [10-11-home-130.png](10-11-home-130.png)
- [10-12-wortkiste-130.png](10-12-wortkiste-130.png)
- [10-14-offline-middle.png](10-14-offline-middle.png)
- [10-15-offline-start-online-again.png](10-15-offline-start-online-again.png)
- [10-15-offline-start.png](10-15-offline-start.png)
- [10-16-offline-empty-online-again.png](10-16-offline-empty-online-again.png)
- [10-16-offline-empty.png](10-16-offline-empty.png)
- [10-17-offline-done.png](10-17-offline-done.png)
- [10-17-offline-home.png](10-17-offline-home.png)
- [10-19-protected-recents.png](10-19-protected-recents.png)
- [10-20-mic-question.png](10-20-mic-question.png)
- [10-21-mic-refused.png](10-21-mic-refused.png)
- [10-22-mic-allowed.png](10-22-mic-allowed.png)
- [10-22-mic-settings.png](10-22-mic-settings.png)
- [10-23-mic-recording.png](10-23-mic-recording.png)
- [10-24-mic-turned.png](10-24-mic-turned.png)
- [10-25-mic-confirm.png](10-25-mic-confirm.png)
- [10-26-sideways.png](10-26-sideways.png)
- [10-27-small-window.png](10-27-small-window.png)
- [10-28-no-telegram.png](10-28-no-telegram.png)
- [10-29-website.png](10-29-website.png)
- [10-30-shortcuts.png](10-30-shortcuts.png)
- [10-31-update-hint.png](10-31-update-hint.png)
- [10-32-update-line.png](10-32-update-line.png)
- [10-33-update-must.png](10-33-update-must.png)
- [10-34-after-restore.png](10-34-after-restore.png)
- [10-36-no-webview.png](10-36-no-webview.png)
- [10-37-keyboard-question.png](10-37-keyboard-question.png)
- [10-38-keyboard-feedback.png](10-38-keyboard-feedback.png)
- [10-today-50-settings.png](10-today-50-settings.png)
- [10-today-52-reminder-dark.png](10-today-52-reminder-dark.png)
- [10-today-52-reminder.png](10-today-52-reminder.png)
- [10-today-53-reminder-tapped.png](10-today-53-reminder-tapped.png)
- [10-widget-54-settings-widget.png](10-widget-54-settings-widget.png)
- [10-widget-55-widget-question.png](10-widget-55-widget-question.png)
- [10-widget-56-widget-yet-dark.png](10-widget-56-widget-yet-dark.png)
- [10-widget-56-widget-yet.png](10-widget-56-widget-yet.png)
- [10-widget-57-widget-done-dark.png](10-widget-57-widget-done-dark.png)
- [10-widget-57-widget-done.png](10-widget-57-widget-done.png)
- [10-widget-58-widget-after-midnight-dark.png](10-widget-58-widget-after-midnight-dark.png)
- [10-widget-58-widget-after-midnight.png](10-widget-58-widget-after-midnight.png)
- [10-widget-59-widget-over-dark.png](10-widget-59-widget-over-dark.png)
- [10-widget-59-widget-over.png](10-widget-59-widget-over.png)
- [10-widget-60-widget-tapped.png](10-widget-60-widget-tapped.png)
- [10-widget-61-widget-out-dark.png](10-widget-61-widget-out-dark.png)
- [10-widget-61-widget-out.png](10-widget-61-widget-out.png)
- [10-widget-62-widget-pulled.png](10-widget-62-widget-pulled.png)
- [10-widget-63-widget-wide-dark.png](10-widget-63-widget-wide-dark.png)
- [10-widget-63-widget-wide.png](10-widget-63-widget-wide.png)
- [10-widget-70-widget-ru.png](10-widget-70-widget-ru.png)
- [14-01-login.png](14-01-login.png)
- [14-02-telegram-opened.png](14-02-telegram-opened.png)
- [14-03-code.png](14-03-code.png)
- [14-04-home.png](14-04-home.png)
- [14-05-start-light.png](14-05-start-light.png)
- [14-06-start-dark.png](14-06-start-dark.png)
- [14-07-home-dark.png](14-07-home-dark.png)
- [14-08-card.png](14-08-card.png)
- [14-09-done.png](14-09-done.png)
- [14-10-back-to-background.png](14-10-back-to-background.png)
- [14-11-home-130.png](14-11-home-130.png)
- [14-12-wortkiste-130.png](14-12-wortkiste-130.png)
- [14-14-offline-middle.png](14-14-offline-middle.png)
- [14-15-offline-start-online-again.png](14-15-offline-start-online-again.png)
- [14-15-offline-start.png](14-15-offline-start.png)
- [14-16-offline-empty-online-again.png](14-16-offline-empty-online-again.png)
- [14-16-offline-empty.png](14-16-offline-empty.png)
- [14-17-offline-done.png](14-17-offline-done.png)
- [14-17-offline-home.png](14-17-offline-home.png)
- [14-18-protected-test.png](14-18-protected-test.png)
- [14-19-protected-recents.png](14-19-protected-recents.png)
- [14-20-mic-question.png](14-20-mic-question.png)
- [14-21-mic-refused.png](14-21-mic-refused.png)
- [14-22-mic-allowed.png](14-22-mic-allowed.png)
- [14-22-mic-settings.png](14-22-mic-settings.png)
- [14-23-mic-recording.png](14-23-mic-recording.png)
- [14-24-mic-turned.png](14-24-mic-turned.png)
- [14-25-mic-confirm.png](14-25-mic-confirm.png)
- [14-26-sideways.png](14-26-sideways.png)
- [14-27-small-window.png](14-27-small-window.png)
- [14-28-no-telegram.png](14-28-no-telegram.png)
- [14-29-website.png](14-29-website.png)
- [14-30-shortcuts.png](14-30-shortcuts.png)
- [14-31-update-hint.png](14-31-update-hint.png)
- [14-32-update-line.png](14-32-update-line.png)
- [14-33-update-must.png](14-33-update-must.png)
- [14-34-after-restore.png](14-34-after-restore.png)
- [14-36-no-webview.png](14-36-no-webview.png)
- [14-37-keyboard-question.png](14-37-keyboard-question.png)
- [14-38-keyboard-feedback.png](14-38-keyboard-feedback.png)
- [14-today-50-settings.png](14-today-50-settings.png)
- [14-today-51-android-asks.png](14-today-51-android-asks.png)
- [14-today-52-reminder-dark.png](14-today-52-reminder-dark.png)
- [14-today-52-reminder.png](14-today-52-reminder.png)
- [14-today-53-reminder-tapped.png](14-today-53-reminder-tapped.png)
- [14-widget-54-settings-widget.png](14-widget-54-settings-widget.png)
- [14-widget-55-widget-question.png](14-widget-55-widget-question.png)
- [14-widget-56-widget-yet-dark.png](14-widget-56-widget-yet-dark.png)
- [14-widget-56-widget-yet.png](14-widget-56-widget-yet.png)
- [14-widget-57-widget-done-dark.png](14-widget-57-widget-done-dark.png)
- [14-widget-57-widget-done.png](14-widget-57-widget-done.png)
- [14-widget-58-widget-after-midnight-dark.png](14-widget-58-widget-after-midnight-dark.png)
- [14-widget-58-widget-after-midnight.png](14-widget-58-widget-after-midnight.png)
- [14-widget-59-widget-over-dark.png](14-widget-59-widget-over-dark.png)
- [14-widget-59-widget-over.png](14-widget-59-widget-over.png)
- [14-widget-60-widget-tapped.png](14-widget-60-widget-tapped.png)
- [14-widget-61-widget-out-dark.png](14-widget-61-widget-out-dark.png)
- [14-widget-61-widget-out.png](14-widget-61-widget-out.png)
- [14-widget-62-widget-pulled.png](14-widget-62-widget-pulled.png)
- [14-widget-63-widget-wide-dark.png](14-widget-63-widget-wide-dark.png)
- [14-widget-63-widget-wide.png](14-widget-63-widget-wide.png)
- [14-widget-70-widget-de-130.png](14-widget-70-widget-de-130.png)
- [14-widget-70-widget-de.png](14-widget-70-widget-de.png)
- [14-widget-70-widget-en-130.png](14-widget-70-widget-en-130.png)
- [14-widget-70-widget-en.png](14-widget-70-widget-en.png)
- [14-widget-70-widget-ru-130.png](14-widget-70-widget-ru-130.png)
- [14-widget-70-widget-ru.png](14-widget-70-widget-ru.png)
- [14-widget-70-widget-uz-130.png](14-widget-70-widget-uz-130.png)
- [14-widget-70-widget-uz.png](14-widget-70-widget-uz.png)
- [17-01-login.png](17-01-login.png)
- [17-02-telegram-opened.png](17-02-telegram-opened.png)
- [17-03-code.png](17-03-code.png)
- [17-04-home.png](17-04-home.png)
- [17-05-start-light.png](17-05-start-light.png)
- [17-06-start-dark.png](17-06-start-dark.png)
- [17-07-home-dark.png](17-07-home-dark.png)
- [17-08-card.png](17-08-card.png)
- [17-09-done.png](17-09-done.png)
- [17-10-back-to-background.png](17-10-back-to-background.png)
- [17-11-home-130.png](17-11-home-130.png)
- [17-12-wortkiste-130.png](17-12-wortkiste-130.png)
- [17-14-offline-middle.png](17-14-offline-middle.png)
- [17-15-offline-start-online-again.png](17-15-offline-start-online-again.png)
- [17-15-offline-start.png](17-15-offline-start.png)
- [17-16-offline-empty-online-again.png](17-16-offline-empty-online-again.png)
- [17-16-offline-empty.png](17-16-offline-empty.png)
- [17-17-offline-done.png](17-17-offline-done.png)
- [17-17-offline-home.png](17-17-offline-home.png)
- [17-18-protected-test.png](17-18-protected-test.png)
- [17-19-protected-recents.png](17-19-protected-recents.png)
- [17-20-mic-question.png](17-20-mic-question.png)
- [17-21-mic-refused.png](17-21-mic-refused.png)
- [17-22-mic-allowed.png](17-22-mic-allowed.png)
- [17-22-mic-settings.png](17-22-mic-settings.png)
- [17-23-mic-recording.png](17-23-mic-recording.png)
- [17-24-mic-turned.png](17-24-mic-turned.png)
- [17-25-mic-confirm.png](17-25-mic-confirm.png)
- [17-26-sideways.png](17-26-sideways.png)
- [17-27-small-window.png](17-27-small-window.png)
- [17-28-no-telegram.png](17-28-no-telegram.png)
- [17-29-website.png](17-29-website.png)
- [17-30-shortcuts.png](17-30-shortcuts.png)
- [17-31-shortcuts-unfolded.png](17-31-shortcuts-unfolded.png)
- [17-31-update-hint.png](17-31-update-hint.png)
- [17-32-update-line.png](17-32-update-line.png)
- [17-33-update-must.png](17-33-update-must.png)
- [17-34-after-restore.png](17-34-after-restore.png)
- [17-36-no-webview.png](17-36-no-webview.png)
- [17-37-keyboard-question.png](17-37-keyboard-question.png)
- [17-38-keyboard-feedback.png](17-38-keyboard-feedback.png)
- [17-asleep-remind-asleep-FAILED.png](17-asleep-remind-asleep-FAILED.png)
- [17-asleep-remind-elsewhere-FAILED.png](17-asleep-remind-elsewhere-FAILED.png)
- [17-today-50-settings.png](17-today-50-settings.png)
- [17-today-51-android-asks.png](17-today-51-android-asks.png)
- [17-today-52-reminder-dark.png](17-today-52-reminder-dark.png)
- [17-today-52-reminder.png](17-today-52-reminder.png)
- [17-today-53-reminder-tapped.png](17-today-53-reminder-tapped.png)
- [17-widget-54-settings-widget.png](17-widget-54-settings-widget.png)
- [17-widget-55-widget-question.png](17-widget-55-widget-question.png)
- [17-widget-56-widget-yet-dark.png](17-widget-56-widget-yet-dark.png)
- [17-widget-56-widget-yet.png](17-widget-56-widget-yet.png)
- [17-widget-57-widget-done-dark.png](17-widget-57-widget-done-dark.png)
- [17-widget-57-widget-done.png](17-widget-57-widget-done.png)
- [17-widget-58-widget-after-midnight-dark.png](17-widget-58-widget-after-midnight-dark.png)
- [17-widget-58-widget-after-midnight.png](17-widget-58-widget-after-midnight.png)
- [17-widget-59-widget-over-dark.png](17-widget-59-widget-over-dark.png)
- [17-widget-59-widget-over.png](17-widget-59-widget-over.png)
- [17-widget-60-widget-tapped.png](17-widget-60-widget-tapped.png)
- [17-widget-61-widget-out-dark.png](17-widget-61-widget-out-dark.png)
- [17-widget-61-widget-out.png](17-widget-61-widget-out.png)
- [17-widget-62-widget-pulled.png](17-widget-62-widget-pulled.png)
- [17-widget-63-widget-wide-dark.png](17-widget-63-widget-wide-dark.png)
- [17-widget-63-widget-wide.png](17-widget-63-widget-wide.png)
- [17-widget-70-widget-uz.png](17-widget-70-widget-uz.png)
