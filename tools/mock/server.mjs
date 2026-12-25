#!/usr/bin/env node
// A stand-in for the bot, to open DEUS Lernen in a simulator, an emulator or a browser without the real one.
//
//   node tools/mock/server.mjs            then open http://localhost:8793/app/          (home, no login)
//                                         or        http://localhost:8793/app/?login    (the log-in screen)
//
// Serves this repository like GitHub Pages does (/app/, /app-next/, /assets/ ...) and answers the app's questions
// under /api/ with a made-up student. It never talks to the real bot, and the pages it hands out don't count in
// the website's statistics. No packages needed. See README.md for the codes and the switches.
import crypto from "node:crypto";
import fs from "node:fs";
import http from "node:http";
import https from "node:https";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { RESULTS, Student, WHO, answer, examplePicture, newId } from "./student.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const flag = (name) => args.includes(`--${name}`);
const option = (name, fallback) => { const at = args.indexOf(`--${name}`); return at >= 0 && args[at + 1] !== undefined ? args[at + 1] : fallback; };

if (flag("help")) {
  console.log(fs.readFileSync(path.join(HERE, "README.md"), "utf8"));
  process.exit(0);
}

const PORT = Number(option("port", process.env.MOCK_PORT || 8793));
const HOST = option("host", "127.0.0.1");                              // only this computer; an emulator reaches it through adb reverse
const ROOT = path.resolve(option("root", path.join(HERE, "..", "..")));  // the repository: what the website serves
const APP = path.resolve(option("app", path.join(ROOT, "app")));         // the folder behind /app/ and /app-next/
const LANG = option("lang", "");                                        // else the browser's language
const QUIET = flag("quiet");

// ---- how the bot answers right now: /mock/set changes it while the server runs
const MODES = ["ok", "slow", "error", "silent", "down"];
const usual = () => ({
  answer: MODES.includes(option("answer", "ok")) ? option("answer", "ok") : "ok",
  seconds: Number(option("seconds", 8)),     // how late a slow answer is
  for: option("for", "api"),                 // "api" (every question), "all" (the pages too: no internet at all), or names: "start,wk_result"
  login: option("login", "open"),            // "open", or "closed": the code login isn't there for this person yet
  wait: Number(option("wait", 2)),           // seconds until «the code is in Telegram»
  page: option("page", "app"),               // "app", or "phone": what can this phone do (phone.html), in the app's place
  watch: option("watch", "off"),             // "on": the page says what reaches it (EAR below), here and in /mock/log
  hold: Number(option("hold", 0)),           // seconds a page itself takes to come, as on a slow line
  work: option("work", "off"),               // "on": the page finishes an exercise by itself whenever it is looked at again (WORK below)
  offline: option("offline", "on"),          // "off": the app's off switch for its offline part (app/offline-switch.js) is on
  release: option("release", "1"),           // "2" and so on: a new version of the app is out, the same files under other ?v= numbers (released below)
  remind: option("remind", "none"),          // the evening reminder on the phone: "none" (this bot doesn't know it), "ask" (the question comes under
});                                          // the next result), "on" (it was put on another day; the choice in the settings is there)
let mode = usual();
let students = new Map();     // device (or "" for a page opened without a login) -> Student
let loggedOut = new Set();
let logins = new Map();       // nonce -> { at, wrong }
let tickets = new Map();      // a second device waiting for the teacher -> { at, allow, token }
let calls = [];               // what was asked, for the tests: /mock/log
let heard = [];               // what a watched page said
let last = {};                // ... and its last word about each thing: {screen: {what: "home", at: 1766645295123}, ...}
let worked = [];              // the exercises of a page that finishes them by itself, and how long they were on their way
let again = null;             // /mock/out: every login has run out, except those given since then (a Set of tokens)
const hanging = new Set();    // what hangs in a line without an end (answer=silent&for=all); it breaks off when the line is back

const say = (...words) => { if (!QUIET) console.log(...words); };
const affected = (action) => mode.for === "all" || mode.for === "api" || mode.for.split(",").includes(action);

/** The language of a new student: --lang, else what the browser asks for. */
function language(request) {
  const wanted = LANG || String(request.headers["accept-language"] || "").slice(0, 2).toLowerCase();
  return ["ru", "uz", "de", "en"].includes(wanted) ? wanted : "ru";
}

