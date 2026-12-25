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

  // ---- which phone and which browser (docs/app_plan/packages/A-iphone.md; only used outside Telegram)
  const agent = navigator.userAgent || "";
  /** An iPhone or an iPad. An iPad calls itself a Mac, but no Mac has a touch screen. */
  const ipad = /iPad/.test(agent) || (/Macintosh/.test(agent) && navigator.maxTouchPoints > 1);
  const iphone = ipad || /iPhone|iPod/.test(agent);
  /** Opened from its own icon on the Home Screen: no browser around it, and a storage of its own on an iPhone. */
  const standalone = !inTelegram && !nativeApp
    && (navigator.standalone === true || Boolean(window.matchMedia && window.matchMedia("(display-mode: standalone)").matches));
  /** "safari", "telegram" (its built-in browser), "chrome" or "other". On an iPhone only the real Safari counts as
   *  "safari": it alone has nothing but Version/… and Safari/… after the engine's name. The built-in browser of an
   *  app can copy that, but it has a bridge to its app (webkit.messageHandlers) or no service worker - Apple gives
   *  those only to Safari and to apps that are browsers themselves. In doubt it isn't Safari: a page opened «in
   *  Safari» by our own button says so in its address (#safari), which settles the second doubt. */
  const browser = (() => {
    if (["TelegramWebviewProxy", "TelegramWebviewProxyProto", "TelegramWebview"].some((name) => name in window)) return "telegram";
    if (/\b(CriOS|Chrome|Chromium)\//.test(agent) && !/\b(EdgiOS|Edg|OPR|YaBrowser|SamsungBrowser)\//.test(agent)) return "chrome";
    const plain = /\(KHTML, like Gecko\) Version\/[\d.]+ (Mobile\/\w+ )?Safari\/[\d.]+$/.test(agent.trim());
    if (!plain) return "other";
    if (!iphone) return "safari";
    const bridge = Boolean(window.webkit && window.webkit.messageHandlers);
    return !bridge && ("serviceWorker" in navigator || location.hash === "#safari") ? "safari" : "other";
  })();
  /** Safari's own version (27, 26, 18 …), 0 when it doesn't say. The iOS number in the name is frozen since Safari 26. */
  const safariVersion = Number((/Version\/(\d+)/.exec(agent) || [])[1]) || 0;

  /** https://t.me/… as the address the Telegram app itself answers to (core.telegram.org/api/links); null when
   *  there is none for it. */
  const telegramAddress = (url) => {
    const link = /^https:\/\/t\.me\/([^?#/]+)(?:\/([^?#/]+))?\/?(?:\?([^#]*))?$/.exec(url);
    if (!link) return null;
    const [, first, second, query] = link;
    const more = query ? `&${query.replace(/(^|&)(startapp|start)(?=&|$)/g, "$1$2=")}` : "";
    if (first === "share") return query ? `tg://msg_url?${query}` : null;
    if (first === "invoice" && second) return `tg://invoice?slug=${second}`;
    if (first[0] === "$" && !second) return `tg://invoice?slug=${first.slice(1)}`;
    if (first[0] === "+" && !second) return `tg://join?invite=${first.slice(1)}`;
    if (!/^[A-Za-z]\w{3,}$/.test(first)) return null;
    if (!second) return `tg://resolve?domain=${first}${more}`;
    return /^\d+$/.test(second) ? `tg://resolve?domain=${first}&post=${second}${more}` : null;
  };
  // The last try to open the Telegram app from the Home Screen app: did the phone leave us for it?
  let leftAt = 0, triedAt = 0;
  if (iphone && standalone) {
    const left = () => { leftAt = Date.now(); };
    document.addEventListener("visibilitychange", () => { if (document.hidden) left(); });
    window.addEventListener("pagehide", left);
  }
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
  /** The evening reminder on this phone (today.js); null where there is none: Telegram, a browser, an Android app from before its
   *  plugin DeusToday (apk/, lane J).
   *    ask()        the phone's own question, from a tap: may we?            fine()  may we still?
   *    plan(data)   how things stand: the next days, and whether today is done
   *    clear()      nobody is logged in here any more
   *    subscribe(key, anew)   only an iPhone: {sub: what the bot needs for a push, made: it is a new one}; null when Apple gives no
   *                           address: it said no, or nothing for APPLE seconds. Without the app's worker it rejects. */
  const remind = (() => {
    const native = nativeApp && window.Capacitor;
    if (native && ((native.Plugins && native.Plugins.DeusToday) || (native.PluginHeaders || []).some((plugin) => plugin.name === "DeusToday"))) {
      const call = (method, options) => {
        try {
          const plugin = native.Plugins && native.Plugins.DeusToday;
          return Promise.resolve(plugin ? plugin[method](options || {}) : native.nativePromise("DeusToday", method, options || {}));
        } catch (e) { return Promise.reject(e); }
      };
      return {
        ask: () => call("ask").then((answer) => Boolean(answer && answer.state === "granted")),
        fine: () => call("state").then((answer) => !(answer && answer.notifications === false)),
        plan({ said, ...data }) { call("plan", data).catch(() => {}); },
        clear: () => call("clear"),
        // today's fire on the home screen: can this phone put it there, and isn't it there yet?  pin(): Android asks where
        wantsWidget: () => call("state").then((answer) => Boolean(answer && answer.pin && !answer.widget)),
        pin: () => call("pin"),
      };
    }
    if (!(iphone && standalone && "serviceWorker" in navigator && "PushManager" in window && "Notification" in window)) return null;
    const home = new URL("./", location.href), kept = `deus-files|${home.pathname}|today`;   // sw.js reads it (TODAY)
    const APPLE = 15;   // seconds: its push service may stay silent for good, and somebody is looking at the button they have tapped
    const worker = () => Promise.race([navigator.serviceWorker.ready, new Promise((resolve, reject) => { setTimeout(() => reject(new Error("no worker")), 8000); })]);
    const close = async (registration) => { for (const shown of await registration.getNotifications({ tag: "deus-today" })) shown.close(); };
    const bytes = (word) => Uint8Array.from(atob(word.replace(/-/g, "+").replace(/_/g, "/")), (letter) => letter.charCodeAt(0));
    const same = (sub, key) => { const had = sub.options && sub.options.applicationServerKey; return !had || String(new Uint8Array(had)) === String(bytes(key)); };
    return {
      ask: () => Promise.resolve(Notification.requestPermission()).then((answer) => answer === "granted"),
      fine: async () => Notification.permission === "granted",
      async subscribe(key, anew) {
        let over = false;   // from then on nothing new is begun. An address that comes all the same lies there unused, the next «yes» finds it
        const end = new Promise((resolve) => {   // counted second by second: a page that was put away sleeps, and Apple's answer must not lose against that time
          let left = APPLE;
          const clock = setInterval(() => { left -= 1; if (left > 0) return; clearInterval(clock); over = true; resolve(null); }, 1000);
        });
        const { pushManager } = await worker();
        const address = async () => {
          let sub = await pushManager.getSubscription();
          if (sub && !over && (anew || !same(sub, key))) { await sub.unsubscribe(); sub = null; }
          if (over) return null;
          const made = !sub;
          sub = sub || await pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(key) });
          return { sub: sub.toJSON(), made };
        };
        return Promise.race([end, address().catch(() => null)]);
      },
      async plan({ api, day, said }) {
        try {
          const note = { api: new URL(api, home).href, done: day.done ? day.date : "", streak: day.streak, said };
          await (await caches.open(kept)).put(`${home.href.split(/[?#]/)[0]}__today`, new Response(JSON.stringify(note)));
          if (day.done) await close(await worker());
        } catch (e) { /* the worker asks the bot */ }
      },
      async clear() {
        await caches.delete(kept);
        const registration = await navigator.serviceWorker.getRegistration();   // (none: nothing to wait for)
        if (!registration) return;
        await close(registration);
        const sub = await registration.pushManager.getSubscription();
        if (sub) await sub.unsubscribe();
      },
    };
  })();
  const tgUser = () => (inTelegram && tg.initDataUnsafe && tg.initDataUnsafe.user) || null;
  const chosenLanguage = () => {
    if (inTelegram) return "";
    const asked = (/[?&]lang=(en|de|ru|uz)\b/.exec(location.search) || [])[1];   // the bot's link knows the student's language
    if (asked) return asked;
    try { return (/(?:^|; )deus_lang=(en|de|ru|uz)(?:;|$)/.exec(document.cookie) || [])[1] || ""; } catch (e) { return ""; }
  };

  const platform = {
    inTelegram,
    nativeApp,
    /** The Android app's own version, "1.0.12"; "" everywhere else. Builds from before 2026-12-23 only say "1". */
    shellVersion: nativeApp ? (/DEUSLernenApp\/(\S+)/.exec(navigator.userAgent) || [])[1] || "1" : "",
    atLeast,
    /** "ios", "android", "tdesktop", "macos", "web" ... inside Telegram; "" outside. */
    name: inTelegram ? tg.platform || "" : "",
    iphone,          // an iPhone or iPad (also inside Telegram)
    ipad,
    standalone,      // opened from its icon on the Home Screen
    inApp: nativeApp || standalone,   // an app of its own: the Android app or the Home Screen
    browser,
    safariVersion,

    // ---- who is asking: the signed Telegram data the bot checks (src/miniapp.py)
    initData: () => (inTelegram ? tg.initData : ""),
    user: tgUser,
    /** t.me/<bot>?startapp=<param>: where the app was asked to open. */
    startParam: () => (inTelegram && tg.initDataUnsafe ? tg.initDataUnsafe.start_param || null : null),
    language: () => ((tgUser() && tgUser().language_code) || chosenLanguage() || navigator.language || "en").slice(0, 2),
    /** The language tapped before the log-in (the install guide, app/get/). In a cookie, because an iPhone takes the
     *  cookies along when the page goes onto the Home Screen - everything else in the storage stays behind in Safari. */
    keepLanguage(code) {
      if (!inTelegram) quiet(() => { document.cookie = `deus_lang=${code}; path=/; max-age=31536000; SameSite=Lax`; });
    },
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
    /** A t.me link: inside Telegram it opens the chat or the share sheet; outside, a new tab. From an iPhone's Home
     *  Screen a t.me page would open in a little window over the app, so there the Telegram app is called by its own
     *  address (tg://). iOS doesn't say whether that worked, and it may first ask «Open in Telegram?» with the app
     *  still in sight - so nothing else opens by itself: `stuck` is told after 2 s in which the phone never left the
     *  app (the log-in shows a link then), and the next tap on any such button takes the t.me page. */
    openTelegramLink(url, stuck) {
      if (inTelegram) { tg.openTelegramLink(url); return; }
      const address = iphone && standalone ? telegramAddress(url) : null;
      const failed = triedAt > leftAt && Date.now() - triedAt < 60000;
      if (!address || failed) { triedAt = 0; openWindow(url); return; }
      triedAt = Date.now();
      const tried = triedAt;
      if (stuck) setTimeout(() => {   // a timer that comes much later was asleep: the phone was in Telegram
        if (leftAt < tried && triedAt === tried && Date.now() - tried < 6000 && !document.hidden) stuck();
      }, 2000);
      location.href = address;
    },
    /** Any other web page: Telegram's in-app browser, or a new tab. */
    openLink(url) { if (inTelegram) tg.openLink(url); else openWindow(url); },
    /** Back to the chat with the bot: Telegram just closes the app; outside, the chat opens like any t.me link. */
    toChat(url) { if (inTelegram) quiet(() => tg.close()); else platform.openTelegramLink(url); },

    /** Screenshots and screen recording off (on = true) or on again: only the Android app can (FLAG_SECURE through
     *  its DeusScreen plugin, apk/); false where it can't. */
    secureScreen(on) { return nativeCall("secure", { on: Boolean(on) }); },

    /** The clipboard, on a tap (an iPhone asks with its own little «Paste» first). `can` false: no button for it.
     *  The Android app's WebView never allows it. */
    clipboard: {
      can: !inTelegram && !nativeApp && Boolean(navigator.clipboard && navigator.clipboard.readText),
      read: () => navigator.clipboard.readText(),
    },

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
    /** A link to a section or a shortcut of the icon, tapped while the app is open: `handler(name)`. The evening reminder comes this
     *  way too (Android: src "nudge"; an iPhone: from sw.js): `handler(name, true)`, and an exercise that is open stays open. */
    onOpen(handler) {
      if (nativeApp) window.addEventListener("deusopen", (event) => handler(event.open, event.src === "nudge"));
      else if (platform.remind) navigator.serviceWorker.addEventListener("message", (event) => { if (event.data && event.data.deus === "open") handler(event.data.open, true); });
    },

    remind,   // the evening reminder on this phone, or null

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
      box.style.cssText = "position:fixed;top:0;left:0;opacity:0;font-size:16px";   // 16px: an iPhone doesn't zoom in on it
      document.body.appendChild(box);
      box.select();
      box.setSelectionRange(0, text.length);   // an older iPhone selects nothing in a read-only field otherwise
      let there = false;
      try { there = document.execCommand("copy"); } catch (e) { /* no clipboard here */ }
      box.remove();
      return there;
    },
    /** Save a file. True when it was handed over (Telegram's download, 8.0, needs https; a browser's
     *  download link); false when neither works - the caller sends it into the chat instead.
     *  `done(answer)`: Telegram - true / false (the person's choice); the Android app - "saved" (in the gallery),
     *  "shared" (the share sheet, Android 9 and older) or "failed" (an older app, no internet: the caller sends it
     *  into the chat). The app can't use a download link: the WebView hands another host to the browser.
     *  An iPhone outside Telegram gets its share sheet with the picture in it («Save Image»): "shared", false (closed
     *  again), "failed", or "tap" with a function: loading the picture took longer than the phone remembers the tap,
     *  so the function has to be called from a new one. */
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
      if (iphone && !inTelegram && typeof navigator.canShare === "function") {
        const share = (file) => navigator.share({ files: [file] }).then(() => answer("shared"), (error) => {
          if (error && error.name === "AbortError") answer(false);
          else if (error && error.name === "NotAllowedError" && done) done("tap", () => share(file));
          else answer("failed");
        });
        fetch(url)
          .then((response) => { if (!response.ok) throw new Error(String(response.status)); return response.blob(); })
          .then((blob) => {
            const file = new File([blob], name, { type: blob.type || "image/png" });
            if (navigator.canShare({ files: [file] })) return share(file);
            throw new Error("can't share this file");
          })
          .catch(() => answer("failed"));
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

  // For the styles that only count outside Telegram (the last part of app.css)
  if (!inTelegram) {
    if (iphone) document.documentElement.classList.add("ios");
    if (platform.inApp) document.documentElement.classList.add("in-app");
  }

  window.DEUS_PLATFORM = platform;
  if (nativeApp) document.head.appendChild(Object.assign(document.createElement("script"), { src: "native.js?v=2" }));
})();
