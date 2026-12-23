/* DEUS Lernen - the platform layer. Everything the app asks of Telegram (window.Telegram.WebApp) goes
   through here, so the same app can also run outside Telegram (a browser, later the Android app).
   Inside Telegram every call does exactly what app.js did before; outside it falls back to the browser
   (window.open, a download link, confirm()) or does nothing (haptics, the back button, full screen).
   Nothing here knows about screens or texts. app.js reads it as window.DEUS_PLATFORM. */
(() => {
  "use strict";

  const tg = window.Telegram && window.Telegram.WebApp;
  const inTelegram = Boolean(tg && tg.initData);
  /** Bot API version check (features came in 6.2, 6.9, 8.0 ...); always false outside Telegram. */
  const atLeast = (version) => inTelegram && typeof tg.isVersionAtLeast === "function" && tg.isVersionAtLeast(version);
  const has = (name) => inTelegram && typeof tg[name] === "function";
  const quiet = (fn) => { try { fn(); } catch (e) { /* older clients */ } };
  /** The Android app (apk/, Capacitor): the same page in the app's WebView, with the native bridge. */
  const nativeApp = Boolean(window.Capacitor && typeof window.Capacitor.isNativePlatform === "function" && window.Capacitor.isNativePlatform());
  // In the Android app a page of another site leaves the WebView: the app hands it to Telegram or the browser.
  const openWindow = (url) => { if (nativeApp) location.href = url; else window.open(url, "_blank"); };
  /** A method of the Android app's own plugin (apk/.../DeusScreenPlugin.java); false outside it. */
  const nativeCall = (method, options) => {
    const native = nativeApp && window.Capacitor;
    if (!native) return false;
    try {
      const plugin = native.Plugins && native.Plugins.DeusScreen;
      const call = plugin ? plugin[method](options) : native.nativePromise("DeusScreen", method, options);
      if (call && call.catch) call.catch(() => {});   // an older app without that method
      return true;
    } catch (e) { return false; }
  };
  /** The same, as a promise of its answer (rejects outside the app or in an older app without that method). */
  const nativeAsk = (method, options) => {
    try {
      const native = window.Capacitor;
      const plugin = native.Plugins && native.Plugins.DeusScreen;
      return Promise.resolve(plugin ? plugin[method](options) : native.nativePromise("DeusScreen", method, options));
    } catch (e) { return Promise.reject(e); }
  };
  const tgUser = () => (inTelegram && tg.initDataUnsafe && tg.initDataUnsafe.user) || null;

  const platform = {
    inTelegram,
    nativeApp,
    /** The Android app's own version, "1.0.12"; "" everywhere else. Builds from before 2026-12-23 only say "1". */
    shellVersion: nativeApp ? (/DEUSLernenApp\/(\S+)/.exec(navigator.userAgent) || [])[1] || "1" : "",
    atLeast,
    /** "ios", "android", "tdesktop", "macos", "web" ... inside Telegram; "" outside. */
    name: inTelegram ? tg.platform || "" : "",

    // ---- who is asking: the signed Telegram data the bot checks (src/miniapp.py)
    initData: () => (inTelegram ? tg.initData : ""),
    user: tgUser,
    /** t.me/<bot>?startapp=<param>: where the app was asked to open. */
    startParam: () => (inTelegram && tg.initDataUnsafe ? tg.initDataUnsafe.start_param || null : null),
    language: () => ((tgUser() && tgUser().language_code) || navigator.language || "en").slice(0, 2),
    /** The bot may not write to this person yet (opened from a link, never pressed Start): ask. */
    askWriteAccess() {
      const user = tgUser();
      if (user && user.allows_write_to_pm === false && has("requestWriteAccess")) quiet(() => tg.requestWriteAccess());
    },

    // ---- the frame around the app
    ready() {
      if (!inTelegram) return;
      quiet(() => tg.ready());
      quiet(() => tg.expand());
    },
    close() { if (inTelegram) quiet(() => tg.close()); },
    /** Telegram's dark/light, or the system's outside it. */
    dark: () => (inTelegram ? tg.colorScheme === "dark" : window.matchMedia("(prefers-color-scheme: dark)").matches),
    onTheme(handler) {
      if (inTelegram) quiet(() => tg.onEvent("themeChanged", handler));
      else quiet(() => window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", handler));
    },
    /** The colour of Telegram's header and background; outside, the browser's theme-color. `fixed`: light or dark was
     *  chosen in the app, so the Android app starts in it whatever the phone says. */
    setColors(color, fixed) {
      if (inTelegram) { quiet(() => { tg.setHeaderColor(color); tg.setBackgroundColor(color); }); return; }
      let meta = document.querySelector('meta[name="theme-color"]');
      if (!meta) { meta = document.createElement("meta"); meta.name = "theme-color"; document.head.appendChild(meta); }
      meta.content = color;
      if (nativeApp) quiet(() => {   // the Android app: status bar icons dark on a light background, light on a dark one
        const bars = window.Capacitor.Plugins && window.Capacitor.Plugins.SystemBars;
        const hex = /^#([0-9a-f]{6})$/i.exec(String(color).trim());
        if (!bars || !hex) return;
        const value = parseInt(hex[1], 16);
        const light = 0.299 * (value >> 16) + 0.587 * ((value >> 8) & 255) + 0.114 * (value & 255) > 140;
        const call = bars.setStyle({ style: light ? "LIGHT" : "DARK" });
        if (call && call.catch) call.catch(() => {});
      });
      // ... and the colour behind the page, kept for the next start (no cream flash in the dark theme; 0.1.6)
      nativeCall("setBackground", { color: String(color).trim(), fixed: Boolean(fixed) });
    },

    /** Telegram's own back button. `available` false: the app shows its own (#back). */
    back: {
      available: Boolean(inTelegram && tg.BackButton),
      show() { if (platform.back.available) quiet(() => tg.BackButton.show()); },
      hide() { if (platform.back.available) quiet(() => tg.BackButton.hide()); },
      onClick(handler) { if (platform.back.available) quiet(() => tg.BackButton.onClick(handler)); },
      /** The Android app's back button (its MainActivity sends "deusback"): `handler` returns false when there is
       *  nowhere left to go back to - then the app goes to the background, like any Android app. */
      onAndroid(handler) {
        if (nativeApp) window.addEventListener("deusback", () => { if (platform.covered || !handler()) platform.toBackground(); });
      },
    },
    /** The Android app to the background (the home screen); nothing elsewhere. */
    toBackground() { nativeCall("toBackground", {}); },
    /** A full page of native.js lies over the app («time for the new version»): back leaves the app. */
    covered: false,

    /** Full screen on phones (Bot API 8.0): Telegram's header goes away. */
    fullscreen: {
      can: inTelegram && ["ios", "android"].includes(tg.platform) && has("requestFullscreen") && atLeast("8.0"),
      isOn: () => Boolean(inTelegram && tg.isFullscreen),
      enter() { if (platform.fullscreen.can) quiet(() => tg.requestFullscreen()); },
      exit() { if (platform.fullscreen.can) quiet(() => tg.exitFullscreen()); },
    },

    /** An icon on the phone's home screen (Bot API 8.0). check(cb) answers "added", "missed", "unknown" ... */
    homeScreen: {
      can: has("addToHomeScreen") && atLeast("8.0"),
      add() { tg.addToHomeScreen(); },   // throws on clients that refuse: the caller says «update Telegram»
      check(handler) { if (platform.homeScreen.can && has("checkHomeScreenStatus")) quiet(() => tg.checkHomeScreenStatus(handler)); },
    },

    haptic(kind) {
      if (nativeApp && navigator.vibrate) {   // the Android app: short ticks like Telegram's haptics
        quiet(() => navigator.vibrate(kind === "tap" ? 8 : kind === "success" ? [12, 60, 18] : kind === "error" ? [30, 50, 30, 50, 30] : 15));
        return;
      }
      if (!inTelegram || !tg.HapticFeedback) return;
      quiet(() => {
        if (kind === "tap") tg.HapticFeedback.selectionChanged();
        else tg.HapticFeedback.notificationOccurred(kind);
      });
    },

    // ---- storage kept by Telegram for this person on all their phones (6.9); null outside
    cloud: inTelegram && tg.CloudStorage && atLeast("6.9") ? tg.CloudStorage : null,

    // ---- leaving the app
    /** A t.me link: inside Telegram it opens the chat or the share sheet; outside, a new tab. */
    openTelegramLink(url) { if (inTelegram) tg.openTelegramLink(url); else openWindow(url); },
    /** Any other web page: Telegram's in-app browser, or a new tab. */
    openLink(url) { if (inTelegram) tg.openLink(url); else openWindow(url); },
    /** Back to the chat with the bot: Telegram just closes the app; outside, the chat opens in a new tab. */
    toChat(url) { if (inTelegram) quiet(() => tg.close()); else openWindow(url); },

    /** Screenshots and screen recording off (on = true) or on again: only the Android app can (FLAG_SECURE through
     *  its DeusScreen plugin, apk/); false where it can't. */
    secureScreen(on) { return nativeCall("secure", { on: Boolean(on) }); },

    // ---- only in the Android app (its DeusScreen plugin); nothing elsewhere
    /** The page has drawn something: the launch screen can go (native.js). */
    shellReady() { nativeCall("ready", {}); },
    /** The screen stays on (a talk is being recorded) or may go dark again. */
    keepAwake(on) { nativeCall("awake", { on: Boolean(on) }); },
    /** The app's page in the phone's settings: where a refused microphone is allowed again. */
    phoneSettings() { return nativeCall("settings", {}); },
    /** A second copy of something that must not get lost (finished exercises), written to the phone at once: the WebView
     *  writes localStorage seconds later, so an app closed right after an exercise would forget it. "" removes it. */
    keep(key, value) { nativeCall("keep", { key, value: value || null }); },
    kept: (key) => (nativeApp ? nativeAsk("kept", { key }).then((answer) => (answer && answer.value) || "").catch(() => "") : Promise.resolve("")),
    /** A link to a section or a shortcut of the icon, tapped while the app is open: `handler(name)`. */
    onOpen(handler) { if (nativeApp) window.addEventListener("deusopen", (event) => handler(event.open)); },

    // ---- questions and payments
    /** Telegram's own yes/no (6.2), else the browser's. Calls `then` only on yes. */
    confirm(text, then) {
      if (atLeast("6.2") && has("showConfirm")) tg.showConfirm(text, (ok) => { if (ok) then(); });
      else if (window.confirm(text)) then();
    },
    /** Telegram Stars: the invoice opens over the app, `done(status)` gets "paid", "failed", "cancelled".
     *  False when it can't (outside Telegram): the caller opens the link instead. */
    openInvoice(link, done) {
      if (!has("openInvoice")) return false;
      tg.openInvoice(link, done);
      return true;
    },
    /** Puts a text on the clipboard; true when it is there. An old WebView refuses navigator.clipboard: a selected field does it. */
    async copy(text) {
      try { await navigator.clipboard.writeText(text); return true; } catch (e) { /* the old way, then */ }
      const box = Object.assign(document.createElement("textarea"), { value: text, readOnly: true });
      box.style.cssText = "position:fixed;top:0;left:0;opacity:0";
      document.body.appendChild(box);
      box.select();
      let there = false;
      try { there = document.execCommand("copy"); } catch (e) { /* no clipboard here */ }
      box.remove();
      return there;
    },
    /** Save a file. True when it was handed over (Telegram's download, 8.0, needs https; a browser's
     *  download link); false when neither works - the caller sends it into the chat instead.
     *  `done(answer)`: Telegram - true / false (the person's choice); the Android app - "saved" (in the gallery),
     *  "shared" (the share sheet, Android 9 and older) or "failed" (an older app, no internet: the caller sends it
     *  into the chat). The app can't use a download link: the WebView hands another host to the browser. */
    download(url, name, done) {
      const answer = (value) => { if (done) done(value); };
      if (nativeApp) {
        fetch(url)
          .then((response) => { if (!response.ok) throw new Error(String(response.status)); return response.blob(); })
          .then((blob) => new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(String(reader.result).split(",")[1] || "");
            reader.onerror = reject;
            reader.readAsDataURL(blob);
          }))
          .then((data) => nativeAsk("saveImage", { data, name }))
          .then((result) => answer(result && result.shared ? "shared" : "saved"), () => answer("failed"));
        return true;
      }
      if (!inTelegram) {
        const a = document.createElement("a");
        a.href = url;
        a.download = name;
        document.body.appendChild(a);
        a.click();
        a.remove();
        return true;
      }
      if (url.startsWith("https://") && atLeast("8.0") && has("downloadFile")) {
        tg.downloadFile({ url, file_name: name }, (accepted) => { if (done) done(Boolean(accepted)); });
        return true;
      }
      return false;
    },
  };

  window.DEUS_PLATFORM = platform;
  if (nativeApp) document.head.appendChild(Object.assign(document.createElement("script"), { src: "native.js?v=1" }));
})();