// ---- logging in outside Telegram. The code decides who comes in, so a test only has to type:
const CODES = {
  123456: { who: "student" },              // Dilnoza, in at once
  111111: { who: "guest" },                // somebody who isn't a DEUS student
  555555: { who: "new" },                  // the very first start: name, level, goal
  999999: { who: "teacher" },
  222222: { who: "student", second: true },   // already uses another phone; the teacher says yes after 6 seconds
  333333: { who: "student", second: false },  // ... and no
  404404: { gone: true },                  // the code has run out
};
const TEACHER_SECONDS = 6;
const NONCE = /^[A-Za-z0-9_-]{16,48}$/, DEVICE = /^[A-Za-z0-9_-]{8,64}$/;
const tokenFor = (who, device) => `mock.${who}.${device}`;   // says who it is, so a restart of this server logs nobody out

const LOGIN = {
  login_wait(body) {
    if (!NONCE.test(String(body.nonce || ""))) return [400, { error: "bad request" }];
    if (mode.login === "closed") return [200, { sent: false, closed: true }];
    if (!logins.has(body.nonce)) logins.set(body.nonce, { at: Date.now(), wrong: 0 });
    return [200, { sent: Date.now() - logins.get(body.nonce).at >= mode.wait * 1000 }];
  },
  login_code(body) {
    if (!NONCE.test(String(body.nonce || "")) || !DEVICE.test(String(body.device || ""))) return [400, { error: "bad request" }];
    const login = logins.get(body.nonce) || { at: Date.now(), wrong: 0 };
    logins.set(body.nonce, login);
    const code = String(body.code || "").replace(/\D/g, ""), row = Object.hasOwn(CODES, code) ? CODES[code] : null;
    if (login.over || (row && row.gone)) return [410, { error: "expired" }];
    if (!row) {
      login.wrong += 1;
      login.over = login.wrong >= 5;
      return login.over ? [410, { error: "expired" }] : [400, { error: "wrong", left: 5 - login.wrong }];
    }
    login.over = true;   // a code works once
    const token = tokenFor(row.who, body.device);
    loggedOut.delete(token);
    if (again) again.add(token);
    if (row.second === undefined) return [200, { token }];
    const ticket = `${newId(8)}.${crypto.randomBytes(32).toString("base64url")}`;
    tickets.set(ticket, { at: Date.now(), allow: row.second, token });
    return [202, { pending: ticket }];
  },
  login_device(body) {
    const waiting = tickets.get(body.ticket);
    if (!waiting) return [410, { error: "expired" }];
    if (body.cancel) { tickets.delete(body.ticket); return [200, { status: "cancelled" }]; }
    if (Date.now() - waiting.at < TEACHER_SECONDS * 1000) return [200, { status: "wait" }];
    tickets.delete(body.ticket);
    return [200, waiting.allow ? { token: waiting.token } : { status: "no" }];
  },
  logout(body) {
    const [, who, device] = TOKEN.exec(String(body.session || "")) || [], student = students.get(`${who}:${device}`);
    if (student) student.hush();
    if (body.session) loggedOut.add(body.session);
    return [200, { ok: true }];
  },
};
const TOKEN = /^mock\.([a-z]+)\.([A-Za-z0-9_-]{8,64})$/;

// ---- the evening reminder on the phone (app/today.js), only with /mock/set?remind=ask or on, and like the bot only for somebody who has logged in
const PUSH = crypto.generateKeyPairSync("ec", { namedCurve: "prime256v1" });   // for the addresses of iPhones: a new pair at every start
const PUSH_KEY = (() => { const { x, y } = PUSH.publicKey.export({ format: "jwk" }); return Buffer.concat([Buffer.from([4]), Buffer.from(x, "base64url"), Buffer.from(y, "base64url")]).toString("base64url"); })();
const bell = (student) => student.remind({ app: student.app, push: PUSH_KEY, asked: mode.remind === "on" });
const hostOf = (sub) => { try { return new URL(sub.endpoint).host; } catch (e) { return "no address"; } };
/** A phone without anybody at it asks how things stand, with its ticket alone. */
function today(body) {
  const student = [...students.values()].find((one) => one.ticket === body.ticket);
  return student ? [200, { remind: bell(student) }] : [410, { error: "expired" }];
}

/** Whose question is it? The student behind the session token; without one the page's own student. */
function studentFor(body, request) {
  let key = "", who = option("who", "student");
  if (body.session) {
    const parts = TOKEN.exec(String(body.session));
    if (!parts || !WHO.includes(parts[1]) || loggedOut.has(body.session) || (again && !again.has(body.session))) return null;
    [, who, key] = parts;
  }
  const id = `${who}:${key}`;
  if (!students.has(id)) students.set(id, new Student(who, language(request)));
  return students.get(id);
}

