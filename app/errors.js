/* DEUS Lernen - tells the bot when the app breaks on someone's phone (its action "app_error"), and knows where the
   app runs. Loaded first, before the styles and every other script, and written in old JavaScript on purpose: a phone
   too old for app.js is exactly the one that has to be able to say so.

   Sent: the browser's own error text, file and line, the name of the screen, system and versions, and a random number
   that tells one phone from another. Nothing anybody typed, no name, no key; the bot cleans the text once more.
   At most five per start, the same one once. It shows nothing, stops nothing, and never reports itself. */
(function () {
  "use strict";

  var MOST = 5, WAIT = 1200, FRAMES = 6, PHONE_KEY = "deus.errors";
  var API = "https://mw2c5sew2c.execute-api.ap-south-1.amazonaws.com/Prod/app/";   // until config.js is there
  // No connection, something the person stopped, a sound the browser won't start by itself, a harmless remark, or
  // another site's script that says nothing: not the app breaking.
  var HARMLESS = /failed to fetch|load failed|network ?error|(network|internet) connection|timed out|abort|cancell?ed|notallowed|resizeobserver loop|^(uncaught )?script error/i;
  var waiting = [], seen = {}, count = 0, timer = 0;

  /** Whatever goes wrong in here stays in here. */
  function quiet(fn) {
    return function (value) { try { return fn(value); } catch (e) { return undefined; } };
  }

  // ---- where the app runs
  function place() {
    var tg = window.Telegram && window.Telegram.WebApp, shell = window.Capacitor, P = window.DEUS_PLATFORM;
    if ((tg && tg.initData) || /[#&]tgWebAppData=/.test(location.hash)) return { app: "telegram" };
    var name = shell && typeof shell.getPlatform === "function" ? shell.getPlatform() : "";
    var build = /DEUSLernenApp\/(\d[\d.]*)/.exec(navigator.userAgent);   // the Android app says so itself, before any other script is there
    var found = { app: name === "ios" || navigator.standalone === true ? "iphone" : name === "android" || build ? "android" : "web" };
    var version = (P && (typeof P.shellVersion === "function" ? P.shellVersion() : P.shellVersion)) || (build && build[1]);
    if (typeof version === "string" && /^\d{1,4}(\.\d{1,6}){0,3}$/.test(version)) found.ver = version;
    return found;
  }

  /** "Android 10, Chrome 83" */
  function system() {
    var ua = navigator.userAgent || "", found = "", i, m;
    var systems = [[/Android (\d+)/, "Android"], [/(?:iPhone|iPad|iPod).*? OS (\d+(?:_\d+)?)/, "iOS"], [/Windows/, "Windows"], [/Macintosh/, "Mac"], [/Linux/, "Linux"]];
    var browsers = [[/SamsungBrowser\/(\d+)/, "Samsung"], [/(?:Firefox|FxiOS)\/(\d+)/, "Firefox"], [/(?:Chrome|CriOS)\/(\d+)/, "Chrome"], [/Version\/(\d+)/, "Safari"]];
    for (i = 0; i < systems.length && !found; i++) {
      if ((m = systems[i][0].exec(ua))) found = systems[i][1] + (m[1] ? " " + m[1].replace("_", ".") : "");
    }
    for (i = 0; i < browsers.length; i++) {
      if ((m = browsers[i][0].exec(ua))) return (found ? found + ", " : "") + browsers[i][1] + " " + m[1];
    }
    return found;
  }

  /** The ?v= number of app.js: which version of the page this is. */
  function page() {
    var list = document.getElementsByTagName("script");
    for (var i = 0; i < list.length; i++) {
      var m = /\/app\.js\?v=([0-9a-f.]{1,20})/.exec(list[i].src);
      if (m) return m[1];
    }
    return "";
  }

  /** A random number, made with the first error and used for nothing else: two phones or one twice? */
  function phone() {
    try {
      var id = localStorage.getItem(PHONE_KEY);
      if (!id || !/^[a-z0-9]{16}$/.test(id)) {
        id = "";
        while (id.length < 16) id += Math.random().toString(36).slice(2);
        id = id.slice(0, 16);
        localStorage.setItem(PHONE_KEY, id);
      }
      return id;
    } catch (e) { return ""; }   // storage is blocked: the bot goes by the address then
  }

  // ---- what broke
  function file(url) {
    var path = String(url || "").split(/[?#]/)[0];
    return path.slice(path.lastIndexOf("/") + 1);
  }
  function fromHere(url) { return String(url || "").indexOf(location.origin + "/") === 0; }
  /** One of the app's own files - not a browser extension, not a line another program put into the page. */
  function own(url) { return fromHere(url) && /\.js$/.test(file(url)) && file(url) !== "errors.js"; }

  /** The stack as ["wkStep@app.js:1204:17", ...]; `own`: one of the app's own files is in it. */
  function frames(stack) {
    var lines = String(stack || "").split("\n"), found = { list: [], own: false };
    for (var i = 0; i < lines.length; i++) {
      var m = /^\s*(?:at )?(?:async |new )*(.*?)[@( ]*([a-z][a-z0-9+.-]*:\/\/[^\s()]+):(\d+):(\d+)\)?\s*$/i.exec(lines[i]);
      if (!m) continue;
      found.any = true;
      if (own(m[2])) found.own = true;
      if (found.list.length < FRAMES) found.list.push((/^[\w$.<>]{1,40}$/.test(m[1]) ? m[1] + "@" : "") + (file(m[2]) || "page") + ":" + m[3] + ":" + m[4]);
    }
    return found;
  }

  /** Without what could be somebody's words: text in quotes, and what follows an address. */
  function clean(text) {
    return String(text).slice(0, 2000).replace(/"[\s\S]*"/g, "\"…\"").replace(/([a-z]+:\/\/[^\s?#'"]*)[?#][^\s'"]*/gi, "$1").slice(0, 300);
  }

  function note(kind, message, where, stack) {
    message = clean(message || "");
    var key = [kind, message, where].join("|");
    if (!message || HARMLESS.test(message) || seen[key] || count >= MOST) return;
    seen[key] = true;
    count += 1;
    var login = document.body && document.body.classList.contains("login-open");
    waiting.push({ kind: kind, message: message, where: where, stack: stack, screen: login ? "login" : errors.screen });
    clearTimeout(timer);
    timer = setTimeout(quiet(send), WAIT);   // a moment later the page knows more about itself, and the start is through
  }

  /** A script or a style that didn't come. Missing on the site or lost on the way? The site is asked. */
  function lost(node) {
    var url = node.tagName === "SCRIPT" ? node.src : node.tagName === "LINK" && /stylesheet/i.test(node.rel) ? node.href : "";
    if (!url || /cloudflareinsights/.test(url)) return;
    var say = function (what) { note("load", (file(url) || "page") + ": " + what, "", []); };
    if (!fromHere(url)) { say("did not load"); return; }
    fetch(url, { method: "HEAD", cache: "no-store" }).then(
      quiet(function (answer) { say(answer.ok ? "did not load" : "HTTP " + answer.status); }), quiet(function () { say("did not load"); }));
  }

  // ---- sending: on its own, or when the app is put away
  function send() {
    clearTimeout(timer);
    var here = place(), local = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
    var address = (local ? "/api/" : (window.DEUS_APP && window.DEUS_APP.api) || API) + "app_error";
    while (waiting.length) {
      var report = waiting.shift(), sent = false;
      report.platform = here.app;
      report.version = here.ver || "";
      report.page = page();
      report.system = system();
      report.phone = phone();
      var body = JSON.stringify(report);
      try { sent = navigator.sendBeacon(address, new Blob([body], { type: "text/plain" })); } catch (e) { /* the old way */ }
      if (!sent) fetch(address, { method: "POST", headers: { "Content-Type": "text/plain" }, body: body, keepalive: true }).then(null, function () {});
    }
  }

  window.addEventListener("error", quiet(function (event) {
    var node = event.target;
    if (node && node !== window && node.tagName) { lost(node); return; }
    var stack = frames(event.error && event.error.stack);
    if (!own(event.filename) && !stack.own) return;
    note("error", event.message, own(event.filename) ? file(event.filename) + ":" + (event.lineno || 0) + ":" + (event.colno || 0) : stack.list[0], stack.list);
  }), true);   // true: a file that didn't load says so only to whoever listens early

  window.addEventListener("unhandledrejection", quiet(function (event) {
    var reason = event.reason;
    if (!reason || typeof reason.message !== "string" || reason.status === 401) return;   // 401: logged out, the app knows
    var stack = frames(reason.stack);
    if (stack.any && !stack.own) return;
    note("promise", (reason.name || "Error") + ": " + reason.message, stack.list[0] || "", stack.list);
  }));

  window.addEventListener("pagehide", quiet(send));
  document.addEventListener("visibilitychange", quiet(function () { if (document.hidden) send(); }));

  /** For app.js: `screen` is the name of the screen that is open; place() is {app, ver} for the statistics. */
  var errors = window.DEUS_ERRORS = { screen: "start", place: quiet(place) };
})();