function api(action, body, request) {
  if (Object.hasOwn(LOGIN, action)) return LOGIN[action](body);
  if (action === "today" && mode.remind !== "none") return today(body);
  const student = studentFor(body, request);
  if (!student) return [401, { error: "log in" }];
  if (mode.remind === "none" || !body.session) return answer(student, action, body);
  if (body.app) student.app = body.app;   // «start» and the choice say which phone it is, a result doesn't
  if (action === "remind_set") return student.setBell(body, body.app) ? [200, { remind: bell(student) }] : [400, { error: "bad request" }];
  const [status, data] = answer(student, action, body);
  return [status, status === 200 && (action === "start" || RESULTS.includes(action)) ? { ...data, remind: bell(student) } : data];
}

/** What a `remind_set` said, for the log: of an address only whose it is. */
const chosen = (body) => ({ ...(body && body.place ? { place: String(body.place) } : {}), ...(body && body.asked ? { asked: true } : {}), ...(body && body.sub ? { address: hostOf(body.sub) } : {}) });

// ---- the pages
const TYPES = { html: "text/html; charset=utf-8", js: "text/javascript; charset=utf-8", mjs: "text/javascript; charset=utf-8", css: "text/css; charset=utf-8", json: "application/json; charset=utf-8",
  webmanifest: "application/manifest+json; charset=utf-8", svg: "image/svg+xml", png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", webp: "image/webp", gif: "image/gif", ico: "image/x-icon",
  woff2: "font/woff2", woff: "font/woff", ttf: "font/ttf", mp3: "audio/mpeg", m4a: "audio/mp4", mp4: "video/mp4", txt: "text/plain; charset=utf-8", xml: "application/xml; charset=utf-8", wasm: "application/wasm" };

/** The file behind an address, or null: never outside the served folders, nothing hidden (.git). */
function fileFor(pathname) {
  let clean;
  try { clean = decodeURIComponent(pathname); } catch (e) { return null; }
  if (clean.includes("\0") || clean.split("/").some((part) => part.startsWith("."))) return null;
  const inApp = /^\/app(?:-next)?(?=\/)/.exec(clean);
  const base = inApp ? APP : ROOT;
  const file = path.join(base, path.normalize(inApp ? clean.slice(inApp[0].length) : clean));
  return file === base || file.startsWith(base + path.sep) ? file : null;
}

const PHONE_WORKER = `self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));
self.addEventListener("fetch", (event) => { if (event.request.url.endsWith("/phone-worker-answer")) event.respondWith(new Response("a service worker answered")); });
`;

/** watch=on: the page tells which taps reach it, where the focus goes, what the clipboard answers, what the phone and its push service
 *  say to the evening reminder and after how long, and how long it stood still; which screen the student sees, what waits to be sent and what
 *  is on the phone for a start without internet. For the moment when a tap does nothing on a phone and nobody can see why. */
const EAR = `<script>(() => {
  const name = (node) => !node || !node.tagName ? String((node && node.nodeName) || "window")
    : node.tagName.toLowerCase() + (node.id ? "#" + node.id : "") + (node.dataset && node.dataset.act ? "[" + node.dataset.act + "]" : "");
  const tell = (line) => { try { navigator.sendBeacon("/mock/heard", (performance.now() / 1000).toFixed(2) + " " + line); } catch (e) { /* then not */ } };
  for (const type of "touchstart touchend touchcancel pointerdown pointerup pointercancel mousedown mouseup click focusin focusout".split(" ")) {
    addEventListener(type, (event) => {
      const at = event.changedTouches ? event.changedTouches[0] : event;
      tell(type + " " + name(event.target) + (at && at.clientX !== undefined ? " at " + Math.round(at.clientX) + "," + Math.round(at.clientY) : "") + (event.isTrusted ? "" : " (by a script)"));
    }, { capture: true, passive: true });
  }
  for (const type of ["focus", "blur"]) addEventListener(type, (event) => { if (event.target === window) tell("window " + type); });
  document.addEventListener("visibilitychange", () => tell("page " + document.visibilityState));
  if (window.visualViewport) visualViewport.addEventListener("resize", () => tell("visible height " + Math.round(visualViewport.height) + " of " + innerHeight));
  addEventListener("error", (event) => tell("error " + event.message));
  addEventListener("unhandledrejection", (event) => tell("nobody caught: " + event.reason));
  const clipboard = window.Clipboard && Clipboard.prototype, read = clipboard && clipboard.readText;
  if (read) clipboard.readText = function () {
    tell("clipboard asked" + (navigator.userActivation ? ", a tap: " + navigator.userActivation.isActive : ""));
    const answer = read.call(this);
    answer.then((text) => tell("clipboard: " + text.length + " characters"), (error) => tell("clipboard refused: " + error));
    return answer;
  };
  // the evening reminder: may we (the phone's own question), is there an address already, and a new one from the push service
  const timed = (owner, what, name, no) => {
    const real = owner && owner[what];
    if (!real) { tell(name + ": this phone can't"); return; }
    owner[what] = function (...given) {
      const from = performance.now(), after = () => " after " + ((performance.now() - from) / 1000).toFixed(1) + " s";
      const word = (value) => (value && value.endpoint ? "an address at " + new URL(value.endpoint).host : value === null ? "none" : String(value));
      tell(name + " asked" + (navigator.userActivation ? ", a tap: " + navigator.userActivation.isActive : ""));
      const answer = real.apply(this, given);
      Promise.resolve(answer).then((value) => tell(name + ": " + word(value) + after()), (error) => { tell(name + " refused: " + error + after()); if (no) no(this); });
      return answer;
    };
  };
  timed(window.Notification, "requestPermission", "permission");
  timed(window.PushManager && PushManager.prototype, "getSubscription", "kept address");
  timed(window.PushManager && PushManager.prototype, "subscribe", "new address", (manager) => {   // and what does the phone think of the permission then?
    const about = (state) => tell("permission then: " + Notification.permission + ", for the push: " + state);
    manager.permissionState({ userVisibleOnly: true }).then(about, about);
  });
  // how it looks to the student: the choice in the settings, the question under a result, and the short message at the bottom
  let reminder = "settings: closed, question: none", toast = null;
  setInterval(() => {
    const word = (one) => (one.dataset.rem || one.dataset.code) + (one.classList.contains("on") ? " chosen" : "") + (one.disabled ? " grey" : "");
    const all = (place) => [...document.querySelectorAll(place + " button")].map(word).join(" | "), card = document.querySelector(".rem-ask");
    const looks = "settings: " + (all(".segment.remind") || "closed") + ", question: " + (card ? all(".rem-ask") || "answered with «" + card.innerText.trim() + "»" : "none");
    if (looks !== reminder) { reminder = looks; tell("reminder, " + looks); }
    if (toast || !document.getElementById("toast")) return;
    toast = document.getElementById("toast");   // from now on it tells every time the app shows it, also the same sentence once more
    const hidden = Object.getOwnPropertyDescriptor(HTMLElement.prototype, "hidden");
    Object.defineProperty(toast, "hidden", { get() { return hidden.get.call(this); }, set(value) { hidden.set.call(this, value); if (!value) tell("message: " + this.textContent); } });
  }, 150);
  // the first ten seconds: how high is the page, and where is the logo of the app's start screen?
  let shape = "", looks = 0;
  const looking = setInterval(() => {
    const box = (node) => (node ? node.getBoundingClientRect() : { top: 0, height: -1 }), high = (node) => Math.round(box(node).height), logo = document.querySelector(".boot-mark");
    const now = "window " + innerHeight + ", html " + high(document.documentElement) + ", body " + high(document.body) + ", #app " + high(document.getElementById("app")) + ", #view " + high(document.getElementById("view"))
      + (logo ? ", the logo's middle at " + Math.round(box(logo).top + box(logo).height / 2) : "");
    if (now !== shape) { shape = now; tell("heights: " + now); }
    if ((looks += 1) > 66) clearInterval(looking);
  }, 150);
  let last = Date.now();
  setInterval(() => { const late = Date.now() - last - 500; last = Date.now(); if (late > 1500) tell("stood still for " + (late / 1000).toFixed(1) + " s"); }, 500);
  // what the student sees, in words, whenever it changes: which screen, the mark «offline», what waits, the answer under an exercise ...
  const there = (selector) => { const node = document.querySelector(selector); return node && !node.closest("[hidden]") ? node : null; };
  const words = (selector) => { const node = there(selector); return node ? node.innerText.trim().replace(/\\s+/g, " ").slice(0, 160) || "(empty)" : "none"; };
  const screen = () => (!there("#view *") ? "nothing yet" : there("#view .goal") ? "home" : there("#view .boot") ? "the mark" : there("#otpInput") ? "the code" : there("#view .login") ? "the log-in" : there("#view .done") ? "a result"
    : there("#view .skel") ? "waiting" : words("#title") + ": " + words("#view").slice(0, 60));
  const waits = () => { try { return JSON.parse(localStorage.getItem("deus.outbox") || "[]").map((item) => item.action + " " + item.body.rid).join(", ") || "nothing"; } catch (e) { return "unreadable"; } };
  const LOOKS = { screen, "offline mark": () => words(".off-pill"), "line under the goal": () => words(".off-wait"), result: () => words("#reward"), "days in a row": () => words("#streak"),
    "log-in says": () => words("#loginStatus"), "waits here": waits, worker: () => (navigator.serviceWorker && navigator.serviceWorker.controller ? "yes" : "no"),
    runs: () => { const node = document.querySelector('script[src*="app.js"]'); return node ? node.getAttribute("src") : "not yet"; } };
  const looked = {};
  setInterval(() => { for (const name of Object.keys(LOOKS)) { const now = LOOKS[name](); if (now !== looked[name] && document.getElementById("view")) { looked[name] = now; tell(name + ": " + now); } } }, 60);
  // ... and what lies on the phone for a start without internet: the app's files, and which of the bot's answers (offline.js). It only reads.
  let kept = "";
  const shelves = async () => {
    let files = 0, answers = "";
    for (const name of window.caches ? await caches.keys() : []) if (name.startsWith("deus-files|") && await caches.has(name)) files += (await (await caches.open(name)).keys()).length;
    const all = indexedDB.databases ? await indexedDB.databases() : [];
    if (all.some((one) => one.name === "deus-offline" && one.version)) answers = await new Promise((resolve) => {
      const ask = indexedDB.open("deus-offline");
      ask.onerror = () => resolve("unreadable");
      ask.onsuccess = () => {
        const store = ask.result, done = (text) => { store.close(); resolve(text); };
        try { const keys = store.transaction("copies").objectStore("copies").getAllKeys(); keys.onsuccess = () => done(keys.result.join(" ")); keys.onerror = () => done("unreadable"); } catch (e) { done("unreadable"); }
      };
    });
    const now = files + " files, answers: " + (answers || "none");
    if (now !== kept) { kept = now; tell("on the phone: " + now); }
  };
  const shelving = () => shelves().catch((error) => tell("on the phone: " + error)).then(() => setTimeout(shelving, 700));
  shelving();
  tell("opened " + location.pathname + location.search + location.hash + ", focus: " + document.hasFocus() + ", the phone says internet: " + navigator.onLine + ", began at " + Math.round(performance.timeOrigin));
})();</script>`;

/** work=on: whenever the app is looked at again it has finished an exercise, at once and once more five seconds later, saved the
 *  way a course saves one (DEUS.core.saveResult). So a phone can come back ten times without anybody tapping through one.
 *  What arrived, and how many milliseconds later, line by line: /mock/work. */
const WORK = `<script>(() => {
  const yes = (what) => (what ? "yes" : "no");
  let round = 0;
  const finish = (when) => {
    const app = window.DEUS && window.DEUS.core;
    if (!app || !app.state.me) { setTimeout(() => finish(when), 250); return; }
    app.saveResult("deck_done", { kind: "articles", right: 5, total: 5, work: { round, when, asked: Date.now(),
      worker: yes(navigator.serviceWorker && navigator.serviceWorker.controller), offline: yes(window.DEUS_OFFLINE) } });
  };
  document.addEventListener("visibilitychange", () => { if (document.hidden) return; round += 1; finish("at once"); setTimeout(() => finish("5 s later"), 5000); });
  finish("start");
})();</script>`;

function arrived({ rid, work }) {
  const line = `${work.when === "start" ? "start" : `round ${Number(work.round)}, ${work.when}`}: ${Date.now() - Number(work.asked)} ms (worker ${work.worker}, offline part ${work.offline})${worked.some((one) => one.rid === rid) ? ", again" : ""}`.slice(0, 200);
  worked.push({ rid, line });
  if (worked.length > 2000) worked.shift();
  say(`[work] ${line}`);
}

function hear(request, response) {
  let line = "";
  request.setEncoding("utf8");
  request.on("data", (part) => { if (line.length < 400) line += part; });
  request.on("end", () => {
    line = line.replace(/[^\x20-\uffff]/g, " ").slice(0, 400);
    heard.push({ at: new Date().toISOString(), line });
    const [, clock, about, what] = /^([\d.]+) ([a-z -]+): (.*)$/.exec(line) || [];
    if (/^[\d.]+ opened /.test(line)) { for (const key of Object.keys(last)) if (Date.now() - last[key].at > 900) delete last[key]; }   // a new page (its lines may overtake each other)
    else if (about && !(last[about] && Date.now() - last[about].at < 900 && Number(clock) < last[about].clock)) last[about] = { what, at: Date.now(), clock: Number(clock) };   // (an older word that arrives a moment after the newer one)
    if (heard.length > 6000) heard.shift();
    say(`[page] ${line}`);
    response.writeHead(204); response.end();
  });
}

/** release=2: a new version of the app. The same files, but every ?v= number is another, as tools/publish_app_next.sh makes them:
 *  that is all a phone sees of a release that changes nothing else. */
function released(file, data) {
  if (mode.release === "1" || !/\.(html|js|css)$/.test(file)) return data;
  const text = data.toString("utf8"), other = `.r${mode.release}`;
  const now = text.replace(/\?v=([0-9]+)/g, (all) => all + other).replace(/\?v=\$\{[A-Za-z_]+\}/g, (all) => all + other);
  return now === text ? data : Buffer.from(now);
}

/** What the pages must not do here: count visitors, or reach the real bot from an address other than localhost. */
function adapt(file, data) {
  if (file.endsWith(".html")) {
    let html = data.toString("utf8").replace(/<!-- Cloudflare Web Analytics\b[^>]*-->[\s\S]*?<!-- End Cloudflare Web Analytics -->\s*/g, "");
    // --hermetic: nothing from other sites at all (fonts, Telegram's script), for a computer without internet
    if (flag("hermetic")) html = html.replace(/<script[^>]*\ssrc="https:[^>]*><\/script>\s*/g, "").replace(/<link[^>]*\shref="https:[^>]*>\s*/g, "");
    if (mode.watch === "on") html = html.replace(/<head>/i, (head) => head + EAR);
    if (mode.work === "on") html = html.replace(/<head>/i, (head) => head + WORK);
    return Buffer.from(html);
  }
  if (file === path.join(APP, "offline-switch.js")) return Buffer.from(data.toString("utf8").replace(/(DEUS_OFFLINE_OFF = )\w+/, `$1${mode.offline === "off"}`));
  if (file === path.join(APP, "config.js")) {
    return Buffer.from(data.toString("utf8").replace(/(\bapi:\s*)"[^"]*"/, '$1"/api/"').replace(/(\bfiles:\s*)"[^"]*"/, '$1"/files/"'));
  }
  return data;
}

/** What the phone itself wants and not the page: the icon, the app's name, the launch pictures. Who fetches them, and when? */
const PHONES_OWN = /\/(icons\/|icon-rgb\/icon\.png$|apple-touch-icon|favicon\.|manifest\.webmanifest$)/;

/** Why does an iPhone sometimes put a letter on the Home Screen instead of our icon? Small pages that differ in one line of their
 *  head, /app/icon-alone/ and so on; the lines are those of app/index.html. Each has a letter of its own (A, M, S, R, P). */
const ICON_PAGES = { alone: "", manifest: '<link rel="manifest" href="manifest.webmanifest">\n', svg: '<link rel="icon" href="/assets/favicon.svg" type="image/svg+xml">\n', rgb: "", plain: "" };

function iconPage(response, kind, file) {
  const name = kind[0].toUpperCase() + kind.slice(1), send = (type, data) => { response.writeHead(200, { "Content-Type": type, "Cache-Control": "no-cache" }); response.end(data); };
  if (file === "icon.png") send("image/png", fs.readFileSync(path.join(HERE, "icon-rgb.png")));   // our icon as ordinary RGB; the app's own has a palette
  else if (file) {   // our manifest, for this page and under its name
    const ours = JSON.parse(fs.readFileSync(path.join(APP, "manifest.webmanifest"), "utf8")), here = `/app/icon-${kind}/`;
    send(TYPES.webmanifest, JSON.stringify({ ...ours, id: here, start_url: here, scope: here, name, short_name: name, icons: ours.icons.map((icon) => ({ ...icon, src: `/app/${icon.src}` })) }));
  } else {
    send(TYPES.html, `<!doctype html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n<title>${name}</title>\n`
      + `${ICON_PAGES[kind]}<link rel="apple-touch-icon" href="${kind === "rgb" ? "icon.png" : `/app/icons/apple-touch-icon.png?${kind}`}">\n</head>\n<body><h1>Icon page: ${kind}</h1></body>\n</html>\n`);
  }
}

function page(request, response, url) {
  if (PHONES_OWN.test(url.pathname)) response.on("finish", () => say(`[file] ${new Date().toISOString().slice(11, 19)} ${response.statusCode} ${url.pathname}${url.search}   ${(request.headers["user-agent"] || "?").slice(0, 70)}`));
  if (url.pathname === "/") { response.writeHead(302, { Location: "/app/" }); response.end(); return; }
  if (url.pathname.startsWith("/files/")) {   // the certificate's download
    response.writeHead(200, { "Content-Type": "image/png", "Access-Control-Allow-Origin": "*" });
    response.end(examplePicture());
    return;
  }
  if (/^\/app(-next)?\/phone-worker\.js$/.test(url.pathname)) {   // phone.html: does a service worker run here?
    response.writeHead(200, { "Content-Type": TYPES.js, "Cache-Control": "no-store" });
    response.end(PHONE_WORKER);
    return;
  }
  const trial = /^\/app\/icon-([a-z]+)\/(manifest\.webmanifest|icon\.png)?$/.exec(url.pathname);
  if (trial && Object.hasOwn(ICON_PAGES, trial[1])) { iconPage(response, trial[1], trial[2]); return; }
  let file = mode.page === "phone" && /^\/app(-next)?\/$/.test(url.pathname) ? path.join(HERE, "phone.html") : fileFor(url.pathname);
  let info = file && fs.statSync(file, { throwIfNoEntry: false });
  if (info && info.isDirectory()) {
    if (!url.pathname.endsWith("/")) { response.writeHead(301, { Location: `${url.pathname}/${url.search}` }); response.end(); return; }
    file = path.join(file, "index.html");
    info = fs.statSync(file, { throwIfNoEntry: false });
  }
  if (!info || !info.isFile()) { response.writeHead(404, { "Content-Type": TYPES.txt }); response.end("not found"); return; }
  const data = released(file, adapt(file, fs.readFileSync(file)));
  const headers = { "Content-Type": TYPES[path.extname(file).slice(1).toLowerCase()] || "application/octet-stream",
    "Cache-Control": "no-cache", ETag: `"${crypto.createHash("sha1").update(data).digest("base64url")}"`, "Accept-Ranges": "bytes" };
  if (request.headers["if-none-match"] === headers.ETag) { response.writeHead(304, headers); response.end(); return; }
  // Safari asks for sound and video in pieces and plays nothing without them.
  const range = /^bytes=(\d*)-(\d*)$/.exec(request.headers.range || "");
  if (range && (range[1] || range[2])) {
    const from = range[1] ? Number(range[1]) : Math.max(0, data.length - Number(range[2]));
    const to = range[1] && range[2] ? Math.min(Number(range[2]), data.length - 1) : data.length - 1;
    if (from > to || from >= data.length) { response.writeHead(416, { "Content-Range": `bytes */${data.length}` }); response.end(); return; }
    response.writeHead(206, { ...headers, "Content-Range": `bytes ${from}-${to}/${data.length}`, "Content-Length": to - from + 1 });
    response.end(request.method === "HEAD" ? undefined : data.subarray(from, to + 1));
    return;
  }
  response.writeHead(200, { ...headers, "Content-Length": data.length });
  response.end(request.method === "HEAD" ? undefined : data);
}

// ---- the switches, by address so that a test (or a finger) can reach them:
//   /mock/set?answer=slow&seconds=8&for=start&then=/app/     /mock/reset?then=/app/?login     /mock/log     /mock/work
//   /mock/set?page=phone&then=/app/     (phone.html in the app's place: what can this phone do?)
function control(response, url) {
  const ask = url.searchParams;
  const send = (value) => { response.writeHead(200, { "Content-Type": TYPES.json, "Cache-Control": "no-store" }); response.end(`${JSON.stringify(value, null, 1)}\n`); };
  if (url.pathname === "/mock/log") { const since = ask.get("since") || "", news = (list) => (since ? list.filter((one) => one.at >= since) : list), people = [...students.values()].map(({ who, streak, today: done, xpWeek }) => ({ who, streak, today: done, week: xpWeek })); send({ mode, last: Object.fromEntries(Object.entries(last).map(([about, { what }]) => [about, what])), people, calls: news(calls), heard: news(heard), audio: [...students.values()].map((student) => student.audio).filter(Boolean) }); return; }
  if (url.pathname === "/mock/work") {
    response.writeHead(200, { "Content-Type": TYPES.txt, "Cache-Control": "no-store" });
    response.end(worked.map((one) => `${one.line}\n`).join(""));
    if (ask.has("clear")) worked = [];
    return;
  }
  if (url.pathname === "/mock/note") { say(`[walk] ${new Date().toISOString().slice(11, 23)} ${(ask.get("text") || "").slice(0, 200)}`); send({ ok: true }); return; }
  if (url.pathname === "/mock/out") again = new Set();
  else if (url.pathname === "/mock/reset") {
    mode = usual();
    [students, loggedOut, logins, tickets, calls, heard, worked, again, last] = [new Map(), new Set(), new Map(), new Map(), [], [], [], null, {}];
  } else if (url.pathname === "/mock/set") {
    if (MODES.includes(ask.get("answer"))) mode.answer = ask.get("answer");
    for (const key of ["seconds", "wait", "hold"]) if (ask.has(key) && Number(ask.get(key)) >= 0) mode[key] = Number(ask.get(key));
    for (const key of ["for", "login", "page", "watch", "work", "offline", "remind"]) if (ask.get(key)) mode[key] = ask.get(key);
    if (/^\w{1,20}$/.test(ask.get("release") || "")) mode.release = ask.get("release");
  } else { response.writeHead(404); response.end("not found"); return; }
  if (mode.answer !== "silent") for (const one of hanging) one.destroy();
  say(`[mock] ${JSON.stringify(mode)}`);
  const then = ask.get("then");
  if (then && /^\/(?!\/)/.test(then)) { response.writeHead(302, { Location: then, "Cache-Control": "no-store" }); response.end(); return; }
  send(mode);
}

/** The answer, the way the bot is supposed to be right now. `write` sends it. */
function weather(action, response, write) {
  if (mode.answer === "ok" || !affected(action)) { write(); return; }
  say(`[mock] ${action}: ${mode.answer}`);
  if (mode.answer === "slow") setTimeout(write, mode.seconds * 1000);
  else if (mode.answer === "error") { response.writeHead(500, { "Content-Type": TYPES.json, "Access-Control-Allow-Origin": "*" }); response.end('{"error": "server error"}'); }
  else if (mode.answer === "down") response.destroy();   // the connection just ends: no internet
  // "silent": nothing ever comes
}

function handle(request, response) {
  const url = new URL(request.url, "http://localhost");
  if (url.pathname === "/mock/heard" && request.method === "POST") { hear(request, response); return; }
  if (url.pathname.startsWith("/mock/")) { control(response, url); return; }
  if (mode.for === "all" && ["down", "silent"].includes(mode.answer)) {   // no internet at all, or a line that hangs: whatever they ask
    say(`[mock] ${mode.answer}: ${request.method} ${url.pathname}${url.search}`);
    if (mode.answer === "down") { response.destroy(); return; }
    hanging.add(response);
    response.on("close", () => hanging.delete(response));
    return;
  }
  if (!url.pathname.startsWith("/api/")) {
    if (request.method !== "GET" && request.method !== "HEAD") { response.writeHead(405); response.end(); return; }
    if (mode.hold && /(\/|\.html)$/.test(url.pathname)) setTimeout(() => page(request, response, url), mode.hold * 1000);
    else page(request, response, url);
    return;
  }
  const action = url.pathname.slice(5);
  const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "*" };
  if (request.method === "OPTIONS") { response.writeHead(204, cors); response.end(); return; }
  if (request.method !== "POST") { weather("", response, () => { response.writeHead(405, cors); response.end(); }); return; }   // «is there internet?» (look in offline.js): not while the bot is away
  const parts = [];
  let size = 0;
  request.on("data", (part) => { size += part.length; if (size > 24e6) request.destroy(); else parts.push(part); });
  request.on("end", () => {
    let body = null;
    try { body = JSON.parse(Buffer.concat(parts).toString("utf8") || "{}"); } catch (e) { /* answered below */ }
    weather(action, response, () => {
      let status = 400, data = { error: "invalid JSON body" };
      if (body && typeof body === "object" && !Array.isArray(body)) {
        try { [status, data] = api(action, body, request); }
        catch (error) { console.error(error); [status, data] = [500, { error: String(error.message) }]; }
      }
      calls.push({ at: new Date().toISOString(), action, status, ...(body && body.rid ? { rid: body.rid } : {}), ...(body && body.step ? { step: body.step } : {}), ...(action === "remind_set" ? { remind: chosen(body) } : {}) });
      if (calls.length > 2000) calls.shift();
      if (body && body.work && status === 200) arrived(body);
      if (action !== "usage") say(`${status} ${action}${action === "remind_set" ? ` ${JSON.stringify(chosen(body))}` : ""}${status >= 400 ? ` ${JSON.stringify(data)}` : ""}`);
      response.writeHead(status, { "Content-Type": TYPES.json, "Cache-Control": "no-store", ...cors });
      response.end(JSON.stringify(data));
    });
  });
}

// https with your own certificate (--cert, --key): the app under its real address in a simulator. With --secure PORT it
// comes next to the plain address, from the same student (--port stays http), without it --port itself is https.
const paper = option("cert", "") && option("key", "") ? { cert: fs.readFileSync(option("cert")), key: fs.readFileSync(option("key")) } : null;
const SECURE = Number(option("secure", 0));
const fail = (error) => { console.error(`The stand-in can't start: ${error.message}`); process.exit(1); };
const plain = !paper || SECURE;
// a phone that doesn't trust the certificate, or gives up before it has asked for anything: no request would show that
const secure = () => https.createServer(paper, handle).on("tlsClientError", (error, socket) => say(`[tls] ${new Date().toISOString().slice(11, 19)} ${error.code || error.message}   ${socket.servername || "no name"}`));
(plain ? http.createServer(handle) : secure()).on("error", fail).listen(PORT, HOST, () => {
  const at = `${plain ? "http" : "https"}://localhost:${PORT}`;
  console.log(`DEUS Lernen with a stand-in for the bot: ${at}/app/   (the log-in screen: ${at}/app/?login, code 123456)`);
});
if (paper && SECURE) secure().on("error", fail).listen(SECURE, HOST, () => console.log(`... and with your certificate on port ${SECURE}`));
for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => process.exit(0));
