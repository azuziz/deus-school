/* DEUS Lernen - Telegram Mini App. Plain JS, no build step.
   All course material and progress come from the bot's API (src/miniapp.py in the bot repo);
   this file only draws screens. Texts: i18n.js. Addresses: config.js. */
(() => {
  "use strict";

  const CFG = window.DEUS_APP || {};
  const P = window.DEUS_PLATFORM;   // every Telegram call goes through platform.js (it falls back outside Telegram)
  const LOCAL = ["localhost", "127.0.0.1"].includes(location.hostname);
  const IN_TELEGRAM = P.inTelegram;
  const TODAY = window.DEUS_TODAY || null;   // today.js: the evening reminder on this phone; never inside Telegram
  const OFFLINE = window.DEUS_OFFLINE || null;   // offline.js: what the phone keeps for a start without internet; never inside Telegram
  const API = LOCAL ? "/api/" : CFG.api;
  const FILES = LOCAL ? "/files/" : CFG.files || "";   // certificate downloads (miniapp.file_response)
  const ROUND_GAP_BAD = 3;    // a card rated "didn't know" comes back after this many others
  const ROUND_GAP_UNSURE = 6; // "not sure" a little later (same numbers as the chat's decks)
  const TYPING_VERBS = 10;

  const $ = (id) => document.getElementById(id);
  const view = $("view");
  const state = { lang: "en", me: null, content: null };
  const stack = [];
  let handlers = {};
  let keys = null;   // a keyboard handler for the current view (laptop), cleared on every render
  let leaving = null; // what the current view does when another one is drawn (a course saves a half-done round)
  let swipe = null;   // what a sideways swipe does on the current view ({prev, next}), cleared on every render

  // ------------------------------------------------------------------ helpers
  const esc = (value) => String(value == null ? "" : value).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const LANGS = ["en", "de", "ru", "uz"];

  function t(key, vars) {
    const row = window.DEUS_I18N[key];
    let text = row ? row[LANGS.indexOf(state.lang)] || row[0] : key;
    if (vars) {
      // A word after a number takes its form from it: {n:упражнение|упражнения|упражнений} (Russian:
      // 1 / 2-4 / 5-20, 21 like 1, 22 like 2), {n:minute|minutes} (1 / the rest).
      text = text.replace(/\{(\w+):([^{}]+)\}/g, (all, name, forms) => (name in vars ? plural(Number(vars[name]), forms.split("|")) : all));
      for (const name in vars) text = text.split(`{${name}}`).join(vars[name]);
    }
    return text;
  }

  function plural(n, forms) {
    if (forms.length < 3) return forms[n === 1 ? 0 : forms.length - 1];
    const one = n % 10, ten = n % 100;
    return forms[one === 1 && ten !== 11 ? 0 : one >= 2 && one <= 4 && (ten < 12 || ten > 14) ? 1 : 2];
  }

  function shuffle(list) {
    const a = list.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  const haptic = (kind) => P.haptic(kind);

  let toastTimer = 0;
  function toast(text) {
    const node = $("toast");
    node.textContent = text;
    node.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { node.hidden = true; }, 3200);
  }

  // Outside Telegram the app sends the session token from the code login instead (loginScreen, app_login.py).
  const keep = {   // this device's own keys; never in the way when storage is blocked
    get: (key) => { try { return localStorage.getItem(key); } catch (e) { return null; } },
    set: (key, value) => { try { localStorage.setItem(key, value); } catch (e) { /* private mode */ } },
    drop: (key) => { try { localStorage.removeItem(key); } catch (e) { /* private mode */ } },
  };
  const SESSION_KEY = "deus.session", DEVICE_KEY = "deus.device";
  let session = IN_TELEGRAM ? null : keep.get(SESSION_KEY);
  const randomId = (bytes) => {
    const raw = new Uint8Array(bytes);
    crypto.getRandomValues(raw);
    return btoa(String.fromCharCode(...raw)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  };
  /** This device, for the login (one device per person builds on it): made once, kept. */
  function deviceId() {
    let id = keep.get(DEVICE_KEY);
    if (!id || !/^[A-Za-z0-9_-]{8,64}$/.test(id)) { id = randomId(16); keep.set(DEVICE_KEY, id); }
    return id;
  }
  /** How the teacher sees this device when a second one asks to log in («Android · Chrome»). */
  function deviceName() {
    const ua = navigator.userAgent || "";
    const os = /Android/i.test(ua) ? "Android" : /iPhone/.test(ua) ? "iPhone"
      : /iPad/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1) ? "iPad"
      : /Windows/.test(ua) ? "Windows" : /Macintosh/.test(ua) ? "Mac" : /CrOS/.test(ua) ? "Chromebook" : /Linux/.test(ua) ? "Linux" : "";
    const native = window.Capacitor && typeof window.Capacitor.isNativePlatform === "function" && window.Capacitor.isNativePlatform();
    if (native || (P.standalone && P.iphone)) return `DEUS app · ${os || "phone"}`;
    const browser = /SamsungBrowser/.test(ua) ? "Samsung Internet" : /YaBrowser/.test(ua) ? "Yandex" : /OPR\/|Opera/.test(ua) ? "Opera"
      : /Edg/.test(ua) ? "Edge" : /Firefox|FxiOS/.test(ua) ? "Firefox" : /CriOS|Chrome/.test(ua) ? "Chrome" : /Safari/.test(ua) ? "Safari" : "";
    return [os, browser].filter(Boolean).join(" · ") || "Browser";
  }
  const who = () => (session ? { initData: "", session } : { initData: P.initData() });
  /** Android app, iPhone app or browser, for the statistics (errors.js); inside Telegram the bot knows it anyway. */
  const runsWhere = () => (session && window.DEUS_ERRORS ? DEUS_ERRORS.place() : {});

  /** A question to the bot. Outside Telegram offline.js stands in between: a time limit, and the phone's copy of an answer. */
  const api = (action, body) => (OFFLINE ? OFFLINE.api(action, body) : askBot(action, body));

  async function askBot(action, body, signal) {
    const turn = TODAY && TODAY.asking();
    const response = await fetch(API + action, {
      method: "POST",
      headers: { "Content-Type": "text/plain" }, // a "simple" request: no CORS preflight round trip
      body: JSON.stringify({ ...who(), ...(body || {}) }),
      ...(signal ? { signal } : {}),
    });
    const data = await response.json().catch(() => ({}));
    if (response.status === 401 && data.error === "replaced" && session) loggedOutHere(data.by);
    if (!response.ok) {
      const error = new Error(data.error || `HTTP ${response.status}`);
      error.status = response.status;
      error.data = data;   // why the bot refused (e.g. the class schedule's {error: "busy", name, at, end})
      throw error;
    }
    if (TODAY) TODAY.answered(action, data, turn);
    return data;
  }

  // ------------------------------------------------------------------ saving results
  // A finished exercise must never get lost. It goes into an outbox on this phone first and leaves
  // it only once the bot has stored it (or refused it for good, e.g. a locked lesson). Without a
  // connection it stays there and is sent on the next start. Every result has its own id ("rid")
  // and the time it was done ("at"): the bot never counts the same id twice (session/receipts.py)
  // and counts a late one for the day it was done (miniapp._done_at), so the streak survives too.
  const OUTBOX_KEY = "deus.outbox";
  const OUTBOX_MAX_DAYS = 30;   // the bot remembers ids for 45 days (receipts.TTL_SECONDS)
  let outboxMemory = [];

  function outboxRead() {
    try {
      const list = JSON.parse(localStorage.getItem(OUTBOX_KEY) || "[]");
      return Array.isArray(list) ? list : [];
    } catch (e) { return outboxMemory; }
  }

  function outboxWrite(list) {
    outboxMemory = list;
    try { localStorage.setItem(OUTBOX_KEY, JSON.stringify(list)); } catch (e) { /* private mode: kept in memory */ }
    P.keep(OUTBOX_KEY, list.length ? JSON.stringify(list) : "");   // the Android app's own copy
  }

  /** At the start of the Android app: what only its own copy still knows comes back (the bot counts an id once). */
  async function outboxRestore() {
    let kept = [];
    try { kept = JSON.parse((await P.kept(OUTBOX_KEY)) || "[]"); } catch (e) { return; }
    const here = outboxRead(), known = new Set(here.map((item) => item.body && item.body.rid));
    const lost = Array.isArray(kept) ? kept.filter((item) => item && item.body && item.body.rid && !known.has(item.body.rid)) : [];
    if (lost.length) outboxWrite([...lost, ...here].sort((a, b) => (a.body ? a.body.at : 0) - (b.body ? b.body.at : 0)));
  }

  const outboxDrop = (rid) => outboxWrite(outboxRead().filter((item) => !item.body || item.body.rid !== rid));
  const newRid = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  // Worth sending again: no connection, a server error, or an expired Telegram signature (the app
  // was left open for a day) - not a refusal like "lesson locked".
  const retryable = (error) => !error.status || error.status >= 500 || error.status === 401;

  // Results go out one after the other, oldest first: yesterday's before today's (the days in a row), a lesson's before the
  // one of the lesson it opens. One that hangs is given up after SEND_LIMIT and sent again later; its id makes that safe.
  const SEND_LIMIT = 15000, SEND_SHOWN = 8000, SEND_HURRY = 800;
  let sending = null, line = Promise.resolve();
  const inLine = (work) => { const turn = line.then(work, work); line = turn.catch(() => {}); return turn; };

  /** {result} when the bot answered, {error, keep} when not. `clock` is the phone's time now: the bot can tell how long ago
   *  the exercise was done even when this clock is wrong (miniapp._done_at). */
  async function sendResult(item) {
    const stop = window.AbortController ? new AbortController() : null, call = sending = { since: Date.now(), stop: () => { if (stop) stop.abort(); } };
    const timer = setTimeout(call.stop, SEND_LIMIT);
    try { return { result: await askBot(item.action, { ...item.body, clock: Math.floor(Date.now() / 1000) }, stop ? stop.signal : undefined) }; }
    catch (error) { return { error, keep: retryable(error) }; }
    finally { clearTimeout(timer); if (sending === call) sending = null; }
  }
  /** Somebody goes on practising while a result still has no answer: that line is dead, the next try gets a new one. */
  function hurry() {
    const call = sending;
    if (call) setTimeout(() => { if (sending === call) call.stop(); }, Math.max(0, SEND_HURRY - (Date.now() - call.since)));
  }

  const forTheDay = (action, body) => !(action === "lid_result" && body.partial);   // an exercise for the streak (miniapp._reward)
  /** Store a finished exercise. The bot's answer, or null when there is nothing new to show
   *  (kept for later, refused, or already stored before - then the app re-reads its progress). */
  async function saveResult(action, body) {
    if (TODAY && forTheDay(action, body)) TODAY.exercise();
    if (OFFLINE) return OFFLINE.save(action, body);
    const item = { action, body: { ...body, rid: newRid(), at: Math.floor(Date.now() / 1000) }, ...(state.me && state.me.acct ? { acct: state.me.acct } : {}) };
    outboxWrite([...outboxRead(), item]);
    hurry();
    let told = false;
    const later = () => { if (!told) toast(t("saved_later")); told = true; }, slow = setTimeout(later, SEND_SHOWN);
    let caughtUp = false;
    const sent = await inLine(async () => {
      const older = await sendOlder(item.body.rid);
      caughtUp = older.stored > 0;
      if (older.stopped) return { keep: true };
      const own = await sendResult(item);
      return own.error && older.left ? { keep: true } : own;   // a refusal may only mean that an older one isn't there yet
    });
    clearTimeout(slow);
    if (sent.keep) { later(); return null; }
    outboxDrop(item.body.rid);
    if (caughtUp || (sent.result && sent.result.duplicate)) refreshMe();
    if (sent.error) toast(t("err_save"));
    return sent.result && !sent.result.duplicate ? sent.result : null;
  }

  /** What waits, oldest first, up to the result `until`: {stored, left: the bot had trouble with some, stopped: no connection}. */
  async function sendOlder(until) {
    let stored = 0, left = false;
    const oldest = Date.now() / 1000 - OUTBOX_MAX_DAYS * 86400;
    for (const item of outboxRead()) {
      if (item.body && item.body.rid === until) break;
      if (item.acct && state.me && item.acct !== state.me.acct) continue;   // somebody else's, who used this phone: it waits for them
      if (!item.body || !(item.body.at > oldest)) { outboxDrop(item.body && item.body.rid); continue; }
      const sent = await sendResult(item);
      if (sent.keep && !(sent.error.status >= 500)) return { stored, left: true, stopped: true };
      if (sent.keep || (sent.error && left)) { left = true; continue; }   // the bot's own trouble doesn't hold up the others
      outboxDrop(item.body.rid);
      if (sent.result) stored += 1;
    }
    return { stored, left, stopped: false };
  }

  /** Send what is still waiting. Answers how many arrived. */
  function flushOutbox() {
    if (OFFLINE) return OFFLINE.flush();
    return inLine(() => sendOlder().then((sent) => sent.stored));
  }

  /** Progress changed behind the app's back (a late result went through): read it again. */
  async function refreshMe() {
    if (OFFLINE) return OFFLINE.refresh();
    try {
      const fresh = await api("start");
      Object.assign(state.me, fresh);
      drawStreak();
      if (["home", "progress"].includes(current().view)) show();
    } catch (e) { /* the next start reads it */ }
  }

  async function loadContent() {
    if (!state.content) state.content = await api("content");
    return state.content;
  }

  // ------------------------------------------------------------------ navigation
  const TABS = ["home", "progress", "school"];

  function current() { return stack[stack.length - 1]; }

  // ---- where the student stopped: the app reopens there, and each tile reopens its section there.
  // `open` is the screen the app was closed on (the screens below the home screen; empty on it);
  // `paths` keeps, per section, the deepest screen last gone *into* - walking back out with Back
  // doesn't erase it. Exercises in progress aren't kept: one reopens on the screen it was started from.
  const PLACE_KEY = "deus.place";
  const DOORS = ["bonus", "courses"];   // folders on the home screen: what counts is the section inside
  const SECTIONS = ["verbs", "grammar", "vocab", "wk", "rm", "spr"];   // separate courses add theirs (DEUS.course)
  const KEPT_VIEWS = ["verbs", "part", "grammar", "topic", "vocab", "wk", "wkLevel", "wkLesson", "rm", "rmLevel", "rmExam", "rmList", "spr"];
  const cloud = P.cloud;
  let place = { open: [], paths: {}, topic: null };
  let placeTimer = 0;

  function parsePlace(text) {
    try {
      const saved = JSON.parse(text);
      if (saved && typeof saved === "object") return { open: Array.isArray(saved.open) ? saved.open : [], paths: saved.paths || {}, topic: saved.topic || null };
    } catch (e) { /* not ours */ }
    return null;
  }

  /** This phone's copy first; on a new phone, the copy Telegram keeps for the account. */
  function readPlace() {
    let local = null;
    try {
      local = parsePlace(localStorage.getItem(PLACE_KEY));
      const level = !local && localStorage.getItem("deus.wk.level"); // the older, Wortkiste-only memory
      if (level) local = { open: [], paths: { wk: [{ view: "wk", params: {} }, { view: "wkLevel", params: { level } }] }, topic: null };
    } catch (e) { /* private mode */ }
    if (local || !cloud) return Promise.resolve(local);
    return new Promise((resolve) => {
      const timer = setTimeout(() => resolve(null), 800);
      try {
        cloud.getItem(PLACE_KEY, (error, value) => { clearTimeout(timer); resolve(error ? null : parsePlace(value)); });
      } catch (e) { clearTimeout(timer); resolve(null); }
    });
  }

  function writePlace() {
    const text = JSON.stringify(place);
    try { localStorage.setItem(PLACE_KEY, text); } catch (e) { /* private mode */ }
    clearTimeout(placeTimer);
    if (cloud) placeTimer = setTimeout(() => { try { cloud.setItem(PLACE_KEY, text, () => {}); } catch (e) { /* older clients */ } }, 1500);
  }

  function notePlace(forward) {
    if (!stack.length || stack[0].view !== "home") return; // the other tabs don't move the place
    const below = [];
    for (const entry of stack.slice(1)) {
      if (DOORS.includes(entry.view)) continue;   // a doorway: the section inside is what is kept
      if (!KEPT_VIEWS.includes(entry.view)) break;
      below.push({ view: entry.view, params: entry.params });
    }
    place.open = below;
    if (forward && below.length) place.paths[below[0].view] = below;
    writePlace();
  }

  /** Is this saved screen still there for this person (access, lessons and topics can change)? */
  function placeOk(entry) {
    const me = state.me, p = (entry && entry.params) || {};
    const lesson = () => { const level = wkLevel(p.level); return me.student && level && level.ready ? level : null; };
    switch (entry && entry.view) {
      case "verbs": case "grammar": return true;
      case "part": return me.verbs.parts.some((part) => part.part === p.part) && verbOpen(me, p.part);
      case "topic": return me.grammar.topics.some((topic) => topic.id === p.id);
      case "vocab": return Boolean(me.student || me.booster);   // a guest has it in the DEUS Sprechen free days
      case "wk": case "spr": return Boolean(me.student);
      case "rm": case "rmLevel": case "rmExam": case "rmList": return true;   // the exam phrases are open to everyone
      case "wkLevel": return Boolean(lesson());
      case "wkLesson": return Boolean(lesson() && lesson().lessons.some((item) => item.n === p.lesson && item.open));
      default: {
        const course = COURSES.find((item) => item.kept.includes(entry && entry.view));
        return Boolean(course && course.placeOk(entry));
      }
    }
  }

  function keptPath(entries) {
    const path = [];
    if (!Array.isArray(entries) || !entries.length || !SECTIONS.includes(entries[0] && entries[0].view)) return path;
    for (const entry of entries) {
      if (!placeOk(entry)) break;
      path.push({ view: entry.view, params: { ...entry.params } });
    }
    return path;
  }

  /** Open a section from its tile: straight to where it was left, with Back leading up from there. */
  function enter(section) {
    const path = keptPath(place.paths[section]);
    if (!path.length) return go(section);
    stack.push(...path);
    render(true);
  }

  // ------------------------------------------------------------------ usage statistics
  // For the teacher's statistics (src/usage.py): how often each section is opened and how long it
  // is really used. Time only counts while the app is on screen and was touched in the last
  // USAGE_IDLE_MS. Sent about once a minute and when the app goes to the background.
  const USAGE_IDLE_MS = 2 * 60 * 1000;
  const USAGE_SEND_MS = 60 * 1000;
  const usage = { section: null, since: Date.now(), touched: Date.now(), pending: {} };

  /** The section on screen, as usage.APP_SECTIONS names it. */
  function sectionNow() {
    if (!stack.length) return null;
    const views = stack.map((entry) => entry.view);
    if (views.includes("stats")) return "stats";
    if (views.includes("fb")) return "feedback";
    if (views.includes("club")) return "club";
    if (views.includes("about")) return "profile";
    if (views.includes("typing")) return "typing";
    if (stack.some((entry) => entry.view === "deck" && entry.params.kind === "supertest")) return "supertest";
    const first = stack.slice(1).find((entry) => !DOORS.includes(entry.view)) || stack[1];
    if (first && DOORS.includes(first.view)) return first.view;
    if (!first) return views[0];   // home, progress, school
    if (first.view === "deck") return "verbs";
    if (first.view === "quiz") return first.params.kind;   // articles, prepositions
    if (first.view.startsWith("ladder")) return first.params.game === "art" ? "articles" : "prepositions";
    if (["verbs", "part"].includes(first.view)) return "verbs";
    if (["grammar", "topic", "round"].includes(first.view)) return "grammar";
    if (["vocab", "words"].includes(first.view)) return "vocab";
    if (first.view.startsWith("wk")) return "wk";
    if (first.view === "spr") return "spr";   // the phrases and the Booster opened while preparing count here too
    if (first.view.startsWith("rm")) return "rm";
    if (first.view === "wb") return "wb";
    const course = COURSES.find((item) => first.view in item.views);
    return course ? course.id : views[0];
  }

  function usageAdd(section, uses, ms) {
    const item = usage.pending[section] || (usage.pending[section] = [0, 0]);
    item[0] += uses;
    item[1] += ms;
  }

  /** Book the time since the last tick to the section that was on screen. */
  function usageTick() {
    const now = Date.now();
    if (usage.section) usageAdd(usage.section, 0, Math.max(0, Math.min(now, usage.touched + USAGE_IDLE_MS) - usage.since));
    usage.since = now;
  }

  function usageNote() {
    const section = sectionNow();
    if (section === usage.section) return;
    usageTick();
    usage.section = section;
    if (section) usageAdd(section, 1, 0);
  }

  // ---- the event log (events.py): every screen shown, with the one before it - how people find things.
  // It goes along with the usage report. Ids and levels only, never anything typed.
  const EVENT_COURSES = ["lid", "classes", "kaskade"];   // the separate courses that count in DEUS's numbers
  const EVENT_PARAMS = ["level", "lesson", "n", "id", "kind", "part", "game", "round", "topic", "step"];
  const evQueue = [];
  let evLast = { sign: "", view: "" };

  function noteView(entry, forward) {
    const course = COURSES.find((item) => entry.view in item.views);
    if (course && !EVENT_COURSES.includes(course.id)) return;
    const p = { v: entry.view };
    for (const key of EVENT_PARAMS) {
      const value = (entry.params || {})[key];
      if (Number.isFinite(value) || (typeof value === "string" && /^[A-Za-z0-9_:.#+-]{1,40}$/.test(value))) p[key] = value;
    }
    const sign = JSON.stringify(p);
    if (sign === evLast.sign) return;   // the same screen drawn again with new data: not a new visit
    if (evLast.view) {
      p.from = evLast.view;
      if (!forward) p.back = true;
    }
    evLast = { sign, view: entry.view };
    evQueue.push({ e: "view", p, at: Date.now() });
    if (evQueue.length > 60) evQueue.shift();
  }

  /** Where the app was opened from, for the event log: a bot button's ?src=, a t.me link's start parameter, or direct. */
  function openSource() {
    const param = P.startParam();
    const src = new URLSearchParams(location.search).get("src") || (param ? `link_${param}` : "direct");
    return String(src).toLowerCase().replace(/[^a-z0-9_]/g, "").slice(0, 24) || "direct";
  }

  function usageSend(leaving) {
    if (!state.me) return;
    usageTick();
    const sections = {};
    for (const [key, [uses, ms]] of Object.entries(usage.pending)) {
      const seconds = Math.round(ms / 1000);
      if (uses || seconds) sections[key] = [uses, seconds];
    }
    usage.pending = {};
    const ev = evQueue.splice(0);
    if (!Object.keys(sections).length && !ev.length) return;
    const report = { ...(ev.length ? { sections, ev } : { sections }), ...runsWhere() };
    if (leaving && navigator.sendBeacon) {
      const body = JSON.stringify({ ...who(), ...report });
      if (navigator.sendBeacon(API + "usage", new Blob([body], { type: "text/plain" }))) return;
    }
    api("usage", report).catch(() => { evQueue.unshift(...ev.slice(-30)); });
  }

  for (const name of ["pointerdown", "keydown", "scroll"]) {
    document.addEventListener(name, () => { usage.touched = Date.now(); }, { passive: true, capture: true });
  }
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) usageSend(true);
    else usage.since = usage.touched = Date.now();
  });
  window.addEventListener("pagehide", () => usageSend(true));
  setInterval(() => { if (!document.hidden) usageSend(false); }, USAGE_SEND_MS);

  // ---- Tasks without screenshots (ROADMAP step 14). In the Android app their screen is protected (no screenshots,
  // no screen recording, blank in the recent-apps list); in Telegram or a browser, which can't do that, the task
  // says it is only in the app. Which tasks: NO_SHOT (the owner decides; docs/app_plan/REVIEW.md). For now only the
  // teacher meets it (NO_SHOT_FOR), so students see nothing new.
  const NO_SHOT = {
    wkStep: (params) => params.step === "test" || params.step === "final",   // a Wortkiste lesson test, the final test
    lidExam: () => true,                                                     // the LiD exam simulation
  };
  const NO_SHOT_FOR = () => Boolean(state.me && state.me.teacher);
  let secured = false;

  /** On an iPhone's Home Screen nobody can switch screenshots off, so there the test opens with the student's name and
   * the time running faintly across the whole screen: easy to read on a passed-on picture, not in the way of the test. */
  function nameAcross(on) {
    const old = $("nameAcross");
    if (old) old.remove();
    if (!on) return;
    const now = new Date(), two = (n) => String(n).padStart(2, "0");
    const line = `${state.me.name || t("dev_h")} · ${two(now.getDate())}.${two(now.getMonth() + 1)}. ${two(now.getHours())}:${two(now.getMinutes())}`;
    const wide = 60 + line.length * 10;
    const layer = document.createElement("div");
    layer.id = "nameAcross";
    layer.setAttribute("aria-hidden", "true");
    layer.innerHTML = `<svg width="100%" height="100%"><defs><pattern id="nameTile" width="${wide}" height="150" patternUnits="userSpaceOnUse" patternTransform="rotate(-24)">
        <text x="10" y="45">${esc(line)}</text><text x="${10 - wide / 2}" y="120">${esc(line)}</text><text x="${10 + wide / 2}" y="120">${esc(line)}</text></pattern></defs>
        <rect width="100%" height="100%" fill="url(#nameTile)"/></svg>`;
    document.body.appendChild(layer);
    toast(t("ip_name_note"));
  }

  /** True when this screen is a no-screenshot task that can't be done here: the «only in the app» screen is drawn. */
  function noShot(entry) {
    const rule = NO_SHOT[entry.view];
    const protect = Boolean(rule && rule(entry.params || {}) && NO_SHOT_FOR());
    const named = P.iphone && P.standalone;
    if (protect !== secured) { secured = protect; P.secureScreen(protect); nameAcross(protect && named); }
    if (!protect || P.nativeApp || named) return false;
    title("DEUS Lernen");
    view.className = "noshot-view";
    view.innerHTML = `<div class="noshot">
        <span class="noshot-art" aria-hidden="true"><span class="dev-phone new"><span class="dev-screen">${DEUS_MARK}</span>
          <b class="noshot-lock"><svg viewBox="0 0 24 24"><rect x="5" y="10.5" width="14" height="10" rx="2.6" fill="currentColor"/><path d="M8.2 10.5V8a3.8 3.8 0 0 1 7.6 0v2.5" fill="none" stroke="currentColor" stroke-width="2.2"/></svg></b></span></span>
        <h2>${esc(t("noshot_h"))}</h2>
        <p class="lead">${esc(keepDash(t("noshot_b")))}</p>
        <div class="noshot-bottom">
          <button class="btn" type="button" data-act="ok">${esc(t("noshot_ok"))}</button>
          <p class="fine">${esc(keepDash(t("noshot_fine")))}</p>
        </div>
      </div>`;
    handlers = { ok: () => { haptic("tap"); back(); } };
    return true;
  }

  function show() { render(false); }

  // Outside Telegram the app opens from the phone's copy of the last start answer (offline.js); the bot's own answer comes
  // a moment later. These screens draw nothing but state.me, so they can be drawn again with it.
  const DRAWN_FROM_ME = ["home", "progress", "school", "courses", "verbs", "wk", "wkLevel", "wkLesson"];
  /** The same screen again, with newer numbers: nothing moves under a finger. */
  function showQuietly() {
    const at = [...view.querySelectorAll("[data-act]")].find((node) => node.getBoundingClientRect().bottom > innerHeight / 3);
    const mark = at && JSON.stringify(at.dataset), top = at && at.getBoundingClientRect().top, y = window.scrollY;
    show();
    const same = at && [...view.querySelectorAll("[data-act]")].find((node) => JSON.stringify(node.dataset) === mark);
    window.scrollTo(0, y + (same && y ? same.getBoundingClientRect().top + y - top : 0));
  }
  async function newMe(fresh) {
    const entry = current(), before = entry && JSON.stringify([state.me, state.lang]);
    Object.assign(state.me, fresh);
    openBefore = openKeys(state.me);
    if (state.me.language !== state.lang) setLanguage(state.me.language);
    await loadCourses(state.me);
    drawStreak();
    if (!entry || JSON.stringify([state.me, state.lang]) === before || !DRAWN_FROM_ME.includes(entry.view)) return;
    await OFFLINE.calm(500, true);
    if (current() === entry) showQuietly();
  }

  function render(forward) {
    const entry = current();
    if (window.DEUS_ERRORS) DEUS_ERRORS.screen = entry.view;
    if (leaving) {
      const last = leaving;
      leaving = null;
      try { last(); } catch (e) { /* never in the way of the next screen */ }
    }
    handlers = {};
    keys = null;
    swipe = null;
    view.className = "";
    if (flagWord) wkFlag(null);
    if (!noShot(entry)) VIEWS[entry.view](entry.params || {}, entry);
    window.scrollTo(0, 0);
    const root = stack.length === 1 && TABS.includes(entry.view);
    $("tabs").hidden = !root;
    document.body.classList.toggle("has-tabs", root);
    for (const button of $("tabs").querySelectorAll("button")) button.classList.toggle("on", button.dataset.tab === entry.view);
    if (P.back.available) {
      if (stack.length > 1) P.back.show(); else P.back.hide();
      $("back").hidden = true;
    } else {
      $("back").hidden = stack.length <= 1;
    }
    drawStreak();
    notePlace(forward);
    usageNote();
    noteView(entry, forward);
  }

  function go(name, params) { stack.push({ view: name, params: params || {} }); render(true); }

  // ---- a sideways swipe, where a screen allows it (the Wortkiste lessons): the page follows the finger a
  // little, and a clear sideways pull brings the one before (pulled to the right) or after (to the left).
  // Up and down stays a scroll; the screen edges are left to the phone.
  let drag = null;
  view.addEventListener("touchstart", (event) => {
    const point = event.touches[0];
    drag = swipe && event.touches.length === 1 && point.clientX > 24 && point.clientX < window.innerWidth - 24
      ? { x: point.clientX, y: point.clientY, side: false } : null;
  }, { passive: true });
  view.addEventListener("touchmove", (event) => {
    if (!drag) return;
    const dx = event.touches[0].clientX - drag.x, dy = event.touches[0].clientY - drag.y;
    if (!drag.side) {
      if (Math.abs(dy) > 12 && Math.abs(dy) >= Math.abs(dx)) { drag = null; return; }   // a scroll
      drag.side = Math.abs(dx) > 12;
    }
    if (drag.side) view.style.transform = `translateX(${dx * 0.35}px)`;
  }, { passive: true });
  function dragEnd(event) {
    const was = drag;
    drag = null;
    if (!was || !was.side) return;
    const point = (event.changedTouches && event.changedTouches[0]) || { clientX: was.x };
    const dx = point.clientX - was.x;
    view.style.transition = "transform .18s ease";
    view.style.transform = "";
    setTimeout(() => { view.style.transition = ""; }, 200);
    if (swipe && event.type === "touchend" && Math.abs(dx) > 70) (dx < 0 ? swipe.next : swipe.prev)();
  }
  view.addEventListener("touchend", dragEnd, { passive: true });
  view.addEventListener("touchcancel", dragEnd, { passive: true });
  function back() { if (stack.length > 1) { stack.pop(); show(); } }
  /** Back to the screen `name` further up (after a change made a few screens deep); one back without it. */
  function backTo(name) {
    const at = stack.map((entry) => entry.view).lastIndexOf(name);
    if (at < 0) { back(); return; }
    stack.length = at + 1;
    show();
  }
  function tab(name) { stack.length = 0; go(name); }
  // The Android app's back button: a screen back, then from another tab to the home tab, then out (P.back.onAndroid).
  // On the log-in screens it is their own «Back» where there is one (the code, «not open yet»), else out.
  P.back.onAndroid(() => {
    if (document.body.classList.contains("login-open")) {
      const button = view.querySelector(".login-back");
      if (button) { button.click(); return true; }
      return false;
    }
    if (!stack.length) return false;
    if (stack.length > 1) { back(); return true; }
    if (current().view !== "home") { tab("home"); return true; }
    return false;
  });
  function swap(name, params) { stack.pop(); go(name, params); }
  // A title that doesn't fit (German and Uzbek ones are long: «Themen für den Sprachclub») steps
  // down to a smaller size before it gets cut with «…».
  function title(text) {
    $("title").textContent = text;
    fitTitle();
    requestAnimationFrame(fitTitle);   // again once the screen is drawn: the back button may come back after this, and
  }                                    // the box then returns to its old size, which the ResizeObserver doesn't report
  function fitTitle() {
    const node = $("title");
    node.classList.remove("long", "two");
    if (node.scrollWidth > node.clientWidth + 1) node.classList.add("long");
    if (node.scrollWidth > node.clientWidth + 1) node.classList.add("two");   // a big font setting: two lines
  }
  // measured again when the bar around it changes (the streak chip appears, the phone turns); the
  // smaller size doesn't change the title's box, so this can't loop
  if (window.ResizeObserver) new ResizeObserver(() => fitTitle()).observe($("title"));

  // The big German word on a card: a long noun («Gleichberechtigung») gets a little smaller until it fits on
  // its line, instead of breaking in the middle of the word (a big font setting on Android makes this happen
  // with shorter words too). It scales by `zoom`, so it works the same whatever size the screen's CSS gives it;
  // a word that doesn't fit even at 60 % still breaks as before. Runs whenever the screen's content changes.
  const FIT_WORDS = ".card-word, .typing-word, .card-de, .fam-show-de, .wkx-face b, .hl-name b";
  function fitWords() {
    for (const node of view.querySelectorAll(FIT_WORDS)) {
      node.style.zoom = "";
      const box = node.parentElement, css = getComputedStyle(box);
      let room = box.clientWidth - parseFloat(css.paddingLeft) - parseFloat(css.paddingRight);
      if (node.matches(".hl-name b")) room -= 30;   // the arrow next to the name of the level
      if (!node.clientWidth || room <= 0) continue;
      node.style.overflowWrap = "normal";   // unbroken, the longest word sets the width (the card grows with it)
      // measured before zooming: until Chrome 128 (and in Safari) a zoomed element tells its width in its own, zoomed pixels
      const wide = node.getBoundingClientRect().width;
      if (wide > room + 1) node.style.zoom = Math.max(0.6, Math.floor((20 * (room - 1)) / wide) / 20).toFixed(2);
      node.style.overflowWrap = "";
    }
    for (const tiles of view.querySelectorAll(".sx-chips, .fmx-steps")) {   // two columns, or one where the words don't fit side by side
      const slide = tiles.closest(".sx-slide");   // (it is what gets too wide: everything inside grows with the tiles)
      tiles.classList.remove("one");
      if (slide && slide.scrollWidth > slide.clientWidth + 1) tiles.classList.add("one");
    }
  }
  let fitQueued = false;
  const fitSoon = () => { if (!fitQueued) { fitQueued = true; requestAnimationFrame(() => { fitQueued = false; fitWords(); }); } };
  new MutationObserver(fitSoon).observe(view, { childList: true, subtree: true, characterData: true });   // its own zoom is an attribute: no loop
  window.addEventListener("resize", fitSoon);
  window.addEventListener("deusfont", () => { fitSoon(); fitTitle(); });   // the Android app: the phone's font size changed
  if (document.fonts) document.fonts.addEventListener("loadingdone", () => { fitSoon(); fitTitle(); });   // the title too: measured in the fallback font

  // The language switch: four names in one row, or two rows of two when a name would be cut (a big font
  // setting on Android). Two rows don't make a button narrower, so measuring again can't loop.
  function fitSegment(node) {
    if (!node) return;
    const fit = () => {
      node.classList.remove("two");
      if ([...node.children].some((button) => button.scrollWidth > button.clientWidth + 1)) node.classList.add("two");
    };
    fit();
    if (window.ResizeObserver) new ResizeObserver(fit).observe(node);
  }

  // The streak at the top: 🧊 while today has no exercise yet, 🔥 once it has. A tap explains it.
  function drawStreak() {
    const node = $("streak");
    const progress = state.me && state.me.progress;
    node.hidden = !progress || !progress.streak;
    if (progress) {
      const lit = Boolean(progress.practised_today);
      node.textContent = `${lit ? "🔥" : "🧊"} ${progress.streak}`;
      node.classList.toggle("today", lit);
      node.classList.toggle("cold", !lit);
      node.title = node.ariaLabel = t("fire_title");
    }
  }

  // ---- waiting for the bot. A screen shows its own shape in soft grey (a list, an exercise card, the
  // statistics) - only after a moment, so a quick answer never flickers. After LOAD_SLOW a calm line says the
  // connection is slow; after LOAD_GIVE_UP the screen offers «try again», and still draws the answer if it
  // comes after all. Back online on that screen, it tries again by itself.
  const LOAD_SLOW = 6000, LOAD_GIVE_UP = 25000;
  const skelLine = (width, cls) => `<i class="sk${cls ? ` ${cls}` : ""}" style="width:${width}"></i>`;
  const skelRow = (k) => `<div class="sk-row"><i class="sk sk-dot"></i><span>${skelLine(["58%", "44%", "66%", "50%", "40%"][k % 5], "sk-b")}${skelLine(["34%", "52%", "28%", "40%", "46%"][k % 5])}</span></div>`;
  const SKELETONS = {
    list: () => `<div class="sk-text">${skelLine("92%")}${skelLine("64%")}</div><div class="sk-box sk-list">${[0, 1, 2, 3, 4].map(skelRow).join("")}</div>`,
    card: () => `<i class="sk sk-bar"></i><div class="sk-box sk-card">${skelLine("26%")}${skelLine("62%", "sk-h")}${skelLine("44%")}</div>
      <div class="sk-pills">${[0, 1, 2, 3].map(() => `<i class="sk sk-pill"></i>`).join("")}</div>`,
    stats: () => `<div class="sk-tiles">${[0, 1, 2].map(() => `<div class="sk-box sk-tile">${skelLine("50%", "sk-h")}${skelLine("70%")}</div>`).join("")}</div>
      <div class="sk-box sk-chart">${[46, 70, 38, 84, 58, 92, 64].map((h) => `<i class="sk" style="height:${h}%"></i>`).join("")}</div>
      <div class="sk-box sk-list">${[0, 1].map(skelRow).join("")}</div>`,
  };
  const skeleton = (shape) => `<div class="skel" aria-busy="true">${(SKELETONS[shape] || SKELETONS.list)()}
    <p class="skel-slow" role="status" hidden>${esc(t("load_slow"))}</p></div>`;
  const NET_ICON = `<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M8 19.5a23 23 0 0 1 32 0M14 26a14 14 0 0 1 20 0M20 32.5a5.5 5.5 0 0 1 8 0" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round"/><circle cx="24" cy="38.5" r="2.6" fill="currentColor"/><path d="M9 8.5l30 31" fill="none" stroke="var(--bg-alt)" stroke-width="7" stroke-linecap="round"/><path d="M9 8.5l30 31" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round"/></svg>`;
  let loadNow = null;   // the newest loading(): older ones never draw over it

  /** The screen when the bot can't be reached (or the Telegram signature ran out: err_auth). */
  function loadFailed(error) {
    // no status: no answer at all (the phone's internet); a status: the server answered, so the internet
    // is fine and the Wi-Fi sign would send the student to fix the wrong thing
    const net = !error.status, auth = error.status === 401;
    view.innerHTML = `<div class="load-err"${net ? " data-net" : ""}>${net ? `<span class="load-err-icon">${NET_ICON}</span>` : ""}
      <p>${esc(t(net ? "err_net" : auth ? "err_auth" : "err_server"))}</p>
      <button class="btn" type="button" data-act="retry">${esc(t("retry"))}</button></div>`;
    handlers = { retry: (tapped) => { if (tapped) haptic("tap"); show(); } };
  }
  // back online: the same as «try again», without the tap's vibration
  window.addEventListener("online", () => { if (view.querySelector(".load-err[data-net]") && handlers.retry) handlers.retry(); });

  /** Show the screen's shape ("list", "card" or "stats"), run `load()`, then `draw(result)` if the student is
   *  still on this screen. */
  async function loading(entry, load, draw, shape) {
    const token = {};
    loadNow = token;
    view.innerHTML = skeleton(shape);
    const mine = () => loadNow === token && current() === entry;
    const slow = setTimeout(() => { const line = mine() && view.querySelector(".skel-slow"); if (line) line.hidden = false; }, LOAD_SLOW);
    const giveUp = setTimeout(() => { if (mine() && view.querySelector(".skel")) loadFailed({}); }, LOAD_GIVE_UP);
    try {
      const result = await load();
      if (mine()) draw(result);
    } catch (error) {
      if (mine()) loadFailed(error);
    } finally {
      clearTimeout(slow);
      clearTimeout(giveUp);
    }
  }

  /** For exercise screens on a laptop: 1-9 press the n-th answer (or card rating), Enter or Space the main button. */
  function choiceKeys(event) {
    const press = (node) => { if (node) { event.preventDefault(); node.click(); } };
    if (/^[1-9]$/.test(event.key)) {
      press(view.querySelectorAll('[data-act="pick"]:not(:disabled), [data-act="rate"]')[Number(event.key) - 1]);
    } else if (event.key === "Enter" || event.key === " ") {
      press(view.querySelector('[data-act="next"], button[data-act="reveal"], [data-act="check"]:not(:disabled), [data-act="done"]'));
    }
  }

  document.addEventListener("keydown", (event) => {
    if (keys && !event.repeat && !event.ctrlKey && !event.metaKey && !event.altKey && !/INPUT|TEXTAREA|SELECT/.test(event.target.tagName)) keys(event);
  });
  view.addEventListener("click", (event) => {
    const node = event.target.closest("[data-act]");
    if (!node || node.disabled) return;
    const handler = handlers[node.dataset.act];
    if (handler) handler(node.dataset, node);
  });
  $("back").addEventListener("click", back);
  $("streak").addEventListener("click", () => { if (state.me && current() && current().view !== "fire" && current().view !== "tourOne") { haptic("tap"); openFire(); } });
  // Typing an answer: the phone's keyboard takes half the screen, so while an input in an exercise
  // has the focus the card shrinks to its text (CSS #view.session.kb) and stays above the keyboard.
  view.addEventListener("focusin", (event) => {
    if (event.target.matches("input") && view.classList.contains("session")) view.classList.add("kb");
  });
  view.addEventListener("focusout", () => {
    setTimeout(() => { if (!view.contains(document.activeElement) || !document.activeElement.matches("input")) view.classList.remove("kb"); }, 50);
  });
  $("tabs").addEventListener("click", (event) => {
    const button = event.target.closest("[data-tab]");
    if (button) { haptic("tap"); tab(button.dataset.tab); }
  });

  // ------------------------------------------------------------------ small pieces
  const levelLabel = (code) => (code === "never" ? t("lvl_never") : String(code || "").toUpperCase());

  function row(act, data, main, sub, right, mark) {
    const attrs = Object.entries(data || {}).map(([key, value]) => ` data-${key}="${esc(value)}"`).join("");
    return `<button class="row" type="button" data-act="${act}"${attrs}>
      ${mark ? `<span class="mark ${mark.cls || ""}">${esc(mark.text)}</span>` : ""}
      <span class="row-text"><b>${esc(main)}</b>${sub ? `<small>${esc(sub)}</small>` : ""}</span>
      ${right ? `<span class="row-right">${right}</span>` : ""}
      <svg class="chev" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>
    </button>`;
  }

  // A progress line fills faster at the start and slower near the end: half the way fills three
  // quarters of the line (1 - (1 - p)²), so the goal always feels close. The numbers next to it
  // stay exact. `linear` for a line that has its percentage written next to it.
  const eased = (done, total) => (total ? 100 * (1 - Math.pow(1 - Math.min(Math.max(done, 0), total) / total, 2)) : 0);
  const bar = (done, total, linear) => `<span class="meter"><i style="width:${total ? (linear ? Math.round((100 * done) / total) : eased(done, total).toFixed(1)) : 0}%"></i></span>`;

  function openChat(start) {
    const link = `https://t.me/${CFG.bot}${start ? `?start=${start}` : ""}`;
    if (start) P.openTelegramLink(link); else P.toChat(link);
  }

  function openSite(path) {
    const url = CFG.site + path;
    P.openLink(url);
  }

  async function deckDone(kind, part, score) {
    const before = levelShares();
    const result = await saveResult("deck_done", { kind, ...(part ? { part } : {}), ...(score || {}) });
    if (!result) return;
    state.me.progress = result.progress;
    if (result.learned) state.me.verbs.learned = result.learned;
    drawStreak();
    showReward(result.reward, before, ["verbs", "typing", "supertest", "mistakes"].includes(kind) ? "verbs:" : null);
  }

  // ---- rewards: what a finished exercise brought (gamify.py in the bot decides the numbers).
  // The order of the hooks: the daily goal (streak) first, then "one more" with the standing
  // against the other learners, then the 50 % / 100 % milestones of a course level.
  /** done/total of every course level the student can work through, keyed "section:level". */
  function levelShares() {
    const me = state.me, shares = {};
    shares["verbs:"] = { name: t("verbs"), done: me.verbs.learned.length, total: me.verbs.parts.length };
    for (const level of me.grammar.levels) {
      const topics = me.grammar.topics.filter((topic) => topic.level === level);
      shares[`grammar:${level}`] = { name: `${t("grammar")} ${level}`, done: topics.filter((topic) => me.grammar.done[topic.id]).length, total: topics.length };
    }
    if (me.student) for (const level of me.wortkiste.levels) {
      if (level.ready) shares[`wk:${level.id}`] = { name: `Wortkiste ${level.label}`, done: level.lessons.filter((lesson) => lesson.passed).length, total: level.lessons.length };
    }
    for (const game of Object.keys(me.ladder || {})) {
      for (const level of me.ladder[game].levels) {
        shares[`${game}:${level.id}`] = { name: `${LADDER[game].name()} ${level.id.toUpperCase()}`, done: passedRounds(level, me.ladder[game].pass), total: level.rounds.length };
      }
    }
    return shares;
  }

  /** The milestone just crossed between two levelShares(), if any: 100 % beats 50 %. */
  function milestone(before) {
    const after = levelShares();
    let best = null;
    for (const key in after) {
      const now = after[key], then = before[key];
      if (!then || !now.total || now.done <= then.done) continue;
      if (now.done === now.total) return { full: true, ...now };
      if (2 * now.done >= now.total && 2 * then.done < now.total) best = { full: false, ...now };
    }
    return best;
  }

  /** Fill the reward box of the done screen that is showing now (if the student is still on it). */
  // Guests climb level by level (students and the trial week have everything): grammar up to their
  // own level, and the next one once GUEST_PASS of the topics of the last open level have a result of
  // GUEST_PASS % or more; a verb level once the one before is learned. Nothing opened ever closes:
  // what is open is worked out from results, and results only grow.
  const GUEST_PASS = 80;
  const grammarPassed = (me, level) => {
    const topics = me.grammar.topics.filter((topic) => topic.level === level);
    return { done: topics.filter((topic) => (me.grammar.done[topic.id] || {}).best >= GUEST_PASS).length, total: topics.length };
  };
  function grammarOpen(me) {
    const levels = me.grammar.levels;
    if (me.student) return levels;
    const own = String((me.progress && (me.progress.level_check || me.progress.level)) || "").toUpperCase();
    let top = Math.max(0, levels.indexOf(own));
    while (top < levels.length - 1) {
      const { done, total } = grammarPassed(me, levels[top]);
      if (!total || done * 100 < total * GUEST_PASS) break;
      top += 1;
    }
    return levels.slice(0, top + 1);
  }
  const verbOpen = (me, part) => me.student || part === 1 || me.verbs.learned.includes(part) || me.verbs.learned.includes(part - 1);
  const openKeys = (me) => [...grammarOpen(me).map((level) => `grammar:${level}`), ...me.verbs.parts.filter((part) => verbOpen(me, part.part)).map((part) => `verbs:${part.part}`)];
  let openBefore = null;   // what was open when the last result came in

  function showReward(reward, before, key) {
    const box = $("reward");
    if (!box || !reward) return;
    const after = key ? levelShares()[key] : null;
    const from = before && key && before[key] ? before[key].done : after && after.done;
    const game = state.me.progress.game;
    if (game) Object.assign(game, { today: reward.today, xp_week: reward.xp_week, xp_total: reward.xp_total, shields: reward.shields, ahead: reward.ahead });
    const lines = [];
    if (reward.shield_used) lines.push(esc(t("rw_spark_used")));
    if (reward.goal_reached_now) lines.push(`<b>${esc(reward.streak > 1 ? t("rw_goal", { n: reward.streak }) : t("rw_goal_first"))}</b>`);
    else if (reward.today === 2) lines.push(esc(t("rw_two")));
    else if (reward.today >= 5) lines.push(`<b>${esc(t("rw_many", { n: reward.today }))}</b>`);
    else if (reward.today > 2) lines.push(esc(t("rw_more", { n: reward.today })));
    if (reward.shield_won) lines.push(esc(t("rw_spark_won", { n: reward.shields, m: (game && game.spark_max) || 5 })));
    // A new level that this result opened (guests), and a word of praise for a good result.
    const open = openKeys(state.me);
    const opened = openBefore ? open.filter((item) => !openBefore.includes(item)) : [];
    openBefore = open;
    for (const item of opened) {
      const [kind, id] = item.split(":");
      lines.unshift(`<b>${esc(t("rw_opened", { level: kind === "grammar" ? `${t("grammar")} ${id}` : `${t("verbs")} · ${t("level")} ${id}` }))}</b>`);
    }
    if (reward.xp > 10) lines.push(esc(t(`rw_praise_${1 + Math.floor(Math.random() * 5)}`)));   // 80 % or more (gamify.points)
    lines.push(esc(reward.ahead != null && reward.ahead >= 50 ? t("rw_ahead", { p: reward.ahead }) : t("rw_climb")));
    const stone = before ? milestone(before) : null;
    box.innerHTML = `
      <span class="xp">+${reward.xp} XP</span>
      ${stone ? `<p class="milestone ${stone.full ? "full" : ""}">${esc(stone.full ? `🏆 ${t("ms_full", stone)}` : t("ms_half", stone))}</p>` : ""}
      ${after && after.total ? `<div class="level-line">
        <div><b>${esc(after.name)}</b><em>${after.done}/${after.total}</em></div>
        <span class="meter grow"><i style="width:${eased(from, after.total).toFixed(1)}%"></i></span>
        <small>${esc(after.done >= after.total ? t("ll_done") : t("ll_left", { n: after.total - after.done }))}</small>
      </div>` : ""}
      ${lines.map((line) => `<p>${line}</p>`).join("")}`;
    box.hidden = false;
    const grow = box.querySelector(".meter.grow i");   // the line grows from before to now
    if (grow && after) requestAnimationFrame(() => requestAnimationFrame(() => { grow.style.width = `${eased(after.done, after.total).toFixed(1)}%`; }));
    if (stone && stone.full) {
      const emoji = view.querySelector(".done-emoji");
      if (emoji) emoji.textContent = "🏆";
    }
    haptic(reward.goal_reached_now || stone ? "success" : "tap");
    if (TODAY) TODAY.rewarded(reward, box);   // the reminder: how things stand now, and once the question about it
  }

  // What someone who isn't a DEUS student sees on a student section (the bot decides, not the app):
  // one line and two equal buttons - neither is pushed.
  function lockPanel() {
    return `<div class="lock">
      <div class="lock-icon">🔒</div>
      <p><b>${esc(t("lock_students"))}</b></p>
      <button class="btn" data-act="lock-write">${esc(t("lock_write"))}</button>
      <button class="btn" data-act="lock-trial">${esc(t("lock_trial"))}</button>
    </div>`;
  }
  // A chat with the teacher, with the request already typed in ("I'm a student", a paid course).
  function writeTeacher(text) {
    const link = `https://t.me/${CFG.teacher}?text=${encodeURIComponent(text)}`;
    P.openTelegramLink(link);
  }
  const askForAccess = () => writeTeacher(t("lock_msg"));
  const lockHandlers = { "lock-trial": () => openChat("trial"), "lock-write": askForAccess };

  function doneScreen({ emoji, headline, lines, buttons, review }) {
    view.className = review ? "" : "center";   // a long review must scroll from the top
    view.innerHTML = `<div class="done">
      <div class="done-emoji">${emoji}</div>
      <h2>${esc(headline)}</h2>
      ${lines.map((line) => `<p>${esc(line)}</p>`).join("")}
      <div class="reward" id="reward" hidden></div>
      ${review || ""}
      <div class="stack">${buttons.map((b, i) => `<button class="btn ${i ? "ghost" : ""}" data-act="${b.act}">${esc(b.label)}</button>`).join("")}</div>
    </div>`;
    window.scrollTo(0, 0);   // a low phone was scrolled down to the last question's «Next»: the result comes first
  }

  /** After a test: every question missed at the first try, with the answer given and the right one. */
  function mistakeReview(mistakes) {
    if (!mistakes.length) return `<p class="review-none">${esc(t("review_none"))}</p>`;
    return `<section class="review">
      <h3>${esc(t("review_title", { n: mistakes.length }))}</h3>
      ${mistakes.map((m) => `<div class="review-item">
        ${m.sub ? `<small>${esc(m.sub)}</small>` : ""}
        <b>${esc(m.prompt)}</b>
        <span class="review-wrong">✗ ${esc(m.given || "—")}</span>
        <span class="review-right">✓ ${esc(m.answer)}</span>
      </div>`).join("")}
    </section>`;
  }

  // The first thing on the home screen: today's goal (one exercise keeps the streak), then the
  // week's points and how they compare with the other learners.
  function goalCard(me) {
    const game = me.progress.game || { today: 0, goal: 1, xp_week: 0, shields: 0 };
    const reached = game.today >= game.goal;
    const streak = me.progress.streak;
    const missed = !reached && streak ? me.progress.missed || 0 : 0;   // days the sparks will cover
    return `<section class="goal ${reached ? "done" : ""}" data-act="fire">
        <div class="goal-flame">${reached ? "🔥" : "🧊"}<b>${streak}</b></div>
        <div class="goal-text">
          <b>${esc(reached ? t("goal_done", { n: game.today }) : streak ? t("goal_todo", { n: streak }) : t("goal_new"))}</b>
          ${missed ? `<small class="goal-more">${esc(t("goal_spark", { n: missed }))}</small>` : ""}
          <small>${esc(t("goal_week", { xp: game.xp_week }))}${game.ahead != null && game.ahead >= 50 ? ` · ${esc(t("goal_ahead", { p: game.ahead }))}` : ""}${game.shields ? ` · ✨ ${game.shields}` : ""}</small>
        </div>
      </section>`;
  }

  // Once, after sparks came: a line on the home screen that leads to how the streak works.
  const FIRE_SEEN_KEY = "deus.fire.seen";
  /** «Streak and sparks»; the very first time, the streak's intro comes first (over it). */
  function openFire() {
    if (!tourFirst("fire", tourFresh("fire"), [{ view: "fire", params: {} }])) go("fire");
  }
  function fireNews() {
    try { return !localStorage.getItem(FIRE_SEEN_KEY); } catch (e) { return false; }
  }

  // ------------------------------------------------------------------ views
  const VIEWS = {};

  const tile = (act, icon, name, sub, done, total, locked, lockIcon) => `<button class="tile ${locked ? "locked" : ""}" type="button" data-act="${act}">
      ${locked ? `<span class="tile-lock" aria-hidden="true">${lockIcon || "🔒"}</span>` : ""}
      <span class="tile-icon">${icon}</span>
      <b>${esc(name).replace(/([a-zäöüß])([A-ZÄÖÜ])/g, "$1<wbr>$2")}</b>
      <small>${esc(sub)}</small>
      ${total ? `<span class="tile-meter">${bar(done, total)}<em>${done}/${total}</em></span>` : ""}
    </button>`;

  VIEWS.home = () => {
    const me = state.me;
    title("DEUS Lernen");
    const grammarDone = Object.keys(me.grammar.done).length;
    const vocabStarted = me.vocab.topics.filter((topic) => topic.pos > 0).length;
    const wkAll = me.wortkiste.levels.flatMap((level) => level.lessons);
    const wkPassed = wkAll.filter((lesson) => lesson.passed).length, wkLessons = me.student ? wkAll.length : 0;
    // DEUS students get the course tools (Booster, Wortkiste, PrüfungsPhrasen) and no loose extras;
    // everyone else gets the open exercises and the same exam phrases as "Redemittel", and sees the
    // student sections with a lock - PrüfungsPhrasen as a teaser that doesn't say what's inside.
    const ladderTile = (act, game, sub) => {
      const lad = ladderOf(game);
      if (!lad) return tile(act, LADDER[game].icon, LADDER[game].name(), sub);
      const done = lad.levels.reduce((sum, level) => sum + passedRounds(level, lad.pass), 0);
      const total = lad.levels.reduce((sum, level) => sum + level.rounds.length, 0);
      return tile(act, LADDER[game].icon, LADDER[game].name(), `${lad.current.level.toUpperCase()} · ${sub}`, done, total);
    };
    // Students: the teacher's order, two by two - Wortkiste and Wörterbuch, Verbs and the Booster,
    // PrüfungsPhrasen and Digital Courses, DEUS Sprechen and DEUS Bonus. Guests: their own exercises first, then the
    // students' sections, which they see with a lock - in an order that follows what they use (tileUsed).
    const guestTile = {
      verbs: () => tile("verbs", "🔤", t("verbs"), t("verbs_sub"), me.verbs.learned.length, me.verbs.parts.length),
      grammar: () => tile("grammar", "📘", t("grammar"), t("grammar_sub"), grammarDone, me.grammar.topics.length),
      wb: () => tile("wb", "📖", "DEUS Wörterbuch", t("wb_sub")),
      articles: () => ladderTile("articles", "art", "der · die · das"),
      prepositions: () => ladderTile("prepositions", "praep", "Akkusativ · Dativ · Genitiv"),
      sophie: () => tile("sophie", "💬", t("sophie"), t("sophie_sub")),
      rm: () => tile("rm", "🗣", "Redemittel", t("rm_sub")),
      spr: () => tile("spr", "🎙", "DEUS Sprechen", t("spr_sub"), 0, 0, !me.sprechen),
      courses: () => tile("courses", "🎓", t("dc_name"), t("dc_sub")),
      vocab: () => tile("vocab", "🧠", t("vocab"), t("vocab_sub"), vocabStarted, 0, !me.booster),
      wk: () => tile("wk", "📦", "Wortkiste", t("wk_sub"), 0, 0, true),
      rmTease: () => tile("rmTease", "📝", t("rm"), t("rm_tease_sub"), 0, 0, true),
    };
    const used = (id, open) => () => { if (!me.student) tileUsed(id); open(); };
    view.innerHTML = `
      <section class="hello">
        <h1>${esc(me.name ? t("hello_name", { name: me.name }) : t("hello"))}${myMedal(me.progress)}</h1>
      </section>
      ${goalCard(me)}
      ${!tourSeenFlag ? `<button class="news tour-news" type="button" data-act="tour">${esc(t("tour_news"))}</button>` : fireNews() && me.progress.streak ? `<button class="news" type="button" data-act="fire">${esc(t("fire_news"))}</button>` : ""}
      ${homeLevelCard(me)}
      ${COURSES.map((course) => (course.card ? course.card(me) : "")).join("")}
      <section class="tiles">${me.student ? `
        ${tile("wk", "📦", "Wortkiste", t("wk_sub"), wkPassed, wkLessons)}
        ${tile("wb", "📖", "DEUS Wörterbuch", t("wb_sub"))}
        ${tile("verbs", "🔤", t("verbs"), t("verbs_sub"), me.verbs.learned.length, me.verbs.parts.length)}
        ${tile("vocab", "🧠", t("vocab"), t("vocab_sub"), vocabStarted, me.vocab.topics.length)}
        ${tile("rm", "📝", t("rm"), t("rm_sub"))}
        ${tile("courses", "🎓", t("dc_name"), t("dc_sub"))}
        ${tile("spr", "🎙", "DEUS Sprechen", t("spr_sub"), 0, 0, !me.sprechen)}
        ${tile("bonus", "🎁", "DEUS Bonus", t("bonus_sub"))}` : tileOrder(GUEST_TILES).map((id) => guestTile[id]()).join("")}
        ${COURSES.map((course) => course.tile(me, tile)).join("")}
      </section>
      <button class="fb-link" type="button" data-act="fb">💬 ${esc(t("fb_home"))}</button>
      ${tourSeenFlag ? `<button class="fb-link tour-link" type="button" data-act="tour">${esc(t("tour_link"))}</button>` : ""}`;
    handlers = {
      tour: () => go("tour"),
      spr: used("spr", () => go("spr")),
      courses: used("courses", () => go("courses")),
      fire: () => openFire(),
      level: (data) => (data.guest ? go("grammar", { level: data.guest }) : resumeLevel()),
      fb: () => go("fb", { from: "home" }),
      verbs: used("verbs", () => enter("verbs")),
      grammar: used("grammar", () => enter("grammar")),
      vocab: () => { if (!tourFirst("vocab", tourFresh("vocab"), [{ view: "vocab", params: {} }])) enter("vocab"); },
      wk: () => { if (!tourFirst("wk", wkFresh(), [{ view: "wk", params: {} }])) enter("wk"); },
      rm: used("rm", () => enter("rm")),
      rmTease: () => go("rmTease"),
      wb: used("wb", () => go("wb")),
      bonus: () => go("bonus"),
      articles: used("articles", () => openLadder("art")),
      prepositions: used("prepositions", () => openLadder("praep")),
      sophie: used("sophie", () => openChat()),
      ...Object.fromEntries(COURSES.map((course) => [course.id, () => { if (!tourFirst(course.id, tourFresh(course.id), [{ view: course.id, params: {} }])) enter(course.id); }])),
    };
  };

  // ---- the guests' tiles: the open ones first, then the students' sections with a lock. Their order
  // follows what the guest really uses: a tile opened 3 times in a row moves up to the 3rd place, 10
  // times in a row to the 1st (and stays there until another one climbs past it). Kept on the phone
  // and in Telegram's cloud storage, like the place. The students' order is the teacher's and fixed.
  const GUEST_TILES = ["verbs", "grammar", "wb", "articles", "prepositions", "sophie", "rm", "spr", "courses", "vocab", "wk", "rmTease"];
  const TILE_KEY = "deus.tiles";
  let tiles = { order: [], last: null, run: 0 };
  let tilesTimer = 0;

  function parseTiles(text) {
    try {
      const saved = JSON.parse(text);
      if (saved && Array.isArray(saved.order)) return { order: saved.order.filter((id) => typeof id === "string"), last: typeof saved.last === "string" ? saved.last : null, run: Number(saved.run) || 0 };
    } catch (e) { /* not ours */ }
    return null;
  }

  function readTiles() {
    let local = null;
    try { local = parseTiles(localStorage.getItem(TILE_KEY)); } catch (e) { /* private mode */ }
    if (local || !cloud) return Promise.resolve(local);
    return new Promise((resolve) => {
      const timer = setTimeout(() => resolve(null), 800);
      try {
        cloud.getItem(TILE_KEY, (error, value) => { clearTimeout(timer); resolve(error ? null : parseTiles(value)); });
      } catch (e) { clearTimeout(timer); resolve(null); }
    });
  }

  /** The saved order, with tiles that are new since then at their usual place. */
  function tileOrder(defaults) {
    const order = tiles.order.filter((id) => defaults.includes(id));
    defaults.forEach((id, i) => { if (!order.includes(id)) order.splice(Math.min(i, order.length), 0, id); });
    return order;
  }

  function tileUsed(id) {
    tiles.run = tiles.last === id ? tiles.run + 1 : 1;
    tiles.last = id;
    const order = tileOrder(GUEST_TILES), at = order.indexOf(id);
    const to = tiles.run >= 10 ? 0 : tiles.run >= 3 ? 2 : at;
    if (at > to) {
      order.splice(at, 1);
      order.splice(to, 0, id);
    }
    tiles.order = order;
    const text = JSON.stringify(tiles);
    try { localStorage.setItem(TILE_KEY, text); } catch (e) { /* private mode */ }
    clearTimeout(tilesTimer);
    if (cloud) tilesTimer = setTimeout(() => { try { cloud.setItem(TILE_KEY, text, () => {}); } catch (e) { /* older clients */ } }, 1500);
  }

  // ---- Digital Courses: paid courses of their own, the same folder for guests and students - DEUS
  // Leben in Deutschland (lid/lid.js; 🔒 until the teacher opens it on the student card, access.has_lid)
  // and DEUS Familie (German for the students' parents), closed for everyone until it is built: a tap
  // only says it is coming. A closed course shows what it is and how to get it. DEUS Sprechen has a
  // tile of its own on the home screen (the teacher, 2026-12-15).
  VIEWS.courses = () => {
    const me = state.me;
    title(t("dc_name"));
    const lid = COURSES.some((course) => course.id === "lid");
    const lidOpen = Boolean(me.lid && me.lid.open);
    view.innerHTML = `
      <div class="list">
        ${lid ? row("lid", {}, "DEUS Leben in Deutschland", lidOpen && me.lid.land ? t("lid_learned", { n: me.lid.learned, total: me.lid.total }) : t("dc_lid_sub"), lidOpen ? "" : `<span class="pill">🔒</span>`, { text: "🇩🇪" }) : ""}
        ${row("familie", {}, "DEUS Familie", t("dc_fam_sub"), "", { text: "👪" })}
      </div>`;
    handlers = {
      lid: () => { if (!tourFirst("lid", tourFresh("lid"), [{ view: "lid", params: {} }])) enter("lid"); },
      // the course's files are loaded only for those it is open to (the teacher, for now)
      familie: () => { if (COURSES.some((course) => course.id === "familie")) enter("familie"); else { haptic("tap"); go("tourOne", { id: "familie" }); } },   // closed: what is coming
    };
  };

  // ---- verbs
  VIEWS.verbs = () => {
    const verbs = state.me.verbs;
    title(t("verbs"));
    const total = verbs.parts.reduce((sum, part) => sum + part.count, 0);
    view.innerHTML = `
      <p class="lead">${esc(t("verbs_intro", { n: total }))}</p>
      <div class="list">
        ${verbs.mistakes.length ? row("mistakes", {}, t("mistakes"), t("mistakes_sub"), `<span class="pill red">${verbs.mistakes.length}</span>`, { text: "!", cls: "red" }) : ""}
        ${state.me.student || verbs.parts.every((part) => verbs.learned.includes(part.part))
          ? row("supertest", {}, "Supertest", t("supertest_sub", { n: verbs.supertest }), "", { text: "★", cls: "gold" })
          : row("supertestLocked", {}, "Supertest", t("supertest_sub", { n: verbs.supertest }), `<span class="pill">🔒</span>`, { text: "★" })}
      </div>
      <h3 class="section">${esc(t("levels"))}</h3>
      <div class="list">
        ${verbs.parts.map((part) => verbOpen(state.me, part.part)
          ? row("part", { part: part.part }, `${t("level")} ${part.part}`, `${part.first} – ${part.last}`,
            `<span class="count">${part.count}</span>`, verbs.learned.includes(part.part) ? { text: "✓", cls: "ok" } : { text: String(part.part), cls: "gold" })
          : row("partLocked", { part: part.part }, `${t("level")} ${part.part}`, `${part.first} – ${part.last}`, `<span class="pill">🔒</span>`, { text: String(part.part) })).join("")}
      </div>`;
    handlers = {
      part: (data) => go("part", { part: Number(data.part) }),
      partLocked: (data) => toast(t("vl_locked", { n: Number(data.part) - 1 })),
      supertestLocked: () => toast(t("vl_super_locked", { n: verbs.parts.length })),
      supertest: () => go("deck", { kind: "supertest" }),
      mistakes: () => go("deck", { kind: "mistakes" }),
    };
  };

  VIEWS.part = ({ part }, entry) => {
    title(`${t("level")} ${part}`);
    loading(entry, loadContent, (content) => {
      const verbs = content.verbs.filter((verb) => verb.part === part);
      // Two exercises of equal weight, drawn the same way (like the steps of a Wortkiste lesson).
      view.innerHTML = `
        <h3 class="section">${esc(t("exercises"))}</h3>
        <div class="list">
          ${row("cards", {}, t("mode_cards"), t("mode_cards_sub"), state.me.verbs.learned.includes(part) ? `<span class="pill ok">✓</span>` : "", { text: "🃏" })}
          ${row("typing", {}, t("mode_typing"), t("mode_typing_sub"), "", { text: "✍️" })}
        </div>
        <h3 class="section">${esc(t("verbs_count", { n: verbs.length }))}</h3>
        <div class="verbs">
          ${verbs.map((verb) => `<div class="verb"><b>${esc(verb.inf)}</b><span>${esc(verb.praet)} · ${esc(verb.perf)}</span><small>${esc(state.lang === "ru" || state.lang === "uz" ? verb.ru : verb.en)}</small></div>`).join("")}
        </div>`;
      handlers = {
        cards: () => go("deck", { kind: "verbs", part }),
        typing: () => go("typing", { part }),
      };
    });
  };

  function verbsFor(content, kind, part) {
    if (kind === "verbs") return content.verbs.filter((verb) => verb.part === part);
    if (kind === "mistakes") return state.me.verbs.mistakes.map((inf) => content.verbs.find((verb) => verb.inf === inf)).filter(Boolean);
    return shuffle(content.verbs).slice(0, state.me.verbs.supertest);
  }

  // Flashcards: recall, reveal, rate. A card leaves the deck only when rated "knew it".
  VIEWS.deck = ({ kind, part }, entry) => {
    const name = kind === "verbs" ? `${t("level")} ${part}` : kind === "mistakes" ? t("mistakes") : "Supertest";
    title(name);
    loading(entry, loadContent, (content) => {
      const queue = verbsFor(content, kind, part);
      const total = queue.length;
      const history = [];   // the deck before each rating, newest last ("↩" goes back one)
      let learned = 0, repeats = 0, revealed = false;

      const draw = () => {
        if (!queue.length) return finish();
        const verb = queue[0];
        view.className = "session";
        view.innerHTML = `
          <div class="session-top"><button class="undo" type="button" data-act="undo" ${history.length ? "" : "disabled"}>↩ ${esc(t("card_back"))}</button>${bar(learned, total)}</div>
          <button class="card ${revealed ? "open" : ""}" type="button" data-act="reveal">
            <span class="card-word">${esc(verb.inf)}</span>
            ${revealed ? `<span class="card-forms"><b>${esc(verb.praet)}</b><b>${esc(verb.perf)}</b></span>
              <span class="card-meaning">${esc(verb.ru)}<br>${esc(verb.en)}</span>`
              : `<span class="card-hint">${esc(t("card_hint"))}</span>`}
          </button>
          <div class="session-bottom">
            ${revealed ? `<div class="rate">
                <button class="btn bad" data-act="rate" data-r="bad">${esc(t("rate_bad"))}</button>
                <button class="btn unsure" data-act="rate" data-r="unsure">${esc(t("rate_unsure"))}</button>
                <button class="btn good" data-act="rate" data-r="good">${esc(t("rate_good"))}</button>
              </div>` : `<button class="btn" data-act="reveal">${esc(t("show"))}</button>`}
          </div>`;
      };

      const finish = () => {
        haptic("success");
        deckDone(kind, part);
        const next = kind === "verbs" && part < state.me.verbs.parts.length;
        doneScreen({
          emoji: "🎉",
          headline: t("deck_done", { name }),
          lines: [t("deck_stats", { total, repeats })],
          buttons: [
            ...(kind === "verbs" ? [{ act: "typing", label: t("mode_typing") }] : []),
            ...(next ? [{ act: "next", label: t("next_level") }] : []),
            { act: "again", label: t("again") },
            { act: "back", label: t("done_back") },
          ],
        });
        handlers = {
          typing: () => swap("typing", { part }),
          next: () => { stack.pop(); swap("part", { part: part + 1 }); },
          again: show,
          back,
        };
      };

      handlers = {
        reveal: () => { if (!revealed) { revealed = true; haptic("tap"); draw(); } },
        undo: () => {
          const before = history.pop();
          if (!before) return;
          queue.splice(0, queue.length, ...before.queue);
          learned = before.learned;
          repeats = before.repeats;
          revealed = true;
          haptic("tap");
          draw();
        },
        rate: (data) => {
          history.push({ queue: queue.slice(), learned, repeats });
          if (history.length > 100) history.shift();
          const card = queue.shift();
          if (data.r === "good") learned += 1;
          else {
            queue.splice(Math.min(data.r === "bad" ? ROUND_GAP_BAD : ROUND_GAP_UNSURE, queue.length), 0, card);
            repeats += 1;
          }
          revealed = false;
          haptic("tap");
          draw();
        },
      };
      if (!total) {
        view.innerHTML = `<div class="empty"><p>${esc(t("mistakes_none"))}</p></div>`;
        return;
      }
      draw();
    }, "card");
  };

  // Typing: the three things the real test asks for, graded by the same code as the chat's test.
  VIEWS.typing = ({ part }, entry) => {
    title(`${t("level")} ${part} · ${t("mode_typing")}`);
    loading(entry, loadContent, (content) => {
      const verbs = shuffle(content.verbs.filter((verb) => verb.part === part)).slice(0, TYPING_VERBS);
      let index = 0, points = 0, full = 0;

      const ask = () => {
        const verb = verbs[index];
        view.className = "session";
        view.innerHTML = `
          <div class="session-top">${bar(index, verbs.length)}</div>
          <form class="typing" data-form autocomplete="off">
            <div class="typing-word">${esc(verb.inf)}</div>
            <label><span>Präteritum</span><input name="praeteritum" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="next"></label>
            <label><span>Perfekt</span><input name="perfekt" placeholder="hat / ist …" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="next"></label>
            <label><span>${esc(t("translation"))}</span><input name="translation" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="done"></label>
            <button class="btn" type="submit">${esc(t("check"))}</button>
          </form>`;
        const form = view.querySelector("form");
        const inputs = [...form.querySelectorAll("input")];
        inputs[0].focus({ preventScroll: true });
        inputs.forEach((input, i) => input.addEventListener("keydown", (event) => {
          if (event.key === "Enter" && i < inputs.length - 1) { event.preventDefault(); inputs[i + 1].focus(); }
        }));
        form.addEventListener("submit", async (event) => {
          event.preventDefault();
          const button = form.querySelector("button");
          if (button.disabled) return;
          button.disabled = true;
          const given = Object.fromEntries(inputs.map((input) => [input.name, input.value.trim()]));
          try {
            const result = await api("verb_check", { inf: verb.inf, ...given });
            if (current() === entry) answer(verb, given, result);
          } catch (error) {
            button.disabled = false;
            toast(t("err_net"));
          }
        });
      };

      const answer = (verb, given, result) => {
        const right = Object.values(result.correct).filter(Boolean).length;
        points += right;
        if (right === 3) full += 1;
        haptic(right === 3 ? "success" : "error");
        const line = (label, field, typed, solution) => `<div class="check ${result.correct[field] ? "ok" : "no"}">
            <span>${esc(label)}</span>
            <b>${esc(solution)}</b>
            ${result.correct[field] ? "" : `<s>${esc(typed || "—")}</s>`}
          </div>`;
        view.innerHTML = `
          <div class="session-top">${bar(index + 1, verbs.length)}</div>
          <div class="typing">
            <div class="typing-word">${esc(verb.inf)}</div>
            ${line("Präteritum", "praeteritum", given.praeteritum, result.solution.praet)}
            ${line("Perfekt", "perfekt", given.perfekt, result.solution.perf)}
            ${line(t("translation"), "translation", given.translation, `${result.solution.ru} · ${result.solution.en}`)}
            ${result.typo ? `<p class="note">✏️ ${esc(t("typo", { typed: result.typo[0], correct: result.typo[1] }))}</p>` : ""}
            <button class="btn" data-act="next">${esc(t(index + 1 < verbs.length ? "next" : "finish"))}</button>
          </div>`;
        handlers = { next: () => { index += 1; if (index < verbs.length) ask(); else finish(); } };
        view.querySelector("[data-act=next]").focus({ preventScroll: true });
      };

      const finish = () => {
        const percent = Math.round((100 * points) / (3 * verbs.length));
        deckDone("typing", null, { right: points, total: 3 * verbs.length });
        doneScreen({
          emoji: percent >= 80 ? "🏆" : "💪",
          headline: `${percent}%`,
          lines: [t("typing_stats", { full, total: verbs.length }), t(percent >= 80 ? "typing_good" : "typing_low")],
          buttons: [{ act: "again", label: t("again") }, { act: "cards", label: t("mode_cards") }, { act: "back", label: t("done_back") }],
        });
        handlers = { again: show, cards: () => swap("deck", { kind: "verbs", part }), back };
      };

      ask();
    }, "card");
  };

  // ---- articles and prepositions: tap the right answer; a missed one comes back.
  const QUIZ = {
    articles: {
      title: () => t("articles"),
      items: (content) => content.articles.map((card) => ({ prompt: card.noun, sub: card.en, answer: card.article, after: `${card.article} ${card.noun}` })),
      options: () => [{ value: "der", cls: "der" }, { value: "die", cls: "die" }, { value: "das", cls: "das" }],
    },
    prepositions: {
      title: () => t("prepositions"),
      items: (content) => content.prepositions.map((card) => ({ prompt: card.word, sub: t("prep_question"), answer: card.case, after: card.example })),
      options: (content) => [...new Set(content.prepositions.map((card) => card.case))].map((value) => ({ value, label: value.replace(/\s*\(.*\)/, "").replace("Wechselp", "Wechsel\u00adp") })),
    },
  };

  VIEWS.quiz = ({ kind }, entry) => {
    const spec = QUIZ[kind];
    title(spec.title());
    loading(entry, loadContent, (content) => {
      const queue = shuffle(spec.items(content));
      const options = spec.options(content);
      const total = queue.length;
      let learned = 0, repeats = 0, picked = null;

      const draw = () => {
        if (!queue.length) return finish();
        const item = queue[0];
        const answered = picked !== null;
        view.className = "session";
        view.innerHTML = `
          <div class="session-top">${bar(learned, total)}</div>
          <div class="card static ${answered ? (picked === item.answer ? "right" : "wrong") : ""}">
            <span class="card-word">${esc(item.prompt)}</span>
            <span class="card-hint">${esc(answered ? item.after : item.sub)}</span>
          </div>
          <div class="session-bottom">
            <div class="choices n${options.length}">
              ${options.map((option) => `<button class="btn choice ${option.cls || ""} ${answered && option.value === item.answer ? "is-right" : ""} ${answered && option.value === picked && picked !== item.answer ? "is-wrong" : ""}"
                data-act="pick" data-v="${esc(option.value)}" ${answered ? "disabled" : ""}>${esc(option.label || option.value)}</button>`).join("")}
            </div>
            <button class="btn" data-act="next" ${answered ? "" : "hidden"}>${esc(t("next"))}</button>
          </div>`;
      };

      const advance = () => {
        const item = queue.shift();
        if (picked === item.answer) learned += 1;
        else { queue.splice(Math.min(ROUND_GAP_BAD, queue.length), 0, item); repeats += 1; }
        picked = null;
        draw();
      };

      const finish = () => {
        haptic("success");
        deckDone(kind);
        doneScreen({
          emoji: "🎉",
          headline: t("deck_done", { name: spec.title() }),
          lines: [t("deck_stats", { total, repeats })],
          buttons: [{ act: "again", label: t("again") }, { act: "back", label: t("done_back") }],
        });
        handlers = { again: show, back };
      };

      handlers = {
        pick: (data) => {
          if (picked !== null) return;
          picked = data.v;
          haptic(picked === queue[0].answer ? "success" : "error");
          draw(); // right or wrong, the answer stays up until "Next"
        },
        next: advance,
      };
      draw();
    }, "card");
  };

  // ---- grammar
  VIEWS.grammar = (params, entry) => {
    const grammar = state.me.grammar;
    title(t("grammar"));
    const known = (state.me.progress.level_check || state.me.progress.level || "").toUpperCase();
    // The level last looked at is part of the place the app remembers; the first time it's the student's own.
    const open = grammarOpen(state.me);
    if (!open.includes(params.level)) params.level = open.includes(known) ? known : open[open.length - 1];
    const draw = () => {
      const topics = grammar.topics.filter((topic) => topic.level === params.level);
      const passed = grammarPassed(state.me, params.level);
      const index = grammar.levels.indexOf(params.level);
      const next = grammar.levels[index + 1];
      const needed = Math.ceil((passed.total * GUEST_PASS) / 100);
      view.innerHTML = `
        <div class="chips">${grammar.levels.map((level) => open.includes(level)
          ? `<button class="chip ${level === params.level ? "on" : ""}" data-act="level" data-level="${level}">${level}</button>`
          : `<button class="chip locked" data-act="lockedLevel" data-level="${level}">🔒 ${level}</button>`).join("")}</div>
        <section class="level-line">
          <div><b>${esc(t("gl_level", { level: params.level }))}</b><em>${passed.done}/${passed.total}</em></div>
          ${bar(passed.done, passed.total, true)}
          <small>${esc(state.me.student || !next ? t("gl_passed_note", { n: GUEST_PASS }) : open.includes(next) ? t("gl_next_open", { level: next }) : t("gl_next_locked", { n: Math.max(0, needed - passed.done), level: next }))}</small>
        </section>
        <div class="list">
          ${topics.map((topic) => {
            const done = grammar.done[topic.id];
            return row("topic", { id: topic.id }, topic.title, "", done ? `<span class="pill ${done.best >= 80 ? "ok" : ""}">${done.best}%</span>` : "");
          }).join("")}
        </div>`;
    };
    handlers = {
      level: (data) => { params.level = data.level; haptic("tap"); draw(); notePlace(true); },
      lockedLevel: (data) => {
        const before = grammar.levels[grammar.levels.indexOf(data.level) - 1];
        toast(t("gl_locked", { level: before, need: Math.ceil((grammarPassed(state.me, before).total * GUEST_PASS) / 100), n: GUEST_PASS }));
      },
      topic: (data) => go("topic", { id: data.id }),
    };
    draw();
  };

  const emphasise = (text) => esc(text).replace(/\*(.+?)\*/g, "<b>$1</b>");

  VIEWS.topic = ({ id }, entry) => {
    const listed = state.me.grammar.topics.find((topic) => topic.id === id);
    title(listed ? listed.title : t("grammar"));
    loading(entry, () => api("grammar_topic", { id }), (topic) => {
      view.innerHTML = `
        <article class="rule">
          <p class="kicker">${esc(topic.level)}</p>
          <h2>${esc(topic.title_de)}</h2>
          ${topic.title !== topic.title_de ? `<p class="sub">${esc(topic.title)}</p>` : ""}
          <p>${esc(topic.rule)}</p>
          <pre>${esc(topic.table)}</pre>
          <h3 class="section">${esc(t("examples"))}</h3>
          <ul class="examples">${topic.examples.map((example) => `<li>${emphasise(example)}</li>`).join("")}</ul>
          ${topic.related.length ? `<div class="list">${topic.related.map((other) => row("related", { id: other.id }, other.title)).join("")}</div>` : ""}
        </article>
        <div class="sticky"><button class="btn" data-act="practise">${esc(t("practise"))}</button></div>`;
      handlers = {
        practise: () => go("round", { id, name: topic.title_de }),
        related: (data) => go("topic", { id: data.id }),
      };
    });
  };

  VIEWS.round = ({ id, name }, entry) => {
    title(name);
    loading(entry, () => api("grammar_round", { id }), ({ tasks }) => {
      let index = 0, right = 0, picked = null;

      const draw = () => {
        const task = tasks[index];
        const answered = picked !== null;
        const correct = picked === task.answer;
        view.className = "session";
        view.innerHTML = `
          <div class="session-top">${bar(index + (answered ? 1 : 0), tasks.length)}</div>
          <div class="task ${answered ? (correct ? "right" : "wrong") : ""}">
            <p class="task-q">${esc(answered ? task.solution : task.q)}</p>
            ${answered && task.hint ? `<p class="note">💡 ${esc(task.hint)}</p>` : ""}
          </div>
          <div class="session-bottom">
            <div class="choices col">
              ${task.options.map((option, i) => `<button class="btn choice ${answered && i === task.answer ? "is-right" : ""} ${answered && i === picked && !correct ? "is-wrong" : ""}"
                data-act="pick" data-i="${i}" ${answered ? "disabled" : ""}>${esc(option)}</button>`).join("")}
            </div>
            <button class="btn" data-act="next" ${answered ? "" : "hidden"}>${esc(t(index + 1 < tasks.length ? "next" : "finish"))}</button>
          </div>`;
      };

      const finish = async () => {
        const total = tasks.length;
        const verdict = right === total ? "round_top" : right >= total - 2 ? "round_good" : "round_low";
        doneScreen({
          emoji: right === total ? "🏆" : right >= total - 2 ? "👍" : "💪",
          headline: `${right}/${total}`,
          lines: [t(verdict)],
          buttons: [{ act: "again", label: t("round_more") }, { act: "back", label: t("round_rule") }],
        });
        handlers = { again: show, back };
        const before = levelShares();
        const result = await saveResult("grammar_result", { id, right, total });
        if (!result) return;
        state.me.grammar.done = result.done;
        if (result.progress) { state.me.progress = result.progress; drawStreak(); }
        const topic = state.me.grammar.topics.find((item) => item.id === id);
        showReward(result.reward, before, topic ? `grammar:${topic.level}` : null);
      };

      handlers = {
        pick: (data) => {
          if (picked !== null) return;
          picked = Number(data.i);
          const correct = picked === tasks[index].answer;
          if (correct) right += 1;
          haptic(correct ? "success" : "error");
          draw();
        },
        next: () => { index += 1; picked = null; if (index < tasks.length) draw(); else finish(); },
      };
      if (!tasks.length) { back(); return; }
      draw();
    }, "card");
  };

  // ---- Artikel and Präpositionen on the level ladder (src/ladder.py): A1 to C2, rounds played in
  // order, 80 % opens the next one, missed items come back in later rounds, a badge for every level.
  const LADDER = { art: { name: () => t("articles"), icon: "🎯" }, praep: { name: () => t("prepositions"), icon: "🧭" } };
  const ladderOf = (game) => (state.me.ladder || {})[game];
  const passedRounds = (level, pass) => level.rounds.filter((r) => r.best != null && r.best >= pass).length;

  /** The tile: straight to the level being played; Back leads to all levels. */
  function openLadder(game) {
    const lad = ladderOf(game);
    if (!lad) return;
    stack.push({ view: "ladder", params: { game } }, { view: "ladderLevel", params: { game, level: lad.current.level } });
    render(true);
  }

  VIEWS.ladder = ({ game }) => {
    const lad = ladderOf(game);
    title(LADDER[game].name());
    view.innerHTML = `<div class="list">${lad.levels.map((level) => {
      const open = level.rounds[0].open, done = passedRounds(level, lad.pass);
      const mark = { text: level.id.toUpperCase(), cls: level.done ? "ok" : level.id === lad.current.level ? "gold" : "" };
      return row("level", { id: level.id }, `${LADDER[game].name()} ${level.id.toUpperCase()}`, open ? "" : t("ladder_locked_level"),
        open ? `<span class="count">${level.done ? "🏅" : `${done}/${level.rounds.length}`}</span>` : "🔒", mark);
    }).join("")}</div>`;
    handlers = {
      level: (data) => {
        const level = lad.levels.find((item) => item.id === data.id);
        if (level.rounds[0].open) go("ladderLevel", { game, level: data.id }); else toast(t("ladder_locked_level"));
      },
    };
  };

  VIEWS.ladderLevel = ({ game, level }) => {
    const lad = ladderOf(game);
    const mine = lad.levels.find((item) => item.id === level);
    title(`${LADDER[game].name()} · ${level.toUpperCase()}`);
    const next = mine.rounds.find((r) => r.open && (r.best == null || r.best < lad.pass));
    view.innerHTML = `
      ${mine.done ? `<p class="badge-won">🏅 ${esc(t("ladder_level_done"))}</p>` : ""}
      <div class="level-line">${bar(passedRounds(mine, lad.pass), mine.rounds.length)}</div>
      ${next ? `<button class="btn" data-act="play" data-n="${next.n}">▶ ${esc(t("ladder_round", { n: next.n }))}</button>` : ""}
      <div class="rounds">${mine.rounds.map((r) => `<button class="round ${r.best != null && r.best >= lad.pass ? "ok" : ""}" type="button" data-act="play" data-n="${r.n}" ${r.open ? "" : "disabled"}>
        <b>${r.open ? r.n : "🔒"}</b><small>${r.best != null ? `${r.best}%` : ""}</small></button>`).join("")}</div>
      <button class="btn ghost" data-act="all">${esc(t("ladder_levels"))}</button>`;
    handlers = {
      play: (data) => go("ladderPlay", { game, level, round: Number(data.n) }),
      all: () => { if (stack.length > 2 && stack[stack.length - 2].view === "ladder") back(); else swap("ladder", { game }); },
    };
  };

  VIEWS.ladderPlay = ({ game, level, round }, entry) => {
    title(`${LADDER[game].name()} · ${level.toUpperCase()} · ${t("ladder_round", { n: round })}`);
    loading(entry, () => api("ladder_round", { game, level, round }), ({ items }) => {
      const queue = shuffle(items);
      const total = queue.length;
      let index = 0, right = 0, picked = null;
      const missed = [], got = [], mistakes = [];

      const draw = () => {
        const item = queue[index];
        const answered = picked !== null;
        const ok = answered && picked === item.answer;
        view.className = "session";
        view.innerHTML = `
          <div class="session-top">${bar(index + (answered ? 1 : 0), total)}</div>
          <div class="card static ${answered ? (ok ? "right" : "wrong") : ""}">
            ${item.repeat ? `<span class="tag">↺ ${esc(t("ladder_repeat"))}</span>` : ""}
            <span class="card-word ${item.q.length > 30 ? "long" : ""}">${esc(item.q)}</span>
            ${item.sub ? `<span class="card-hint">${esc(item.sub)}</span>` : ""}
            ${answered ? `<span class="card-tr">${esc(item.solution)}</span>
              ${!ok && item.rule ? `<span class="card-ex">💡 ${esc(t(`art_rule_${item.rule}`))}</span>` : ""}
              ${item.hint ? `<span class="card-ex">💡 ${esc(item.hint)}</span>` : ""}` : ""}
          </div>
          <div class="session-bottom">
            <div class="choices ${item.options.length <= 3 && item.options.every((o) => o.length < 8) ? "" : "col"}">
              ${item.options.map((option, i) => `<button class="btn choice ${answered && i === item.answer ? "is-right" : ""} ${answered && i === picked && !ok ? "is-wrong" : ""}" data-act="pick" data-i="${i}" ${answered ? "disabled" : ""}>${esc(option)}</button>`).join("")}
            </div>
            ${answered ? `<button class="btn" data-act="next">${esc(t("next"))}</button>` : ""}
          </div>`;
      };

      const finish = async () => {
        const percent = Math.round((100 * right) / total);
        const passed = percent >= ladderOf(game).pass;
        const lad = ladderOf(game);
        const levels = lad.levels.map((item) => item.id);
        const mine = lad.levels.find((item) => item.id === level);
        const nextRound = round < mine.rounds.length ? { level, round: round + 1 } : levels.indexOf(level) < levels.length - 1 ? { level: levels[levels.indexOf(level) + 1], round: 1 } : null;
        haptic(passed ? "success" : "error");
        doneScreen({
          emoji: passed ? "🏆" : "💪",
          headline: `${percent}%`,
          lines: [t("wk_right_of", { right, total }), passed ? t("ladder_passed") : t("wk_not_yet", { n: lad.pass })],
          review: mistakeReview(mistakes),
          buttons: [
            ...(passed && nextRound ? [{ act: "next", label: t("ladder_next") }] : []),
            { act: "again", label: t("again") },
            { act: "back", label: t("ladder_to_level") },
          ],
        });
        handlers = { again: show, back, next: () => { stack.pop(); stack.pop(); go("ladderLevel", { game, level: nextRound.level }); go("ladderPlay", { game, ...nextRound }); } };
        const before = levelShares();
        const result = await saveResult("ladder_result", { game, level, round, right, total, missed, got });
        if (!result) return;
        state.me.ladder[game] = result.ladder;
        state.me.progress = result.progress;
        drawStreak();
        showReward(result.reward, before, `${game}:${level}`);
      };

      handlers = {
        pick: (data) => {
          if (picked !== null) return;
          picked = Number(data.i);
          const item = queue[index];
          if (picked === item.answer) { right += 1; got.push(item.id); }
          else { missed.push(item.id); mistakes.push({ sub: item.sub, prompt: item.q, given: item.options[picked], answer: item.solution }); }
          haptic(picked === item.answer ? "success" : "error");
          draw();
        },
        next: () => { index += 1; picked = null; if (index < total) draw(); else finish(); },
      };
      keys = choiceKeys;
      draw();
    }, "card");
  };

  /** The badges to collect: one per level of each ladder game. */
  function badgesPanel(me) {
    if (!me.ladder) return "";
    return `<h3 class="section">${esc(t("badges_title"))}</h3>
      <div class="badges">${Object.keys(LADDER).map((game) => `
        <div class="badge-row"><small>${esc(LADDER[game].name())}</small>
          <div>${(me.ladder[game] ? me.ladder[game].levels : []).map((level) => `<span class="badge-medal ${level.done ? "won" : ""}" title="${esc(`${LADDER[game].name()} ${level.id.toUpperCase()}`)}">
            <i>${level.done ? LADDER[game].icon : "🔒"}</i><b>${level.id.toUpperCase()}</b></span>`).join("")}</div>
        </div>`).join("")}
      </div>`;
  }

  // ---- DEUS Bonus, for students: the place for a free minute instead of scrolling. The games
  // (Artikel, Präpositionen on the level ladder) and Grammatik (rules and practice per topic) - on
  // the student's home screen this tile takes the place of Grammatik. Guests have all three as
  // tiles of their own.
  VIEWS.bonus = () => {
    const me = state.me;
    title("DEUS Bonus");
    const ladderRow = (act, game, sub) => {
      const lad = ladderOf(game);
      const done = lad ? lad.levels.reduce((sum, level) => sum + passedRounds(level, lad.pass), 0) : 0;
      const total = lad ? lad.levels.reduce((sum, level) => sum + level.rounds.length, 0) : 0;
      return row(act, {}, LADDER[game].name(), lad ? `${lad.current.level.toUpperCase()} · ${sub}` : sub,
        total ? `<span class="count">${done}/${total}</span>` : "", { text: LADDER[game].icon });
    };
    const grammarDone = Object.keys(me.grammar.done).length;
    view.innerHTML = `
      <p class="bonus-intro">${esc(t("bonus_intro"))}</p>
      <h3 class="section">🎮 ${esc(t("bonus_games"))}</h3>
      <div class="list">
        ${ladderRow("articles", "art", "der · die · das")}
        ${ladderRow("prepositions", "praep", "Akkusativ · Dativ · Genitiv")}
      </div>
      <h3 class="section">📘 ${esc(t("bonus_learn"))}</h3>
      <div class="list">
        ${row("grammar", {}, t("grammar"), t("grammar_sub"), `<span class="count">${grammarDone}/${me.grammar.topics.length}</span>`, { text: "📘" })}
      </div>`;
    handlers = { articles: () => openLadder("art"), prepositions: () => openLadder("praep"), grammar: () => enter("grammar") };
  };

  // ---- DEUS Wörterbuch (src/woerterbuch.py): every Wortkiste word as its full card, for everyone.
  // A search runs on Enter only (each one counts for guests), and says where the word comes from.
  function wbCard(word) {
    const links = [["fam", "wk_fam"], ["syn", "wk_syn"], ["ant", "wk_ant"]].filter(([key]) => (word[key] || []).length)
      .map(([key, label]) => `<div class="link"><span class="tag ${key}">${esc(t(label))}</span>${esc(word[key].join(", "))}</div>`).join("");
    return `<article class="card wk open wb-card">
      <span class="wb-where">${esc(word.level)} · ${esc(word.lesson)}</span>
      <span class="card-word">${esc(word.head)}</span>
      ${word.entry !== word.head ? `<span class="card-grammar">${esc(word.entry)}</span>` : ""}
      ${word.tr ? `<span class="card-tr">${esc(word.tr)}</span>` : ""}
      ${word.ex ? `<span class="card-ex">${esc(word.ex)}</span>` : ""}
      ${word.kol ? `<div class="link"><span class="tag kol">${esc(t("wk_kol"))}</span>${esc(word.kol.full)}</div>` : ""}
      ${word.prep ? `<div class="link"><span class="tag kol">${esc(t("wk_s_prep"))}</span>${esc(word.prep.text.replace("___", word.prep.answer))}</div>` : ""}
      ${links}
      ${word.phr ? `<div class="link phr"><b>${esc(word.phr.de)}</b><small>${esc(word.phr.tr)}</small></div>` : ""}
    </article>`;
  }

  VIEWS.wb = (params, entry) => {
    title("DEUS Wörterbuch");
    view.innerHTML = `
      <p class="lead">${esc(t("wb_intro"))}</p>
      <form class="search" data-form><input type="search" placeholder="${esc(t("wb_placeholder"))}" value="${esc(entry.query || "")}" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="search"></form>
      <div class="wb-results" id="wbResults"></div>`;
    const input = view.querySelector("input");
    const box = $("wbResults");
    let asked = 0;
    const lookUp = async () => {
      const q = input.value.trim();
      entry.query = q;
      if (q.length < 2) { box.innerHTML = ""; return; }
      const mine = ++asked;
      box.innerHTML = `<div class="loading"><i></i><i></i><i></i></div>`;
      try {
        const result = await api("wb_search", { q });
        if (mine !== asked || current() !== entry) return;
        if (result.limit) {
          box.innerHTML = `<p class="lead"><b>${esc(t("wb_limit"))}</b></p>${lockPanel()}`;
          handlers = { ...lockHandlers };
          return;
        }
        box.innerHTML = result.words.length ? result.words.map(wbCard).join("") : `<p class="fine">${esc(t("wb_none"))}</p>`;
      } catch (error) {
        if (mine === asked) box.innerHTML = `<p class="fine">${esc(t("err_net"))}</p>`;
      }
    };
    view.querySelector("form").addEventListener("submit", (event) => { event.preventDefault(); input.blur(); lookUp(); });
    if (entry.query) lookUp();
    else input.focus({ preventScroll: true });
  };

  // ---- vocabulary booster
  // What it is for, in three short blocks instead of one long paragraph.
  const vocabIntro = () => `<div class="intro-blocks">
      ${[["🎯", "vb_why"], ["📚", "vb_what"], ["🚀", "vb_how"]].map(([icon, key]) => `<div class="intro-block"><span class="intro-icon">${icon}</span><div><b>${esc(t(`${key}_t`))}</b><p>${esc(t(key))}</p></div></div>`).join("")}
      <p class="intro-tag">${esc(t("vb_tag"))}</p>
    </div>`;
  const vocabHow = () => `<button class="fb-link vb-how" type="button" data-act="how">${esc(t("bvx_how"))}</button>`;
  const vocabHowGo = () => { haptic("tap"); go("tourOne", { id: "vocab", over: true }); };
  const fold = (text) => text.toLowerCase().replace(/ä/g, "a").replace(/ö/g, "o").replace(/ü/g, "u").replace(/ß/g, "ss");

  VIEWS.vocab = (params, entry) => {
    const vocab = state.me.vocab;
    title(t("vocab"));
    if (!state.me.student && !state.me.booster) {
      view.innerHTML = `${vocabIntro()}${vocabHow()}${lockPanel()}`;
      handlers = { ...lockHandlers, how: vocabHowGo };
      return;
    }
    const last = vocab.topics.find((topic) => topic.id === place.topic && topic.pos < topic.total);
    view.innerHTML = `
      ${vocabIntro()}${vocabHow()}
      ${state.me.booster === "course" ? `<p class="fine">✨ ${esc(t("vocab_in_course"))}</p>`
        : !state.me.student && state.me.booster_until ? `<p class="fine">🎁 ${esc(t("vocab_free_week", { date: sxDate(state.me.booster_until) }))}</p>` : ""}
      <div class="list">
        ${last ? row("topic", { id: last.id }, last.name, t("vocab_continue"), `<span class="count">${last.pos}/${last.total}</span>`, { text: "▶", cls: "gold" }) : ""}
        ${sprNew() ? row("stars", {}, t("stars"), t("stars_sub"), "", { text: "⭐" }) : ""}
      </div>
      <form class="search" data-form><input type="search" placeholder="${esc(t("vocab_search"))}" value="${esc(entry.query || "")}" autocapitalize="off" autocorrect="off" enterkeyhint="search"></form>
      <div class="list" id="topics"></div>`;
    const input = view.querySelector("input");
    const list = $("topics");
    const draw = (ids) => {
      const query = fold(input.value.trim());
      const topics = ids ? ids.map((id) => vocab.topics.find((topic) => topic.id === id)).filter(Boolean)
        : vocab.topics.filter((topic) => !query || fold(topic.name).includes(query));
      list.innerHTML = topics.length
        ? topics.map((topic) => row("topic", { id: topic.id }, topic.name, "", topic.pos ? `<span class="count">${topic.pos}/${topic.total}</span>` : "")).join("")
        : `<div class="empty"><p>${esc(t("vocab_none"))}</p></div>`;
    };
    const search = async () => {
      const text = input.value.trim();
      if (!text) return draw();
      try {
        const result = await api("vocab_search", { text });
        if (current() === entry && input.value.trim() === text && result.ids.length) draw(result.ids);
      } catch (error) { /* the name filter still works */ }
    };
    let timer = 0;
    input.addEventListener("input", () => {
      entry.query = input.value;
      draw();
      clearTimeout(timer);
      // Nothing by name: ask the bot's own topic search (keywords, compounds, typos).
      if (!list.querySelector(".row")) timer = setTimeout(search, 450);
    });
    view.querySelector("form").addEventListener("submit", (event) => { event.preventDefault(); input.blur(); search(); });
    handlers = { topic: (data) => go("words", { id: data.id }), stars: () => go("stars"), how: vocabHowGo };
    draw();
    if (entry.query && !list.querySelector(".row")) search();
  };

  const KIND = { n: "Nomen", v: "Verb", a: "Adjektiv", r: "Redewendung" };

  VIEWS.words = ({ id }, entry) => {
    const topic = state.me.vocab.topics.find((item) => item.id === id);
    title(topic ? topic.name : t("vocab"));
    loading(entry, () => api("vocab_set", { id }), (result) => {
      if (result.locked) { // not a DEUS student (any more)
        view.innerHTML = lockPanel();
        handlers = { ...lockHandlers };
        return;
      }
      if (topic) { topic.pos = result.pos; topic.total = result.total; }
      place.topic = id; // the topic list offers it first next time
      writePlace();
      const finished = result.pos >= result.total;
      view.innerHTML = `
        <div class="session-top">${bar(result.pos, result.total)}<em>${result.pos}/${result.total}</em></div>
        <div class="words">
          ${result.entries.map((word, i) => `<div class="word k-${esc(word.kind)}">
            ${sprNew() ? `<button type="button" class="star" data-act="star" data-i="${i}" aria-label="☆">☆</button>` : ""}
            <span class="tag">${esc(KIND[word.kind] || "")}</span>
            <b>${esc(word.head)}</b>
            <p>${esc(word.example)}</p>
          </div>`).join("")}
        </div>
        ${finished ? `<p class="note center-text">${esc(t("vocab_done", { n: result.total }))}</p>` : ""}
        <div class="sticky"><button class="btn" data-act="more">${esc(t(finished ? "vocab_again" : "vocab_more", { n: state.me.vocab.set }))}</button></div>`;
      handlers = {
        more: () => { haptic("tap"); show(); },
        star: (d, node) => toggleStar(result.entries[Number(d.i)], node),
      };
      if (sprNew()) loadStars().then((stars) => {   // the stars already given
        if (current() !== entry) return;
        view.querySelectorAll('[data-act="star"]').forEach((node) => {
          if (stars.has(result.entries[Number(node.dataset.i)].head)) { node.classList.add("on"); node.textContent = "★"; }
        });
      }).catch(() => {});
    });
  };

  // ---- Wortkiste: the course vocabulary, lesson by lesson (students only; the bot decides)
  const WK_STEPS = ["cards", "links", "rev", "kol", "prep", "gaps", "articles", "blitz", "typing", "test"];   // the order of a lesson (wortkiste.STEPS)
  const WK_LEARN = ["cards", "rev"];   // for learning, not a check (wortkiste.LEARNING_STEPS): no score
  const WK_ICON = { cards: "🃏", rev: "🔄", articles: "🎯", links: "🔗", kol: "🤝", prep: "🧩", gaps: "✏️", typing: "✍️", blitz: "⚡", test: "🏁" };
  const WK_ROUND = 12;      // questions in the links and typing rounds
  const WK_BLITZ_SECONDS = 60;
  const WK_TEST_SECONDS = 180;   // the lesson test: 3 minutes for all its questions
  const WK_SECONDS_EACH = 12;    // the final and the mixed tests: the lesson test's pace (15 questions in 3 minutes)
  const wkMinutes = (questions) => Math.max(1, Math.ceil((questions * WK_SECONDS_EACH) / 60));   // their time, in whole minutes
  const WK_BLITZ_MIN = 10;  // answering fewer than this in a Blitz can't count as passed
  const wkCache = {};
  const wkLevel = (id) => state.me.wortkiste.levels.find((level) => level.id === id);
  const wkLessonInfo = (id, n) => wkLevel(id).lessons.find((lesson) => lesson.n === n);

  async function wkWords(level, lesson) {
    const key = `${level}:${lesson}:${state.lang}`;
    if (!wkCache[key]) wkCache[key] = (await api("wk_lesson", { level, lesson })).words;
    return wkCache[key];
  }

  // The "something is wrong with this word" flag sits in the header next to the streak, so the
  // progress row never changes width when a card is turned. wkFlag(word) shows it for that word,
  // wkFlag(null) hides it; every new screen hides it (render). A course shows it with
  // DEUS.core.flag(label) - DEUS Leben in Deutschland for a question.
  let flagWord = null;
  function wkFlag(word, label) {
    flagWord = word;
    const node = $("flag");
    node.hidden = !word;
    node.disabled = false;
    node.title = node.ariaLabel = label || t("wk_flag");
    return "";
  }
  $("flag").addEventListener("click", () => {
    if (flagWord && handlers.flag) handlers.flag({ entry: flagWord.entry, lesson: flagWord.lesson }, $("flag"));
  });
  const wkFlagHandler = (level, lesson) => async (data, node) => {
    node.disabled = true;
    try {
      const result = await api("wk_flag", { level, lesson: data.lesson || lesson, entry: data.entry });
      toast(t(result.sent ? "wk_flag_sent" : "wk_flag_limit"));
    } catch (error) {
      node.disabled = false;
      toast(t("err_net"));
    }
  };

  VIEWS.wk = () => {
    title("Wortkiste");
    if (!state.me.student) {
      view.innerHTML = `<p class="lead">${esc(t("wk_intro"))}</p>${lockPanel()}`;
      handlers = { ...lockHandlers };
      return;
    }
    const path = state.me.progress.path;
    view.innerHTML = `
      <p class="lead">${esc(t("wk_intro"))}</p>
      <div class="list">
        ${state.me.wortkiste.levels.map((level) => {
          const done = level.lessons.filter((lesson) => lesson.passed).length;
          if (!level.ready) return row("soon", {}, level.label, t("wk_soon"), "", { text: level.label.slice(0, 2) });
          if (wkWaits(level)) return row("waits", {}, level.label, t("wk_lessons", { n: level.lessons.length }), `<span class="pill">🔒</span>`, { text: level.label.slice(0, 2) });
          return row("level", { id: level.id }, level.label, t("wk_lessons", { n: level.lessons.length }), `<span class="count">${done}/${level.lessons.length}</span>`,
            { text: level.label.slice(0, 2), cls: done === level.lessons.length ? "ok" : level.id === (path && path.id) ? "gold" : "" });
        }).join("")}
      </div>
      <button class="fb-link wk-how" type="button" data-act="how">${esc(t("wkx_how"))}</button>`;
    handlers = {
      how: () => go("tourOne", { id: "wk", over: true }),
      level: (data) => go("wkLevel", { level: data.id }),
      soon: () => toast(t("wk_soon")),
      waits: () => toast(t("wk_level_waits", { level: path.label })),
    };
  };

  VIEWS.wkLevel = ({ level }) => {
    const info = wkLevel(level);
    title(`Wortkiste · ${info.label}`);
    view.innerHTML = `
      <p class="lead">${esc(t("wk_rule", { n: state.me.wortkiste.pass }))}</p>
      <div class="list">
        ${info.lessons.map((lesson) => row(lesson.open ? "lesson" : "locked", { n: lesson.n }, `${info.label} · ${lesson.label}`, t("wk_words", { n: lesson.words }),
          lesson.open ? "" : `<span class="pill">🔒</span>`, lesson.passed ? { text: "✓", cls: "ok" } : { text: String(lesson.n), cls: lesson.open ? "gold" : "" })
          + (info.mixes || []).filter((mix) => mix.after === lesson.n).map((mix) => row(mix.open ? "mix" : "mixLocked", { id: mix.id },
            t(mix.kind === "big" ? "wk_big_title" : "wk_mix_title"), t("wk_mix_sub", { span: wkSpan(info, mix), n: mix.size, min: wkMinutes(mix.size) }),
            mix.best != null ? `<span class="pill ${mix.best >= state.me.wortkiste.pass ? "ok" : ""}">${mix.best}%</span>` : mix.open ? "" : `<span class="pill">🔒</span>`,
            { text: mix.kind === "big" ? "🧩" : "🔀", cls: mix.open ? "gold" : "" })).join("")).join("")}
      </div>
      ${info.final ? `<div class="list">${row(info.final.open ? "final" : "finalLocked", {}, t("wk_s_final"), t("wk_d_final", { n: info.final.size, min: wkMinutes(info.final.size) }),
        info.final.best != null ? `<span class="pill ${info.final.best >= state.me.wortkiste.pass ? "ok" : ""}">${info.final.best}%</span>` : info.final.open ? "" : `<span class="pill">🔒</span>`,
        { text: "🏁", cls: info.final.open ? "gold" : "" })}</div>` : ""}
      ${info.lessons.some((lesson) => !lesson.open) ? `<button class="btn ghost" data-act="place">${esc(t("wk_further"))}</button>` : ""}`;
    handlers = {
      lesson: (data) => go("wkLesson", { level, lesson: Number(data.n) }),
      locked: () => toast(t("wk_locked")),
      final: () => go("wkStep", { level, lesson: 0, step: "final" }),
      finalLocked: () => toast(t("wk_final_locked")),
      mix: (data) => go("wkStep", { level, lesson: 0, step: "mix", mix: data.id }),
      mixLocked: () => toast(t("wk_mix_locked")),
      place: () => go("wkPlace", { level }),
    };
  };

  VIEWS.wkPlace = ({ level }, entry) => {
    const info = wkLevel(level);
    title(info.label);
    view.innerHTML = `
      <p class="lead">${esc(t("wk_place_q"))}</p>
      <div class="chips wide">${info.lessons.map((lesson) => `<button class="chip ${lesson.open ? "on" : ""}" data-act="pick" data-n="${lesson.n}">${esc(lesson.label)}</button>`).join("")}</div>
      <p class="fine">${esc(t("wk_place_note"))}</p>`;
    handlers = {
      pick: async (data) => {
        try {
          const result = await api("wk_place", { level, lesson: Number(data.n) });
          state.me.wortkiste.levels = result.levels;
          if (current() === entry) back();
        } catch (error) {
          toast(t("err_net"));
        }
      },
    };
  };

  // A lesson's tasks go one after another, in WK_STEPS order; the next lesson comes once all of them are
  // done - the lesson test aside (it is last and not needed to move on). A task is done once it has a
  // result. The first task, half of them and all of them each get their own compliment.
  const wkTasks = (mine) => WK_STEPS.filter((step) => step !== "test" && mine.steps.includes(step));
  function wkCheer(done, total) {
    if (!total || !done) return "";
    if (done >= total) return t("wk_cheer_all");
    if (done > 1 && done === total - 1) return t("g_cheer_last");
    if (done * 2 >= total) return t("wk_cheer_half");
    return done === 1 ? t("wk_cheer_first") : "";
  }

  /** The levels after the student's DEUS level wait until it is done - unless there is progress in them
   *  already (nothing that was open is ever closed again). */
  function wkWaits(level) {
    const path = state.me.progress.path;
    const ids = state.me.wortkiste.levels.map((item) => item.id);
    return Boolean(path) && ids.indexOf(level.id) > ids.indexOf(path.id)
      && !level.lessons.some((lesson) => lesson.passed || (lesson.open && lesson.n !== level.lessons[0].n));
  }

  /** The lesson before (dir -1) or after (1) this one, on across the levels: {level, n, short, open, waits};
   *  null at either end and next to a level that isn't ready. */
  function wkNeighbor(levelId, n, dir) {
    const levels = state.me.wortkiste.levels;
    let at = levels.findIndex((item) => item.id === levelId);
    let i = levels[at].lessons.findIndex((item) => item.n === n) + dir;
    while (i < 0 || i >= levels[at].lessons.length) {
      at += dir;
      if (at < 0 || at >= levels.length || !levels[at].ready || !levels[at].lessons.length) return null;
      i = dir > 0 ? 0 : levels[at].lessons.length - 1;
    }
    const level = levels[at], lesson = level.lessons[i], waits = wkWaits(level);
    return { level: level.id, n: lesson.n, short: level.id === levelId ? lesson.label : `${level.label} · ${lesson.label}`, open: lesson.open && !waits, waits };
  }

  /** To the lesson before or after (the arrows, a swipe). A locked one stays shut and says why. Into another
   *  level, the level screen under the lesson follows, so Back leads to the lesson's own level. */
  function wkGoLesson(target, dir) {
    if (!target) return;
    if (!target.open) {
      haptic("warning");
      const path = state.me.progress.path;
      toast(target.waits && path ? t("wk_level_waits", { level: path.label }) : dir > 0 ? t("wk_next_locked", { n: state.me.wortkiste.pass }) : t("wk_locked"));
      return;
    }
    haptic("tap");
    const below = stack[stack.length - 2];
    if (below && below.view === "wkLevel" && below.params.level !== target.level) below.params = { level: target.level };
    swap("wkLesson", { level: target.level, lesson: target.n });
    view.classList.add(dir > 0 ? "slide-next" : "slide-prev");
  }

  VIEWS.wkLesson = ({ level, lesson }) => {
    const info = wkLevel(level), mine = wkLessonInfo(level, lesson), pass = state.me.wortkiste.pass;
    title(`${info.label} · ${mine.label}`);
    const tasks = wkTasks(mine);
    const done = tasks.filter((step) => mine.best[step] != null);
    const nextTask = tasks.find((step) => mine.best[step] == null);
    const numbers = info.lessons.map((item) => item.n);
    const nextLesson = info.lessons.find((item) => item.n === numbers[numbers.indexOf(lesson) + 1]);
    // (the first task's praise says «your fire is on»: only on a day it is)
    const cheer = done.length > 1 || (state.me.progress || {}).practised_today ? wkCheer(done.length, tasks.length) : "";
    const before = wkNeighbor(level, lesson, -1), after = wkNeighbor(level, lesson, 1);
    const arrow = (to, act, dir) => (to ? `<button class="wk-arrow ${dir} ${to.open ? "" : "locked"}" type="button" data-act="${act}">
        ${dir === "prev" ? "‹ " : ""}${to.open ? "" : "🔒 "}${esc(to.short)}${dir === "next" ? " ›" : ""}</button>` : "<span></span>");
    // on top: the other lessons either side, then where to go on from here - the rest under it
    view.innerHTML = `
      ${before || after ? `<div class="wk-switch">${arrow(before, "prevLesson", "prev")}${arrow(after, "nextArrow", "next")}</div>` : ""}
      ${nextTask ? `<button class="btn" data-act="step" data-step="${nextTask}">▶ ${esc(t("wk_next_task", { task: t(`wk_s_${nextTask}`) }))}</button>`
        : nextLesson && nextLesson.open ? `<button class="btn" data-act="nextLesson">${esc(t("wk_next_lesson"))} · ${esc(nextLesson.label)}</button>`
        : nextLesson ? `<p class="fine center-text">${esc(t("wk_next_locked", { n: pass }))}</p>` : ""}
      <section class="level-line">
        <div><b>${esc(t("wk_tasks_title"))}</b><em>${done.length}/${tasks.length}</em></div>
        ${bar(done.length, tasks.length, true)}
        <small>${esc(cheer || t("wk_order_note"))}</small>
      </section>
      <div class="list">
        ${WK_STEPS.filter((step) => mine.steps.includes(step)).map((step) => {
          const best = mine.best[step];
          const learn = WK_LEARN.includes(step);
          const pill = best == null ? "" : `<span class="pill ${!learn && best >= pass ? "ok" : ""}">${learn ? "✓" : `${best}%`}</span>`;
          return row("step", { step }, t(`wk_s_${step}`), t(info.german && step === "typing" ? "wk_d_typing_de" : `wk_d_${step}`), pill,
            { text: WK_ICON[step], cls: step === nextTask ? "gold" : best != null ? "ok" : "" });
        }).join("")}
      </div>`;
    handlers = {
      step: (data) => go("wkStep", { level, lesson, step: data.step }),
      nextLesson: () => wkGoLesson({ level, n: nextLesson.n, open: true }, 1),
      prevLesson: () => wkGoLesson(before, -1),
      nextArrow: () => wkGoLesson(after, 1),
    };
    swipe = { prev: () => wkGoLesson(before, -1), next: () => wkGoLesson(after, 1) };
    keys = (event) => {   // a laptop: the arrow keys
      if (event.key === "ArrowLeft") wkGoLesson(before, -1);
      else if (event.key === "ArrowRight") wkGoLesson(after, 1);
    };
  };

  // ---- Wortkiste: what the questions are made of
  const wkPick = (list, n) => shuffle(list).slice(0, n);
  const wkOptions = (answer, pool, n) => shuffle([answer, ...wkPick([...new Set(pool)].filter((value) => value !== answer), n - 1)]).map((value) => ({ value }));

  function wkArticleItems(words) {
    return words.filter((word) => word.noun).map((word) => ({
      prompt: word.noun, sub: word.tr, answer: word.article, after: word.head, word,
      options: [{ value: "der", cls: "der" }, { value: "die", cls: "die" }, { value: "das", cls: "das" }], cols: true,
    }));
  }

  function wkLinkItems(words) {
    const heads = words.map((word) => word.head);
    const families = words.flatMap((word) => word.fam);
    const strong = [], family = [];
    for (const word of words) {
      const related = [word.head, ...word.syn, ...word.ant];
      for (const [key, question] of [["ant", "wk_q_ant"], ["syn", "wk_q_syn"]]) {
        if (!word[key].length) continue;
        strong.push({ prompt: word.head, sub: t(question), answer: word[key][0], after: word.tr, word, options: wkOptions(word[key][0], heads.filter((head) => !related.includes(head)), 4) });
      }
      if (word.fam.length) {
        const pool = families.filter((other) => !word.fam.includes(other) && other !== word.head);
        family.push({ prompt: word.head, sub: t("wk_q_fam"), answer: word.fam[0], after: word.tr, word, options: wkOptions(word.fam[0], pool, 4) });
      }
    }
    return [...wkPick(strong, WK_ROUND), ...wkPick(family, WK_ROUND)].slice(0, WK_ROUND);
  }

  // From B2 on (German-only cards): word partners, fixed prepositions, gap sentences.
  const WK_PREPOSITIONS = ["an", "auf", "aus", "bei", "für", "gegen", "in", "mit", "nach", "über", "um", "von", "vor", "zu"];
  function wkKolItems(words) {
    return words.filter((word) => word.kol).map((word) => ({
      prompt: word.kol.text, sub: t("wk_d_kol"), answer: word.kol.answer, after: word.kol.full, word, options: shuffle([word.kol.answer, ...word.kol.wrong]).map((value) => ({ value })),
    }));
  }
  function wkPrepItems(words) {
    return words.filter((word) => word.prep).map((word) => ({
      prompt: word.prep.text, sub: t("wk_d_prep"), answer: word.prep.answer, after: word.ex, word, options: wkOptions(word.prep.answer, WK_PREPOSITIONS, 4),
    }));
  }
  function wkGapItems(words) {
    return words.filter((word) => word.gap).map((word) => {
      const same = words.filter((other) => other.gap && other.kind === word.kind).map((other) => other.gap.answer);
      const pool = same.length >= 4 ? same : words.filter((other) => other.gap).map((other) => other.gap.answer);
      return { prompt: word.gap.text, sub: t("wk_d_gaps"), answer: word.gap.answer, after: word.tr, word, options: wkOptions(word.gap.answer, pool, 4) };
    });
  }

  function wkTypeItems(words) {
    return words.filter((word) => word.type).map((word) => ({
      typed: true, prompt: word.tr, sub: t(word.noun ? "wk_type_noun" : "wk_type"), answer: word.type, after: word.ex, word,
    }));
  }

  function wkMeaningItems(words) {
    const meanings = words.map((word) => word.tr);
    return words.map((word) => ({ prompt: word.head, sub: t("wk_q_meaning"), answer: word.tr, after: word.ex, word, options: wkOptions(word.tr, meanings, 4) }));
  }

  function wkWordItems(words) {
    const heads = words.map((word) => word.head);
    return words.map((word) => ({ prompt: word.tr, sub: t("wk_q_word"), answer: word.head, after: word.ex, word, options: wkOptions(word.head, heads, 4) }));
  }

  // The level's final test: one question per word, of a kind that word allows, picked at random.
  function wkFinalItems(words, german) {
    const builders = german ? [wkGapItems, wkKolItems, wkPrepItems, wkTypeItems, wkMeaningItems] : [wkMeaningItems, wkWordItems, wkArticleItems, wkTypeItems];
    const kinds = new Map(words.map((word) => [word, []]));
    for (const build of builders) for (const item of build(words)) if (kinds.has(item.word)) kinds.get(item.word).push(item);
    return shuffle(words.map((word) => wkPick(kinds.get(word), 1)[0]).filter(Boolean));
  }

  // Typed answers: case and ä/ae don't matter; one slip in a longer word is forgiven and shown.
  const wkNorm = (text) => text.trim().toLowerCase().replace(/\s+/g, " ").replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue").replace(/ß/g, "ss");
  function wkDistance(a, b) {
    const rows = [Array.from({ length: b.length + 1 }, (_, i) => i)];
    for (let i = 1; i <= a.length; i++) {
      rows.push([i]);
      for (let j = 1; j <= b.length; j++) {
        let cost = Math.min(rows[i - 1][j] + 1, rows[i][j - 1] + 1, rows[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
        if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) cost = Math.min(cost, rows[i - 2][j - 2] + 1);
        rows[i].push(cost);
      }
    }
    return rows[a.length][b.length];
  }
  function wkCheckTyped(item, given) {
    const typed = wkNorm(given), right = wkNorm(item.answer);
    if (typed === right) return { ok: true };
    if (item.word.noun) {
      const [article, ...rest] = typed.split(" ");
      if (article !== item.word.article) return { ok: false };
      const noun = wkNorm(item.word.noun);
      return { ok: noun.length >= 6 && wkDistance(rest.join(" "), noun) === 1, typo: true };
    }
    return { ok: right.length >= 6 && wkDistance(typed, right) === 1, typo: true };
  }

  /** The lessons a mixed test covers, by their labels: "Lektion 1 – Lektion 3", "Lektion 2 · Teil 1–3". */
  function wkSpan(info, mix) {
    const label = (n) => (info.lessons.find((lesson) => lesson.n === n) || { label: String(n) }).label;
    const [first, last] = [label(mix.from), label(mix.to)];
    const [unitA, partA] = first.split(" · "), [unitB, partB] = last.split(" · ");
    return unitA === unitB && partA && partB ? `${unitA} · ${partA}–${partB.replace(/^\D+/, "")}` : `${first} – ${last}`;
  }

  // step "final": the level's final test (lesson 0) - new words from all its lessons every time.
  // step "mix": a mixed test on the way (wortkiste.checkpoints) - the same, with the words of its lessons.
  VIEWS.wkStep = ({ level, lesson, step, mix }, entry) => {
    const info = wkLevel(level);
    const point = step === "mix" ? (info.mixes || []).find((item) => item.id === mix) : null;
    if (step === "mix" && !point) { back(); return; }
    const final = step === "final" || step === "mix";
    title(point ? `${t(point.kind === "big" ? "wk_big_title" : "wk_mix_title")} · ${info.label}` : final ? `${t("wk_s_final")} · ${info.label}` : `${t(`wk_s_${step}`)} · L${lesson}`);
    const load = () => (point ? api("wk_mix", { level, mix }).then((answer) => answer.words)
      : final ? api("wk_final", { level }).then((answer) => answer.words) : wkWords(level, lesson));
    loading(entry, load, (words) => {
      const flag = wkFlagHandler(level, lesson);

      const finish = async (right, total, mistakes, timeUp) => {
        const pass = state.me.wortkiste.pass;
        const percent = Math.round((100 * right) / total);
        const learn = WK_LEARN.includes(step);
        const passed = !learn && percent >= pass;
        const numbers = info.lessons.map((item) => item.n);
        const next = numbers[numbers.indexOf(lesson) + 1];
        // The lesson's tasks in order (this one is done now): the button leads to the next task, and to
        // the next lesson only once every task is done - the lesson test aside.
        const mine = final ? null : wkLessonInfo(level, lesson);
        const tasks = mine ? wkTasks(mine) : [];
        const done = tasks.filter((item) => item === step || mine.best[item] != null);
        const nextTask = tasks.slice(tasks.indexOf(step) + 1).find((item) => !done.includes(item)) || tasks.find((item) => !done.includes(item));
        const nextOpen = Boolean(next) && (passed || wkLessonInfo(level, next).open);   // a lesson opens at PASS % in any task
        const testLeft = Boolean(mine) && step !== "test" && mine.steps.includes("test") && mine.best.test == null;
        const cheer = wkCheer(done.length, tasks.length);
        const allDone = tasks.length > 0 && !nextTask;
        haptic(passed || learn || allDone ? "success" : "error");
        doneScreen({
          emoji: allDone ? "🏆" : learn ? "🎉" : passed ? "🏆" : "💪",
          headline: learn ? t("wk_cards_done") : `${percent}%`,
          lines: final ? [...(timeUp ? [t("wk_time_up")] : []), t("wk_right_of", { right, total }), point ? t(passed ? "wk_mix_passed" : "wk_final_not_yet", { n: pass })
            : t(passed ? "wk_final_passed" : "wk_final_not_yet", { level: info.label, n: pass })]
            : [...(timeUp ? [t("wk_time_up")] : []), ...(learn ? [] : [t("wk_right_of", { right, total })]), ...(cheer ? [cheer] : []), t("wk_tasks_done", { done: done.length, n: tasks.length }),
              ...(allDone && next && !nextOpen ? [t("wk_next_locked", { n: pass })] : [])],
          review: mistakes ? mistakeReview(mistakes) : "",
          buttons: final ? [{ act: "again", label: t("wk_final_again") }, { act: "back", label: t("wk_to_level") }] : [
            ...(nextTask ? [{ act: "nextTask", label: t("wk_next_task", { task: t(`wk_s_${nextTask}`) }) }] : nextOpen ? [{ act: "next", label: t("wk_next_lesson") }] : []),
            ...(allDone && testLeft ? [{ act: "test", label: t("wk_s_test") }] : []),
            { act: "again", label: t("again") },
            { act: "back", label: t("wk_to_lesson") },
          ],
        });
        handlers = {
          again: show,
          back,
          next: () => { stack.pop(); swap("wkLesson", { level, lesson: next }); },
          nextTask: () => swap("wkStep", { level, lesson, step: nextTask }),
          test: () => swap("wkStep", { level, lesson, step: "test" }),
        };
        const before = levelShares();
        const result = await saveResult(point ? "wk_mix_result" : final ? "wk_final_result" : "wk_result",
          point ? { level, mix, right, total } : final ? { level, right, total } : { level, lesson, step, right, total });
        if (!result) return;
        state.me.wortkiste.levels = result.levels;
        state.me.progress = result.progress;
        drawStreak();
        showReward(result.reward, before, `wk:${level}`);
      };

      // 1. Cards: meet the word, turn it over, say how well you knew it. A missed card comes back.
      // `reverse` (every level with a translation, wortkiste "rev"): the translation first, the German
      // word on the back - for recalling the word yourself, as in speaking and writing.
      // "↩" brings back the card before, turned over, to look at it again or rate it again.
      const cards = (reverse) => {
        const queue = words.slice();
        const total = queue.length;
        const history = [];   // the deck before each rating, newest last
        let learned = 0, revealed = false;
        const links = (word) => [["fam", "wk_fam"], ["syn", "wk_syn"], ["ant", "wk_ant"]].filter(([key]) => word[key].length)
          .map(([key, label]) => `<div class="link"><span class="tag ${key}">${esc(t(label))}</span>${esc(word[key].join(", "))}</div>`).join("");
        const draw = () => {
          if (!queue.length) return finish(total, total);
          const word = queue[0];
          view.className = "session";
          view.innerHTML = `
            <div class="session-top"><button class="undo" type="button" data-act="undo" ${history.length ? "" : "disabled"}>↩ ${esc(t("card_back"))}</button>${bar(learned, total)}${wkFlag(revealed ? word : null)}</div>
            <div class="card wk ${revealed ? "open" : ""}" data-act="reveal">
              <span class="card-word ${reverse ? "rev" : ""}">${esc(reverse ? word.tr : word.head)}</span>
              ${revealed ? `
                ${reverse ? `<span class="card-de">${esc(word.entry)}</span>`
                  : `${word.entry !== word.head ? `<span class="card-grammar">${esc(word.entry)}</span>` : ""}
                <span class="card-tr">${esc(word.tr)}</span>`}
                <span class="card-ex">${esc(word.ex)}</span>
                ${word.kol ? `<div class="link"><span class="tag kol">${esc(t("wk_kol"))}</span>${esc(word.kol.full)}</div>` : ""}
                ${word.prep ? `<div class="link"><span class="tag kol">${esc(t("wk_s_prep"))}</span>${esc(word.prep.text.replace("___", word.prep.answer))}</div>` : ""}
                ${links(word)}
                ${word.phr ? `<div class="link phr"><b>${esc(word.phr.de)}</b><small>${esc(word.phr.tr)}</small></div>` : ""}`
                : `<span class="card-hint">${esc(t(reverse ? "wk_rev_hint" : "wk_card_hint"))}</span>`}
            </div>
            <div class="session-bottom">
              ${revealed ? `<div class="rate">
                  <button class="btn bad" data-act="rate" data-r="bad">${esc(t("rate_bad"))}</button>
                  <button class="btn unsure" data-act="rate" data-r="unsure">${esc(t("rate_unsure"))}</button>
                  <button class="btn good" data-act="rate" data-r="good">${esc(t("rate_good"))}</button>
                </div>` : `<button class="btn" data-act="reveal">${esc(t("show"))}</button>`}
            </div>`;
        };
        handlers = {
          flag,
          reveal: () => { if (!revealed) { revealed = true; haptic("tap"); draw(); } },
          undo: () => {
            const before = history.pop();
            if (!before) return;
            queue.splice(0, queue.length, ...before.queue);
            learned = before.learned;
            revealed = true;
            haptic("tap");
            draw();
          },
          rate: (data) => {
            history.push({ queue: queue.slice(), learned });
            if (history.length > 100) history.shift();
            const word = queue.shift();
            if (data.r === "good") learned += 1;
            else queue.splice(Math.min(data.r === "bad" ? ROUND_GAP_BAD : ROUND_GAP_UNSURE, queue.length), 0, word);
            revealed = false;
            haptic("tap");
            draw();
          },
        };
        draw();
      };

      // 2-4 and the test: one question at a time. With `repeat`, a missed one comes back later;
      // the score is what was right at the first try. `seconds`: the time for the whole round (the
      // lesson test, the final and the mixed tests) - on the clock, so a phone that sleeps doesn't stop
      // it; when it is over, what wasn't answered yet counts as wrong.
      const questions = (items, repeat, seconds) => {
        const queue = items.slice();
        const total = queue.length;
        let done = 0, right = 0, answered = null, timer = 0;
        const seen = new Set();
        const mistakes = [];   // first-try misses, for the review after the test
        const ends = seconds ? Date.now() + seconds * 1000 : 0;
        const clockText = () => {
          const left = Math.max(0, Math.ceil((ends - Date.now()) / 1000));
          return `⏱ ${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`;
        };
        const timeUp = () => {
          clearInterval(timer);
          for (const item of queue) {
            if (!seen.has(item)) { seen.add(item); mistakes.push({ sub: item.sub, prompt: item.prompt, given: "", answer: item.answer }); }
          }
          haptic("error");
          finish(right, total, mistakes, true);
        };
        if (seconds) {
          timer = setInterval(() => {
            if (current() !== entry) { clearInterval(timer); return; }
            const clock = $("wk-clock");
            if (clock) {
              clock.textContent = clockText();
              clock.classList.toggle("low", ends - Date.now() <= 30 * 1000);
            }
            if (Date.now() >= ends) timeUp();
          }, 500);
        }

        const draw = () => {
          if (!queue.length) {
            clearInterval(timer);
            return finish(right, total, step === "test" || final ? mistakes : null);
          }
          const item = queue[0];
          const state2 = answered ? (answered.ok ? "right" : "wrong") : "";
          // A typed answer opens the phone's keyboard: the compact layout keeps the card in sight.
          view.className = item.typed && !answered ? "session kb" : "session";
          view.innerHTML = `
            <div class="session-top">${bar(done, total)}${seconds ? `<em class="wk-clock ${ends - Date.now() <= 30 * 1000 ? "low" : ""}" id="wk-clock">${clockText()}</em>` : ""}${wkFlag(answered ? item.word : null)}</div>
            <div class="card static wk ${state2}">
              <span class="card-hint">${esc(item.sub)}</span>
              <span class="card-word ${item.prompt.length > 30 ? "long" : ""}">${esc(item.prompt)}</span>
              ${answered ? `<span class="card-tr">${esc(item.answer)}</span>
                ${answered.typo && answered.ok ? `<span class="card-ex">✏️ ${esc(t("wk_typo"))}</span>` : ""}
                ${answered.given != null && !answered.ok ? `<s>${esc(answered.given || "—")}</s>` : ""}
                <span class="card-ex">${esc(item.after)}</span>` : ""}
            </div>
            <div class="session-bottom">
              ${item.typed
                ? (answered ? "" : `<form class="typing" data-form autocomplete="off">
                    <input name="answer" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="done" placeholder="Deutsch">
                    <button class="btn" type="submit">${esc(t("check"))}</button>
                  </form>`)
                : `<div class="choices ${item.cols ? "" : "col"}">
                    ${item.options.map((option) => `<button class="btn choice ${option.cls || ""} ${answered && option.value === item.answer ? "is-right" : ""} ${answered && option.value === answered.given && !answered.ok ? "is-wrong" : ""}"
                      data-act="pick" data-v="${esc(option.value)}" ${answered ? "disabled" : ""}>${esc(option.value)}</button>`).join("")}
                  </div>`}
              ${answered ? `<button class="btn" data-act="next">${esc(t("next"))}</button>` : ""}
            </div>`;
          const form = view.querySelector("form");
          if (form) {
            form.answer.focus({ preventScroll: true });
            form.addEventListener("submit", (event) => { event.preventDefault(); settle({ ...wkCheckTyped(item, form.answer.value), given: form.answer.value.trim() }); });
          } else if (answered) {
            view.querySelector("[data-act=next]").focus({ preventScroll: true });
          }
        };

        const settle = (result) => {
          if (answered) return;
          answered = result;
          const item = queue[0];
          if (!seen.has(item) && result.ok) right += 1;
          if (!seen.has(item) && !result.ok) mistakes.push({ sub: item.sub, prompt: item.prompt, given: result.given, answer: item.answer });
          seen.add(item);
          haptic(result.ok ? "success" : "error");
          draw(); // right or wrong, the answer and its example stay up until "Next"
        };

        const advance = () => {
          const item = queue.shift();
          if (answered.ok || !repeat) done += 1;
          else queue.splice(Math.min(ROUND_GAP_BAD, queue.length), 0, item);
          answered = null;
          draw();
        };

        handlers = { flag, next: advance, pick: (data) => settle({ ok: data.v === queue[0].answer, given: data.v }) };
        draw();
      };

      // 5. Blitz: as many words as possible in a minute.
      const blitz = () => {
        let pool = shuffle(wkWordItems(words)), index = 0, right = 0, count = 0, left = WK_BLITZ_SECONDS, locked = false;
        const draw = (picked) => {
          const item = pool[index];
          view.className = "session";
          view.innerHTML = `
            <div class="session-top"><span class="meter"><i style="width:${Math.round((100 * left) / WK_BLITZ_SECONDS)}%"></i></span><em id="clock">${t("g_sec", { n: left })} · ✓ ${right}</em></div>
            <div class="card static wk"><span class="card-hint">${esc(item.sub)}</span><span class="card-word ${item.prompt.length > 30 ? "long" : ""}">${esc(item.prompt)}</span></div>
            <div class="session-bottom"><div class="choices col">
              ${item.options.map((option) => `<button class="btn choice ${picked && option.value === item.answer ? "is-right" : ""} ${picked === option.value && picked !== item.answer ? "is-wrong" : ""}" data-act="pick" data-v="${esc(option.value)}">${esc(option.value)}</button>`).join("")}
            </div></div>`;
        };
        const timer = setInterval(() => {
          if (current() !== entry) return clearInterval(timer);
          left -= 1;
          if (left <= 0) {
            clearInterval(timer);
            return finish(right, Math.max(count, WK_BLITZ_MIN));
          }
          const clock = $("clock");
          if (clock) clock.textContent = `${t("g_sec", { n: left })} · ✓ ${right}`;
          const meter = view.querySelector(".meter i");
          if (meter) meter.style.width = `${Math.round((100 * left) / WK_BLITZ_SECONDS)}%`;
        }, 1000);
        handlers = {
          pick: (data) => {
            if (locked || left <= 0) return;
            locked = true;
            count += 1;
            const ok = data.v === pool[index].answer;
            if (ok) right += 1;
            haptic(ok ? "tap" : "error");
            draw(data.v);
            setTimeout(() => {
              if (current() !== entry || left <= 0) return;
              index += 1;
              if (index >= pool.length) { pool = shuffle(wkWordItems(words)); index = 0; }
              locked = false;
              draw();
            }, ok ? 180 : 650);
          },
        };
        draw();
      };

      if (step === "cards") cards(false);
      else if (step === "rev") cards(true);
      else if (step === "articles") questions(shuffle(wkArticleItems(words)), true);
      else if (step === "links") questions(wkLinkItems(words), true);
      else if (step === "typing") questions(wkPick(wkTypeItems(words), WK_ROUND), true);
      else if (step === "kol") questions(wkPick(wkKolItems(words), WK_ROUND), true);
      else if (step === "prep") questions(wkPick(wkPrepItems(words), WK_ROUND), true);
      else if (step === "gaps") questions(wkPick(wkGapItems(words), WK_ROUND), true);
      else if (step === "blitz") blitz();
      else if (final) { const items = wkFinalItems(words, info.german); questions(items, false, wkMinutes(items.length) * 60); }
      else if (info.german) questions(shuffle([...wkPick(wkKolItems(words), 3), ...wkPick(wkPrepItems(words), 3), ...wkPick(wkGapItems(words), 4), ...wkPick(wkLinkItems(words), 2), ...wkPick(wkArticleItems(words), 2), ...wkPick(wkTypeItems(words), 3), ...wkPick(wkMeaningItems(words), 6)].slice(0, 15)), false, WK_TEST_SECONDS);
      else questions(shuffle([...wkPick(wkMeaningItems(words), 4), ...wkPick(wkArticleItems(words), 4), ...wkPick(wkLinkItems(words), 3), ...wkPick(wkTypeItems(words), 4)]), false, WK_TEST_SECONDS);
    }, "card");
  };

  // ---- home: the level the student is in, and about how many days to the next one at their pace.
  // A tap goes back into the Wortkiste where they left it - their lesson.
  function homeLevelCard(me) {
    const path = me.progress.path;
    if (!path) return guestLevelCard(me);
    const sub = path.passed >= path.lessons ? t("hl_done", { level: path.label })
      : path.days_left != null ? (path.next ? t("hl_days", { n: path.days_left, level: path.next }) : t("hl_days_last", { n: path.days_left, level: path.label }))
      : t("hl_no_pace");
    return levelButton(t("lv_kicker"), path.label, path.passed, path.lessons, sub, {});
  }

  // Guests after the trial week: their grammar level, the way they climb (grammarOpen).
  function guestLevelCard(me) {
    const level = grammarOpen(me).slice(-1)[0];
    if (!level) return "";
    const passed = grammarPassed(me, level);
    const next = me.grammar.levels[me.grammar.levels.indexOf(level) + 1];
    const needed = Math.max(0, Math.ceil((passed.total * GUEST_PASS) / 100) - passed.done);
    return levelButton(t("gl_kicker"), `${t("grammar")} ${level}`, passed.done, passed.total,
      next ? t("gl_next_locked", { n: needed, level: next }) : t("gl_passed_note", { n: GUEST_PASS }), { guest: level });
  }

  const levelButton = (kicker, name, done, total, sub, data) => `<button class="hl" type="button" data-act="level"${data.guest ? ` data-guest="${esc(data.guest)}"` : ""}>
      <span class="hl-top"><span class="kicker">${esc(kicker)}</span><em>${done}/${total}</em></span>
      <span class="hl-name"><b>${esc(name)}</b><svg class="chev" viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></span>
      ${bar(done, total, true)}
      <small>${esc(sub)}</small>
    </button>`;

  /** The lesson the student is in: the last one they worked in while it has tasks left, else the one
   *  after it (if open). Without any result yet, the last open lesson (where they placed themselves). */
  function currentLesson(path) {
    const level = path && wkLevel(path.id);
    const open = level ? level.lessons.filter((lesson) => lesson.open) : [];
    if (!open.length) return null;
    const worked = open.filter((lesson) => Object.keys(lesson.best || {}).length);
    const last = worked.length ? worked[worked.length - 1] : open[open.length - 1];
    if (wkTasks(last).some((step) => last.best[step] == null)) return last;
    const after = level.lessons[level.lessons.indexOf(last) + 1];
    return after && after.open ? after : last;
  }

  /** Where "continue" leads: the Wortkiste lesson of their level the student was in last (the app
   *  remembers it), else their current lesson. */
  function resumeLesson(path) {
    const level = path && wkLevel(path.id);
    if (!level) return null;
    const kept = keptPath(place.paths.wk).filter((entry) => entry.view === "wkLesson" && entry.params.level === path.id).pop();
    const last = kept && level.lessons.find((lesson) => lesson.n === kept.params.lesson && lesson.open);
    return last || currentLesson(path);
  }

  /** Back into the Wortkiste at that lesson; Back leads up through the level and the Wortkiste. */
  function resumeLevel() {
    const path = state.me.progress.path;
    if (!path) return go("wk");
    const lesson = resumeLesson(path);
    if (!lesson) return go("wkLevel", { level: path.id });
    stack.push({ view: "wk", params: {} }, { view: "wkLevel", params: { level: path.id } }, { view: "wkLesson", params: { level: path.id, lesson: lesson.n } });
    render(true);
  }

  /** The way to the goal as levels (Progress tab): the ones behind crossed out, the current one marked,
   *  up to the level the student wants to reach. */
  function routeCard(me) {
    const levels = ["a1", "a2", "b1", "b2", "c1"];
    const path = me.progress.path;
    const now = path ? path.id.slice(0, 2) : String(grammarOpen(me).slice(-1)[0] || "").toLowerCase();
    if (!levels.includes(now)) return "";
    const target = levels.includes((me.about || {}).target) ? me.about.target : "c1";
    const last = Math.max(levels.indexOf(target), levels.indexOf(now));
    return `<section class="route">
        <p class="kicker">${esc(t("route_title", { target: target.toUpperCase() }))}</p>
        <div class="route-row">${levels.slice(0, last + 1).map((code, i) => {
          const where = i < levels.indexOf(now) ? "passed" : code === now ? "here" : "ahead";
          return `<span class="route-step ${where}">${where === "passed" ? `<s>${code.toUpperCase()}</s> ✓` : code.toUpperCase()}</span>`;
        }).join(`<i class="route-line" aria-hidden="true"></i>`)}</div>
      </section>`;
  }

  // ---- progress: the level screen (level_path.py) - the DEUS level with its Wortkiste lessons and
  // the pace through it, this week in numbers, the month's streak calendar, this week's top 5.
  const PACE_ICON = { turbo: "🚀", golden: "✨", sloth: "🦥", stop: "🧊" };

  function levelCard(me) {
    const path = me.progress.path;
    if (!path) return guestLevelCard(me);   // guests after the trial week: their grammar level
    const pace = path.pace;
    const week = path.week;
    const lesson = resumeLesson(path);
    const weekLine = week.passed < week.golden ? t("lv_week_golden", { done: week.passed, n: week.golden })
      : week.passed < week.turbo ? t("lv_week_turbo", { done: week.passed, n: week.turbo }) : t("lv_week_top", { done: week.passed });
    const weekGoal = week.passed < week.golden ? week.golden : week.turbo;
    return `<section class="lv">
        <div class="lv-top">
          <div><p class="kicker">${esc(t("lv_kicker"))}</p><h2>${esc(path.label)}</h2></div>
          ${pace ? `<span class="pace pace-${pace.name}">${PACE_ICON[pace.name]} ${esc(t(`pace_${pace.name}`))}</span>` : ""}
        </div>
        ${bar(path.passed, path.lessons, true)}
        <small>${esc(t("lv_lessons", { done: path.passed, n: path.lessons }))}${path.next ? ` · ${esc(t("lv_next", { level: path.next }))}` : ""}</small>
        <p class="lv-pace">${esc(!pace ? t("pace_none") : pace.classes ? t("pace_classes", { n: pace.classes }) : t("pace_stop_text"))}</p>
        <div class="lv-week"><small>${esc(weekLine)}</small>${week.passed < week.turbo ? bar(week.passed, weekGoal, true) : ""}</div>
        ${lesson ? `<button class="btn" data-act="continue">${esc(t("lv_continue", { lesson: lesson.label }))}</button>` : ""}
        ${path.chosen ? "" : `<button class="link-btn" type="button" data-act="about">${esc(t("lv_confirm"))}</button>`}
      </section>`;
  }

  // Not every phone knows Uzbek dates: Android's WebView (Chromium) writes "M12 21" for 21 December,
  // so Uzbek months and weekdays are written out by hand, with the names the bot's messages use
  // (texts.MONTHS / WEEKDAYS, the class schedule and the Kaskade do the same).
  const UZ_MONTHS = ["yanvar", "fevral", "mart", "aprel", "may", "iyun", "iyul", "avgust", "sentabr", "oktabr", "noyabr", "dekabr"];
  const UZ_MONTHS_SHORT = ["yan", "fev", "mar", "apr", "may", "iyn", "iyl", "avg", "sen", "okt", "noy", "dek"];
  const UZ_WEEKDAYS = ["Du", "Se", "Ch", "Pa", "Ju", "Sh", "Ya"];   // Monday first

  /** A day and its month in the app's language: "21 декабря", "21-dekabr", "21. Dezember", "December 21";
   *  `short` for "21 дек.", "21-dek". `at` is seconds (the server's times), shown in the phone's time zone. */
  function dayMonth(at, short) {
    const date = new Date(at * 1000);
    if (state.lang === "uz") return `${date.getDate()}-${(short ? UZ_MONTHS_SHORT : UZ_MONTHS)[date.getMonth()]}`;
    try { return date.toLocaleDateString(state.lang, { day: "numeric", month: short ? "short" : "long" }); } catch (e) { return date.toISOString().slice(0, 10); }
  }

  /** This month as a calendar: 🔥 days with an exercise, ✨ days a spark covered (gamify.calendar). */
  function calendarCard(month) {
    if (!month) return "";
    const [year, number] = month.month.split("-").map(Number);
    let name = "";
    if (state.lang === "uz") name = UZ_MONTHS[number - 1];
    else try { name = new Date(Date.UTC(year, number - 1, 1)).toLocaleDateString(state.lang, { month: "long", timeZone: "UTC" }); } catch (e) { name = month.month; }
    const weekdays = state.lang === "uz" ? UZ_WEEKDAYS : [...Array(7)].map((_, i) => {
      try { return new Date(Date.UTC(2024, 0, 1 + i)).toLocaleDateString(state.lang, { weekday: "narrow", timeZone: "UTC" }); } catch (e) { return ""; }
    });
    const cells = [...Array(month.first_weekday)].map(() => `<span class="cal-day empty"></span>`);
    for (let day = 1; day <= month.days; day += 1) {
      const kind = month.fire.includes(day) ? "fire" : month.spark.includes(day) ? "spark" : day > month.today ? "later" : "";
      cells.push(`<span class="cal-day ${kind} ${day === month.today ? "today" : ""}">${kind === "fire" ? "🔥" : kind === "spark" ? "✨" : day}</span>`);
    }
    return `<section class="cal">
        <div class="cal-head"><b>${esc(name.charAt(0).toUpperCase() + name.slice(1))}</b><small>🔥 ${month.fire.length}${month.spark.length ? ` · ✨ ${month.spark.length}` : ""}</small></div>
        <div class="cal-grid">${weekdays.map((day) => `<span class="cal-wd">${esc(day)}</span>`).join("")}${cells.join("")}</div>
      </section>`;
  }

  const MEDAL_ICONS = ["🥇", "🥈", "🥉"];   // places 1, 2, 3 (gamify.MEDALS)

  /** Next to the greeting, the week after: the student's medal of last week, and 👑 when it made a crown. */
  function myMedal(p) {
    const mine = p.medals && p.medals.rows.find((row) => row.me);
    return mine ? ` ${MEDAL_ICONS[mine.place - 1]}${mine.run === p.medals.crown_run ? "👑" : ""}` : "";
  }

  /** Last week's medals (gamify.medals): one row per learner, the gold with its weeks in a row at number 1
   *  towards a crown (👑 1/3, 2/3, +1 when it made one); the student's own medal said on top. */
  function medalsCard(medals) {
    if (!medals) return "";
    const mine = medals.rows.find((row) => row.me);
    const crowned = mine && mine.run === medals.crown_run;
    return `<div class="medals">
        <p class="kicker">${esc(t("medals_title"))}</p>
        ${mine ? `<p class="medal-me"><b>${esc(crowned ? t("medal_crown_me") : t(`medal_me_${mine.place}`))}</b>${mine.run && !crowned ? `<small>${esc(t("medal_run_me", { n: mine.run, of: medals.crown_run }))}</small>` : ""}</p>` : ""}
        ${medals.rows.map((row) => `<div class="medal-row ${row.me ? "me" : ""}">
          <span class="medal-icon" aria-hidden="true">${MEDAL_ICONS[row.place - 1]}</span>
          <span class="row-text"><b>${esc(row.name || t("top_hidden"))}${row.me ? ` · ${esc(t("top_you"))}` : ""}</b></span>
          ${row.run ? `<span class="pill gold">👑 ${row.run === medals.crown_run ? "+1" : `${row.run}/${medals.crown_run}`}</span>` : ""}
          <span class="pill">${row.xp} XP</span>
        </div>`).join("")}
      </div>`;
  }

  /** This week's best five by points, first names (or hidden); the student's own row stands out. Above
   *  them last week's medals, next to each name the crowns won so far. */
  function topCard(top, medals) {
    if (!top) return "";
    return `<h3 class="section">${esc(t("top_title"))}</h3>
      ${medalsCard(medals)}
      ${top.length ? `<div class="list">${top.map((row, i) => `<div class="row top-row ${row.me ? "me" : ""}">
          <span class="mark ${i === 0 ? "gold" : ""}">${i + 1}</span>
          <span class="row-text"><b>${esc(row.name || t("top_hidden"))}${row.me ? ` · ${esc(t("top_you"))}` : ""}${row.crowns ? ` <span class="crowns">👑${row.crowns > 1 ? `×${row.crowns}` : ""}</span>` : ""}</b></span>
          <span class="row-right"><span class="pill ${row.me ? "ok" : ""}">${row.xp} XP</span></span>
        </div>`).join("")}</div>` : `<p class="fine">${esc(t("top_empty"))}</p>`}
      <p class="fine">${esc(t("top_note"))} ${esc(t("medals_note"))}</p>`;
  }

  VIEWS.progress = () => {
    const me = state.me, p = me.progress, game = p.game || {};
    title(t("tab_progress"));
    const words = me.vocab.topics.reduce((sum, topic) => sum + topic.pos, 0);
    const stat = (value, label, cls) => `<div class="stat ${cls || ""}"><b>${esc(value)}</b><small>${esc(label)}</small></div>`;
    const level = p.level_check || p.level;
    const medals = ["gold", "silver", "bronze"].map((kind, i) => ((p.medal_count || {})[kind] ? `${MEDAL_ICONS[i]}${p.medal_count[kind]}` : "")).filter(Boolean).join(" ");
    // the order: the way to the goal, this week's top, the streak calendar, the DEUS level, this week in numbers
    view.innerHTML = `
      ${routeCard(me)}
      ${topCard(p.top, p.medals)}
      ${calendarCard(p.calendar)}
      ${levelCard(me)}
      <h3 class="section">${esc(t("pr_week"))}</h3>
      <section class="stats">
        ${stat(p.streak, t("st_streak"), "gold")}
        ${stat(game.shields || 0, t("st_sparks"), "gold")}
        ${stat(game.xp_week || 0, t("st_xp_week"))}
        ${stat(game.ahead != null ? `${game.ahead}%` : "—", t("st_ahead"))}
        ${stat(t("pr_minutes_value", { n: p.minutes || 0 }), t("pr_minutes", { n: Math.round((p.minutes || 0) / 7) }))}
        ${stat(game.today || 0, t("pr_today"))}
      </section>
      ${game.boost ? `<p class="boost">⚡ ${esc(t("pr_boost", { n: game.boost.tasks, p: game.boost.ahead }))}</p>` : ""}
      ${badgesPanel(me)}
      <h3 class="section">${esc(t("pr_all_time"))}</h3>
      <section class="stats small">
        ${stat(`🔥 ${p.streak_best != null ? p.streak_best : p.streak}`, t("st_streak_best"), "gold")}
        ${stat(game.xp_total || 0, t("st_xp_total"))}
        ${medals ? stat(medals, t("st_medals"), "gold") : ""}
        ${p.crowns ? stat(`👑 ${p.crowns}`, t("st_crowns"), "gold") : ""}
        ${stat(p.decks, t("st_decks"))}
        ${stat(`${me.verbs.learned.length}/${me.verbs.parts.length}`, t("st_levels"))}
        ${stat(Object.keys(me.grammar.done).length, t("st_grammar"))}
        ${me.student ? stat(words, t("st_words")) : ""}
        ${me.student ? stat(me.wortkiste.levels.flatMap((item) => item.lessons).filter((lesson) => lesson.passed).length, t("st_wk")) : ""}
        ${stat(level ? levelLabel(level) : "—", t(p.level_check ? "st_level_check" : "st_level"))}
      </section>
      <h3 class="section">${esc(t("tests"))}</h3>
      <div class="panel">
        <p>${esc(p.tests ? t("tests_recent", { n: p.tests, best: p.tests_best }) : t("tests_none"))}</p>
        ${me.verbs.mistakes.length ? `<p>${esc(t("tests_mistakes", { n: me.verbs.mistakes.length }))}</p>` : ""}
        ${p.certificate ? `<p>${esc(t("cert_yes"))}</p>` : ""}
        ${me.verbs.mistakes.length ? `<button class="btn" data-act="mistakes">${esc(t("mistakes"))}</button>` : ""}
        <button class="btn ghost" data-act="chat">${esc(t("open_chat"))}</button>
      </div>
      <button class="fb-link fx-how" type="button" data-act="how">${esc(t("fx_how"))}</button>`;
    const here = view.querySelector(".route-row .here");   // a long way (A1 to C1) scrolls: the current level in view
    if (here) here.parentElement.scrollLeft = Math.max(0, here.offsetLeft - (here.parentElement.clientWidth - here.offsetWidth) / 2);
    handlers = {
      mistakes: () => go("deck", { kind: "mistakes" }),
      chat: () => openChat(),
      continue: resumeLevel,
      level: (data) => go("grammar", { level: data.guest }),
      about: () => go("about"),
      how: () => go("tourOne", { id: "fire", over: true }),
    };
  };

  // ---- Redemittel (src/redemittel.py): exam phrases for Sprechen and Schreiben, DEUS students only.
  // Level -> exam -> Sprechen or Schreiben -> the parts of that exam with their phrases.
  // A tap on a phrase copies it.
  let rmCache = null;
  const rmLoad = async () => rmCache || (rmCache = await api("redemittel"));
  const rmLevel = (data, id) => data.levels.find((level) => level.id === id);
  const rmExam = (data, level, exam) => { const found = rmLevel(data, level); return found && found.exams.find((item) => item.id === exam); };

  // Students open it as "PrüfungsPhrasen", everyone else as "Redemittel" - the same phrases.
  // For guests the PrüfungsPhrasen tile is only a teaser (rmTease) and says nothing about them.
  VIEWS.rmTease = () => {
    title(t("rm"));
    view.innerHTML = `<p class="lead">🤫 ${esc(t("rm_tease"))}</p>${lockPanel()}`;
    handlers = { ...lockHandlers };
  };

  VIEWS.rm = (params, entry) => {
    title(state.me.student ? t("rm") : "Redemittel");
    loading(entry, rmLoad, (data) => {
      view.innerHTML = `<p class="lead">${esc(t("rm_intro"))}</p>
        <div class="list">${data.levels.map((level) => row("level", { id: level.id }, level.id.toUpperCase(), level.exams.map((exam) => exam.name.split(":")[0]).join(" · "), "", { text: level.id.toUpperCase(), cls: "gold" })).join("")}</div>`;
      handlers = { level: (d) => go("rmLevel", { level: d.id }) };
    });
  };

  VIEWS.rmLevel = ({ level }, entry) => {
    title(`${t("rm")} · ${String(level).toUpperCase()}`);
    loading(entry, rmLoad, (data) => {
      const found = rmLevel(data, level);
      if (!found) { back(); return; }
      view.innerHTML = `<p class="lead">${esc(t("rm_exam_q"))}</p>
        <div class="list">${found.exams.map((exam) => row("exam", { id: exam.id }, exam.name, "", "", { text: exam.id === "goethe" ? "GZ" : exam.id === "telc" ? "telc" : "TD" })).join("")}</div>`;
      handlers = { exam: (d) => go("rmExam", { level, exam: d.id }) };
    });
  };

  VIEWS.rmExam = ({ level, exam }, entry) => {
    title(`${t("rm")} · ${String(level).toUpperCase()}`);
    loading(entry, rmLoad, (data) => {
      const found = rmExam(data, level, exam);
      if (!found) { back(); return; }
      view.innerHTML = `<p class="lead"><b>${esc(found.name)}</b></p>
        <div class="list">
          ${row("skill", { skill: "sprechen" }, "Sprechen", found.sprechen.map((part) => part.title.split(" · ")[0]).join(" · "), "", { text: "🗣" })}
          ${row("skill", { skill: "schreiben" }, "Schreiben", found.schreiben.map((part) => part.title.split(" · ")[0]).join(" · "), "", { text: "✍️" })}
        </div>`;
      handlers = { skill: (d) => go("rmList", { level, exam, skill: d.skill }) };
    });
  };

  VIEWS.rmList = ({ level, exam, skill, only }, entry) => {
    title(skill === "sprechen" ? "Sprechen" : "Schreiben");
    loading(entry, rmLoad, (data) => {
      const found = rmExam(data, level, exam);
      const parts = found && found[skill] && found[skill].filter((part) => !only || part.title.startsWith(only));
      if (!parts || !parts.length) { back(); return; }
      view.innerHTML = `<p class="fine">${esc(found.name)} · ${esc(t("rm_copy_hint"))}</p>
        ${parts.map((part) => `<section class="rm-part">
          <h3>${esc(part.title)}</h3>
          <p class="fine">${esc(part.note)}</p>
          ${part.blocks.map((block) => `<div class="rm-block"><p class="kicker">${esc(block.title)}</p>
            <ul>${block.items.map((item) => `<li><button type="button" data-act="copy" data-text="${esc(item)}">${esc(item)}</button></li>`).join("")}</ul></div>`).join("")}
        </section>`).join("")}`;
      handlers = {
        copy: async (d) => {
          if (await P.copy(d.text)) { toast(t("rm_copied")); haptic("tap"); }
        },
      };
    });
  };

  // ---- about me: name, level and goal, asked once on the first start (miniapp._about_set) and
  // changeable in the School tab. The goal drives the path card on the home screen; a student's
  // level opens the Wortkiste levels below it.
  const CEFR = ["a1", "a2", "b1", "b2", "c1"];

  VIEWS.about = (params, entry) => {
    const me = state.me;
    const about = me.about || {};
    // DEUS students say which level of the course they are in (a Wortkiste level), guests their German level.
    const enrolled = me.student;
    const answers = entry.answers || (entry.answers = { name: about.name || me.name || "", level: about.level, deus: about.deus_level, target: about.target, hide: Boolean(about.hide_name), step: 0 });
    const cefrOf = (deus) => (deus ? deus.slice(0, 2) : null);
    title(t("about_title"));
    const prevButton = answers.step ? `<button class="btn ghost" data-act="prev">${esc(t("about_back"))}</button>` : "";
    const chips = (codes, picked, act) => `<div class="chips wide">${codes.map((code) => `<button class="chip ${code === picked ? "on" : ""}" data-act="${act}" data-code="${code}">${esc(levelLabel(code))}</button>`).join("")}</div>`;
    const head = (n, question) => `<p class="kicker">${esc(t("about_step", { n }))}</p><h2>${esc(question)}</h2>`;
    handlers = { prev: () => { answers.step -= 1; show(); } };
    if (answers.step === 0) {
      view.innerHTML = `<section class="about">${head(1, t("about_hi"))}<p>${esc(t("about_name_q"))}</p>
        <form class="about-form" data-form><input maxlength="40" value="${esc(answers.name)}" autocomplete="given-name" enterkeyhint="next">
        <label class="opt-check"><input type="checkbox" id="hideName" ${answers.hide ? "checked" : ""}><span>${esc(t("about_hide"))}</span></label>
        <button class="btn" type="submit">${esc(t("about_next"))}</button></form></section>`;
      const input = view.querySelector("input");
      view.querySelector("#hideName").addEventListener("change", (event) => { answers.hide = event.target.checked; });
      view.querySelector("form").addEventListener("submit", (event) => {
        event.preventDefault();
        const name = input.value.trim();
        if (!name) { input.focus(); return; }
        answers.name = name;
        answers.step = 1;
        show();
      });
      return;
    }
    // Steps 2 and 3: a tap picks (an answer from the chat's sign-up may already be picked), and the
    // big button goes on - so a pre-picked answer never looks like a dead end.
    if (answers.step === 1 && enrolled) {
      const levels = me.wortkiste.levels.filter((level) => level.ready);
      view.innerHTML = `<section class="about">${head(2, t("about_deus_q", { name: answers.name }))}
        <div class="chips wide">${levels.map((level) => `<button class="chip ${level.id === answers.deus ? "on" : ""}" data-act="deus" data-code="${level.id}">${esc(level.label)}</button>`).join("")}</div>
        <p class="fine">${esc(t("about_deus_note"))}</p>
        <button class="btn" data-act="next" ${answers.deus ? "" : "disabled"}>${esc(t("about_next"))}</button>${prevButton}</section>`;
      handlers.deus = (data) => {
        answers.deus = data.code;
        answers.level = cefrOf(data.code);
        if (CEFR.indexOf(answers.target) < CEFR.indexOf(answers.level)) answers.target = null;
        haptic("tap");
        show();
      };
      handlers.next = () => { if (answers.deus) { answers.step = 2; show(); } };
      return;
    }
    if (answers.step === 1) {
      view.innerHTML = `<section class="about">${head(2, t("about_level_q", { name: answers.name }))}${chips(["never", ...CEFR], answers.level, "level")}
        <button class="btn" data-act="next" ${answers.level ? "" : "disabled"}>${esc(t("about_next"))}</button>${prevButton}</section>`;
      handlers.level = (data) => {
        answers.level = data.code;
        if (CEFR.indexOf(answers.target) < CEFR.indexOf(data.code)) answers.target = null;
        haptic("tap");
        show();
      };
      handlers.next = () => { if (answers.level) { answers.step = 2; show(); } };
      return;
    }
    view.innerHTML = `<section class="about">${head(3, t("about_goal_q"))}${chips(CEFR.slice(Math.max(0, CEFR.indexOf(answers.level))), answers.target, "target")}
      <p class="fine">${esc(t("about_goal_note"))}</p>
      <button class="btn" data-act="save" ${answers.target ? "" : "disabled"}>${esc(t("about_done"))}</button>${prevButton}</section>`;
    let saving = false;
    handlers.target = (data) => { answers.target = data.code; haptic("tap"); show(); };
    handlers.save = async (data, node) => {
      if (saving || !answers.target) return;
      saving = true;
      node.disabled = true;
      try {
        const level = enrolled && answers.deus ? { deus_level: answers.deus } : { level: answers.level };
        const result = await api("about_set", { name: answers.name, ...level, target: answers.target, hide_name: answers.hide });
        Object.assign(state.me, { about: result.about, name: result.name, progress: result.progress, wortkiste: result.wortkiste });
      } catch (error) {
        saving = false;
        node.disabled = false;
        toast(t("err_save"));
        return;
      }
      haptic("success");
      toast(t("about_saved"));
      if (params.first) {
        stack.length = 0;
        stack.push({ view: "home", params: {} });
        if (!tourSeenFlag) go("tour"); else show();
      } else back();
    };
  };

  // ---- statistics, for the teacher (src/usage.py report)
  const OWN_LABEL = { bonus: "bonus", wb: "wb", rm: "rm", verbs: "verbs", grammar: "grammar", vocab: "vocab", booster: "vocab", articles: "articles", prepositions: "prepositions", stats: "stats", spr: "uf_spr", sprechen: "uf_spr", feedback: "fb", club: "ctopics", courses: "dc_name", classes: "cl_title" };

  function featureName(key) {
    const [source, name] = key.split(":");
    const label = OWN_LABEL[name] ? t(OWN_LABEL[name]) : name === "wk" ? "Wortkiste" : name === "fa" ? "Farsi" : name === "lid" ? "Leben in Deutschland" : t(`uf_${name}`);
    return `${source === "chat" ? "💬" : "📱"} ${label}`;
  }

  VIEWS.stats = (params, entry) => {
    const days = params.days || 7, who = params.who || "all";
    title(t("stats"));
    loading(entry, () => api("stats", { days, who }), (data) => {
      const minutes = (seconds) => Math.round(seconds / 60);
      const amount = (uses, seconds) => `×${uses}${seconds ? ` · ${t("stats_min", { n: minutes(seconds) })}` : ""}`;
      const sum = data.summary;
      const byUse = (a, b) => b[1].people - a[1].people || b[1].seconds - a[1].seconds || b[1].uses - a[1].uses;
      const features = Object.entries(data.features).sort(byUse);
      const person = (p) => {
        const lines = Object.entries(p.totals).sort((a, b) => b[1][1] - a[1][1] || b[1][0] - a[1][0])
          .map(([key, [uses, seconds]]) => `<li><span>${esc(featureName(key))}</span><em>${esc(amount(uses, seconds))}</em></li>`).join("");
        const facts = [
          p.username ? `@${p.username}` : "",
          p.target ? `${levelLabel(p.level || "never")} → ${levelLabel(p.target)}` : "",
          `🔥 ${p.streak}`, `${p.xp_total} XP`,
          p.last_seen ? t("stats_seen", { d: new Date(p.last_seen * 1000).toLocaleDateString() }) : "",
        ].filter(Boolean).join(" · ");
        return `<details class="person"><summary><b>${esc(p.name || p.id)}${p.student ? " 🎓" : ""}</b><small>${esc(t("stats_person", { d: p.days.length, o: p.opens, m: minutes(p.seconds), n: p.uses }))}</small></summary>
          <p class="fine">${esc(facts)}</p><ul class="usage">${lines}</ul></details>`;
      };
      const box = (value, label, sub) => `<div class="stat"><b>${esc(value)}</b><small>${esc(label)}</small>${sub ? `<small>${esc(sub)}</small>` : ""}</div>`;
      const perDay = sum.person_days ? Math.round(sum.seconds / 60 / sum.person_days) : 0;
      const peak = Math.max(1, ...data.daily.map((day) => day.students + day.guests));
      const daily = `<div class="chart">${data.daily.map((day) => `<i title="${esc(day.day)}: ${day.students + day.guests}"><span class="s" style="height:${(100 * day.students) / peak}%"></span><span class="g" style="height:${(100 * day.guests) / peak}%"></span></i>`).join("")}</div>
        <div class="chart-axis"><span>${esc(data.daily[0].day.slice(5))}</span><span>${esc(t("stats_peak", { n: peak }))}</span><span>${esc(data.daily[data.daily.length - 1].day.slice(5))}</span></div>`;
      const hourPeak = Math.max(1, ...data.hours);
      const hours = `<div class="chart">${data.hours.map((n, hour) => `<i title="${hour}:00 · ${n}"><span class="s" style="height:${(100 * n) / hourPeak}%"></span></i>`).join("")}</div>
        <div class="chart-axis">${[0, 6, 12, 18, 23].map((hour) => `<span>${hour}:00</span>`).join("")}</div>`;
      view.innerHTML = `
        <div class="chips wide">${[1, 7, 30, 90].map((n) => `<button class="chip ${n === days ? "on" : ""}" data-act="days" data-n="${n}">${esc(n === 1 ? t("stats_today") : t("stats_days", { n }))}</button>`).join("")}</div>
        <div class="chips wide">${["all", "students", "guests"].map((w) => `<button class="chip ${w === who ? "on" : ""}" data-act="who" data-w="${w}">${esc(t(`stats_${w}`))}</button>`).join("")}</div>
        <section class="stats">
          ${box(sum.people, t("stats_people"), t("stats_split", { s: sum.students, g: sum.guests }))}
          ${box(sum.opens, t("stats_opens"))}
          ${box(minutes(sum.seconds), t("stats_minutes"))}
          ${box(perDay, t("stats_avg"))}
        </section>
        ${days > 1 ? `<h3 class="section">${esc(t("stats_daily"))}</h3>${daily}
          <p class="fine"><span class="key s"></span>${esc(t("stats_students"))} <span class="key g"></span>${esc(t("stats_guests"))}</p>` : ""}
        <h3 class="section">${esc(t("stats_hours"))}</h3>
        ${hours}
        <h3 class="section">${esc(t("stats_features"))}</h3>
        <ul class="usage panel">${features.map(([key, f]) => `<li><span>${esc(featureName(key))}</span><em>${esc(t("stats_feature", { p: f.people }))} · ${esc(amount(f.uses, f.seconds))}</em></li>`).join("") || `<li>${esc(t("stats_none"))}</li>`}</ul>
        <h3 class="section">${esc(t("stats_people_list"))}</h3>
        <div class="people">${data.people.map(person).join("") || `<p class="fine">${esc(t("stats_none"))}</p>`}</div>
        <p class="fine">${esc(t("stats_note"))}</p>`;
      handlers = { days: (d) => swap("stats", { days: Number(d.n), who }), who: (d) => swap("stats", { days, who: d.w }) };
    }, "stats");
  };

  // ---- огоньки and sparks (gamify.py): how the streak works. Opened from the 🔥/🧊 at the top,
  // the goal card and, once, the news line on the home screen.
  VIEWS.fire = () => {
    const progress = state.me.progress;
    const game = progress.game || { shields: 0 };
    const every = game.spark_every || 7, max = game.spark_max || 5, sparks = game.shields || 0;
    const lit = Boolean(progress.practised_today);
    title(t("fire_title"));
    view.innerHTML = `
      <section class="fire-now">
        <div class="fire-big">${lit ? "🔥" : "🧊"}<b>${progress.streak}</b></div>
        <p>${esc(lit ? t("fire_lit") : progress.streak ? t("fire_cold") : t("fire_none"))}</p>
        <div class="sparks">${Array.from({ length: max }, (_, i) => `<span class="${i < sparks ? "on" : ""}">✨</span>`).join("")}</div>
        <small>${esc(sparks >= max ? t("fire_sparks_full", { m: max }) : t("fire_sparks_next", { s: sparks, m: max, n: every - (progress.streak % every) }))}</small>
      </section>
      <div class="intro-blocks">
        ${[["🔥", "fire_how_1"], ["🧊", "fire_how_2"], ["✨", "fire_how_3"], ["💔", "fire_how_4"]].map(([icon, key]) => `<div class="intro-block"><span class="intro-icon">${icon}</span><div><b>${esc(t(`${key}_t`))}</b><p>${esc(t(key, { every, max }))}</p></div></div>`).join("")}
      </div>
      <button class="btn" data-act="ok">${esc(t("fire_ok"))}</button>
      <button class="fb-link fx-how" type="button" data-act="how">${esc(t("fx_how"))}</button>`;
    handlers = { ok: back, how: () => go("tourOne", { id: "fire", over: true }) };
    try { localStorage.setItem(FIRE_SEEN_KEY, "1"); } catch (e) { /* private mode */ }
  };

  // ---- Sprachclub topics (club.py): a word cloud, the more votes the bigger the word. Each week a
  // person has 3 votes (a tap on a topic) and one topic of their own (which starts with their vote).
  VIEWS.club = (params, entry) => {
    title(t("ctopics"));
    loading(entry, () => api("club_state"), (data) => clubDraw(entry, data));
  };

  function clubDraw(entry, data) {
    const max = Math.max(1, ...data.ideas.map((idea) => idea.votes));
    const mine = data.mine;
    const chose = (idea) => mine.voted.includes(idea.id) || mine.own === idea.id;
    view.innerHTML = `
      <p class="lead">${esc(t("ctopics_lead"))}</p>
      <div class="cloud">${data.ideas.length ? data.ideas.map((idea) => `<button class="word ${chose(idea) ? "mine" : ""}" type="button" data-act="vote" data-id="${esc(idea.id)}"
          style="font-size:${14 + Math.round((22 * idea.votes) / max)}px" ${chose(idea) || !mine.votes_left ? "disabled" : ""}>${esc(idea.text)}${idea.votes ? `<sup>${idea.votes}</sup>` : ""}</button>`).join("")
        : `<p class="fine">${esc(t("ctopics_empty"))}</p>`}</div>
      <p class="fine center-text">${esc(t("ctopics_left", { n: mine.votes_left }))}</p>
      ${mine.can_suggest ? `
        <form class="club-form" data-form autocomplete="off">
          <input name="text" maxlength="40" placeholder="${esc(t("ctopics_placeholder"))}">
          <button class="btn" type="submit">${esc(t("ctopics_send"))}</button>
        </form>` : `<p class="badge">💡 ${esc(t("ctopics_suggested"))}</p>`}`;
    const send = async (action, body) => {
      try {
        const answer = await api(action, body);
        haptic(answer.error ? "error" : "success");
        toast(t(answer.error ? `ctopics_err_${answer.error}` : "club_thanks"));
        if (current() === entry) clubDraw(entry, answer);
      } catch (error) {
        toast(t("err_net"));
      }
    };
    const form = view.querySelector("form");
    if (form) form.addEventListener("submit", (event) => {
      event.preventDefault();
      const text = form.text.value.trim();
      if (text.length >= 2) send("club_suggest", { text });
    });
    handlers = { vote: (d) => send("club_vote", { id: d.id }) };
  }

  // ---- feedback: a bug, something unclear, an idea - from anyone, straight to the teacher
  // (miniapp._feedback -> report_flow.from_app; the answer comes in the chat)
  const FB_KINDS = ["bug", "unclear", "idea", "other"];

  VIEWS.fb = (params, entry) => {
    title(t("fb"));
    entry.kind = entry.kind || "bug";
    view.innerHTML = `
      <p class="lead">${esc(t("fb_intro"))}</p>
      <div class="chips wide">${FB_KINDS.map((kind) => `<button class="chip ${entry.kind === kind ? "on" : ""}" data-act="kind" data-kind="${kind}">${esc(t(`fb_kind_${kind}`))}</button>`).join("")}</div>
      <textarea class="fb-text" id="fbText" maxlength="2000" placeholder="${esc(t("fb_placeholder"))}">${esc(entry.text || "")}</textarea>
      <button class="btn" data-act="send">${esc(t("fb_send"))}</button>`;
    const box = $("fbText");
    box.addEventListener("input", () => { entry.text = box.value; });
    handlers = {
      kind: (d) => { entry.kind = d.kind; haptic("tap"); show(); },
      send: async (d, node) => {
        const text = box.value.trim();
        if (!text) { box.focus(); return; }
        node.disabled = true;
        try {
          const result = await api("feedback", { kind: entry.kind, text, screen: params.from || "" });
          entry.text = "";
          haptic("success");
          toast(t(result.sent ? "fb_thanks" : "fb_limit"));
          if (current() === entry) back();
        } catch (error) {
          node.disabled = false;
          toast(t("err_net"));
        }
      },
    };
  };

  // ---- DEUS Sprechen (src/sprechen.py): a 3-month course - this week's topics, time to prepare
  // with the phrases for presentations and the Booster at hand, then "I'm starting" and the talk as
  // a voice message in Sophie's chat. Her feedback comes there and here. All times are the bot's:
  // `skew` turns this phone's clock into the bot's.
  const SPR_SCORES = [["inhalt", "Inhalt"], ["grammatik", "Grammatik"], ["wortschatz", "Wortschatz"], ["kohaerenz", "Kohärenz"], ["aussprache", "Aussprache"]];
  const SPR_MONTH_SCORES = { 1: ["inhalt", "kohaerenz"], 2: ["grammatik"], 3: ["wortschatz"] };   // what each month looks at (sprechen.MONTH_FOCUS)
  const SPR_PHRASES = { b1: "Teil 2", b2: "Teil 1" };   // the presentation parts of the exam phrases
  const mmss = (seconds) => { const s = Math.max(0, Math.ceil(seconds)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };

  // The talk recorded right here: the microphone through Web Audio, 16 kHz mono, encoded to mp3 as
  // it comes (lamejs, loaded when the preparation starts) - about 1 MB for 4 minutes, which the bot
  // sends to the student's chat and on to the grading (sprechen.take_audio). The same code on
  // Android and iPhone, where MediaRecorder would give different formats.
  const LAME_URL = "vendor/lamejs/lame.min.js?v=1";   // our own copy (vendor/README.md)
  const REC_RATE = 16000;
  let lameLoading = null;
  const loadLame = () => {
    if (window.lamejs) return Promise.resolve();
    if (!lameLoading) {
      lameLoading = new Promise((resolve, reject) => {
        const script = document.createElement("script");
        script.src = LAME_URL;
        script.onload = () => (window.lamejs ? resolve() : reject(new Error("lamejs")));
        script.onerror = () => { lameLoading = null; reject(new Error("lamejs")); };
        document.head.appendChild(script);
      });
    }
    return lameLoading;
  };
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  // Being tried out by the teacher first: the recorder, the own phrases and the stars. Students keep
  // the voice message in the chat until it is opened for them.
  // The new DEUS Sprechen (recorder, phrases, stars, intro, levels, certificate, chat with Sophie): the
  // teacher's only until 2026-12-13, for everyone since. The old screens behind "false" can go.
  const sprNew = () => true;
  const canRecord = () => sprNew() && Boolean(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && AudioCtx);

  /** A recorder. prime() inside the tap (iPhone lets sound start only there), then start(). */
  function makeRecorder() {
    const rec = { ctx: null, stream: null, node: null, source: null, encoder: null, chunks: [], samples: 0, level: 0, phase: 0, on: false };
    rec.prime = () => {
      if (!rec.ctx && AudioCtx) {
        rec.ctx = new AudioCtx();
        if (rec.ctx.resume) rec.ctx.resume().catch(() => {});
      }
    };
    rec.start = async () => {
      rec.prime();
      await loadLame();
      rec.stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
      if (rec.ctx.state === "suspended" && rec.ctx.resume) await rec.ctx.resume().catch(() => {});
      rec.encoder = new window.lamejs.Mp3Encoder(1, REC_RATE, 32);
      rec.source = rec.ctx.createMediaStreamSource(rec.stream);
      rec.node = rec.ctx.createScriptProcessor(4096, 1, 1);
      const ratio = rec.ctx.sampleRate / REC_RATE;
      rec.node.onaudioprocess = (event) => {
        if (!rec.on) return;
        const input = event.inputBuffer.getChannelData(0);
        const out = new Int16Array(Math.ceil((input.length - rec.phase) / ratio) + 1);
        let n = 0, t = rec.phase, peak = 0;
        while (t < input.length) {   // averaging each window: a plain low-pass on the way down to 16 kHz
          const from = Math.floor(t), to = Math.max(from + 1, Math.min(input.length, Math.floor(t + ratio)));
          let sum = 0;
          for (let k = from; k < to; k++) sum += input[k];
          const value = Math.max(-1, Math.min(1, sum / (to - from)));
          peak = Math.max(peak, Math.abs(value));
          out[n++] = value < 0 ? value * 0x8000 : value * 0x7fff;
          t += ratio;
        }
        rec.phase = t - input.length;
        rec.samples += n;
        rec.level = rec.level * 0.6 + peak * 0.4;
        const mp3 = rec.encoder.encodeBuffer(out.subarray(0, n));
        if (mp3.length) rec.chunks.push(new Uint8Array(mp3));
      };
      rec.source.connect(rec.node);
      rec.node.connect(rec.ctx.destination);   // silent: nothing is written to the output
      rec.on = true;
      rec.began = Date.now();
      P.keepAwake(true);   // nobody touches the phone while speaking: a dark screen would end the recording
    };
    rec.seconds = () => rec.samples / REC_RATE;
    rec.release = () => {
      if (rec.on) P.keepAwake(false);
      rec.on = false;
      try { if (rec.node) rec.node.disconnect(); if (rec.source) rec.source.disconnect(); } catch (error) { /* gone already */ }
      if (rec.stream) rec.stream.getTracks().forEach((track) => track.stop());
      if (rec.ctx && rec.ctx.close) rec.ctx.close().catch(() => {});
      rec.stream = null;
    };
    /** Stops and gives {b64, seconds} of the take. */
    rec.stop = () => {
      const seconds = Math.round(rec.seconds());
      rec.release();
      if (rec.encoder) {
        const tail = rec.encoder.flush();
        if (tail.length) rec.chunks.push(new Uint8Array(tail));
      }
      const size = rec.chunks.reduce((sum, chunk) => sum + chunk.length, 0);
      const bytes = new Uint8Array(size);
      let at = 0;
      for (const chunk of rec.chunks) { bytes.set(chunk, at); at += chunk.length; }
      let binary = "";
      for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
      return { b64: btoa(binary), seconds, size };
    };
    return rec;
  }

  function confirmThen(text, then) {
    P.confirm(text, then);
  }

  // A talk: its scores and focus, and Sophie's feedback under a tap (open for the newest one).
  const sprAttempt = (attempt, open) => {
    const scores = attempt.scores || {};
    const head = `<div class="spr-attempt-top"><b>${esc(attempt.topic || "")}</b>${scores.gesamt != null ? `<em>${scores.gesamt}%</em>` : ""}</div>
      <small>${esc(String(attempt.level || "").toUpperCase())} · ${esc(new Date(attempt.at * 1000).toLocaleDateString())}</small>
      <div class="spr-scores">${SPR_SCORES.filter(([key]) => scores[key] != null).map(([key, label]) => `<span>${esc(label)} ${scores[key]}%</span>`).join("")}</div>
      ${attempt.focus ? `<small>🎯 ${esc(attempt.focus)}</small>` : ""}`;
    if (!attempt.text) return `<div class="spr-attempt">${head}</div>`;
    return `<details class="spr-attempt" ${open ? "open" : ""}><summary>${head}<span class="spr-more">${esc(t("spr_feedback"))}</span></summary>
      <div class="spr-feedback">${esc(attempt.text)}</div></details>`;
  };

  // Where the student's speaking is now (the last three talks) and, from the third talk on, where it
  // is heading by the end of the course (sprechen.forecast). This month's criteria are highlighted.
  function sprProgress(data) {
    const f = data.forecast;
    if (!f || f.current == null) return "";
    const ahead = f.predicted != null && f.predicted > f.current;
    const marked = SPR_MONTH_SCORES[data.program.month] || [];
    return `<section class="spr-progress">
        <div class="spr-progress-top"><b>${esc(t("spr_now"))}</b><em>${f.current}%</em></div>
        <span class="spr-bar"><i style="width:${f.current}%"></i>${ahead ? `<s style="left:${f.current}%;width:${f.predicted - f.current}%"></s>` : ""}</span>
        <small>${esc(f.predicted == null ? t("spr_forecast_soon") : ahead ? t("spr_forecast", { n: f.predicted }) : t("spr_forecast_flat"))}</small>
        <div class="spr-scores">${SPR_SCORES.filter(([key]) => f.criteria[key] != null).map(([key, label]) => `<span class="${marked.includes(key) ? "on" : ""}">${esc(label)} ${f.criteria[key]}%</span>`).join("")}</div>
      </section>`;
  }

  // The first talk explains itself: a bubble on each step says what to tap and what comes next. They
  // are gone once the first feedback is in - from then on the student knows the way.
  const sprHint = (on, key, way) => (on ? `<div class="hint ${way || "down"}" role="note">${esc(t(key))}</div>` : "");

  // This week of the course: how many talks are done, the month's focus, the topics to tap.
  function sprWeek(data, hint) {
    const p = data.program;
    const daysLeft = p.week_ends ? Math.max(1, Math.ceil((p.week_ends - data.now) / 86400)) : 0;
    const done = p.done >= p.target;
    const nextWeek = p.week_ends ? dayMonth(p.week_ends) : "";
    return `<section class="spr-week">
        <div class="spr-week-top"><p class="kicker">${esc(t("spr_week", { w: p.week, n: p.weeks }))}</p>${daysLeft && !p.finished ? `<small>${esc(t("spr_days_left", { n: daysLeft }))}</small>` : ""}</div>
        <b>${esc(done && !p.finished && p.week < p.weeks ? t("spr_week_done", { date: nextWeek }) : t("spr_week_goal", { done: p.done, n: p.target }))}</b>
        ${bar(p.done, p.target, true)}
        <small>🎯 ${esc(t("spr_month", { n: p.month }))}: ${esc(t(`spr_mfocus_${p.month}`))}</small>
      </section>
      ${hint || ""}
      <div class="list">${p.topics.map((item, i) => row("topic", { id: item.id }, item.title, t(item.level === "b1" ? "spr_kind_b1" : "spr_kind_b2"),
        "", { text: item.done ? "✓" : String(i + 1), cls: item.done ? "ok" : "gold" })).join("")}</div>
      ${p.finished ? `<p class="fine center-text">${esc(t("spr_finished", { n: p.weeks }))}</p>` : ""}`;
  }

  // Locked (access.has_sprechen) - the old screen, before the new DEUS Sprechen: what it gives in three lines, the price, the way in.
  const writeToTeacher = () => writeTeacher(t("spr_msg"));
  const premium = () => state.me.premium || { eur: 25, stars: 0, som: 0, card: false, offer: null };
  // The launch offer (payments.offer): the regular price crossed out, and the places left (a true number).
  const offerLine = (p) => (p.offer ? `<p class="offer">${esc(t("premium_offer", { places: p.offer.places, left: p.offer.left }))}</p>` : "");
  const priceLine = (p) => (p.offer ? `<p class="premium-price"><s>${esc(String(p.offer.was))} €</s> ${esc(t("premium_offer_line", { eur: p.eur, was: p.offer.was }))}</p>`
    : `<p class="premium-price">${esc(t("premium_price_line", { eur: p.eur }))}</p>`);
  const somText = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, " ");

  function sprLocked(entry) {
    view.innerHTML = `<section class="spr-promo">
        <p class="kicker">💎 Premium</p>
        <h2>${esc(t("spr_promo_title"))}</h2>
      </section>
      <div class="intro-blocks">
        ${[["🗓", "spr_promo_1"], ["🎯", "spr_promo_2"], ["📈", "spr_promo_3"], ["🔥", "spr_promo_4"]].map(([icon, key]) => `<div class="intro-block"><span class="intro-icon">${icon}</span><div><p>${esc(t(key))}</p></div></div>`).join("")}
      </div>
      ${priceLine(premium())}
      ${offerLine(premium())}
      <button class="btn" data-act="get">💎 ${esc(t("spr_get"))}</button>`;
    handlers = { get: () => go("premiumPay") };
  }

  // The DEUS Sprechen course and how to pay for it. Each course is paid on its own - no Premium (the
  // teacher, 2026-12-13). The course page: what the course gives and the regular price (or the launch
  // offer's) for everyone, «🎓 I study at DEUS» and «Go to payment». The DEUS students' discount is not
  // shown right away - it is the little reward of the next page (premiumWays): the app asks the server
  // again (the check - it knows who is a DEUS student) and a DEUS student gets −50 %; anyone else learns
  // the discount is for DEUS students, with a way to write to us. The ways to pay are only on the next
  // page, so the price you see is always the price you pay.
  const PAY_POINTS = ["🎧", "📝", "🧠", "💬", "⭐", "⏱", "🏆"];
  VIEWS.premiumPay = (params, entry) => {
    title("DEUS Sprechen");
    const p = premium();
    const regular = p.regular != null ? p.regular : p.eur;
    const prep = (state.sprIntro && state.sprIntro.prep) || 15;
    view.innerHTML = `<section class="spr-promo">
        <p class="kicker">${esc(t("pay_kicker"))}</p>
        <h2>${esc(t("sx_h8"))}</h2>
        <p>${esc(t("sx_b8"))}</p>
      </section>
      <p class="kicker">${esc(t("pay_what"))}</p>
      <div class="intro-blocks">${PAY_POINTS.map((icon, i) => `<div class="intro-block"><span class="intro-icon">${icon}</span><div><b>${esc(t(`pay_h${i + 1}`))}</b><p>${esc(t(`pay_b${i + 1}`, { n: prep }))}</p></div></div>`).join("")}</div>
      <div class="pay-price">
        <p class="premium-price">${p.offer ? `<s>${esc(String(p.offer.was))} €</s> ${esc(t("sx_price", { eur: p.eur }))}` : esc(t("sx_price", { eur: regular }))}</p>
      </div>
      ${offerLine(p)}
      ${p.students && !p.offer ? `<button class="pay-student" type="button" data-act="student"><b>🎓 ${esc(t("pay_student_btn"))}</b><span>${esc(t("pay_student_sub"))}</span></button>` : ""}
      <button class="btn" type="button" data-act="pay">${esc(t("pay_go"))}</button>`;
    handlers = {
      pay: () => go("premiumWays"),
      student: async (d, node) => {
        node.disabled = true;
        node.classList.add("checking");
        const sub = node.querySelector("span");
        sub.textContent = t("pay_checking");
        try {
          Object.assign(state.me, await api("start"));   // the check: the server knows who is a DEUS student
          go("premiumWays", { student: 1 });
        } catch (error) {
          node.disabled = false;
          node.classList.remove("checking");
          sub.textContent = t("pay_student_sub");
          toast(t("err_net"));
        }
      },
    };
  };

  // How to pay, after the course page: Telegram Stars (a monthly subscription, payments.py) or a card
  // transfer in so'm that the teacher confirms; without either, a message to the teacher. A DEUS student
  // sees their discount here, whichever button brought them (the invoice has it either way:
  // payments.deal_for); the teacher, who pays nothing, sees what a DEUS student sees.
  VIEWS.premiumWays = (params, entry) => {
    title(t("pay_title"));
    const p = premium();
    const preview = !!(state.me.teacher && params.student && !p.student && p.students);
    const deal = preview ? { ...p, eur: p.students.eur, stars: p.students.stars, som: p.students.som, student: { was: p.regular, off: p.students.off } } : p;
    const top = deal.student
      ? `<section class="pay-reward">
          <div class="pay-badge">−${esc(String(deal.student.off))}&nbsp;%</div>
          <h2>${esc(t("pay_reward_title"))}</h2>
          <p>${esc(t("pay_reward_text"))}</p>
          <p class="premium-price"><s>${esc(String(deal.student.was))} €</s> ${esc(t("sx_price", { eur: deal.eur }))}</p>
        </section>`
      : `${params.student ? `<section class="panel pay-not">
          <b>${esc(t("pay_not_title"))}</b>
          <p>${esc(t("pay_not_text"))}</p>
          <button class="btn ghost" type="button" data-act="check">✉️ ${esc(t("pay_not_write"))}</button>
        </section>` : ""}
        <div class="pay-price"><p class="premium-price">${p.offer ? `<s>${esc(String(p.offer.was))} €</s> ` : ""}${esc(t("sx_price", { eur: deal.eur }))}</p></div>
        ${offerLine(p)}`;
    // Outside Telegram (the Android app, a browser) the card transfer is done right here and comes first; Stars are
    // paid in Telegram (the invoice opens there) - the course opens on the same DEUS account either way (step 15).
    const starsRow = deal.stars ? row("stars", {}, `⭐ ${t("premium_stars")}`, IN_TELEGRAM ? t("premium_stars_sub", { n: deal.stars }) : t("premium_stars_tg", { n: deal.stars })) : "";
    const cardRow = p.card ? row("card", {}, `💳 ${t("premium_card")}`, `${somText(deal.som)} ${t("premium_som")}*`) : "";
    view.innerHTML = `${top}<p class="lead">${esc(t("premium_how"))}</p>
      <div class="list">
        ${IN_TELEGRAM ? starsRow + cardRow : cardRow + starsRow}
        ${row("write", {}, `✉️ ${t("premium_write")}`, t("premium_write_sub"))}
      </div>
      ${p.card ? `<p class="fine">* ${esc(t("premium_som_note"))}</p>` : ""}
      ${IN_TELEGRAM ? "" : `<p class="fine pay-account">${esc(keepDash(t("pay_account")))}</p>`}`;
    if (deal.student && !entry.cheered) { entry.cheered = true; haptic("success"); }
    // Paid, or open already: DEUS Sprechen in place of these screens and the offer before them.
    const toCourse = () => {
      const at = stack.map((item) => item.view).lastIndexOf("premiumPay");
      stack.splice(at >= 0 ? at : stack.indexOf(entry));
      swap("spr");
    };
    // After paying in Stars, the bot opens it as soon as Telegram tells it (payments.on_successful_payment).
    const waitForIt = async (tries) => {
      try {
        Object.assign(state.me, await api("start"));
        if (state.me.sprechen) { haptic("success"); toCourse(); return; }
      } catch (error) { /* try again */ }
      if (tries > 0) setTimeout(() => waitForIt(tries - 1), 1500);
    };
    handlers = {
      write: writeToTeacher,
      check: () => writeTeacher(t("pay_check_msg")),
      card: () => go("premiumCard"),
      stars: async (d, node) => {
        node.disabled = true;
        try {
          const answer = await api("premium_invoice");
          if (answer.open) { Object.assign(state.me, await api("start")); toCourse(); return; }
          const opened = P.openInvoice(answer.link, (status) => {
            node.disabled = false;
            if (status === "paid") { toast(t("premium_paid")); waitForIt(8); }
            else if (status === "failed") toast(t("premium_failed"));
          });
          if (!opened) {   // outside Telegram the invoice opens in Telegram; coming back, the app looks whether it is paid
            node.disabled = false;
            P.openTelegramLink(answer.link);
            const back = () => {
              if (document.hidden) return;
              document.removeEventListener("visibilitychange", back);
              if (current() === entry) waitForIt(6);
            };
            document.addEventListener("visibilitychange", back);
          }
        } catch (error) {
          node.disabled = false;
          toast(t("err_net"));
        }
      },
    };
  };

  VIEWS.premiumCard = (params, entry) => {
    title(t("premium_card"));
    if (premium().claimed) {
      view.innerHTML = `<div class="panel center-text"><div class="done-emoji">⏳</div><p>${esc(t("premium_claimed"))}</p></div>`;
      handlers = {};
      // While this is in front, the app asks every few seconds whether the teacher has answered: ✅ opens the course
      // right here, ❌ brings the card back with a word why (the bot's message says the same in the chat).
      const timer = setInterval(async () => {
        if (current() !== entry) { clearInterval(timer); return; }
        if (document.hidden) return;
        try { Object.assign(state.me, await api("start")); } catch (e) { return; }
        if (current() !== entry) return;
        if (state.me.sprechen) {
          clearInterval(timer);
          haptic("success");
          toast(t("premium_paid"));
          const at = stack.map((item) => item.view).lastIndexOf("premiumPay");
          stack.splice(at >= 0 ? at : stack.indexOf(entry));
          swap("spr");
        } else if (!premium().claimed) {
          clearInterval(timer);
          haptic("error");
          entry.declined = true;
          show();
        }
      }, 8000);
      leaving = () => clearInterval(timer);
      return;
    }
    loading(entry, () => api("premium_card"), (data) => {
      view.innerHTML = `${entry.declined ? `<section class="panel pay-declined"><p>${esc(keepDash(t("premium_declined")))}</p>
          <button class="btn ghost" type="button" data-act="write">✉️ ${esc(t("premium_write"))}</button></section>` : ""}
        <p class="lead">${esc(t("premium_card_steps", { som: somText(data.som) }))}</p>
        <section class="card-box"><pre>${esc(data.card)}</pre><button class="btn ghost" data-act="copy">${esc(t("premium_copy"))}</button></section>
        <button class="btn" data-act="sent">✅ ${esc(t("premium_sent"))}</button>
        <p class="fine">* ${esc(t("premium_som_note"))}</p>`;
      handlers = {
        write: writeToTeacher,
        copy: async () => { if (await P.copy(data.card)) { toast(t("rm_copied")); haptic("tap"); } },
        sent: async (d, node) => {
          node.disabled = true;
          try {
            await api("premium_claim");
            state.me.premium = { ...premium(), claimed: true };
            haptic("success");
            show();
          } catch (error) {
            node.disabled = false;
            toast(t("err_net"));
          }
        },
      };
    });
  };

  // What Sophie reminds the student of before a talk (speaking_memory.reminder): their focus from
  // the last feedback, about how many talks it takes, and the mistakes that keep coming back.
  function sprReminder(reminder, compact) {
    if (!reminder || !(reminder.focus || reminder.frequent.length)) return "";
    return `<section class="spr-focus">
        <p class="kicker">🎯 ${esc(t(compact ? "spr_focus_now" : "spr_focus_title"))}</p>
        ${reminder.focus ? `<b>${esc(reminder.focus)}</b>` : ""}
        ${reminder.focus && reminder.practice ? `<small>${esc(t("spr_practice", { n: reminder.practice }))}</small>` : ""}
        ${reminder.frequent.length ? `<small>${esc(t("spr_frequent"))} ${esc(reminder.frequent.join(" · "))}</small>` : ""}
      </section>`;
  }

  // The talk about the last feedback, like a chat: Sophie's feedback first, then the student's
  // questions and her answers (sprechen_chat.py: the same Sophie as in the Telegram chat).
  VIEWS.sprChat = (params, entry) => {
    title(t("spr_chat_title"));
    loading(entry, () => api("spr_chat"), (data) => sprChatDraw(entry, data));
  };

  function sprChatDraw(entry, data) {
    if (current() !== entry) return;
    if (!data.feedback) {
      view.innerHTML = `<p class="lead">${esc(t("spr_chat_none"))}</p>`;
      handlers = {};
      return;
    }
    const bubble = (who, text) => `<div class="chat-msg ${who}"><p>${esc(text)}</p></div>`;
    const typing = entry.asking ? `<div class="chat-msg sophie typing"><p>…</p></div>` : "";
    view.innerHTML = `
      <p class="kicker">${esc(String(data.feedback.level || "").toUpperCase())} · «${esc(data.feedback.topic || "")}»</p>
      <div class="chat" id="sprChat">
        ${bubble("sophie", data.feedback.text)}
        ${data.msgs.map((m) => bubble(m.who, m.text)).join("")}
        ${entry.asking ? bubble("me", entry.asking) : ""}${typing}
      </div>
      ${data.left ? `<div class="chat-ask">
          <textarea id="sprAsk" rows="2" maxlength="800" placeholder="${esc(t("spr_chat_ph"))}" ${entry.asking ? "disabled" : ""}>${esc(entry.draft || "")}</textarea>
          <button class="btn" data-act="ask" ${entry.asking ? "disabled" : ""}>➤</button>
        </div>
        <p class="fine center-text">${esc(t("spr_chat_left", { n: data.left }))}</p>`
      : `<p class="fine center-text">${esc(t("spr_chat_used"))}</p>`}`;
    const box = $("sprAsk");
    if (box) box.addEventListener("input", () => { entry.draft = box.value; });
    const end = view.querySelector(".chat-msg:last-child");
    if (end) end.scrollIntoView({ block: "end" });
    handlers = {
      ask: async () => {
        const text = (box && box.value || "").trim();
        if (!text || entry.asking) return;
        entry.asking = text;
        entry.draft = "";
        sprChatDraw(entry, data);
        try {
          const fresh = await api("spr_chat_ask", { text });
          entry.asking = null;
          haptic("success");
          sprChatDraw(entry, fresh);
        } catch (error) {
          entry.asking = null;
          entry.draft = text;
          const why = error.data && error.data.error;   // the bot's own word: a 429 without it is a server with too much to do
          toast(t(why === "used" ? "spr_chat_used" : error.status === 503 ? "spr_chat_fail" : error.status === 429 ? "err_server" : "err_net"));
          sprChatDraw(entry, error.data && error.data.msgs ? error.data : data);
        }
      },
    };
  }

  // ---- The new DEUS Sprechen (the teacher's design of 2026-12-12, for the teacher first: sprNew).
  // The first time, an intro like a product page; then, from the first talk on, the progress on entry
  // and the two levels with the certificate (sprechen_levels.py); for whoever hasn't got it, the
  // offer: the 7 free days - everyone's, guests too (sprechen_trial.py) - or 4 weeks for a price.
  const sprZone = (value) => (value >= 80 ? "good" : value >= 60 ? "mid" : "low");
  const SPR_ZONE_ICON = { good: "✓", mid: "↗", low: "!" };
  const sxDate = (at) => dayMonth(at);   // dates in the app's language, as in the class schedule

  /** A score line as SVG: the zones under it (red under 60 %, gold to 79 %, green from 80 %), the
   * talks evenly spaced. `main`: the big one, with its axis, the goal (the level's mark), the last value
   * and a tap target on every point; otherwise a small one with only its last point. */
  function sprLine(values, main, wide, goal = 80) {
    const W = main || wide ? 320 : 150, H = main ? 170 : 54;
    const L = main ? 30 : 2, R = main ? 44 : 2, T = main ? 12 : 5, B = main ? 22 : 5, inset = main ? 10 : 5;
    const n = values.length;
    const low = Math.max(0, Math.min(40, Math.floor((Math.min(...values) - 8) / 10) * 10));
    const x = (i) => (n === 1 ? (L + W - R) / 2 : L + inset + (i * (W - L - R - 2 * inset)) / (n - 1));
    const y = (v) => T + ((100 - v) * (H - T - B)) / (100 - low);
    const f = (v) => v.toFixed(1);
    const band = (from, to, zone) => `<rect class="z-${zone}" x="${L}" y="${f(y(to))}" width="${W - L - R}" height="${f(y(from) - y(to))}"/>`;
    const d = values.map((v, i) => `${i ? "L" : "M"}${f(x(i))} ${f(y(v))}`).join(" ");
    const dots = values.map((v, i) => (main || i === n - 1
      ? `<circle class="pt ${sprZone(v)}${i === n - 1 ? " last" : ""}" cx="${f(x(i))}" cy="${f(y(v))}" r="${i === n - 1 ? 6 : 4.5}" style="--t:${n > 1 ? (i / (n - 1)).toFixed(2) : 0}"/>` : "")).join("");
    const extra = main ? `${[60, 80, 100].map((v) => `<text x="${L - 6}" y="${f(y(v) + 3.5)}" text-anchor="end">${v}</text>`).join("")}
        <line class="goal" x1="${L}" x2="${W - R}" y1="${f(y(goal))}" y2="${f(y(goal))}"/>
        <text class="goal-label" x="${L + 6}" y="${f(y(goal) - 5)}">${esc(t("sp_goal", { n: goal }))}</text>
        ${n > 1 ? `<text x="${f(x(0))}" y="${H - 5}" text-anchor="middle">1</text>` : ""}<text x="${f(x(n - 1))}" y="${H - 5}" text-anchor="middle">${n}</text>
        <text class="val" x="${f(x(n - 1) + 10)}" y="${f(y(values[n - 1]) + 4.5)}">${values[n - 1]} %</text>` : "";
    const hits = main ? values.map((v, i) => `<circle class="hit" data-act="pt" data-i="${i}" cx="${f(x(i))}" cy="${f(y(v))}" r="14"/>`).join("") : "";
    return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(values.join(" · "))}">
        ${band(80, 100, "good")}${band(60, 80, "mid")}${band(low, 60, "low")}${extra}
        ${n > 1 ? `<path class="ln" pathLength="1" d="${d}"/>` : ""}${dots}${hits}</svg>`;
  }

  // On entry, from the first talk on: where the speaking stands (the average of the last three talks,
  // the growth since the first one), every talk's overall score as a line, each criterion as a small
  // line of its own, and what to watch out for this time. "Got it!" leads to the topics. Every value
  // is in the list of talks too.
  function sprProgressScreen(entry, data) {
    const lv = data.levels;
    const series = lv.series;
    const totals = series.map((item) => Number(item.scores.gesamt));
    const n = totals.length;
    const current = data.forecast && data.forecast.current != null ? data.forecast.current : totals[n - 1];
    const best = Math.max(...totals);
    const gain = n > 1 ? current - totals[0] : 0;
    const newBest = n > 1 && totals[n - 1] === best && totals.slice(0, -1).every((v) => v < best);
    const talks = lv.levels.reduce((sum, item) => sum + item.talks, 0);
    const shown = SPR_SCORES.filter(([key]) => series.some((item) => item.scores[key] != null));
    const minis = shown.map(([key, label], index) => {
      const values = series.map((item) => item.scores[key]).filter((v) => v != null).map(Number);
      const last = values[values.length - 1], zone = sprZone(last);
      const delta = values.length > 1 ? last - values[0] : null;
      return `<div class="sp-mini">
          <div class="sp-mini-top"><span>${esc(label)}</span><em class="sp-chip ${zone}">${SPR_ZONE_ICON[zone]} ${last} %</em></div>
          ${sprLine(values, false, shown.length % 2 === 1 && index === shown.length - 1)}
          ${delta == null ? "" : `<small class="sp-delta ${delta > 0 ? "up" : ""}">${delta > 0 ? `▲ +${delta}` : delta < 0 ? `▼ ${delta}` : "= 0"}</small>`}
        </div>`;
    }).join("");
    view.innerHTML = `
      <section class="sp-hero">
        <p class="kicker">📈 ${esc(t("sp_kicker"))}</p>
        <div class="sp-big">${current}<small>%</small></div>
        <p class="sp-sub">${esc(t(n >= 3 ? "sp_avg3" : n === 2 ? "sp_avg2" : "sp_avg1"))}</p>
        ${gain > 0 ? `<span class="sp-up">${esc(t("sp_up", { n: gain }))}</span>` : ""}
        ${newBest ? `<span class="sp-up best">${esc(t("sp_best_new"))}</span>` : ""}
        ${n > 1 && gain <= 0 && !newBest ? `<p class="sp-sub">${esc(t("sp_steady"))}</p>` : ""}
        <div class="sp-stats">
          <div><b>${best} %</b><span>${esc(t("sp_best"))}</span></div>
          <div><b>${talks}</b><span>${esc(t("sp_talks"))}</span></div>
          <div><b>${lv.level}</b><span>${esc(t("sp_level"))}</span></div>
        </div>
      </section>
      ${lv.cert ? sprCertCard(lv.cert.grade) : ""}
      <section class="sp-chart" id="spChart">
        <h3>${esc(t("sp_total"))}</h3>
        ${sprLine(totals, true, false, lv.level === 1 ? sprOne(lv).total : lv.pass)}
        <div class="sp-tip" id="spTip" hidden></div>
        <p class="sp-note">${esc(t(n === 1 ? "sp_start" : "sp_tip"))}</p>
      </section>
      <div class="sp-legend"><span><i class="good"></i>✓ ${esc(t("sp_zone_good"))}</span><span><i class="mid"></i>↗ ${esc(t("sp_zone_mid"))}</span><span><i class="low"></i>! ${esc(t("sp_zone_low"))}</span></div>
      <h3 class="section">${esc(t("sp_criteria"))}</h3>
      <div class="sp-grid">${minis}</div>
      ${sprReminder(data.reminder, false)}
      <button class="btn" data-act="got">${esc(t("sp_got"))}</button>`;
    if (lv.cert) sprCertFill();
    handlers = {
      got: () => { entry.progressSeen = true; haptic("tap"); sprDraw(entry, data); window.scrollTo(0, 0); },
      cert: () => go("sprCert"),
      pt: (d, node) => {
        const item = series[Number(d.i)];
        const tip = $("spTip"), box = $("spChart");
        const svg = box && box.querySelector("svg");
        if (!item || !tip || !svg) return;
        const frame = svg.getBoundingClientRect(), outer = box.getBoundingClientRect();
        const scale = frame.width / 320;
        const left = frame.left - outer.left + Number(node.getAttribute("cx")) * scale;
        const top = frame.top - outer.top + Number(node.getAttribute("cy")) * scale;
        const value = document.createElement("b");
        value.textContent = `${item.scores.gesamt} %`;
        const what = document.createElement("span");
        what.textContent = `${item.topic} · ${dayMonth(item.at, true)}`;
        tip.replaceChildren(value, what);
        tip.style.left = `${Math.max(116, Math.min(outer.width - 116, left))}px`;   // the whole box inside the card
        tip.style.top = `${top}px`;
        tip.hidden = false;
        haptic("tap");
      },
    };
  }

  // Level 1's two ways through (sprechen_levels.passed_one): one talk with 85 % overall, or three talks
  // with 80 % overall. The numbers come from the bot; these are the teacher's of 2026-12-13.
  const sprOne = (lv) => lv.one || { total: 85, good: 80, talks: 3, strong: 0 };
  // The levels' names, Apple-style (2026-12-13): «Core» (everyday topics) and «Campus» (university level).
  const sprLevelName = (n) => `${t(`sl_name_${n}`)} · ${t(`sl_desc_${n}`)}`;

  // The certificate's picture and what it says (sprechen_levels.image), fetched once per app start;
  // reset when one is made.
  function sprCertData() {
    if (!state.sprCertImg) state.sprCertImg = api("spr_cert_img").catch((error) => { state.sprCertImg = null; throw error; });
    return state.sprCertImg;
  }
  const sprCertImage = () => sprCertData().then((answer) => answer.img);
  /** The certificate as a small picture to tap (the progress screen, the offer screen): `grade` when known. */
  const sprCertCard = (grade) => `<button class="sp-cert" type="button" data-act="cert">
      <span class="sp-cert-pic" id="spCertPic"><i>🏅</i></span>
      <span><b>${esc(t("sp_cert_t"))}${grade != null ? ` · ${grade}&nbsp;%` : ""}</b><small>${esc(t("sp_cert_sub"))}</small></span></button>`;
  const sprCertFill = () => sprCertImage().then((img) => {
    const box = $("spCertPic");
    if (box) box.innerHTML = `<img src="${img}" alt="">`;
  }).catch(() => {});

  // The topics, in two levels: the level's rules, how far along its way through, the next topics and
  // all of them; the certificate on offer (asked, never given by itself) or given; this week's talks.
  function sprHome(entry, data, call) {
    const lv = data.levels;
    if (lv.series.length && !entry.progressSeen) { sprProgressScreen(entry, data); return; }
    const pick = entry.level || lv.level;
    const level = lv.levels[pick - 1];
    const number = Object.fromEntries(level.topics.map((item, i) => [item.id, i + 1]));
    const byId = Object.fromEntries(level.topics.map((item) => [item.id, item]));
    const topicRow = (item) => row("topic", { id: item.id }, item.title, "", "", { text: item.done ? "✓" : String(number[item.id]), cls: item.done ? "ok" : "gold" });
    const offer = lv.offer;
    const fresh = data.history[0] && data.now - data.history[0].at < 3600;
    const one = sprOne(lv);
    const passed1 = lv.can_up || lv.level === 2;   // level 1 done (going up is the student's choice)
    // From the first talk on, level 1's two ways through as two rows with how far along each is (the
    // rule in words only before that), until level 2 is open.
    const paths = level.n === 1 && !lv.levels[1].open && level.talks ? `<div class="sl-paths"><small>${esc(t("sl_paths"))}</small>
          <div class="sl-path"><p>${esc(t("sl_path_total", { n: one.total }))}</p><em>${level.best != null ? esc(t("sl_path_more", { n: Math.max(0, one.total - level.best) })) : ""}</em>
            ${bar(Math.min(level.best || 0, one.total), one.total, true)}</div>
          <div class="sl-path"><p>${esc(t("sl_path_good", { n: one.good }))}</p><em>${esc(t("sl_path_done", { done: Math.min(one.strong, one.talks), n: one.talks }))}</em>
            <span class="sl-dots" aria-hidden="true">${Array.from({ length: one.talks }, (_, i) => `<i class="${i < one.strong ? "on" : ""}"></i>`).join("")}</span></div>
        </div>` : "";
    // Level 2: the certificate goes by the average of the last 3 talks - how many there are, then the average.
    const avg = lv.avg || { avg: null, talks: 0, need: 3 };
    const toGo = level.n === 1 ? paths
      : level.open && avg.talks && !(offer || lv.cert)
        ? avg.avg == null
          ? `<small>${esc(t("sl_avg_need", { done: avg.talks, n: avg.need }))}</small>
            <span class="sl-dots" aria-hidden="true">${Array.from({ length: avg.need }, (_, i) => `<i class="${i < avg.talks ? "on" : ""}"></i>`).join("")}</span>`
          : `<small>${esc(t("sl_avg", { n: avg.avg }))}${avg.avg < lv.pass ? ` · ${esc(t("sl_avg_more", { n: lv.pass - avg.avg }))}` : ""}</small>${bar(Math.min(avg.avg, lv.pass), lv.pass, true)}`
        : "";
    const week = lv.week;
    view.innerHTML = `
      ${week.bonus && week.done === week.target - 2 ? `<section class="sl-banner sl-bonus"><b>${esc(t("spr_bonus_t"))}</b><p>${esc(t("spr_bonus", { n: 2 }))}</p></section>` : ""}
      ${lv.can_up && !lv.stay ? `<section class="sl-banner"><b>${esc(t("sl_up_t"))}</b><p>${esc(t("sl_up"))}</p><p>🏅 ${esc(t("sl_up_cert", { b: lv.pass }))}</p>
          <button class="btn" type="button" data-act="up">${esc(t("sl_up_go"))}</button>
          <button class="link-btn" type="button" data-act="stay">${esc(t("sl_up_stay"))}</button></section>` : ""}
      ${lv.cert ? `<section class="sc-have"><b>${esc(t("sc_have", { n: lv.cert.grade }))}</b><small>Nr. ${esc(lv.cert.id)}</small>
          <button class="btn ghost" data-act="certView">${esc(t("sc_open"))}</button></section>`
        : offer && !offer.later ? `<section class="sc-offer"><p class="kicker">🏅 DEUS Sprechen</p><h3>${esc(t("sc_q", { n: offer.grade }))}</h3>
          <p>${esc(t("sc_body", { n: offer.grade }))}</p>
          <button class="btn" data-act="cert">${esc(t("sc_yes"))}</button>
          <button class="btn ghost" data-act="later">${esc(t("sc_later"))}</button></section>` : ""}
      <div class="sl-tabs" role="tablist">${lv.levels.map((item) => `<button type="button" role="tab" data-act="lvl" data-n="${item.n}" class="${item.n === pick ? "on" : ""}" aria-selected="${item.n === pick}">
          ${esc(t("sl_level", { n: item.n }))}${item.open ? (item.n === 1 && passed1 ? " ✓" : "") : " 🔒"}<small>${esc(t(`sl_name_${item.n}`))}</small></button>`).join("")}</div>
      <section class="sl-card ${level.open ? "" : "sl-lock"}">
        <p class="kicker">${esc(t("sl_level", { n: level.n }))} · ${esc(sprLevelName(level.n))}</p>
        <p>${esc(t(`sl_rules_${level.n}`, { b: lv.pass }))}${level.n === 1 && !paths && !lv.levels[1].open ? ` ${esc(t("sl_pass_1", { a: one.total, g: one.good }))}` : ""}</p>
        ${level.open ? `${level.talks ? `<small>${esc(t("sl_stats", { best: level.best != null ? level.best : "–", n: level.talks }))}</small>` : ""}${toGo}`
          : `<small>🔒 ${esc(t("sl_locked", { a: one.total, g: one.good }))}${lv.levels[0].best != null ? ` ${esc(t("sl_best_so_far", { n: lv.levels[0].best }))}` : ""}</small>`}
        ${level.n === 2 && offer && offer.later ? `<button class="link-btn" type="button" data-act="cert">${esc(t("sc_waiting", { n: offer.grade }))}</button>` : ""}
        ${level.n === 1 && lv.can_up && lv.stay ? `<button class="link-btn" type="button" data-act="up">${esc(t("sl_up_quiet"))}</button>` : ""}
      </section>
      ${level.open ? `<h3 class="section">${esc(t("sl_next"))}</h3>
        <div class="list">${level.next.map((id) => topicRow(byId[id])).join("")}</div>
        <details class="sl-all"><summary>${esc(t("sl_all", { n: level.topics.length }))}</summary>
          <div class="list">${level.topics.map(topicRow).join("")}</div></details>` : ""}
      <section class="sl-week${week.bonus ? " bonus" : ""}">
        <div><b>${esc(week.full ? t("spr_week_full", { date: sxDate(week.ends) }) : t(week.bonus ? "spr_week_bonus" : "spr_week_goal", { done: week.done, n: week.target }))}</b>${week.ends && !week.full ? `<small>${esc(t("spr_days_left", { n: Math.max(1, Math.ceil((week.ends - data.now) / 86400)) }))}</small>` : ""}</div>
        ${bar(Math.min(week.done, week.target), week.target, true)}
      </section>
      ${data.left ? "" : `<p class="fine center-text">${esc(t("spr_none_left"))}</p>`}
      ${data.history[0] && data.now - data.history[0].at < 72 * 3600 ? `<button class="btn" data-act="talk">💬 ${esc(t("spr_chat_open"))}</button>` : ""}
      ${data.history.length ? `<h3 class="section">${esc(t("spr_history"))}</h3><div class="spr-history">${data.history.map((attempt, i) => sprAttempt(attempt, i === 0 && fresh)).join("")}</div>` : ""}
      ${lv.series.length ? `<button class="link-btn" type="button" data-act="progress">${esc(t("sp_open"))}</button>` : ""}
      <button class="link-btn" type="button" data-act="intro">${esc(t("sl_intro"))}</button>`;
    handlers = {
      lvl: (d) => { entry.level = Number(d.n); haptic("tap"); sprDraw(entry, data); },
      // Level 1 passed: up to level 2 now, or level 1 first (sprechen_levels.choose); the tabs still switch.
      up: (d, node) => { entry.level = null; call("spr_move", { up: true }, node).then((ok) => { if (ok) { haptic("success"); window.scrollTo(0, 0); } }); },
      stay: (d, node) => call("spr_move", { up: false }, node),
      progress: () => { entry.progressSeen = false; haptic("tap"); sprDraw(entry, data); window.scrollTo(0, 0); },
      topic: (d, node) => {
        if (!data.left) { toast(t("spr_none_left")); return; }
        call("spr_start", { topic: d.id }, node).then((ok) => { if (ok) haptic("success"); });
      },
      talk: () => go("sprChat"),
      cert: () => go("sprCert"),
      certView: () => go("sprCert"),
      later: (d, node) => call("spr_cert_later", { n: offer.n }, node),
      intro: () => go("sprIntro"),
    };
  }

  // The certificate: how it will look, with the name as the student writes it (made once, after a
  // yes), or the one they have - the real picture, bigger on a tap, to download (Telegram's
  // downloadFile through the function's own URL, sprechen_levels.download_token) or to have in the chat
  // again (sprechen_levels.issue / send). Theirs for good: it opens also after DEUS Sprechen has ended.
  VIEWS.sprCert = (params, entry) => {
    title(t("sc_title"));
    const mock = (grade, shown) => `<section class="sc-mock" aria-hidden="true">
          <small>DEUS Digital School</small>
          <h3>Sprechen-Zertifikat</h3>
          <p>DEUS Sprechen · Core und Campus</p>
          <b id="scMockName">${esc(shown || "…")}</b>
          <p>hat beide Stufen von DEUS Sprechen gemeistert – Präsentation und Vortrag auf Deutsch, mit ${grade}&nbsp;% im Schnitt der letzten drei Vorträge.</p>
          <span class="sc-stamp">${grade}%</span>
        </section>`;
    const have = (cert) => {
      view.innerHTML = `
        <button class="sc-pic" type="button" data-act="zoom" aria-label="${esc(t("sc_zoom"))}"><span id="scPic">${mock(cert.grade, cert.name)}</span></button>
        <p class="lead center-text">${esc(t("sc_have", { n: cert.grade }))} · Nr. ${esc(cert.id)}</p>
        <button class="btn" data-act="download">${esc(t("sc_download"))}</button>
        <button class="btn ghost" data-act="send">${esc(t("sc_again"))}</button>`;
      sprCertImage().then((img) => {
        entry.img = img;
        const box = $("scPic");
        if (box && current() === entry) box.innerHTML = `<img class="sc-img" src="${img}" alt="Sprechen-Zertifikat">`;
      }).catch(() => {});
      handlers = {
        zoom: () => { if (entry.img) sprCertZoom(entry.img); },
        download: (d, node) => sprCertDownload(node),
        send: async (d, node) => {
          node.disabled = true;
          try { await api("spr_cert_send"); toast(t("sc_sent")); haptic("success"); } catch (error) { toast(t("err_net")); }
          node.disabled = false;
        },
      };
    };
    if (params.cert) { have(params.cert); return; }   // from the offer screen, without DEUS Sprechen
    loading(entry, () => api("spr_state"), (data) => {
      const { cert, offer, name } = data.levels;
      if (cert) { have(cert); return; }
      if (!offer) { back(); return; }
      const shown = entry.name != null ? entry.name : name;
      view.innerHTML = `
        ${mock(offer.grade, shown)}
        <label class="sc-field"><span>${esc(t("sc_name"))}</span><input id="scName" maxlength="40" autocomplete="name" enterkeyhint="done" value="${esc(shown || "")}"></label>
          <p class="fine">${esc(t("sc_note"))}</p>
          <button class="btn" data-act="get">🏅 ${esc(t("sc_get"))}</button>`;
      const input = $("scName");
      input.addEventListener("input", () => { entry.name = input.value; $("scMockName").textContent = input.value.trim() || "…"; });
      handlers = {
        get: (d, node) => confirmThen(t("sc_confirm", { name: input.value.trim().replace(/\s+/g, " "), n: offer.grade }), async () => {
          node.disabled = true;
          try {
            await api("spr_cert", { name: input.value });
            state.sprCertImg = null;
            haptic("success");
            toast(t("sc_done"));
            show();
          } catch (error) {
            node.disabled = false;
            toast(t(error.status === 400 ? "sc_bad_name" : "err_net"));
            if (error.status === 409) show();
          }
        }),
      };
    });
  };

  /** The certificate over the whole screen - turned sideways on a phone held upright, so it is as big
   * as it gets. A tap anywhere closes it. */
  function sprCertZoom(img) {
    const layer = document.createElement("div");
    layer.className = "sc-zoom";
    layer.innerHTML = `<img src="${img}" alt="Sprechen-Zertifikat">`;
    layer.addEventListener("click", () => layer.remove());
    document.body.appendChild(layer);
    haptic("tap");
  }

  /** Download the certificate: Telegram's own download (8.0 and later) from the function's URL; in a
   * browser a plain link; in the Android app into the gallery (0.1.6; the share sheet on Android 9 and older); on an
   * iPhone outside Telegram its share sheet with the picture;
   * where none of that works, into the chat, to save from there. */
  async function sprCertDownload(node) {
    if (node.share) { node.share(); node.share = null; node.textContent = t("sc_download"); return; }   // an iPhone that wanted a fresh tap for its share sheet: this is it
    node.disabled = true;
    try {
      const link = await api("spr_cert_dl");
      const url = `${FILES}cert/${link.token}.png`;
      let answered;
      const answer = new Promise((resolve) => { answered = resolve; });
      const handed = P.download(url, link.file, (value, share) => { node.share = share || null; answered(value); });
      if (handed && P.iphone && !IN_TELEGRAM) {   // the picture sits in the phone's share sheet: «Save Image»
        const result = await answer;
        if (result === "failed") throw new Error("not shared");
        if (result === "tap") { node.textContent = t("ip_save"); haptic("tap"); }
      } else if (handed && P.nativeApp) {   // the app saves it itself: the button waits for that (no second copy)
        const result = await answer;
        if (result === "failed") throw new Error("not saved");
        haptic("success");
        if (result === "saved") toast(t("sc_dl_saved"));
      } else if (handed) {
        answer.then((accepted) => { if (accepted) haptic("success"); });
      } else {
        await api("spr_cert_send");
        toast(t("sc_dl_chat"));
      }
    } catch (error) {
      try { await api("spr_cert_send"); toast(t("sc_dl_chat")); } catch (again) { toast(t("err_net")); }
    }
    node.disabled = false;
  }

  // ---- The tour (docs/app_plan/ROADMAP.md): one page like an Apple overview of everything the app
  // does, in the owner's order (Wortkiste, Kaskade, the огоньки, LiD, Familie, the Booster), each with
  // «learn more» to its own intro (tourOne). It comes once by itself after the very first «about me»,
  // and from the home screen any time: a news line until it is seen, then a link under the tiles.
  // Seen: deus.tour on the phone and in Telegram's cloud storage. Always dark, like the DEUS Sprechen intro.
  const TOUR_KEY = "deus.tour";
  const TOUR = [
    { id: "wk", icon: "📦", name: () => "Wortkiste", from: "#ffd36e", to: "#ff9a5c" },
    { id: "kaskade", icon: "🪜", name: () => "DEUS Kaskade", from: "#64d2ff", to: "#0a84ff" },
    { id: "fire", icon: "🔥", name: () => t("tour_fire"), from: "#ffb340", to: "#ff453a" },
    { id: "lid", icon: "🇩🇪", name: () => "Leben in Deutschland", from: "#5be37d", to: "#0a9f5a" },
    { id: "familie", icon: "👪", name: () => "DEUS Familie", from: "#ff8fa8", to: "#e0457b" },
    { id: "vocab", icon: "🧠", name: () => t("vocab"), from: "#d38bff", to: "#6e5cf6" },
  ];
  const DEUS_MARK = `<svg viewBox="0 0 32 32" aria-hidden="true"><rect width="32" height="32" rx="7" fill="#16181d"/><rect x="7" y="8" width="18" height="4.5" rx="2" fill="#f6f3ec"/><rect x="7" y="14" width="18" height="4.5" rx="2" fill="#c8352c"/><rect x="7" y="20" width="18" height="4.5" rx="2" fill="#e3a414"/></svg>`;
  let tourSeenFlag = false;
  try { tourSeenFlag = Boolean(localStorage.getItem(TOUR_KEY)); } catch (e) { /* private mode */ }

  // The functions whose own intro was seen (tourOne): "wk,kaskade" in deus.tours, on the phone and in the cloud.
  const TOURS_KEY = "deus.tours";
  const toursSeen = new Set();
  try { (localStorage.getItem(TOURS_KEY) || "").split(",").filter(Boolean).forEach((id) => toursSeen.add(id)); } catch (e) { /* private mode */ }

  /** Another phone may have seen them: Telegram's cloud storage, asked once at the start. */
  function tourSeenLoad() {
    if (!cloud) return;
    try {
      cloud.getItems([TOUR_KEY, TOURS_KEY], (error, values) => {
        if (error || !values) return;
        (values[TOURS_KEY] || "").split(",").filter(Boolean).forEach((id) => toursSeen.add(id));
        try { if (toursSeen.size) localStorage.setItem(TOURS_KEY, [...toursSeen].join(",")); } catch (e) { /* private mode */ }
        if (tourSeenFlag || !values[TOUR_KEY]) return;
        tourSeenFlag = true;
        try { localStorage.setItem(TOUR_KEY, values[TOUR_KEY]); } catch (e) { /* private mode */ }
        const now = current();
        if (now && now.view === "home") show();
      });
    } catch (e) { /* older clients */ }
  }

  function tourOneSeen(id) {
    if (toursSeen.has(id)) return;
    toursSeen.add(id);
    const value = [...toursSeen].join(",");
    try { localStorage.setItem(TOURS_KEY, value); } catch (e) { /* private mode */ }
    try { if (cloud) cloud.setItem(TOURS_KEY, value, () => {}); } catch (e) { /* older clients */ }
  }

  /** Opening a function the very first time: its intro comes first, over the function itself (its ✕ and its
   *  last button show the function). Only for someone who hasn't used it yet - `fresh` says so - and once. */
  function tourFirst(id, fresh, path) {
    if (toursSeen.has(id) || !fresh || !TOUR_SLIDES[id]) return false;
    stack.push(...path);
    go("tourOne", { id, over: true });
    return true;
  }

  function tourSeen() {
    if (tourSeenFlag) return;
    tourSeenFlag = true;
    const value = String(Date.now());
    try { localStorage.setItem(TOUR_KEY, value); } catch (e) { /* private mode */ }
    try { if (cloud) cloud.setItem(TOUR_KEY, value, () => {}); } catch (e) { /* older clients */ }
  }

  const tourIcon = (item, cls) => `<span class="tour-icon ${cls || ""}" style="--a:${item.from};--b:${item.to}" aria-hidden="true">${item.icon}</span>`;
  const tourClose = () => `<button class="tour-x" type="button" data-act="close" aria-label="${esc(t("tour_close"))}"><svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg></button>`;

  /** The parts of a tour screen come in as they scroll into sight (once). */
  function tourReveal(root) {
    const parts = [...root.querySelectorAll(".tour-in")];
    if (!("IntersectionObserver" in window)) { parts.forEach((node) => node.classList.add("on")); return; }
    const seen = new IntersectionObserver((list) => {
      for (const item of list) if (item.isIntersecting) { item.target.classList.add("on"); seen.unobserve(item.target); }
    }, { root, threshold: 0.15 });
    parts.forEach((node) => seen.observe(node));
  }

  // What has a lock on this person's home screen (guests: Wortkiste, the Booster) has it in the overview too.
  const tourLocked = (id) => !state.me.student && (id === "wk" || (id === "vocab" && !state.me.booster));

  VIEWS.tour = (params, entry) => {
    title("DEUS Lernen");
    tourSeen();
    view.className = "deck-view";
    document.body.classList.add("deck-open");
    view.innerHTML = `<div class="sx tour${entry.drawn ? " again" : ""}" role="dialog" aria-label="DEUS Lernen">
        <div class="sx-top"><span class="sx-brand">DEUS Lernen</span>${tourClose()}</div>
        <div class="tour-scroll" id="tourScroll">
          <header class="tour-hero">
            <span class="tour-mark tour-in">${DEUS_MARK}</span>
            <h2 class="sx-grad tour-in" style="--d:1">${esc(t("tour_h")).replace(/\. /, ".<br>")}</h2>
            <p class="sx-body tour-in" style="--d:2">${esc(t("tour_b"))}</p>
          </header>
          <div class="tour-list">${TOUR.map((item, i) => `
            <button class="tour-item tour-in" style="--d:${Math.min(3 + i, 5)}" type="button" data-act="one" data-id="${item.id}">
              ${tourIcon(item)}
              <span class="tour-text"><b>${esc(item.name())}${tourLocked(item.id) ? " 🔒" : ""}</b><span>${esc(t(`tour_${item.id}_line`))}</span>
                <em style="--c:${item.from}">${esc(t("tour_more"))}<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg></em></span>
            </button>`).join("")}
          </div>
        </div>
        <div class="sx-bottom tour-bottom"><button class="sx-next" type="button" data-act="close">${esc(t("tour_go"))}</button></div>
      </div>`;
    const scroller = $("tourScroll");
    if (entry.top) scroller.scrollTop = entry.top;   // back from a «learn more»: where it was
    scroller.addEventListener("scroll", () => { entry.top = scroller.scrollTop; }, { passive: true });
    tourReveal(scroller);
    entry.drawn = true;   // drawn again (back from a «learn more»): everything at once, nothing moves
    leaving = () => document.body.classList.remove("deck-open");
    handlers = {
      one: (d) => { haptic("tap"); go("tourOne", { id: d.id }); },
      close: () => { haptic("tap"); back(); },
    };
  };

  /** Can this person open the function now, and how. Null: not for them yet (the note says why). */
  function tourOpen(id) {
    const has = (course) => COURSES.some((item) => item.id === course);
    const home = () => { stack.length = 0; stack.push({ view: "home", params: {} }); };
    const inCourses = (course) => () => { home(); stack.push({ view: "courses", params: {} }); enter(course); };
    if (id === "wk") return () => { home(); enter("wk"); };
    if (id === "vocab") return () => { home(); enter("vocab"); };
    if (id === "fire") return () => tab("progress");
    if (id === "kaskade") return has("kaskade") && state.me.kaskade ? () => { home(); enter("kaskade"); } : null;
    if (id === "lid") return has("lid") ? inCourses("lid") : null;
    if (id === "familie") return has("familie") ? inCourses("familie") : null;
    return null;
  }

  // One function's own intro: slides like the DEUS Sprechen intro, the last one with the way in. Until a
  // function has its slides (steps 3-8 of the roadmap) it is one slide: its picture and its line.
  const TOUR_SLIDES = {};
  const tourPlay = {};   // id -> (slide node, index): what moves when a slide comes into sight
  const tourActs = {};   // id -> handlers for taps inside its slides

  // Wortkiste: the course lesson by lesson, a card, the tasks, the lesson test, the mixes, every day.
  // The pictures are made of the app's own parts and a real card of A2.1 (das Ende).
  const WKX_CARD = { de: "das Ende", ex: "Das Ende der Geschichte ist lustig.", tr: ["end", "end", "конец", "oxir, tugash"], ant: "der Anfang", fam: ["enden", "endlich", "das Wochenende"] };
  const WKX_TASKS = ["cards", "links", "rev", "articles", "blitz", "typing"];
  const wkFresh = () => Boolean(state.me.student && state.me.wortkiste
    && !state.me.wortkiste.levels.some((level) => level.lessons.some((lesson) => lesson.passed || Object.keys(lesson.best || {}).length)));
  const artWord = (text) => `<span class="wkx-w">${text.replace(/^(der|die|das) /, (all, article) => `<i class="art-${article}">${article}</i> `)}</span>`;
  const keepDash = (text) => text.replace(/ ([—–]) /g, "\u00a0$1 ");   // a dash never starts a line

  /** Someone who hasn't used the function yet (its intro comes by itself the first time). */
  function tourFresh(id) {
    if (id === "wk") return wkFresh();
    if (id === "kaskade") return Boolean(state.me.kaskade && Object.values(state.me.kaskade.steps || {}).every((step) => step.state !== "passed" && !step.tries));
    if (id === "fire") return fireNews();   // never opened «Streak and sparks» on this phone
    if (id === "lid") return Boolean(state.me.lid && state.me.lid.open && !state.me.lid.land);   // open, no Bundesland chosen yet
    if (id === "vocab") return vocabFresh();   // has the Booster, no topic opened yet
    return false;
  }

  TOUR_SLIDES.wk = () => {
    const wk = state.me.wortkiste || { levels: [], pass: 80 };
    const pass = wk.pass || 80;
    const total = wk.levels.reduce((sum, level) => sum + level.lessons.length, 0) || 152;
    const levels = wk.levels.length ? wk.levels.map((level) => level.label) : ["A1.1", "A1.2", "A2.1", "A2.2", "B1.1", "B1.2", "B2.1", "B2.2", "C1"];
    const path = state.me.progress && state.me.progress.path;
    const mine = Math.max(0, levels.indexOf(path && path.label) >= 0 ? levels.indexOf(path.label) : 2);
    const head = (kicker, h, body, color) => `<p class="sx-kicker tour-in" style="color:${color || "#ffb547"}">${esc(kicker)}</p>
        <h2 class="tour-in" style="--d:1">${esc(keepDash(h))}</h2>${body ? `<p class="sx-body tour-in" style="--d:2">${esc(keepDash(body))}</p>` : ""}`;
    const lessonRow = (n, state_, d, extra) => `<div class="wkx-row ${state_} tour-in" style="--d:${d}">
        <em>${state_ === "ok" ? "✓" : state_ === "locked" ? "🔒" : n}</em><span>Lektion ${n}</span>${extra || ""}</div>`;
    const tr = WKX_CARD.tr[LANGS.indexOf(state.lang)] || WKX_CARD.tr[0];
    const mins = (n) => t("wkx_min", { m: wkMinutes(n) });
    const dots = (k) => `<span class="wkx-dots">${[0, 1, 2].map((i) => `<i style="--i:${k * 4 + i}"></i>`).join("")}</span>`;
    return [
      // the course, lesson by lesson
      `${head(t("wkx_k_path"), t("wkx_h_path"), t("wkx_b_path", { n: total, p: pass }))}
        <div class="wkx-levels tour-in" style="--d:3">${levels.map((label, i) => `<span class="${i < mine ? "done" : i === mine ? "on" : ""}">${esc(label)}</span>`).join("")}</div>
        <div class="wkx-list">
          ${lessonRow(5, "ok", 4, `<b class="wkx-pill">92 %</b>`)}
          ${lessonRow(6, "ok", 5, `<b class="wkx-pill">85 %</b>`)}
          ${lessonRow(7, "now", 6, `<span class="wkx-bar"><i style="--v:50%"></i></span><small>3/6</small>`)}
          ${lessonRow(8, "locked", 7)}
        </div>`,
      // a card, turned by itself once and then on a tap
      `${head(t("wk_s_cards"), t("wkx_h_card"), t("wkx_b_card"))}
        <button class="wkx-card tour-in" style="--d:3" type="button" data-act="wkxFlip" aria-label="${esc(t("wkx_tap"))}">
          <span class="wkx-face front"><b>${artWord(WKX_CARD.de)}</b><small>${esc(t("wkx_tap"))}</small></span>
          <span class="wkx-face back"><b>${artWord(WKX_CARD.de)}</b><span class="wkx-tr">${esc(tr)}</span>
            <span class="wkx-ex">${esc(WKX_CARD.ex)}</span>
            <span class="wkx-rel"><em>${esc(t("wk_ant"))}</em>${artWord(WKX_CARD.ant)}</span>
            <span class="wkx-rel"><em>${esc(t("wk_fam"))}</em>${WKX_CARD.fam.map(artWord).join("<i class=\"wkx-sep\">·</i>")}</span></span>
        </button>`,
      // the tasks, from meeting a word to writing it
      `${head(t("wk_tasks_title"), t("wkx_h_tasks"), t("wkx_b_tasks"))}
        <ol class="wkx-tasks">${WKX_TASKS.map((step, i) => `<li class="tour-in" style="--d:${3 + i * 0.5};--i:${i}"><em>${WK_ICON[step]}</em><span>${esc(t(`wk_s_${step}`))}</span><i class="wkx-tick">✓</i></li>`).join("")}</ol>
        <div class="wkx-total tour-in" style="--d:6"><span>${esc(t("wk_tasks_title"))}</span><b class="wkx-count">0/6</b><span class="wkx-bar"><i></i></span></div>`,
      // the lesson test
      `${head(t("wk_s_test"), t("wkx_h_test", { m: WK_TEST_SECONDS / 60 }), t("wkx_b_test"))}
        <div class="wkx-test tour-in" style="--d:3">
          <div class="sx-score"><svg viewBox="0 0 120 120" aria-hidden="true"><circle class="track" cx="60" cy="60" r="52"/><circle class="fill" cx="60" cy="60" r="52" pathLength="100"/></svg>
            <div><b>84 %</b><small>${esc(t("wkx_passed"))}</small></div></div>
          <span class="wkx-clock">⏱ <b class="wkx-time">3:00</b></span>
        </div>
        <div class="wkx-open tour-in" style="--d:5"><em>🔓</em><span>${esc(t("wkx_unlocked", { name: "Lektion 8" }))}</span></div>`,
      // the mixes and the final test
      `${head(t("wkx_k_mix"), t("wkx_h_mix"), t("wkx_b_mix"))}
        <div class="wkx-way tour-in" style="--d:3">
          ${dots(0)}<span class="wkx-stop" style="--i:3"><em>🔀</em></span>
          ${dots(1)}<span class="wkx-stop" style="--i:7"><em>🔀</em></span>
          ${dots(2)}<span class="wkx-stop end" style="--i:11"><em>🏁</em></span>
        </div>
        <div class="wkx-legend tour-in" style="--d:4">
          <div><em>🔀</em><b>${esc(t("wk_mix_title"))}</b><small>15 · ${esc(mins(15))}</small></div>
          <div><em>🏁</em><b>${esc(t("wk_s_final"))}</b><small>20 · ${esc(mins(20))}</small></div>
        </div>`,
      // every day: one tap back to where you stopped
      `${head(t("wkx_k_day"), t("wkx_h_day"), t("wkx_b_day"))}
        <div class="wkx-day tour-in" style="--d:3">
          <div class="wkx-day-top"><span>${esc(levels[mine] || "A2.1")} · Lektion 7</span><span class="wkx-fire">🔥 <b>12</b></span></div>
          <span class="wkx-go">▶ ${esc(t("wk_next_task", { task: t("wk_s_blitz") }))}</span>
        </div>`,
    ];
  };

  // Kaskade: the 4 weeks, a level (a verb in the test), the Fehlerjagd, the Supertest (its prize stays
  // Sophie's surprise, as in the chat), the home card and Sophie's reminders. Numbers from the bot's rules.
  const KKX_VERB = { inf: "gehen", praet: "ging", perf: "ist gegangen", tr: ["to go", "to go", "идти", "идти"] };   // the verbs show ru for uz too
  const KKX_HUNT = [["bringen", "bringte", "brachte"], ["denken", "hat gedenkt", "hat gedacht"], ["bleiben", "hat geblieben", "ist geblieben"]];
  TOUR_SLIDES.kaskade = (item) => {
    const info = state.me.kaskade || {};
    const rules = info.rules || { L: [15, 80], F: [10, 90], S: [25, 80], seconds: 20 };
    const color = item.from;
    const head = (kicker, h, body) => `<p class="sx-kicker tour-in" style="color:${color}">${esc(kicker)}</p>
        <h2 class="tour-in" style="--d:1">${esc(keepDash(h))}</h2>${body ? `<p class="sx-body tour-in" style="--d:2">${esc(keepDash(body))}</p>` : ""}`;
    const weeks = [["1", "2", "3", "🎯"], ["4", "5", "6", "🎯"], ["7", "8", "9", "🎯"], ["10", "★"]];
    const tr = KKX_VERB.tr[LANGS.indexOf(state.lang)] || KKX_VERB.tr[0];
    let k = 0;
    return [
      `${head(t("kkx_k_plan"), t("kkx_h_plan"), t("kkx_b_plan"))}
        <div class="kkx-weeks">${weeks.map((steps, w) => `<div class="kkx-week tour-in" style="--d:${3 + w * 0.6}">
          <span>${esc(w === 3 ? t("kk_final_week") : t("kk_week", { n: w + 1 }))}</span>
          <div>${steps.map((step) => `<i class="${step === "🎯" ? "fj" : step === "★" ? "super" : ""}" style="--i:${k++}">${step}</i>`).join("")}</div></div>`).join("")}
        </div>`,
      `${head(t("kkx_k_level"), t("kkx_h_level", { n: rules.L[0], s: rules.seconds }), t("kkx_b_level", { pct: rules.L[1] }))}
        <div class="kkx-test tour-in" style="--d:3">
          <div class="kkx-test-top"><b>${KKX_VERB.inf}</b><span class="kkx-secs"><i></i></span></div>
          ${[["Präteritum", KKX_VERB.praet], ["Perfekt", KKX_VERB.perf], [t("kkx_tr"), tr]].map(([label, value], i) => `<div class="kkx-field" style="--i:${i}">
            <small>${esc(label)}</small><span><b>${esc(value)}</b><em>✓</em></span></div>`).join("")}
        </div>`,
      `${head("Fehlerjagd", t("kkx_h_fj"), t("kkx_b_fj", { pct: rules.F[1] }))}
        <div class="kkx-hunt">${KKX_HUNT.map(([verb, wrong, right], i) => `<div class="tour-in" style="--d:${3 + i * 0.7};--i:${i}">
          <span>${verb}</span><s>${wrong}</s><b>${right}</b></div>`).join("")}</div>`,
      `${head("Supertest", t("kkx_h_super"), t("kkx_b_super", { n: rules.S[0] }))}
        <div class="kkx-stairs tour-in" style="--d:3" aria-hidden="true">${Array.from({ length: 14 }, (_, i) => `<i class="${i === 13 ? "top" : [3, 7, 11].includes(i) ? "fj" : ""}" style="--i:${i};--h:${16 + i * 6}%"></i>`).join("")}<span class="kkx-gift">🎁</span></div>`,
      `${head(t("kkx_k_remind"), t("kkx_h_remind"), t("kkx_b_remind"))}
        <div class="kkx-card tour-in" style="--d:3"><span class="kkx-card-icon">🪜</span><div>
          <small>DEUS Kaskade · ${esc(t("kk_week_n", { n: 2 }))}</small>
          <b>${esc(t("kk_msg_going"))}</b>
          <span>${esc(t("kk_left", { left: `${t("kk_lv_many", { n: 2 })} + Fehlerjagd` }))}</span>
          <div class="kkx-card-bar"><span class="wkx-bar"><i style="--v:${(5 / 14) * 100}%"></i></span><em>5/14</em></div></div></div>
        <div class="kkx-bubble tour-in" style="--d:5"><span class="sx-avatar">S</span><p>${esc(t("kk_msg_soon", { n: 3 }))}</p></div>`,
    ];
  };

  // The streak and progress: a day and its fire, 🧊 until the day's first exercise (and Sophie's
  // reminder), the sparks, the month and the best streak, the week's medals, the crown. Numbers from the
  // bot's rules (spark_every, spark_max, crown_run); the people and days are an example.
  const FX_WEEK = ["f", "f", "f", "f", "f", "f", "f"];
  const FX_MONTH = "fffff.ffffffsfffffffffff".split("");   // 24 days: 🔥, ✨ (a spark covered it), · (nothing yet)
  function fxWeekdays() {
    if (state.lang === "uz") return UZ_WEEKDAYS;   // phones often lack Uzbek day names
    return [...Array(7)].map((_, i) => {
      try { return new Date(Date.UTC(2024, 0, 1 + i)).toLocaleDateString(state.lang, { weekday: "short", timeZone: "UTC" }).replace(/\.$/, ""); } catch (e) { return ""; }
    });
  }
  TOUR_SLIDES.fire = (item) => {
    const game = (state.me.progress && state.me.progress.game) || {};
    const every = game.spark_every || 7, max = game.spark_max || 5;
    const crown = (state.me.progress && state.me.progress.medals && state.me.progress.medals.crown_run) || 3;
    const color = item.from;
    const head = (kicker, h, body) => `<p class="sx-kicker tour-in" style="color:${color}">${esc(kicker)}</p>
        <h2 class="tour-in" style="--d:1">${esc(keepDash(h))}</h2>${body ? `<p class="sx-body tour-in" style="--d:2">${esc(keepDash(body))}</p>` : ""}`;
    const days = fxWeekdays();
    const strip = (cells, cls) => `<div class="fx-strip ${cls || ""}">${cells.map((kind, i) => `<span class="fx-d ${kind}" style="--i:${i}"><small>${esc(days[i] || "")}</small><em>${kind === "s" ? "✨" : kind === "m" ? "" : "🔥"}</em></span>`).join("")}</div>`;
    const podium = [[2, 420, 1], [1, 510, 0], [3, 360, 2]];
    return [
      // a day, a fire: the week lights up and the number follows
      `${head(t("wkx_k_day"), t("fx_h_day"), t("fx_b_day"))}
        <div class="fx-count tour-in" style="--d:3"><span class="fx-flame">🔥</span><b class="fx-n">0</b></div>
        <div class="tour-in" style="--d:3">${strip(FX_WEEK, "lights")}</div>`,
      // not yet today: 🧊, Sophie's reminder, one exercise and it burns again
      `${head(t("fire_how_2_t"), t("fx_h_cold"), t("fx_b_cold"))}
        <button class="fx-chip tour-in" style="--d:3" type="button" data-act="fxLight" aria-label="${esc(t("fire_title"))}"><span class="fx-ice">🧊 <b>12</b></span><span class="fx-hot">🔥 <b>13</b></span></button>
        <div class="fx-msg tour-in" style="--d:4"><span class="sx-avatar">S</span><div><p>${esc(t("fx_nudge", { n: 12 }))}</p><span class="fx-msg-btn">${esc(t("fx_nudge_btn"))}</span></div></div>`,
      // the sparks: a missed day, covered
      `${head(t("fire_how_3_t"), t("fx_h_spark"), t("fx_b_spark", { every, max }))}
        <div class="fx-save tour-in" style="--d:3">${strip(["f", "f", "f", "m", "f", "f", "f"], "saved")}</div>
        <div class="fx-sparks tour-in" style="--d:4"><span>${esc(t("st_sparks"))}</span><div>${Array.from({ length: max }, (_, i) => `<i class="${i < 3 ? "on" : ""}${i === 2 ? " used" : ""}">✨</i>`).join("")}</div></div>`,
      // the month and the best streak
      `${head(t("tab_progress"), t("fx_h_month"), t("fx_b_month"))}
        <div class="fx-month tour-in" style="--d:3">
          <div class="fx-best"><b>🔥 <span class="fx-rec">0</span></b><small>${esc(t("st_streak_best"))}</small></div>
          <div class="fx-cal">${days.map((day) => `<span class="fx-wd">${esc(day.slice(0, 2))}</span>`).join("")}${FX_MONTH.map((kind, i) => `<span class="fx-c ${kind === "f" ? "fire" : kind === "s" ? "spark" : "gap"}" style="--i:${i}">${kind === "f" ? "🔥" : kind === "s" ? "✨" : i + 1}</span>`).join("")}</div>
        </div>`,
      // the week's top 3 get medals; what an exercise brings
      `${head(t("top_title"), t("fx_h_top"), t("fx_b_top"))}
        <div class="fx-podium tour-in" style="--d:3" aria-hidden="true">${podium.map(([place, xp, k]) => `<div class="p${place}" style="--i:${k}"><em>${MEDAL_ICONS[place - 1]}</em><i><b>${place}</b></i><small>${xp} XP</small></div>`).join("")}</div>
        <div class="fx-xp tour-in" style="--d:4">${[["fx_xp_any", 10], ["fx_xp_80", 15], ["fx_xp_100", 20]].map(([key, xp]) => `<span><small>${esc(t(key))}</small><b>${xp} XP</b></span>`).join("")}</div>`,
      // three weeks at number 1: a crown
      `${head(t("fx_k_crown"), t("fx_h_crown", { n: crown }), t("fx_b_crown", { n: crown }))}
        <div class="fx-run tour-in" style="--d:3">${Array.from({ length: crown }, (_, i) => `<div style="--i:${i}"><small>${esc(t("kk_week", { n: i + 1 }))}</small><em>🥇</em><b>${i + 1}/${crown}</b></div>`).join("")}<span class="fx-crown">👑</span></div>
        <div class="fx-row tour-in" style="--d:5"><span class="fx-place">1</span><b>${esc(t("top_you").charAt(0).toUpperCase() + t("top_you").slice(1))} <span class="fx-crowned">👑</span></b><span class="fx-pill">510 XP</span></div>`,
    ];
  };
  tourPlay.fire = (slide, i) => {
    const count = (node, to, step) => {
      if (!node) return;
      for (let k = 1; k <= to; k += 1) setTimeout(() => { node.textContent = String(k); }, step(k));
    };
    if (i === 1 && !slide.dataset.counted) {   // the number follows the fires of the week
      slide.dataset.counted = "1";
      count(slide.querySelector(".fx-n"), 7, (k) => 700 + k * 260);
    }
    if (i === 2 && !slide.dataset.lit) {   // the reminder comes, then the fire is lit again
      slide.dataset.lit = "1";
      setTimeout(() => { const chip = slide.querySelector(".fx-chip"); if (chip && chip.isConnected) { chip.classList.add("lit"); } }, 2600);
    }
    if (i === 4 && !slide.dataset.counted) {   // the record counts up
      slide.dataset.counted = "1";
      count(slide.querySelector(".fx-rec"), 23, (k) => 900 + k * 45);
    }
  };
  tourActs.fire = {
    fxLight: (d, node) => { haptic(node.classList.contains("lit") ? "tap" : "success"); node.classList.toggle("lit"); },
  };

  tourPlay.wk = (slide, i) => {
    if (i === 2 && !slide.dataset.flipped) {   // the card turns once by itself
      slide.dataset.flipped = "1";
      setTimeout(() => { const card = slide.querySelector(".wkx-card"); if (card) card.classList.add("turned"); }, 1100);
    }
    if (i === 3 && !slide.dataset.counted) {   // the tasks tick one after another, the count follows
      slide.dataset.counted = "1";
      const count = slide.querySelector(".wkx-count");
      WKX_TASKS.forEach((_, k) => setTimeout(() => { if (count) count.textContent = `${k + 1}/6`; }, 900 + k * 260));
    }
    if (i === 4 && !slide.dataset.timed) {   // the clock runs a little
      slide.dataset.timed = "1";
      const clock = slide.querySelector(".wkx-time");
      let left = WK_TEST_SECONDS;
      const tick = setInterval(() => {
        if (!clock || !clock.isConnected || left <= WK_TEST_SECONDS - 19) { clearInterval(tick); return; }
        left -= 1;
        clock.textContent = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`;
      }, 110);
    }
  };
  tourActs.wk = {
    wkxFlip: (d, node) => { haptic("tap"); node.classList.toggle("turned"); },
  };

  // Leben in Deutschland: the test in three numbers, your Bundesland (300 + 10), the words and the
  // translation, practice (mistakes come back), the exam simulation, what you know. The questions are
  // real ones of the BAMF catalogue (lid/questions.json, translations.json), copied here so the intro
  // needs none of the course's files (it is also shown to those the course isn't open for yet).
  const LIDX_WORDS = {
    text: "In Deutschland dürfen Menschen offen etwas gegen die Regierung sagen, weil\u00a0…",
    words: [["offen", "openly", "открыто"], ["Regierung", "government", "правительство"]],
    tr: { en: "In Germany, people may openly say things against the government because\u00a0…", ru: "В Германии люди могут открыто высказываться против правительства, потому что\u00a0…" },
  };
  const LIDX_PICK = { text: "Wie viele Bundesländer hat die Bundesrepublik Deutschland?", options: ["14", "15", "16", "17"], key: 2, wrong: 1 };
  const LIDX_LANDS = [["by", "Bayern"], ["be", "Berlin"], ["bb", "Brandenburg"], ["hb", "Bremen"], ["hh", "Hamburg"], ["he", "Hessen"], ["nw", "Nordrhein-Westfalen"], ["sn", "Sachsen"]];
  const LIDX_EXAMS = [14, 23, 31];   // three exam simulations, an example: the first not yet passed
  const LIDX_EXAM = "111111011111111111111110111111111";   // 31 of 33 answered right in the exam picture: 0 = wrong
  const lidxTr = () => (["ru", "uz"].includes(state.lang) ? "ru" : "en");   // like the course: Russian for ru/uz, else English
  TOUR_SLIDES.lid = (item) => {
    const color = item.from;
    const head = (kicker, h, body) => `<p class="sx-kicker tour-in" style="color:${color}">${esc(kicker)}</p>
        <h2 class="tour-in" style="--d:1">${esc(keepDash(h))}</h2>${body ? `<p class="sx-body tour-in" style="--d:2">${esc(keepDash(body))}</p>` : ""}`;
    const lid = state.me.lid || {};
    const land = LIDX_LANDS.find(([code]) => code === lid.land) || LIDX_LANDS[1];
    const near = (() => {   // the chosen Bundesland with one before and one after it, like the list in the course
      const i = Math.max(1, Math.min(LIDX_LANDS.length - 2, LIDX_LANDS.indexOf(land)));
      return LIDX_LANDS.slice(i - 1, i + 2);
    })();
    const tr = lidxTr();
    let text = esc(LIDX_WORDS.text);
    LIDX_WORDS.words.forEach(([de], k) => { text = text.replace(de, `<button class="lidx-w" type="button" data-act="lidxWord" data-k="${k}">${de}</button>`); });
    const pass = LIDX_EXAM.split("").filter((one) => one === "1").length;
    return [
      // the test: 33 questions, 60 minutes, 17 to pass
      `${head(t("lidx_k_test"), t("lidx_h_test"), t("lidx_b_test"))}
        <div class="lidx-nums tour-in" style="--d:3">${[[33, "lidx_n_q", ""], [60, "lidx_n_min", ""], [17, "lidx_n_pass", "ok"]].map(([n, key, cls], i) => `
          <div class="${cls}" style="--i:${i}"><b class="lidx-count" data-to="${n}">${n}</b><small>${esc(t(key))}</small></div>`).join("")}</div>`,
      // your Bundesland: 300 + 10 = 310
      `${head(t("lid_land"), t("lidx_h_land"), t("lidx_b_land"))}
        <div class="lidx-sum tour-in" style="--d:3"><span style="--i:0"><b>300</b></span><i style="--i:1">+</i><span class="land" style="--i:2"><b>10</b></span><i style="--i:3">=</i><span class="all" style="--i:4"><b>310</b></span></div>
        <div class="lidx-lands tour-in" style="--d:4">${near.map(([code, name]) => `<div class="${code === land[0] ? "on" : ""}"><em>${code.toUpperCase()}</em><span>${esc(name)}</span><i>✓</i></div>`).join("")}</div>`,
      // the words: tap one, or translate the whole question
      `${head(t("lid_translate"), t("lidx_h_words"), t("lidx_b_words"))}
        <div class="lidx-q tour-in" style="--d:3">
          <span class="lidx-tag">${esc(t("lid_q_no", { n: 1 }))}</span>
          <p class="lidx-text">${text}</p>
          <div class="lidx-pop" hidden></div>
          <div class="lidx-tr"><span class="lidx-chip">🌐 ${esc(t("lid_translate"))}</span><span class="lidx-chip small${tr === "en" ? " on" : ""}">EN</span><span class="lidx-chip small${tr === "ru" ? " on" : ""}">RU</span></div>
          <p class="lidx-tr-body">${esc(LIDX_WORDS.tr[tr])}</p>
        </div>`,
      // practice: a round of 10; a mistake comes back
      `${head(t("lid_practice"), t("lidx_h_practice"), t("lidx_b_practice"))}
        <div class="lidx-q tour-in" style="--d:3">
          <p class="lidx-text">${esc(LIDX_PICK.text)}</p>
          <div class="lidx-opts">${LIDX_PICK.options.map((option, i) => `<button class="lidx-opt" type="button" data-act="lidxPick" data-i="${i}"><em>${"ABCD"[i]}</em><span>${option}</span></button>`).join("")}</div>
        </div>
        <div class="lidx-rows tour-in" style="--d:4">
          <div class="lidx-row wrong"><em>✗</em><span>${esc(t("lid_wrong"))}</span><b class="lidx-pill red">3</b></div>
          <div class="lidx-row"><em>⭐</em><span>${esc(t("lid_saved"))}</span><b class="lidx-pill">5</b></div>
        </div>`,
      // the exam simulation: German only, the clock, the overview, the result
      `${head(t("lid_exam"), t("lidx_h_exam"), t("lidx_b_exam"))}
        <div class="lidx-exam tour-in" style="--d:3">
          <div class="lidx-exam-top"><span class="lidx-of"><b class="lidx-at">1</b> / 33</span><span class="lidx-clock">⏱ <b>60:00</b></span></div>
          <div class="lidx-grid">${LIDX_EXAM.split("").map((one, i) => `<i class="${one === "1" ? "ok" : "no"}" style="--i:${i}"></i>`).join("")}</div>
          <div class="lidx-result"><b>${pass}/33</b><span>${esc(t("lidx_passed"))} ✓</span></div>
        </div>`,
      // what you know: learned, the exams
      `${head(t("lid_stats"), t("lidx_h_stats"), t("lidx_b_stats"))}
        <div class="lidx-progress tour-in" style="--d:3">
          <div><b>${esc(t("lid_learned", { n: 0, total: 310 })).replace(/\b0\b/, '<span class="lidx-learned">0</span>')}</b><em class="lidx-pct">0%</em></div>
          <span class="wkx-bar"><i style="--v:${(286 / 310) * 100}%"></i></span>
        </div>
        <div class="lidx-exams tour-in" style="--d:4"><small>${esc(t("lid_st_exams"))}</small>
          <div>${LIDX_EXAMS.map((n, i) => `<span class="${n >= 17 ? "ok" : ""}" style="--i:${i};--h:${Math.round((n / 33) * 84)}px"><i></i><b>${n}/33</b></span>`).join("")}</div></div>`,
    ];
  };
  tourPlay.lid = (slide, i) => {
    const count = (node, to, ms, unit) => {
      if (!node) return;
      const steps = Math.min(to, 30);
      for (let k = 1; k <= steps; k += 1) setTimeout(() => { if (node.isConnected) node.textContent = `${Math.round((to * k) / steps)}${unit || ""}`; }, ms(k, steps));
    };
    if (i === 1 && !slide.dataset.played) {   // the three numbers count up
      slide.dataset.played = "1";
      slide.querySelectorAll(".lidx-count").forEach((node, k) => { node.textContent = "0"; count(node, Number(node.dataset.to), (s, all) => 600 + k * 250 + (s / all) * 900); });
    }
    if (i === 3 && !slide.dataset.played) {   // a word explains itself, then the whole question
      slide.dataset.played = "1";
      setTimeout(() => { const word = slide.querySelector('.lidx-w[data-k="1"]'); if (word && word.isConnected && !slide.querySelector(".lidx-pop:not([hidden])")) lidxWord(word); }, 1300);
      setTimeout(() => { const q = slide.querySelector(".lidx-q"); if (q && q.isConnected) q.classList.add("open"); }, 2900);
    }
    if (i === 4 && !slide.dataset.played) {   // someone answers 15: wrong, 16 lights up, the mistake goes to its list
      slide.dataset.played = "1";
      setTimeout(() => { const q = slide.querySelector(".lidx-opts"); if (q && q.isConnected && !q.classList.contains("done")) lidxPick(q, LIDX_PICK.wrong); }, 1400);
    }
    if (i === 5 && !slide.dataset.played) {   // the exam: the clock runs, the questions fill, the result
      slide.dataset.played = "1";
      const clock = slide.querySelector(".lidx-clock b"), at = slide.querySelector(".lidx-at");
      let left = 3600;
      const tick = setInterval(() => {
        if (!clock.isConnected || left <= 3600 - 33 * 47) { clearInterval(tick); return; }
        left -= 47;
        clock.textContent = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`;
        if (at) at.textContent = String(Math.min(33, Math.round((3600 - left) / 47)));
      }, 70);
    }
    if (i === 6 && !slide.dataset.played) {   // learned counts up to 286
      slide.dataset.played = "1";
      count(slide.querySelector(".lidx-learned"), 286, (s, all) => 700 + (s / all) * 1000);
      count(slide.querySelector(".lidx-pct"), 92, (s, all) => 700 + (s / all) * 1000, "%");
    }
  };
  /** A word's meaning in a bubble under the question text, like in the course. */
  function lidxWord(node) {
    const q = node.closest(".lidx-q"), pop = q && q.querySelector(".lidx-pop");
    if (!pop) return;
    const [de, en, ru] = LIDX_WORDS.words[Number(node.dataset.k)];
    const tr = lidxTr();
    q.querySelectorAll(".lidx-w").forEach((one) => one.classList.toggle("on", one === node));
    pop.innerHTML = `<b>${esc(de)}</b><span>${esc(tr === "ru" ? ru : en)}</span><small>${tr === "ru" ? "EN" : "RU"}: ${esc(tr === "ru" ? en : ru)}</small>`;
    pop.hidden = false;
    pop.classList.remove("in");
    void pop.offsetWidth;
    pop.classList.add("in");
  }
  /** An answer: right is green, a wrong one red with the right one green next to it. */
  function lidxPick(opts, i) {
    opts.classList.add("done");
    opts.querySelectorAll(".lidx-opt").forEach((node, k) => {
      node.classList.toggle("right", k === LIDX_PICK.key);
      node.classList.toggle("wrong", k === i && k !== LIDX_PICK.key);
    });
    const rows = opts.closest(".sx-inner").querySelector(".lidx-row.wrong");
    if (rows) rows.classList.toggle("bump", i !== LIDX_PICK.key);
    const pill = rows && rows.querySelector(".lidx-pill");
    if (pill) pill.textContent = i === LIDX_PICK.key ? "3" : "4";
  }
  tourActs.lid = {
    lidxWord: (d, node) => { haptic("tap"); lidxWord(node); },
    lidxPick: (d, node) => {
      const opts = node.closest(".lidx-opts"), i = Number(d.i);
      haptic(i === LIDX_PICK.key ? "success" : "error");
      lidxPick(opts, i);
    },
  };

  // DEUS Familie: told to the student, whose parents and grandparents the course is for - what it is for,
  // in their language, the slow sound (real, from familie/audio), a 7-minute lesson, the voice message the
  // family gets, the 15 topics. Words, sounds and pictures are the course's own (familie/course.json, img/).
  const FMX_LANGS = [["ru", "🇷🇺", "Русский"], ["uz", "🇺🇿", "O'zbekcha"], ["uzc", "🇺🇿", "Ўзбекча"]];
  const FMX_BITTE = {
    de: "Bitte!",
    tr: { ru: "Пожалуйста!", uz: "Iltimos! Marhamat!", uzc: "Илтимос! Марҳамат!" },
    hint: { ru: "Би́тте", uz: "Bítte", uzc: "Би́тте" },
    note: {
      ru: "Одно слово на три случая: когда просите, когда подаёте что-то и в ответ на «спасибо».",
      uz: "Bitta so'z uch holatda: biror narsa so'raganda, berganda va «rahmat»ga javoban.",
      uzc: "Битта сўз уч ҳолатда: бирор нарса сўраганда, берганда ва «раҳмат»га жавобан.",
    },
  };
  const FMX_MORGEN = { de: "Guten Morgen!", a: "93fe1340adb54afc", hint: { ru: "Гу́тен мо́рген", uz: "Gúten mórgen" }, tr: { ru: "Доброе утро!", uz: "Xayrli tong!" } };
  const FMX_KOCHEN = { de: "Was kochen wir heute?", a: "cdb18ca1c2d09c1d" };
  const FMX_PICS = [["baeckerei", 0], ["apotheke", 1], ["haltestelle", 2], ["taxi", 3]];
  const FMX_STEPS = [["🎬", "fmx_s_scene"], ["📘", "fmx_s_words"], ["✍️", "fmx_s_tasks"], ["🗣", "fmx_s_say"], ["✅", "fmx_s_test"], ["💌", "fmx_s_family"]];
  const FMX_TOPICS = [   // the course map (src/familie/data/plan.py): German, Russian, Uzbek
    ["Los geht's!", "Начало", "Boshlanish"], ["Wenn es schwer wird", "Если трудно", "Qiyin bo'lsa"], ["Meine Familie", "Моя семья", "Mening oilam"],
    ["Zahlen bis 20", "Числа до 20", "20 gacha sonlar"], ["Ankunft", "Прилёт", "Yetib kelish"], ["Einkaufen", "Покупки", "Xarid"],
    ["Café und Restaurant", "Кафе и ресторан", "Kafe va restoran"], ["Uhrzeit", "Время", "Vaqt"], ["Unterwegs", "В дороге", "Yo'lda"],
    ["Gesundheit", "Здоровье", "Sog'liq"], ["Zahlen bis 100", "Числа до 100", "100 gacha sonlar"], ["Kontakte", "Общение", "Muloqot"],
    ["Freizeit", "Свободное время", "Bo'sh vaqt"], ["Zuhause", "Дома", "Uyda"], ["Papiere", "Документы", "Hujjatlar"],
  ];
  const FMX_WAVE = [35, 60, 85, 50, 95, 70, 40, 75, 100, 55, 45, 80, 65, 35, 70, 90, 50, 30, 60, 40];
  const fmxOwn = () => (state.lang === "uz" ? "uz" : "ru");   // the hint and meaning shown on the sound slide
  const fmxPlayer = typeof Audio === "function" ? new Audio() : null;
  let fmxNow = null;   // the button that is playing
  /** A real sound of the course: ▶ normal, 🐢 slow; the button shows it is playing until it ends. */
  function fmxPlay(node, key, slow) {
    if (!fmxPlayer) return;
    const done = () => { if (fmxNow) fmxNow.classList.remove("playing"); fmxNow = null; };
    done();
    try { fmxPlayer.pause(); } catch (e) { /* nothing playing */ }
    fmxNow = node;
    node.classList.add("playing");
    fmxPlayer.onended = fmxPlayer.onerror = done;
    fmxPlayer.src = `familie/audio/${key}${slow ? "s" : ""}.mp3`;
    const started = fmxPlayer.play();
    if (started && started.catch) started.catch(done);
  }
  /** The language card shows one of the course's three languages. */
  function fmxLang(card, code) {
    card.querySelectorAll(".fmx-lang").forEach((node) => node.classList.toggle("on", node.dataset.code === code));
    const set = (sel, text) => { const node = card.querySelector(sel); if (node) node.textContent = text; };
    set(".fmx-hint", FMX_BITTE.hint[code]);
    set(".fmx-mean", FMX_BITTE.tr[code]);
    set(".fmx-note", FMX_BITTE.note[code]);
    const body = card.querySelector(".fmx-word-body");
    if (body) { body.classList.remove("in"); void body.offsetWidth; body.classList.add("in"); }
  }
  const fmxVoice = (phrase, k) => `<div class="fmx-msg in" style="--i:${k}">
      <button class="fmx-voice" type="button" data-act="fmxVoice" data-k="${k}" aria-label="▶ ${esc(phrase.de)}">
        <span class="fmx-play"><svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M8 5.5v13l11-6.5z" fill="currentColor"/></svg></span>
        <span class="fmx-wave" aria-hidden="true">${FMX_WAVE.map((h, i) => `<i style="--h:${h}%;--i:${i}"></i>`).join("")}</span>
        <small>0:0${k ? 2 : 1}</small>
      </button>
      <p>${esc(phrase.de)}</p></div>`;
  TOUR_SLIDES.familie = (item) => {
    const color = item.from;
    const head = (kicker, h, body) => `<p class="sx-kicker tour-in" style="color:${color}">${esc(kicker)}</p>
        <h2 class="tour-in" style="--d:1">${esc(keepDash(h))}</h2>${body ? `<p class="sx-body tour-in" style="--d:2">${esc(keepDash(body))}</p>` : ""}`;
    const own = fmxOwn();
    const start = state.lang === "uz" ? "uz" : "ru";
    const topicCol = state.lang === "ru" ? 1 : state.lang === "uz" ? 2 : 0;
    return [
      // what it is for: life in Germany, with the course's own pictures
      `${head(t("fmx_k_who"), t("fmx_h_who"), t("fmx_b_who"))}
        <div class="fmx-pics tour-in" style="--d:3">${FMX_PICS.map(([name, i]) => `<img src="familie/img/${name}.svg" alt="" style="--i:${i}" loading="lazy">`).join("")}</div>`,
      // in their language: Russian, Uzbek in Latin or Cyrillic letters (tap to switch)
      `${head(t("fmx_k_lang"), t("fmx_h_lang"), t("fmx_b_lang"))}
        <div class="fmx-card fmx-langcard tour-in" style="--d:3">
          <div class="fmx-langs">${FMX_LANGS.map(([code, flag, name]) => `<button class="fmx-lang${code === start ? " on" : ""}" type="button" data-act="fmxLang" data-code="${code}"><span>${flag}</span>${esc(name)}</button>`).join("")}</div>
          <div class="fmx-word-body">
            <b class="fmx-de">${esc(FMX_BITTE.de)}</b>
            <span class="fmx-hint">${esc(FMX_BITTE.hint[start])}</span>
            <span class="fmx-mean">${esc(FMX_BITTE.tr[start])}</span>
            <p class="fmx-note">${esc(FMX_BITTE.note[start])}</p>
          </div>
        </div>`,
      // the sound: ▶ and the slow 🐢, real
      `${head(t("fmx_k_sound"), t("fmx_h_sound"), t("fmx_b_sound"))}
        <div class="fmx-card fmx-sound tour-in" style="--d:3">
          <button class="fmx-say" type="button" data-act="fmxPlay" data-slow="0"><b class="fmx-de">${esc(FMX_MORGEN.de)}</b></button>
          <span class="fmx-hint">${esc(FMX_MORGEN.hint[own])}</span>
          <span class="fmx-mean">${esc(FMX_MORGEN.tr[own])}</span>
          <div class="fmx-btns">
            <button class="fmx-btn" type="button" data-act="fmxPlay" data-slow="0" aria-label="▶"><svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path d="M8 5.5v13l11-6.5z" fill="currentColor"/></svg></button>
            <button class="fmx-btn slow" type="button" data-act="fmxPlay" data-slow="1" aria-label="🐢"><span>🐢</span></button>
          </div>
        </div>`,
      // a lesson: 7 minutes, six parts
      `${head(t("fmx_k_lesson"), t("fmx_h_lesson"), t("fmx_b_lesson"))}
        <div class="fmx-steps tour-in" style="--d:3">${FMX_STEPS.map(([icon, key], i) => `<span style="--i:${i}"><em>${icon}</em><b>${esc(t(key))}</b><i>✓</i></span>`).join("")}</div>`,
      // the family: a voice message in German, then another, then the answer
      `${head(t("fmx_s_family"), t("fmx_h_family"), t("fmx_b_family"))}
        <div class="fmx-chat tour-in" style="--d:3">
          <div class="fmx-chat-top"><span class="fmx-ava">${esc(t("fmx_mom").charAt(0))}</span><b>${esc(t("fmx_mom"))}</b></div>
          ${fmxVoice(FMX_MORGEN, 0)}${fmxVoice(FMX_KOCHEN, 1)}
          <div class="fmx-reply">${esc(t("fmx_reply"))}</div>
        </div>`,
      // the course: 15 topics, the papers at the end
      `${head(t("fmx_k_course"), t("fmx_h_course"), t("fmx_b_course"))}
        <div class="fmx-topics tour-in" style="--d:3">${FMX_TOPICS.map((topic, i) => `<span style="--i:${i}"><em>${i + 1}</em>${esc(topic[topicCol])}</span>`).join("")}</div>`,
    ];
  };
  tourPlay.familie = (slide, i) => {
    if (i === 2 && !slide.dataset.played) {   // the card shows the three languages, then stays on the student's own
      slide.dataset.played = "1";
      const card = slide.querySelector(".fmx-langcard"), start = state.lang === "uz" ? "uz" : "ru";
      const order = FMX_LANGS.map(([code]) => code);
      const turn = order.slice(order.indexOf(start) + 1).concat(order.slice(0, order.indexOf(start) + 1));
      turn.forEach((code, k) => setTimeout(() => { if (card.isConnected && !card.dataset.touched) fmxLang(card, code); }, 1900 + k * 1700));
    }
    if (i === 3 && !slide.dataset.played) {   // ▶ asks to be tapped
      slide.dataset.played = "1";
      setTimeout(() => { const node = slide.querySelector(".fmx-btn"); if (node && node.isConnected) node.classList.add("hint"); }, 1400);
    }
  };
  tourActs.familie = {
    fmxLang: (d, node) => {
      haptic("tap");
      const card = node.closest(".fmx-langcard");
      card.dataset.touched = "1";
      fmxLang(card, d.code);
    },
    fmxPlay: (d, node) => {
      haptic("tap");
      const card = node.closest(".fmx-sound");
      card.querySelectorAll(".fmx-btn").forEach((one) => one.classList.remove("hint"));
      const button = d.slow === "1" ? card.querySelector(".fmx-btn.slow") : card.querySelector(".fmx-btn:not(.slow)");
      fmxPlay(button, FMX_MORGEN.a, d.slow === "1");
    },
    fmxVoice: (d, node) => { haptic("tap"); fmxPlay(node, [FMX_MORGEN, FMX_KOCHEN][Number(d.k)].a, false); },
  };

  // The Booster: why words have to come by themselves, the topics, six at a time, the search, the
  // stars, the place it keeps. Real words of «Wohnen und Wohnungsmarkt» (exam_vocab_data), in the
  // mixed order the Booster gives them (exam_vocab.new_order: every six hold every kind).
  const BVX_SETS = [
    [["n", "die Kaution, -en", "Beim Einzug muss man meist bis zu drei Monatsmieten Kaution zahlen."],
      ["v", "ein|ziehen – zog ein, ist eingezogen", "Nächsten Monat ziehen wir in die neue Wohnung ein."],
      ["a", "hellhörig", "Die Wände sind so hellhörig, dass man jedes Gespräch der Nachbarn hört."],
      ["r", "auf Wohnungssuche sein", "Seit drei Monaten bin ich auf Wohnungssuche."],
      ["n", "die Nebenkosten (Pl.)", "Die Nebenkosten für Heizung und Wasser sind stark gestiegen."],
      ["v", "vermieten an + A", "Er vermietet ein Zimmer an Studenten."]],
    [["n", "die Miete, -n", "Die Miete frisst fast die Hälfte meines Gehalts."],
      ["a", "bezahlbar", "Bezahlbarer Wohnraum ist in Großstädten knapp."],
      ["r", "die eigenen vier Wände", "Endlich habe ich meine eigenen vier Wände."],
      ["v", "renovieren", "Bevor wir einziehen, müssen wir die Wohnung renovieren."],
      ["n", "der Vermieter, -", "Der Vermieter hat die Miete schon wieder erhöht."],
      ["a", "möbliert", "Für das Semester suche ich ein möbliertes Zimmer."]],
  ];
  const BVX_TOPIC = "Wohnen und Wohnungsmarkt";
  const BVX_TOPICS = ["Arbeitswelt und Arbeitsbedingungen", "Ernährung", "Soziale Netzwerke", "Wohnen und Wohnungsmarkt", "Künstliche Intelligenz",
    "Reisen und Tourismus", "Work-Life-Balance", "Gesundheit und Medizin", "Umwelt- und Klimaschutz"];
  const BVX_FIND = [["Miete", "Wohnen und Wohnungsmarkt"], ["Bewerbng", "Bewerbung und Vorstellungsgespräch"]];   // what the bot's search answers (exam_vocab.find_topics)
  const bvxWord = ([kind, head, example], i, star) => `<div class="word bvx-word k-${kind}" style="--i:${i}">
      ${star ? `<button type="button" class="star bvx-star" data-act="bvxStar" aria-label="☆">☆</button>` : ""}
      <span class="tag">${esc(KIND[kind])}</span><b>${esc(head)}</b><p>${esc(example)}</p></div>`;
  const bvxBar = (pos, total) => `<span class="bvx-meter"><i style="width:${(100 * pos / total).toFixed(1)}%"></i></span><em>${pos}/${total}</em>`;
  /** Someone with the Booster who hasn't opened a topic yet (its intro comes by itself the first time). */
  const vocabFresh = () => Boolean((state.me.student || state.me.booster) && state.me.vocab && state.me.vocab.topics.every((topic) => !topic.pos));

  TOUR_SLIDES.vocab = (item) => {
    const color = item.from;
    const head = (kicker, h, body) => `<p class="sx-kicker tour-in" style="color:${color}">${esc(kicker)}</p>
        <h2 class="tour-in" style="--d:1">${esc(keepDash(h))}</h2>${body ? `<p class="sx-body tour-in" style="--d:2">${esc(keepDash(body))}</p>` : ""}`;
    const n = 50, words = "2\u202f500";   // the Booster's own topics, 50 entries each (topics students asked for come on top)
    const set = (state.me.vocab && state.me.vocab.set) || 6;
    return [
      // a word you know but can't find while speaking: «ähm…», then it comes
      `${head(t("bvx_k_use"), t("bvx_h_use"), t("bvx_b_use"))}
        <div class="bvx-say tour-in" style="--d:3">
          <p class="bvx-line">Die <span class="bvx-gap"><i class="bvx-um">ähm…</i><b class="bvx-got">Miete</b></span> frisst fast die Hälfte meines Gehalts.</p>
          <small class="bvx-cap">die Miete, -n · Nomen</small>
        </div>`,
      // the topics: their names pop in
      `${head(t("bvx_k_topics", { n }), t("bvx_h_topics"), t("bvx_b_topics", { w: words }))}
        <div class="bvx-topics tour-in" style="--d:3">${BVX_TOPICS.map((name, i) => `<span style="--i:${i}">${esc(name)}</span>`).join("")}<span class="more" style="--i:${BVX_TOPICS.length}">+${n - BVX_TOPICS.length}</span></div>`,
      // six at a time, every kind mixed; the button brings the next six
      `${head(t("bvx_k_six"), t("bvx_h_six"), t("bvx_b_six"))}
        <div class="bvx-set tour-in" style="--d:3" data-at="0">
          <div class="bvx-set-top"><b>${esc(BVX_TOPIC)}</b><span class="bvx-prog">${bvxBar(set, 50)}</span></div>
          <div class="bvx-words">${BVX_SETS[0].map((word, i) => bvxWord(word, i)).join("")}</div>
          <button class="bvx-more" type="button" data-act="bvxMore">${esc(t("vocab_more", { n: set }))}</button>
        </div>`,
      // the search: a German word, even with a typo, finds the topic
      `${head(t("bvx_k_find"), t("bvx_h_find"), t("bvx_b_find"))}
        <div class="bvx-find tour-in" style="--d:3">
          <div class="bvx-field"><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><circle cx="11" cy="11" r="6.5" fill="none" stroke="currentColor" stroke-width="2.2"/><path d="M16 16l4.5 4.5" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>
            <span class="bvx-typed"></span><i class="bvx-caret"></i></div>
          <div class="bvx-hit"><span class="bvx-hit-mark">🧠</span><b></b><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></div>
        </div>`,
      // the stars: ☆ → ★, and «Starred» gets one more
      `${head(t("stars"), t("bvx_h_star"), t("bvx_b_star"))}
        <div class="bvx-stars tour-in" style="--d:3">
          ${bvxWord(BVX_SETS[1][2], 0, true)}
          <div class="bvx-fav"><span>⭐</span><b>${esc(t("stars"))}</b><em class="bvx-count">3</em></div>
        </div>`,
      // the place it keeps, and the promise
      `${head(t("bvx_k_day"), t("bvx_h_day"), t("bvx_b_day"))}
        <div class="bvx-go tour-in" style="--d:3">
          <span class="bvx-go-mark">▶</span>
          <span class="bvx-go-text"><b>${esc(BVX_TOPIC)}</b><small>${esc(t("vocab_continue"))}</small></span>
          <span class="bvx-go-count">18/50</span>
        </div>
        <p class="bvx-tag sx-grad tour-in" style="--d:4">${esc(t("vb_tag"))}</p>`,
    ];
  };

  function bvxStar(node, on) {
    if (node.classList.contains("on") === on) return;
    node.classList.toggle("on", on);
    node.textContent = on ? "★" : "☆";
    node.classList.remove("pop"); void node.offsetWidth; node.classList.add("pop");
    const count = node.closest(".bvx-stars").querySelector(".bvx-count");
    count.textContent = on ? "4" : "3";
    count.classList.remove("bump"); void count.offsetWidth; count.classList.add("bump");
  }

  /** The search field types a word letter by letter, then the topic comes; the next word after a pause. */
  function bvxType(box) {
    const typed = box.querySelector(".bvx-typed"), hit = box.querySelector(".bvx-hit");
    const run = (k) => {
      if (!box.isConnected) return;
      const [word, topic] = BVX_FIND[k % BVX_FIND.length];
      typed.textContent = "";
      hit.classList.remove("on");
      [...word].forEach((letter, j) => setTimeout(() => { if (box.isConnected) typed.textContent += letter; }, 260 + j * 150));
      const done = 260 + word.length * 150;
      setTimeout(() => { if (!box.isConnected) return; hit.querySelector("b").textContent = topic; hit.classList.add("on"); }, done + 450);
      if (k + 1 < BVX_FIND.length * 2) setTimeout(() => run(k + 1), done + 3200);
    };
    run(0);
  }

  tourPlay.vocab = (slide, i) => {
    if (slide.dataset.played) return;
    if (i === 1) {   // the word comes after a moment of «ähm…»
      slide.dataset.played = "1";
      setTimeout(() => { const say = slide.querySelector(".bvx-say"); if (say) say.classList.add("got"); }, 1700);
    }
    if (i === 3) {   // «next six» asks to be tapped
      slide.dataset.played = "1";
      setTimeout(() => { const more = slide.querySelector(".bvx-more"); if (more && more.isConnected) more.classList.add("nudge"); }, 2600);
    }
    if (i === 4) { slide.dataset.played = "1"; bvxType(slide.querySelector(".bvx-find")); }
    if (i === 5) {   // the star fills by itself once
      slide.dataset.played = "1";
      setTimeout(() => { const star = slide.querySelector(".bvx-star"); if (star && star.isConnected && !star.dataset.touched) bvxStar(star, true); }, 1600);
    }
  };
  tourActs.vocab = {
    bvxMore: (d, node) => {
      haptic("tap");
      node.classList.remove("nudge");
      const box = node.closest(".bvx-set"), list = box.querySelector(".bvx-words");
      const at = (Number(box.dataset.at) + 1) % BVX_SETS.length;
      const set = (state.me.vocab && state.me.vocab.set) || 6;
      box.dataset.at = String(at);
      list.classList.remove("in"); void list.offsetWidth;
      list.innerHTML = BVX_SETS[at].map((word, i) => bvxWord(word, i)).join("");
      list.classList.add("in");
      box.querySelector(".bvx-prog").innerHTML = bvxBar(set * (at + 1), 50);
    },
    bvxStar: (d, node) => { haptic("tap"); node.dataset.touched = "1"; bvxStar(node, !node.classList.contains("on")); },
  };

  VIEWS.tourOne = ({ id, over }, entry) => {
    const item = TOUR.find((one) => one.id === id) || TOUR[0];
    title(item.name());
    if (TOUR_SLIDES[item.id]) tourOneSeen(item.id);
    view.className = "deck-view";
    document.body.classList.add("deck-open");
    const own = TOUR_SLIDES[item.id] ? TOUR_SLIDES[item.id](item) : [];
    const first = `<div class="tour-one">${tourIcon(item, "big tour-in")}
        <p class="sx-kicker tour-in" style="--d:1;color:${item.from}">${esc(item.name())}</p>
        <h2 class="tour-in" style="--d:2">${esc(keepDash(t(`tour_${item.id}_line`)))}</h2></div>`;
    const slides = [first, ...own];
    const open = over ? () => back() : tourOpen(item.id);   // over the function itself (its first time, its own link): back is the way in
    const way = open
      ? `<button class="sx-next" type="button" data-act="open">${esc(t("tour_open", { name: item.name() }))}</button>`
      : `<p class="tour-note">${esc(t(item.id === "familie" ? "tour_soon" : "tour_later"))}</p>`;
    view.innerHTML = `<div class="sx tour" role="dialog" aria-label="${esc(item.name())}">
        <div class="sx-top"><span class="sx-brand">DEUS Lernen</span>${tourClose()}</div>
        <div class="sx-track" id="tourTrack">${slides.map((inner, i) => `<section class="sx-slide${i ? "" : " on"}"><div class="sx-inner">${inner}</div></section>`).join("")}</div>
        <div class="sx-bottom">${slides.length > 1 ? `<div class="sx-dots" id="tourDots">${slides.map((_, i) => `<i class="${i ? "" : "on"}"></i>`).join("")}</div>` : ""}
          <button class="sx-next" id="tourNext" type="button" data-act="next" ${slides.length > 1 ? "" : "hidden"}>${esc(t("sx_next"))}</button>
          <div class="tour-way" id="tourWay" ${slides.length > 1 ? "hidden" : ""}>${way}</div></div>
      </div>`;
    const track = $("tourTrack");
    const all = track.querySelectorAll(".sx-slide");
    let at = 0;
    const mark = (i) => {
      at = i;
      all[i].classList.add("on");
      all[i].querySelectorAll(".tour-in").forEach((node) => node.classList.add("on"));
      if (tourPlay[item.id]) tourPlay[item.id](all[i], i);
      const dots = $("tourDots");
      if (dots) dots.querySelectorAll("i").forEach((dot, k) => dot.classList.toggle("on", k === i));
      $("tourNext").hidden = i === slides.length - 1;
      $("tourWay").hidden = i !== slides.length - 1;
    };
    track.addEventListener("scroll", () => {
      const i = Math.round(track.scrollLeft / Math.max(1, track.clientWidth));
      if (i !== at && i >= 0 && i < slides.length) mark(i);
    }, { passive: true });
    requestAnimationFrame(() => { if (track.isConnected) mark(0); });   // (closed again already: nothing to mark)
    leaving = () => document.body.classList.remove("deck-open");
    handlers = {
      next: () => { haptic("tap"); track.scrollTo({ left: Math.min(slides.length - 1, at + 1) * track.clientWidth, behavior: "smooth" }); },
      open: () => { haptic("tap"); if (open) open(); },
      close: () => { haptic("tap"); back(); },
      ...(tourActs[item.id] || {}),
    };
  };

  // ---- The intro: eight slides like a product page - what Sophie hears, how she grades and
  // remembers, the levels and the certificate, how a talk goes - and on the last one the offer. It
  // comes once by itself (spr_offer marks it seen; for a DEUS student that is the moment of their
  // free days, sprechen_trial.offer) and from the topics again on a tap.
  const SX_WAVE = [30, 55, 80, 45, 95, 60, 35, 70, 100, 50, 40, 85, 65, 30, 75, 90, 45, 60, 100, 55, 35, 80, 50, 70, 40, 90, 60, 30];
  const SX_EXAMPLE = [["Inhalt", 90], ["Grammatik", 78], ["Wortschatz", 85], ["Kohärenz", 88], ["Aussprache", 81]];
  const SX_RISE = [52, 58, 66, 73, 81];

  function sxSlides(info) {
    const prep = info.prep || 15, one = info.pass1 || 85, good = info.good1 || 80, two = info.pass || 80;
    const slide = (i, inner) => `<section class="sx-slide${i === 0 ? " on" : ""}" aria-roledescription="slide"><div class="sx-inner">${inner}</div></section>`;
    const head = (kicker, h, body, grad) => `<p class="sx-kicker sx-in">${esc(kicker)}</p><h2 class="sx-in${grad ? " sx-grad" : ""}" style="--d:1">${esc(h)}</h2>${body ? `<p class="sx-body sx-in" style="--d:2">${esc(body)}</p>` : ""}`;
    const rise = (() => {
      const x = (i) => 20 + i * 65, y = (v) => 100 - (v - 40) * 1.4;
      return `<svg class="sx-rise sx-in" style="--d:4" viewBox="0 0 300 110" aria-hidden="true">
          <path class="ln" pathLength="1" d="${SX_RISE.map((v, i) => `${i ? "L" : "M"}${x(i)} ${y(v).toFixed(1)}`).join(" ")}"/>
          ${SX_RISE.map((v, i) => `<circle class="${sprZone(v)}" cx="${x(i)}" cy="${y(v).toFixed(1)}" r="${i === 4 ? 6 : 4.5}"/>`).join("")}
          <text x="${x(4) - 10}" y="${(y(81) - 12).toFixed(1)}" text-anchor="end">81 %</text></svg>`;
    })();
    return [
      slide(0, `${head("DEUS Sprechen", t("sx_h1"), t("sx_b1"), true)}
        <div class="sx-wave sx-in" style="--d:3" aria-hidden="true">${SX_WAVE.map((h, i) => `<i style="--i:${i};--h:${h}%"></i>`).join("")}</div>
        <span class="sx-rec sx-in" style="--d:4"><i></i>REC · 2:41</span>`),
      slide(1, `${head("Sophie KI", t("sx_h2"), t("sx_b2"))}
        <div class="sx-sophie sx-in" style="--d:3"><span class="sx-avatar">S</span><div><b>Sophie KI</b><small>${esc(t("sx_sophie_role"))}</small></div></div>
        <div class="sx-bubble sx-in" style="--d:4">Gesamt: 84 % – klar aufgebaut und gut verständlich. 🎯 Achte noch auf das Verb im Nebensatz.<small>${esc(t("sx_example"))}</small></div>`),
      slide(2, `${head(t("sx_k3"), t("sx_h3"), t("sx_b3"))}
        <div class="sx-chips">${[["🗣", "sx_c_pron"], ["⏱", "sx_c_speed"], ["🌊", "sx_c_flow"], ["🧩", "sx_c_gram"], ["📚", "sx_c_vocab"], ["💡", "sx_c_content"]]
          .map(([icon, key], i) => `<span class="sx-in" style="--d:${3 + i * 0.6}"><em>${icon}</em>${esc(t(key))}</span>`).join("")}</div>`),
      slide(3, `${head(t("sx_k4"), t("sx_h4"), t("sx_b4"))}
        <div class="sx-score sx-in" style="--d:3"><svg viewBox="0 0 120 120" aria-hidden="true"><circle class="track" cx="60" cy="60" r="52"/><circle class="fill" cx="60" cy="60" r="52" pathLength="100"/></svg>
          <div><b>84 %</b><small>${esc(t("sx_ready"))}</small></div></div>
        <div class="sx-bars sx-in" style="--d:4">${SX_EXAMPLE.map(([name, v], i) => `<div style="--i:${i}"><span>${name}</span><i><b class="${sprZone(v)}" style="--v:${v}%"></b></i><em>${SPR_ZONE_ICON[sprZone(v)]} ${v}</em></div>`).join("")}</div>
        <p class="sx-example">${esc(t("sx_example"))}</p>`),
      slide(4, `${head(t("sx_k5"), t("sx_h5"), t("sx_b5"))}
        <div class="sx-memo sx-in" style="--d:3"><small>🎯 ${esc(t("spr_focus_title"))}</small><b>Im Nebensatz steht das Verb am Ende.</b><small>${esc(t("sx_memo_seen"))}</small></div>
        ${rise}<p class="sx-example">${esc(t("sx_example"))}</p>`),
      slide(5, `${head(t("sx_k6"), t("sx_h6"), t("sx_b6", { a: one, g: good, b: two }))}
        <div class="sx-path">
          <div class="sx-step sx-in" style="--d:3"><em>1</em><div><b>${esc(t("sl_name_1"))}</b><small>${esc(t("sl_desc_1"))} · ${one}&nbsp;% → ${esc(t("sl_name_2"))}</small></div></div>
          <div class="sx-step sx-in" style="--d:4"><em>2</em><div><b>${esc(t("sl_name_2"))}</b><small>${esc(t("sl_desc_2"))} · ${esc(t("sx_step_avg", { b: two }))}</small></div></div>
          <div class="sx-cert sx-in" style="--d:5"><span>86%</span><div><b>Sprechen-Zertifikat</b><small>DEUS Digital School</small></div></div>
        </div>`),
      slide(6, `${head(t("sx_k7"), t("sx_h7", { n: prep }), "")}
        <ol class="sx-steps">${[["⏳", t("sx_st1", { n: prep })], ["🎙", t("sx_st2")], ["💬", t("sx_st3")], ["⚡", t("sx_st4")]]
          .map(([icon, text], i) => `<li class="sx-in" style="--d:${2 + i}"><em>${icon}</em><span>${esc(text)}</span></li>`).join("")}</ol>`),
      slide(7, `${head("Speaking Boost", t("sx_h8"), t("sx_b8"), true)}
        <div class="sx-stats sx-in" style="--d:3"><div><b>4</b><span>${esc(t("sx_weeks"))}</span></div><div><b>16</b><span>${esc(t("sx_talks"))}</span></div><div><b>1</b><span>${esc(t("sx_cert_word"))}</span></div></div>
        <div id="sxOffer" class="sx-offer sx-in" style="--d:4"><div class="loading"><i></i><i></i><i></i></div></div>`),
    ].join("");
  }

  /** Which way in the offer shows: free days running ("on"), open ("open"), free days to start ("try") or buying. */
  function sprOfferMode(info, preview) {
    if (preview) return preview === "new" ? "try" : "buy";
    if (info.access && info.trial && info.trial.active) return "on";
    if (info.access) return "open";
    return info.eligible ? "try" : "buy";
  }

  /** The offer: the way in - the free days, everyone's (to start, or running: what they hold, that
   * nothing is paid now and a reminder comes at the end) or the 4 weeks with their price, small and
   * plain (the launch offer crossed against the regular one). The teacher can look at it as someone
   * new (the free days to start) or as someone whose free days are over (`preview`). On the course page (`page`) it is Apple's way: «learn more»
   * (the presentation) bright, the buying plain next to it; at the presentation's end the buying is bright. */
  function sxOffer(info, preview, page) {
    const p = info.premium || premium();
    const regular = p.regular != null ? p.regular : p.eur;
    const days = info.trial_days || 7, talks = info.trial_talks || 4;
    // The regular price for everyone, DEUS students too: their discount is the reward of «I study at DEUS» on the course page.
    let price = p.offer ? { now: p.eur, was: p.offer.was } : { now: regular };
    if (preview) price = { now: regular };
    const mode = sprOfferMode(info, preview);
    const until = info.trial && info.trial.until;
    const act = (name) => (preview ? "pvtap" : name);
    const ways = {
      on: `<p class="sx-state">${esc(t("sx_on", { n: days, date: sxDate(until) }))}</p>
        <p class="sx-fine">${esc(t("sx_on_plan", { t: talks, date: sxDate(until) }))}</p>
        <button class="sx-cta" type="button" data-act="close">${esc(t("sx_go"))}</button>
        <p class="sx-fine">${esc(t("sx_try_note"))}</p>`,
      open: `<button class="sx-cta" type="button" data-act="close">${esc(t("sx_go"))}</button>`,
      try: `<p class="sx-state"><b>${esc(t("sx_try_head", { n: days }))}</b></p>
        <p class="sx-fine">${esc(t("sx_try_plan", { t: talks, n: days }))}</p>
        <button class="sx-cta" type="button" data-act="${act("try")}">${esc(t("sx_try", { n: days }))}</button>
        <p class="sx-fine">${esc(t("sx_try_note"))}</p>`,
      buy: `<p class="sx-price">${price.was ? `<s>${price.was} €</s> ` : ""}${esc(t("sx_price", { eur: price.now }))}</p>
        ${!preview && p.offer ? offerLine(p) : ""}
        ${page ? `<div class="sx-pair"><button class="sx-cta" type="button" data-act="intro">${esc(t("sx_more"))}</button>
          <button class="sx-cta sx-plain" type="button" data-act="${act("buy")}">${esc(t("sx_buy_short"))}</button></div>`
          : `<button class="sx-cta" type="button" data-act="${act("buy")}">${esc(t("sx_buy"))}</button>`}
        ${preview || (p.students && !p.offer) ? `<p class="sx-fine">🎓 ${esc(t("sx_student_teaser"))}</p>` : ""}
        <button class="sx-link" type="button" data-act="${act("close")}">${esc(t("sx_not_now"))}</button>`,
    };
    return `${ways[mode]}
      ${info.teacher ? `<div class="sx-preview"><span>${esc(t("sx_pv"))}</span>${[["", "sx_pv_me"], ["new", "sx_pv_new"], ["after", "sx_pv_after"]]
        .map(([value, key]) => `<button type="button" data-act="pv" data-v="${value}" class="${(preview || "") === value ? "on" : ""}">${esc(t(key))}</button>`).join("")}</div>` : ""}`;
  }

  /** What the offer's buttons do, on the intro's last slide and on the offer screen alike. */
  function sxOfferHandlers(entry, draw, close) {
    return {
      pv: (d) => { entry.preview = d.v || null; draw(); },
      pvtap: () => toast(t("sx_pv_note")),
      close: () => close(),
      buy: () => close("premiumPay"),
      // The free days start with the end of the intro (sxSeen); this shows that they have.
      try: async (d, node) => {
        node.disabled = true;
        const fresh = await sxSeen(entry);
        if (fresh) { haptic("success"); draw(); } else { node.disabled = false; toast(t("err_net")); }
      },
    };
  }

  /** The offer was shown (spr_offer): the intro counts as seen, the free days begin. Once. */
  function sxSeen(entry) {
    if (!entry.offered) {
      entry.offered = api("spr_offer").then((fresh) => {
        entry.info = state.sprIntro = fresh;
        state.me.sprechen = fresh.access;
        return fresh;
      }).catch(() => { entry.offered = null; return null; });
    }
    return entry.offered;
  }

  VIEWS.sprIntro = (params, entry) => {
    title("DEUS Sprechen");
    state.sprIntroShown = true;
    view.className = "deck-view";
    document.body.classList.add("deck-open");
    const slides = 8;
    view.innerHTML = `<div class="sx" role="dialog" aria-label="DEUS Sprechen">
        <div class="sx-top">${P.back.available ? "" : `<button class="sx-back" type="button" data-act="out" aria-label="${esc(t("done_back"))}">${$("back").innerHTML}</button>`}<span class="sx-brand">DEUS Sprechen</span></div>
        <div class="sx-track" id="sxTrack">${sxSlides(state.sprIntro || {})}</div>
        <div class="sx-bottom"><div class="sx-dots" id="sxDots">${Array.from({ length: slides }, (_, i) => `<i class="${i ? "" : "on"}"></i>`).join("")}</div>
          <button class="sx-next" id="sxNext" type="button" data-act="next">${esc(t("sx_next"))}</button></div>
      </div>`;
    const track = $("sxTrack");
    const all = track.querySelectorAll(".sx-slide");
    let at = 0, target = null, settle = 0;
    const mark = (i) => {
      at = i;
      all[i].classList.add("on");   // once seen, it stays drawn
      $("sxDots").querySelectorAll("i").forEach((dot, k) => dot.classList.toggle("on", k === i));
      $("sxNext").hidden = i === slides - 1;
    };
    track.addEventListener("scroll", () => {
      const i = Math.round(track.scrollLeft / Math.max(1, track.clientWidth));
      if (target != null) { if (i === target) target = null; return; }   // a tap on "Next" is on its way
      if (i !== at && i >= 0 && i < slides) mark(i);
    }, { passive: true });
    const goTo = (i) => {
      target = i;
      mark(i);
      clearTimeout(settle);
      settle = setTimeout(() => { target = null; }, 900);
      track.scrollTo({ left: i * track.clientWidth, behavior: "smooth" });
    };
    const draw = () => {
      const box = $("sxOffer");
      if (box && entry.info) box.innerHTML = sxOffer(entry.info, entry.preview);
    };
    const close = async (next) => {
      await sxSeen(entry);
      entry.closing = true;
      if (next) swap(next); else back();
    };
    // Leaving by Telegram's back button counts as seen too; the screen below then shows what is new.
    leaving = () => {
      document.body.classList.remove("deck-open");
      sxSeen(entry).then(() => { const now = current(); if (!entry.closing && now && now.view === "spr") show(); });
    };
    (state.sprIntro ? Promise.resolve(state.sprIntro) : api("spr_intro")).then((info) => {
      entry.info = entry.info || info;
      state.sprIntro = state.sprIntro || info;
      if (current() === entry) draw();
    }).catch(() => {
      entry.info = { premium: premium(), access: state.me.sprechen };
      if (current() === entry) draw();
    });
    handlers = {
      next: () => goTo(Math.min(slides - 1, at + 1)),
      out: () => { haptic("tap"); back(); },   // outside Telegram: this page covers the bar with #back, so it has its own
      ...sxOfferHandlers(entry, draw, close),
    };
  };

  // Without DEUS Sprechen (after the intro): the offer on a card of its own.
  function sprOfferScreen(entry, info) {
    entry.info = entry.info || info;
    const draw = () => {
      view.innerHTML = `<section class="sx-card">
          <p class="sx-kicker">Speaking Boost</p>
          <h2 class="sx-grad">${esc(t("sx_h8"))}</h2>
          <p class="sx-body">${esc(t("sx_b8"))}</p>
          <div class="sx-stats"><div><b>4</b><span>${esc(t("sx_weeks"))}</span></div><div><b>16</b><span>${esc(t("sx_talks"))}</span></div><div><b>1</b><span>${esc(t("sx_cert_word"))}</span></div></div>
          <div class="sx-offer">${sxOffer(entry.info, entry.preview, true)}</div>
        </section>
        ${entry.info.cert ? sprCertCard(null) : ""}
        ${sprOfferMode(entry.info, entry.preview) === "buy" ? "" : `<button class="link-btn" type="button" data-act="intro">${esc(t("sl_intro"))}</button>`}`;
      if (entry.info.cert) sprCertFill();
    };
    const close = async (next) => {
      await sxSeen(entry);
      if (next) go(next);
      else if (state.me.sprechen) show();
      else back();
    };
    draw();
    handlers = {
      ...sxOfferHandlers(entry, () => { if (state.me.sprechen && !entry.preview) show(); else draw(); }, close),
      intro: () => go("sprIntro"),
      cert: () => sprCertData().then((answer) => go("sprCert", { cert: answer.cert })).catch(() => toast(t("err_net"))),
    };
  }

  // The way in (sprNew): the intro the first time, then for whoever has DEUS Sprechen the progress
  // and the levels, for whoever hasn't the offer.
  function sprEnter(entry) {
    const intro = () => {
      if (state.sprIntroShown) return false;
      state.sprIntroShown = true;
      go("sprIntro");
      return true;
    };
    if (!state.me.sprechen) {
      loading(entry, () => api("spr_intro"), (info) => {
        state.sprIntro = info;
        if (info.access) { state.me.sprechen = true; show(); return; }
        if (!info.seen && intro()) return;
        sprOfferScreen(entry, info);
      });
      return;
    }
    loading(entry, () => api("spr_state"), (data) => {
      if (!data.intro_seen && !data.session && intro()) return;
      sprDraw(entry, data);
    });
  }

  VIEWS.spr = (params, entry) => {
    title("DEUS Sprechen");
    if (sprNew()) { sprEnter(entry); return; }
    if (!state.me.sprechen) { sprLocked(entry); return; }
    loading(entry, () => api("spr_state"), (data) => sprDraw(entry, data));
  };

  function sprDraw(entry, data) {
    clearInterval(entry.timer);
    const skew = data.now - Date.now() / 1000;
    const now = () => Date.now() / 1000 + skew;
    const redraw = (fresh) => { if (current() === entry) sprDraw(entry, fresh); };
    const call = async (action, body, node) => {
      if (node) node.disabled = true;
      try {
        redraw(await api(action, body));
        return true;
      } catch (error) {
        if (node) node.disabled = false;
        const why = error.data && error.data.error;   // the bot's own words: a 429 without them is a server with too much to do
        toast(why === "week" ? t("spr_week_full", { date: sxDate(error.data.ends) })
          : t(why === "no attempts left today" ? "spr_none_left" : error.status === 429 ? "err_server" : "err_net"));
        if (error.status === 409 || error.status === 429) api("spr_state").then(redraw).catch(() => {});
        return false;
      }
    };
    // The clock keeps running while the PrüfungsPhrasen or the Booster are open on top of this screen.
    const tick = (until, onEnd) => {
      entry.timer = setInterval(() => {
        if (!stack.includes(entry)) return clearInterval(entry.timer);
        const left = until - now();
        if (current() === entry) {
          const clock = $("sprClock");
          if (clock) clock.textContent = mmss(left);
          const meter = $("sprMeter");
          if (meter) meter.style.width = `${Math.max(0, Math.min(100, (100 * left) / data.prep))}%`;
        }
        if (left <= 0) { clearInterval(entry.timer); onEnd(); }
      }, 1000);
    };
    const session = data.session;

    // No talk going on: how it works (until the first talk), the student's level and forecast, this
    // week's topics, the last talks with Sophie's feedback. The new way: the progress, then the levels.
    if (!session) {
      if (sprNew()) { sprHome(entry, data, call); return; }
      const howTo = data.program.started ? "" : `<div class="intro-blocks">
          ${[["🗓", t("spr_how1", { w: data.program.weeks, n: data.program.target })], ["⏳", t("spr_how2", { n: data.prep / 60, m: data.record / 60 })], ["📊", t("spr_how3")], ["🔥", t("spr_promo_4")]]
            .map(([icon, text]) => `<div class="intro-block"><span class="intro-icon">${icon}</span><div><p>${esc(text)}</p></div></div>`).join("")}
        </div>`;
      const fresh = data.history[0] && data.now - data.history[0].at < 3600;   // the feedback that just came: open
      const firstDone = data.history.length === 1 && fresh;
      view.innerHTML = `
        ${howTo}
        ${sprHint(firstDone, "spr_hint_after")}
        ${sprReminder(data.reminder, false)}
        ${sprWeek(data, sprHint(!data.history.length, "spr_hint_topic"))}
        ${sprProgress(data)}
        ${data.left ? "" : `<p class="fine center-text">${esc(t("spr_none_left"))}</p>`}
        ${sprNew() && data.history[0] && data.now - data.history[0].at < 72 * 3600 ? `<button class="btn" data-act="talk">💬 ${esc(t("spr_chat_open"))}</button>` : ""}
        ${data.history.length ? `<h3 class="section">${esc(t("spr_history"))}</h3><div class="spr-history">${data.history.map((attempt, i) => sprAttempt(attempt, i === 0 && fresh)).join("")}</div>` : ""}`;
      handlers = {
        talk: () => go("sprChat"),
        topic: (d, node) => {
          if (!data.left) { toast(t("spr_none_left")); return; }
          call("spr_start", { topic: d.id }, node).then((ok) => { if (ok) haptic("success"); });
        },
      };
      return;
    }

    const topic = session.topic;
    const first = !data.history.length;   // the first talk: the bubbles explain each step
    const card = `<section class="spr-card">
        <p class="kicker">${esc(session.info.exam)} · ${esc(session.info.part)}</p>
        <h2>${esc(topic.title)}</h2>
        <ol class="spr-points">${topic.points.map((point) => `<li>${esc(point)}</li>`).join("")}</ol>
        <p class="fine">${esc(t("spr_minutes_talk", { n: session.info.minutes }))}</p>
      </section>`;
    const cancel = () => confirmThen(t("spr_cancel_q"), () => call("spr_cancel"));
    const toChat = () => openChat();

    // Preparing: the clock runs down to the talk; at zero the talk starts by itself.
    if (session.stage === "prep") {
      if (canRecord()) loadLame().catch(() => {});   // ready by the time the talk starts
      // "I'm starting" starts the recording at once (the same tap opens the microphone); without a
      // microphone in this app the talk goes to the chat as before.
      const ready = async (node) => {
        const app = canRecord();
        if (app) { entry.rec = makeRecorder(); entry.rec.prime(); entry.recGo = true; }
        if (await call("spr_ready", { app }, node)) { haptic("success"); if (!app) toChat(); }
        else if (entry.rec) { entry.rec.release(); entry.rec = null; }
      };
      if (session.prep_end - now() <= 0) {   // came back after the preparation time: the talk starts now
        view.innerHTML = `${card}<div class="spr-clock rec"><small>${esc(t("spr_prep_over"))}</small></div>
          <button class="btn" data-act="ready">🎙 ${esc(t("spr_begin"))}</button>`;
        handlers = { ready: (d, node) => ready(node) };
        call("spr_ready", { app: canRecord() });
        return;
      }
      view.innerHTML = `${card}
        ${sprReminder(data.reminder, true)}
        <div class="spr-clock"><small>⏳ ${esc(t("spr_prep"))}</small><b id="sprClock">${mmss(session.prep_end - now())}</b>
          <span class="meter"><i id="sprMeter" style="width:${Math.max(0, (100 * (session.prep_end - now())) / data.prep)}%"></i></span></div>
        ${sprHint(first, "spr_hint_prep")}
        ${sprNew() ? `${sprMine(session.phrases, true)}
        ${state.me.student || state.me.booster ? `<div class="actions two">
          <button class="btn ghost" data-act="booster">🧠 Booster</button>
          <button class="btn ghost" data-act="stars">⭐ ${esc(t("stars"))}</button>
        </div>` : ""}
        <button class="link-btn" type="button" data-act="rm">📝 ${esc(t("spr_all_phrases"))}</button>` : `<div class="actions two">
          <button class="btn ghost" data-act="rm">📝 ${esc(t("rm"))}</button>
          <button class="btn ghost" data-act="booster">🧠 Booster</button>
        </div>`}
        ${sprHint(first, "spr_hint_begin")}
        <button class="btn" data-act="ready">🎙 ${esc(t("spr_begin"))}</button>
        <p class="fine center-text">${esc(t(canRecord() ? (session.strict ? "spr_begin_strict" : "spr_begin_app") : "spr_begin_note", { n: data.record / 60, m: mmss(session.info.allowed) }))}</p>
        <button class="link-btn" type="button" data-act="cancel">${esc(t("spr_cancel"))}</button>`;
      handlers = {
        mine: () => go("sprPhrases", { level: session.level }),
        rm: () => go("rmList", { level: session.level, exam: "goethe", skill: "sprechen", only: SPR_PHRASES[session.level] }),
        booster: () => go("vocab"),
        stars: () => go("stars"),
        ready: (d, node) => ready(node),
        cancel,
      };
      tick(session.prep_end, () => {
        haptic("warning");
        toast(t("spr_prep_over"));
        call("spr_ready", { app: canRecord() });
      });
      return;
    }

    // The talk is in: Sophie is listening. The feedback comes in the chat and, once it is there,
    // this screen shows it too (the talk is over then, so the state has no session any more).
    if (session.sent) {
      view.innerHTML = `${card}
        <div class="panel center-text"><div class="done-emoji">🎧</div><p>${esc(t("spr_sent"))}</p></div>
        ${sprHint(first, "spr_hint_sent", "up")}
        <button class="btn" data-act="chat">${esc(t("spr_open_chat"))}</button>`;
      handlers = { chat: toChat };
      entry.timer = setInterval(() => {
        if (!stack.includes(entry)) return clearInterval(entry.timer);
        if (current() === entry) api("spr_state").then((fresh) => {
          if (fresh.session && fresh.session.sent) return;
          if (sprNew() && fresh.history[0] && current() === entry) { entry.progressSeen = false; sprDraw(entry, fresh); go("sprChat"); return; }
          redraw(fresh);
        }).catch(() => {});
      }, 8000);
      return;
    }

    // Recording in the app: the clock in front of the student.
    if (session.via === "app" && session.deadline - now() > 0) {
      sprRecorder(entry, data, session, card, now, redraw, call, cancel);
      return;
    }

    // Recording: Sophie waits for the voice message in the chat until the deadline.
    if (session.deadline - now() <= 0) {
      view.innerHTML = `<div class="panel center-text"><div class="done-emoji">⌛</div><p>${esc(t("spr_time_up_app"))}</p></div>
        <button class="btn" data-act="again">${esc(t("spr_back"))}</button>`;
      handlers = { again: (d, node) => call("spr_cancel", {}, node) };
      return;
    }
    view.innerHTML = `${card}
      <div class="spr-clock rec"><small>🎙 ${esc(t("spr_rec_title"))}</small><b id="sprClock">${mmss(session.deadline - now())}</b></div>
      <p class="lead center-text">${esc(t("spr_rec_text"))}</p>
      ${sprHint(first, "spr_hint_record")}
      <button class="btn" data-act="chat">${esc(t("spr_open_chat"))}</button>
      <button class="link-btn" type="button" data-act="cancel">${esc(t("spr_cancel"))}</button>`;
    handlers = { chat: toChat, cancel };
    tick(session.deadline, () => api("spr_state").then(redraw).catch(() => redraw({ ...data, now: now() })));
  }

  // The student's own phrases for the talk (sprechen_phrases.py): the same list every time, until
  // they change it. `edit` adds the way to the picker.
  function sprMine(phrases, edit) {
    const list = phrases || [];
    if (!list.length) {
      return edit ? `<section class="spr-mine empty-mine"><p>${esc(t("spr_mine_none"))}</p>
          <button class="btn ghost" data-act="mine">📝 ${esc(t("spr_mine_pick"))}</button></section>` : "";
    }
    return `<details class="spr-mine" open><summary><b>📝 ${esc(t("spr_mine_title"))}</b><span class="count">${list.length}</span></summary>
        <ul>${list.map((phrase) => `<li>${esc(phrase)}</li>`).join("")}</ul>
        ${edit ? `<button class="link-btn" type="button" data-act="mine">✏️ ${esc(t("spr_mine_edit"))}</button>` : ""}
      </details>`;
  }

  // The talk recorded in the app. The clock counts up in big digits, the allowed time under it; past
  // it the clock turns pale red - a reminder, nothing more - and from the STRICT_FROM-th talk on the
  // recording stops right there and goes to Sophie, as in the exam. The recorder lives on the screen's
  // entry, so a redraw (or the phrases opened on top) doesn't lose the take; leaving the screen ends it.
  function sprRecorder(entry, data, session, card, now, redraw, call, cancel) {
    const allowed = session.info.allowed;
    const stopAt = session.strict ? allowed : allowed + session.overtime;
    let rec = entry.rec;
    const draw = () => {
      rec = entry.rec;
      const on = Boolean(rec && rec.on);
      const sending = Boolean(entry.recSending);
      const take = entry.recTake;
      const elapsed = on ? (Date.now() - rec.began) / 1000 : 0;
      const status = entry.recError ? t(entry.recDenied ? "nat_mic_no" : "spr_rec_nomic") : sending ? t("spr_rec_sending") : take ? t("spr_rec_send_fail")
        : on ? t(session.strict ? "spr_rec_on_strict" : "spr_rec_on", { m: mmss(allowed) })
        : t(session.strict ? "spr_rec_strict" : "spr_rec_free", { n: session.info.minutes, m: mmss(allowed) });
      view.innerHTML = `
        <div class="spr-rec ${elapsed > allowed ? "over" : ""} ${on ? "on" : ""} ${entry.recError ? "err" : ""}" id="sprRec">
          <small>${on ? "🔴" : "🎙"} ${esc(session.topic.title)}</small>
          <b id="sprClock">${mmss(elapsed)}</b>
          <span class="spr-rec-of">/ ${mmss(allowed)}</span>
          ${on ? `<span class="spr-level"><i id="sprLevel"></i></span>` : ""}
          <p id="sprRecNote">${esc(status)}</p>
        </div>
        ${entry.recError && entry.recDenied ? `<button class="btn" data-act="phone">${esc(t("nat_mic_open"))}</button>
            <button class="btn ghost" data-act="go">● ${esc(t("spr_rec_start"))}</button>
            <button class="link-btn" type="button" data-act="chat">${esc(t("spr_rec_in_chat"))}</button>`
          : entry.recError ? `<button class="btn" data-act="chat">${esc(t("spr_rec_to_chat"))}</button>`
          : sending ? "" : take ? `<button class="btn" data-act="resend">${esc(t("spr_rec_resend"))}</button>`
          : on ? `<button class="btn bad" data-act="stop">■ ${esc(t("spr_rec_stop"))}</button>`
          : `<button class="btn" data-act="go">● ${esc(t("spr_rec_start"))}</button>`}
        ${sprMine(session.phrases, false)}
        ${card}
        ${sprReminder(data.reminder, true)}
        ${on || sending || take || entry.recError ? "" : `<button class="link-btn" type="button" data-act="chat">${esc(t("spr_rec_in_chat"))}</button>`}
        ${sending ? "" : `<button class="link-btn" type="button" data-act="cancel">${esc(t("spr_cancel"))}</button>`}`;
    };
    const fail = (error) => {
      if (entry.rec) entry.rec.release();
      entry.rec = null;
      entry.recError = true;
      entry.recDenied = Boolean(P.nativeApp && error && error.name === "NotAllowedError");   // «don't allow» was tapped
      haptic("error");
      if (current() === entry) { draw(); if (entry.recDenied) window.scrollTo(0, 0); }   // what to do is written at the top
    };
    const begin = async () => {
      entry.recGo = false;
      entry.recError = false;
      if (!entry.rec) { entry.rec = makeRecorder(); entry.rec.prime(); }
      try {
        await entry.rec.start();
      } catch (error) {
        fail(error);
        return;
      }
      haptic("success");
      if (current() === entry) draw();
    };
    const send = async () => {
      if (!entry.recTake) {
        if (!entry.rec || !entry.rec.on) return;
        entry.recTake = entry.rec.stop();
        entry.rec = null;
      }
      if (!entry.recTake.seconds) { entry.recTake = null; fail(); return; }   // nothing came from the microphone
      entry.recSending = true;
      if (current() === entry) draw();
      try {
        const fresh = await api("spr_audio", { audio: entry.recTake.b64, duration: entry.recTake.seconds });
        entry.recTake = null;
        entry.recSending = false;
        haptic("success");
        redraw(fresh);
      } catch (error) {
        entry.recSending = false;
        if ([409, 410, 413].includes(error.status)) {   // already in, too late, or not usable: the bot's state decides
          entry.recTake = null;
          toast(t(error.status === 410 ? "spr_time_up_app" : "err_net"));
          api("spr_state").then(redraw).catch(() => {});
          return;
        }
        toast(t(error.status >= 500 ? "spr_rec_server_fail" : "err_net"));
        if (current() === entry) draw();   // the take stays here: "send again"
      }
    };
    draw();
    handlers = {
      phone: () => { haptic("tap"); P.phoneSettings(); },
      go: () => begin(),
      stop: () => confirmThen(t("spr_rec_stop_q"), send),
      resend: () => send(),
      chat: async (d, node) => {
        if (entry.rec) entry.rec.release();
        entry.rec = null;
        if (await call("spr_to_chat", {}, node)) openChat();
      },
      cancel: () => confirmThen(t("spr_cancel_q"), () => {
        if (entry.rec) entry.rec.release();
        entry.rec = null;
        entry.recTake = null;
        call("spr_cancel");
      }),
    };
    if (entry.recGo) begin();
    clearInterval(entry.timer);
    entry.timer = setInterval(() => {
      if (!stack.includes(entry)) {   // left the screen: the microphone goes off
        clearInterval(entry.timer);
        if (entry.rec) entry.rec.release();
        entry.rec = null;
        return;
      }
      const live = entry.rec;
      if (!live || !live.on) return;
      const elapsed = (Date.now() - live.began) / 1000;
      if (current() === entry) {
        const clock = $("sprClock");
        if (clock) clock.textContent = mmss(elapsed);
        const box = $("sprRec");
        if (box && elapsed > allowed && !box.classList.contains("over")) {
          box.classList.add("over");
          const note = $("sprRecNote");
          if (note) note.textContent = t(session.strict ? "spr_rec_on_strict" : "spr_rec_over", { m: mmss(allowed) });
          haptic("warning");
        }
        const level = $("sprLevel");
        if (level) level.style.width = `${Math.min(100, Math.round(live.level * 140))}%`;
      }
      if (elapsed >= stopAt || now() >= session.deadline - 10) {
        if (session.strict && elapsed >= stopAt) toast(t("spr_rec_stopped"));
        send();
      }
    }, 250);
  }

  // The phrase picker: the sections of the talk, at most per_section phrases each; Sophie's view of
  // the list on top, with her suggestions to take in one tap.
  VIEWS.sprPhrases = ({ level }, entry) => {
    title(t("spr_mine_title"));
    loading(entry, () => api("spr_phrases", { level }), (data) => sprPhrasesDraw(entry, data));
  };

  function sprPhrasesDraw(entry, data) {
    const picked = new Set(entry.picked || data.chosen);
    entry.picked = [...picked];
    const changed = () => entry.picked.join("\n") !== data.chosen.join("\n");
    const save = async (body, node) => {
      if (node) node.disabled = true;
      try {
        const fresh = await api("spr_phrases_save", { level: data.level, ...body });
        entry.picked = null;
        haptic("success");
        if (current() === entry) sprPhrasesDraw(entry, fresh);
      } catch (error) {
        if (node) node.disabled = false;
        toast(t("err_save"));
      }
    };
    const checkBox = () => {
      if (!data.chosen.length) return "";
      if (!data.check) return `<section class="spr-check" id="sprCheck"><p class="fine">⏳ ${esc(t("spr_check_wait"))}</p></section>`;
      const check = data.check;
      return `<section class="spr-check" id="sprCheck">
          <p class="kicker">👩‍🏫 Sophie</p>
          <p>${esc(check.note)}</p>
          ${check.suggest.map((item, i) => `<div class="spr-suggest">
              ${item.replace ? `<s>${esc(item.replace)}</s>` : ""}
              <b>${esc(item.with)}</b>
              ${item.why ? `<small>${esc(item.why)}</small>` : ""}
              <button class="btn ghost" data-act="take" data-i="${i}">${esc(t(item.replace ? "spr_check_swap" : "spr_check_add"))}</button>
            </div>`).join("")}
        </section>`;
    };
    view.innerHTML = `
      <p class="lead">${esc(t("spr_mine_intro", { n: data.per_section }))}</p>
      ${changed() ? "" : checkBox()}
      ${data.pool.map((section) => {
        const count = section.phrases.filter((phrase) => picked.has(phrase)).length;
        return `<h3 class="section">${esc(section.title)} <span class="count">${count}/${data.per_section}</span></h3>
          <div class="spr-pick">${section.phrases.map((phrase) => `<button type="button" class="spr-phrase ${picked.has(phrase) ? "on" : ""}"
              data-act="phr" data-p="${esc(phrase)}" data-s="${esc(section.id)}">${picked.has(phrase) ? "✓ " : ""}${esc(phrase)}</button>`).join("")}</div>`;
      }).join("")}
      <div class="sticky"><button class="btn" data-act="save" ${changed() ? "" : "disabled"}>${esc(t(changed() ? "spr_mine_save" : "spr_mine_saved"))}</button></div>`;
    handlers = {
      phr: (d) => {
        const section = data.pool.find((item) => item.id === d.s);
        const set = new Set(entry.picked);
        if (set.has(d.p)) set.delete(d.p);
        else {
          if (section.phrases.filter((phrase) => set.has(phrase)).length >= data.per_section) { toast(t("spr_mine_full", { n: data.per_section })); return; }
          set.add(d.p);
        }
        entry.picked = [...set];
        haptic("tap");
        sprPhrasesDraw(entry, data);
      },
      save: (d, node) => save({ phrases: entry.picked }, node),
      take: (d, node) => {
        const item = data.check.suggest[Number(d.i)];
        if (item) save({ with: item.with, replace: item.replace }, node);
      },
    };
    if (data.chosen.length && !data.check && !changed() && !entry.checking) {   // Sophie looks at a new list once
      entry.checking = true;
      api("spr_phrases_check", { level: data.level }).then((result) => {
        entry.checking = false;
        if (current() !== entry) return;
        if (result.check) sprPhrasesDraw(entry, { ...data, check: result.check });
        else { const box = $("sprCheck"); if (box) box.remove(); }
      }).catch(() => { entry.checking = false; const box = $("sprCheck"); if (box) box.remove(); });
    }
  }

  // ---- starred Booster words (sprechen_phrases.star): the student's own page to find them again
  let starred = null;   // head -> true, loaded once
  async function loadStars() {
    if (!starred) {
      const result = await api("stars");
      starred = new Map(result.stars.map((item) => [item.head, item]));
    }
    return starred;
  }
  async function toggleStar(word, node) {
    const stars = await loadStars().catch(() => null);
    if (!stars) { toast(t("err_net")); return; }
    const on = !stars.has(word.head);
    if (node) { node.classList.toggle("on", on); node.textContent = on ? "★" : "☆"; }
    haptic("tap");
    try {
      const result = await api("star", { ...word, on });
      starred = new Map(result.stars.map((item) => [item.head, item]));
      if (on) toast(t("star_saved"));
    } catch (error) {
      if (node) { node.classList.toggle("on", !on); node.textContent = !on ? "★" : "☆"; }
      toast(t("err_save"));
    }
  }

  VIEWS.stars = (params, entry) => {
    title(`⭐ ${t("stars")}`);
    loading(entry, () => api("stars"), (result) => {
      starred = new Map(result.stars.map((item) => [item.head, item]));
      view.innerHTML = result.stars.length
        ? `<p class="lead">${esc(t("stars_intro"))}</p>
          <div class="words">${result.stars.map((word, i) => `<div class="word k-${esc(word.kind)}">
              <button type="button" class="star on" data-act="unstar" data-i="${i}" aria-label="★">★</button>
              <span class="tag">${esc(KIND[word.kind] || "")}</span>
              <b>${esc(word.head)}</b>
              <p>${esc(word.example)}</p>
            </div>`).join("")}</div>`
        : `<div class="empty"><p>${esc(t("stars_none"))}</p></div><button class="btn" data-act="booster">🧠 Booster</button>`;
      handlers = {
        unstar: (d, node) => toggleStar(result.stars[Number(d.i)], node),
        booster: () => go("vocab"),
      };
    });
  };

  // ---- school
  VIEWS.school = () => {
    title("DEUS");
    // The motto for everyone - big for students, who have no trial-lesson offer under it.
    view.innerHTML = `
      <section class="motto ${state.me.student ? "big" : ""}">
        <p class="kicker">DEUS</p>
        <h2>${esc(t("motto_title"))}</h2>
      </section>
      ${state.me.student ? "" : `<section class="promo">
        <p class="kicker">DEUS digital school</p>
        <h2>${esc(t("promo_title"))}</h2>
        <p>${esc(t("promo_text"))}</p>
        <button class="btn" data-act="trial">${esc(t("trial"))}</button>
      </section>`}
      <div class="list">
        ${row("site", { path: "/kurse/" }, t("courses"), t("courses_sub"))}
        ${row("site", { path: "/speaking-club/" }, t("club"), t("club_sub"))}
        ${row("site", { path: "/results/" }, t("results"), t("results_sub"))}
        ${row("channel", {}, t("channel"), `@${CFG.channel}`)}
        ${row("chat", {}, t("ask"), t("ask_sub"))}
        ${row("club", {}, t("ctopics"), t("ctopics_sub"))}
        ${state.me.teacher ? "" : row("about", {}, t("about_title"), [state.me.name, state.me.about && state.me.about.target ? `${levelLabel(state.me.about.level || "never")} → ${levelLabel(state.me.about.target)}` : ""].filter(Boolean).join(" · "))}
        ${state.me.teacher ? row("stats", {}, `📊 ${t("stats")}`, t("stats_sub")) : ""}
      </div>
      <div class="list">${row("settings", {}, `⚙️ ${t("settings")}`, t("settings_sub"))}</div>
      ${state.me.student ? `<p class="badge">🎓 ${esc(t("student_badge"))}</p>` : ""}`;
    handlers = {
      trial: () => openChat("trial"),
      site: (data) => openSite(data.path),
      channel: () => { const link = `https://t.me/${CFG.channel}`; P.openTelegramLink(link); },
      chat: () => openChat(),
      club: () => go("club"),
      about: () => go("about"),
      stats: () => go("stats"),
      settings: () => go("settings"),
    };
  };

  // ---- settings: the design (Auto follows Telegram), the language, Sophie's streak reminder, and
  // support. Small choices that are set once, so they live one tap away from the School tab.
  VIEWS.settings = () => {
    title(t("settings"));
    const me = state.me, s = me.settings || { nudge: true, nudge_time: "" };
    const segment = (act, items, on) => `<div class="segment ${act}">${items.map(([code, label]) => `<button class="${code === on ? "on" : ""}" data-act="${act}" data-code="${code}">${esc(label)}</button>`).join("")}</div>`;
    const shell = window.DEUS_NATIVE && window.DEUS_NATIVE.settingsRow();   // the Android app: a new version is ready
    const three = TODAY ? TODAY.choice(segment) : "";   // a phone that can remind by itself: phone, Telegram, off
    view.innerHTML = `
      ${shell ? `<div class="list">${row("shell", {}, shell.title, shell.sub)}</div>` : ""}
      <h3 class="section">${esc(t("set_design"))}</h3>
      ${segment("theme", [["auto", t("theme_auto")], ["light", t("theme_light")], ["dark", t("theme_dark")]], themeChoice)}
      <p class="fine">${esc(t(IN_TELEGRAM ? "theme_note" : "nat_theme"))}</p>
      ${canFullscreen ? `<div class="list">
        <button class="row" type="button" data-act="full">
          <span class="row-text"><b>⛶ ${esc(t("fs_row"))}</b><small>${esc(t("fs_note"))}</small></span>
          <span class="switch ${fullChoice === "on" ? "on" : ""}" role="switch" aria-checked="${fullChoice === "on"}"><i></i></span>
        </button>
      </div>` : ""}
      <h3 class="section">${esc(t("language"))}</h3>
      ${segment("lang", me.languages.map((code) => [code, t(`lang_${code}`)]), state.lang)}
      <p class="fine">${esc(t("language_note"))}</p>
      <h3 class="section">${esc(t("set_reminders"))}</h3>
      ${three}
      <div class="list">
        ${three ? "" : `<button class="row" type="button" data-act="nudge">
          <span class="row-text"><b>🔥 ${esc(t("nudge_row"))}</b><small>${esc(s.nudge ? t(s.phone ? "rem_in_app" : "nudge_note", { time: s.nudge_time }) : t("nudge_off_note"))}</small></span>
          <span class="switch ${s.nudge ? "on" : ""}" role="switch" aria-checked="${s.nudge}"><i></i></span>
        </button>`}
        ${row("notify", {}, t("notify_row"), "")}
      </div>
      <h3 class="section">${esc(t("set_app"))}</h3>
      <div class="list">
        ${P.inApp ? "" : row("home", {}, `📲 ${t("hs_row")}`, t("hs_row_sub"))}
        ${window.DEUS_NATIVE && window.DEUS_NATIVE.offersWidget && window.DEUS_NATIVE.offersWidget() ? row("widget", {}, `🔥 ${t("j_widget")}`, "") : ""}
        ${row("share", {}, `📤 ${t("share_row")}`, "")}
      </div>
      <h3 class="section">${esc(t("set_support"))}</h3>
      <div class="list">
        ${row("fb", {}, `💬 ${t("support_row")}`, t("fb_sub"))}
      </div>
      ${session ? `<div class="list">${row("logout", {}, t("login_out"), t("login_out_sub"))}</div>` : ""}`;
    fitSegment(view.querySelector(".segment.lang"));
    handlers = {
      theme: (d) => { setTheme(d.code); haptic("tap"); show(); },
      lang: async (d) => {
        if (d.code === state.lang) return;
        const before = state.lang;
        setLanguage(d.code);
        show();
        try {
          const result = await api("set_language", { language: d.code });
          state.me.grammar.topics = result.grammar_topics;
        } catch (error) {
          setLanguage(before);
          show();
          toast(t("err_save"));
        }
      },
      nudge: async (d, node) => {
        const on = !s.nudge;
        node.disabled = true;
        try {
          me.settings = await api("settings_set", { nudge: on });
          haptic("tap");
          // Sophie can only write to someone who allowed the bot to (opened from a link, never started it)
          if (on) P.askWriteAccess();
        } catch (error) {
          toast(t("err_save"));
        }
        show();
      },
      remind: async (d, node) => {
        if (d.code === me.remind.place) return;
        haptic("tap");
        node.closest(".segment").querySelectorAll("button").forEach((one) => { one.disabled = true; });
        await TODAY.chosen(d.code);
        if ((current() || {}).view === "settings") show();
      },
      notify: () => go("notify"),
      shell: () => shell.open(),
      widget: () => { haptic("tap"); window.DEUS_NATIVE.pinWidget(); },   // today's fire on the home screen (the Android app)
      home: () => { if (IN_TELEGRAM) go("homescreen"); else { haptic("tap"); location.href = "get/"; } },   // outside Telegram «Get the app» knows the way for this phone
      full: () => { setFullscreen(fullChoice === "on" ? "off" : "on"); haptic("tap"); show(); },
      fb: () => go("fb", { from: "settings" }),
      logout: () => { haptic("tap"); logOut(); },
      share: () => {
        const link = `https://t.me/share/url?url=${encodeURIComponent(`https://t.me/${CFG.bot}?startapp`)}&text=${encodeURIComponent(t("share_text"))}`;
        P.openTelegramLink(link);
      },
    };
  };

  // An icon on the phone's home screen that opens the app (Telegram's addToHomeScreen, Bot API 8.0).
  // On Android Telegram asks where to put it; on an iPhone it opens Safari, where Share → «На экран
  // «Домой»» does it - the steps and a short video show that.
  VIEWS.homescreen = (params, entry) => {
    title(t("hs_row"));
    const platform = P.name;
    const android = platform === "android", phone = android || platform === "ios";
    const can = P.homeScreen.can;
    const draw = (status) => {
      view.innerHTML = `
        <p class="lead">${esc(t("hs_lead"))}</p>
        ${status === "added" ? `<div class="panel center-text"><div class="done-emoji">✅</div><p>${esc(t("hs_added"))}</p></div>` : ""}
        ${android ? `<p>${esc(t("hs_android"))}</p>` : `
          <ol class="hs-steps">${["hs_ios_1", "hs_ios_2", "hs_ios_3"].map((key) => `<li>${esc(t(key))}</li>`).join("")}</ol>
          <video class="hs-video" src="media/homescreen_ios_2.mp4" controls playsinline muted preload="metadata"></video>`}
        ${status !== "added" ? `<button class="btn" data-act="add">📲 ${esc(t("hs_add"))}</button>` : ""}
        ${phone ? "" : `<p class="fine">${esc(t("hs_phone_only"))}</p>`}`;
      handlers = {
        add: () => {
          if (!can) { toast(t(phone ? "hs_update" : "hs_phone_only")); return; }
          try { P.homeScreen.add(); } catch (e) { toast(t("hs_update")); }
        },
      };
    };
    draw(null);
    P.homeScreen.check((status) => { if (current() === entry) draw(status); });
  };

  // What Sophie sends to the chat, in one list - the app itself sends nothing.
  VIEWS.notify = () => {
    title(t("notify_row"));
    const byPhone = state.me.remind ? state.me.remind.place === "phone" : state.me.settings.phone;   // these two come from the app on the phone then
    view.innerHTML = `<p class="lead">${esc(t("notify_lead"))}</p>
      <div class="intro-blocks">${[...(byPhone ? [] : ["notify_1", ...(state.me.student ? ["notify_back"] : [])]), "notify_2", "notify_3", "notify_4", "notify_5", "notify_6"].map((key) => {
        const [icon, ...text] = t(key).split(" ");
        return `<div class="intro-block"><span class="intro-icon">${icon}</span><div><p>${esc(text.join(" "))}</p></div></div>`;
      }).join("")}</div>
      <p class="fine">${esc(t("notify_note"))}</p>`;
    handlers = {};
  };

  // ------------------------------------------------------------------ start
  function setLanguage(code) {
    state.lang = LANGS.includes(code) ? code : "en";
    document.documentElement.lang = state.lang;
    for (const node of document.querySelectorAll("[data-t]")) node.textContent = t(node.dataset.t);
  }

  // Full screen, on phones: the app takes the whole screen without Telegram's header. Telegram's own
  // buttons then float over the top; the bar keeps clear of them (--tg-content-safe-area-inset-top).
  const FULL_KEY = "deus_fullscreen";
  const canFullscreen = P.fullscreen.can;
  let fullChoice = "on";
  try { if (localStorage.getItem(FULL_KEY) === "off") fullChoice = "off"; } catch (e) { /* private mode */ }

  function applyFullscreen() {
    if (!canFullscreen) return;
    if (fullChoice === "on" && !P.fullscreen.isOn()) P.fullscreen.enter();
    else if (fullChoice === "off" && P.fullscreen.isOn()) P.fullscreen.exit();
  }

  function setFullscreen(code) {
    fullChoice = code === "off" ? "off" : "on";
    try { localStorage.setItem(FULL_KEY, fullChoice); } catch (e) { /* private mode */ }
    try { if (cloud) cloud.setItem(FULL_KEY, fullChoice, () => {}); } catch (e) { /* older clients */ }
    applyFullscreen();
  }

  const THEME_KEY = "deus_theme";
  const THEMES = ["auto", "light", "dark"];
  let themeChoice = "auto";
  try { if (THEMES.includes(localStorage.getItem(THEME_KEY))) themeChoice = localStorage.getItem(THEME_KEY); } catch (e) { /* private mode */ }

  function setTheme(code) {
    themeChoice = THEMES.includes(code) ? code : "auto";
    try { localStorage.setItem(THEME_KEY, themeChoice); } catch (e) { /* private mode */ }
    try { if (cloud) cloud.setItem(THEME_KEY, themeChoice, () => {}); } catch (e) { /* older clients */ }
    applyTheme();
  }

  function applyTheme() {
    const auto = P.dark();
    const dark = themeChoice === "dark" || (themeChoice === "auto" && auto);
    document.documentElement.dataset.theme = dark ? "dark" : "light";
    P.setColors(getComputedStyle(document.documentElement).getPropertyValue("--bg").trim(), themeChoice !== "auto");
  }

  // ---- Logging in outside Telegram (docs/app_plan/ROADMAP.md steps 10-11; the bot's app_login.py). There is no
  // Telegram signature there, so the app makes a random nonce, opens t.me/<bot>?start=login_<nonce>, Sophie sends
  // a 6-digit code, and the code buys a session token that api() sends instead of initData. The token, the device
  // id and a login in progress live on this device only; the student's progress stays on the bot as always.
  const LOGIN_KEY = "deus.login";       // {nonce, at} while the code is on its way
  const LOGIN_SECONDS = 15 * 60;        // the bot's NONCE_SECONDS
  const LOGIN_LIMIT = 12000;            // the bot's slowest real answer is far below that
  const loginLink = (nonce) => `https://t.me/${CFG.bot}?start=login_${nonce}`;
  let loginPoll = 0;

  /** The log-in's questions always end: without an answer after LOGIN_LIMIT the line counts as dead, and the same question can
   *  be asked again. The bot gives this phone the same answer once more, should it have answered already (app_login.py). */
  function askLogin(action, body, limit = LOGIN_LIMIT) {
    const stop = window.AbortController ? new AbortController() : null;
    let timer = 0;
    const late = new Promise((resolve, reject) => { timer = setTimeout(() => { if (stop) stop.abort(); reject(new Error("no answer")); }, limit); });
    return Promise.race([OFFLINE ? OFFLINE.api(action, body, limit) : askBot(action, body, stop ? stop.signal : undefined), late]).finally(() => clearTimeout(timer));
  }

  function loginPending() {
    try {
      const saved = JSON.parse(keep.get(LOGIN_KEY) || "null");
      if (saved && /^[A-Za-z0-9_-]{16,48}$/.test(saved.nonce) && Date.now() - saved.at < LOGIN_SECONDS * 1000) return saved;
    } catch (e) { /* a broken one: start again */ }
    return null;
  }

  /** A new nonce, and off to Telegram for the code. */
  function loginAsk() {
    const pending = { nonce: randomId(18), at: Date.now() };
    keep.set(LOGIN_KEY, JSON.stringify(pending));
    P.openTelegramLink(loginLink(pending.nonce), () => { const link = $("loginTg"); if (link) link.hidden = false; });
    loginCode(pending);
  }

  /** «402 817», or Sophie's whole message: the six digits in it, "" without any. */
  const sixDigits = (text) => (/(?:^|\D)(\d{3})[\s\u00a0\u202f-]?(\d{3})(?!\d)/.exec(String(text || "")) || []).slice(1).join("");

  /** An iPhone lays its keyboard over the page. While the code is typed the page ends above it, so the boxes, what
   *  the bot says and the button below stay in sight. */
  const glass = window.visualViewport;
  function fitKeyboard() {
    const input = $("otpInput");
    if (!input && glass) glass.removeEventListener("resize", fitKeyboard);   // another screen by now: only the traces go
    const open = Boolean(input) && document.activeElement === input && window.innerHeight - glass.height > 120;
    view.classList.toggle("keys", open);
    view.style.minHeight = open ? `${Math.round(glass.height)}px` : "";
    if (open) window.scrollTo(0, 0);
  }

  function loginScreen() {
    document.body.classList.add("login-open");
    view.className = "login-view";
    clearInterval(loginPoll);
    const waiting = deviceWaiting();
    if (waiting) { loginDevice(waiting); return; }
    const pending = loginPending();
    if (pending) { loginCode(pending); return; }
    const stays = P.iphone && !P.inApp;   // «Stay in the browser»: one line on what that means, and the way back
    view.innerHTML = `<div class="login">
        ${stays ? loginBack("guide") : ""}
        <span class="login-mark">${DEUS_MARK}</span>
        <h1>${esc(t("login_h"))}</h1>
        <p class="login-lead">${esc(keepDash(t("login_b")))}</p>
        <div class="login-bottom">
          ${stays ? `<p class="login-stay">${esc(keepDash(t("ip_stay_note")))}</p>` : ""}
          <button class="btn" type="button" data-act="ask">${esc(t("login_btn"))}</button>
          <p class="fine">${esc(keepDash(t("login_how")))}</p>
        </div>
      </div>`;
    handlers = {
      ask: () => { haptic("tap"); loginAsk(); },
      guide: () => { haptic("tap"); keep.drop(BROWSER_KEY); installGuide(); },
    };
  }

  const loginBack = (act) => `<button class="login-back" type="button" data-act="${act}"><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>${esc(t("login_back"))}</button>`;

  // ---- An iPhone in a browser: onto the Home Screen first (install.js). The icon has a storage of its own there,
  // so whoever logs in inside Safari and opens the icon later is a second device for the bot and waits for the teacher.
  const BROWSER_KEY = "deus.browser";   // «Stay in the browser» was tapped: this browser is their device
  const GUIDE_V = 1;                    // install.js and install.css: raise it when they change
  const IPHONE_V = 1;                   // iphone.js: the same
  let guideAsked = /^#(get|safari)$/.test(location.hash);   // the link «Get the app» (get/) or our own «Open in Safari»: the guide, also for someone logged in here
  const guideFirst = () => P.iphone && !P.inApp && !IN_TELEGRAM && (guideAsked || (!keep.get(BROWSER_KEY) && !loginPending() && !deviceWaiting()));
  let guide = null;
  function installGuide() {
    document.body.classList.add("login-open");
    view.className = "login-view";
    clearInterval(loginPoll);
    guideAsked = false;
    const on = () => { if (!session) { loginScreen(); return; } document.body.classList.remove("login-open"); start(); };
    const stay = () => { keep.set(BROWSER_KEY, "1"); on(); };
    guide = guide || loadFiles("install", GUIDE_V);
    guide.then(() => window.DEUS.install({ stay }), () => { guide = null; on(); });   // no file, no internet: the log-in at least
  }

  /** The six digits from Telegram. It asks the bot every few seconds whether the code went out. */
  function loginCode(pending) {
    view.className = "login-view";
    view.innerHTML = `<div class="login login-code">
        ${loginBack("cancel")}
        <span class="login-mark small">${DEUS_MARK}</span>
        <h1>${esc(t("login_code_h"))}</h1>
        <p class="login-lead" id="loginLead">${esc(keepDash(t("login_code_b")))}</p>
        <label class="otp" id="otp">
          <input id="otpInput" type="text" inputmode="numeric" autocomplete="one-time-code" maxlength="7" enterkeyhint="done" aria-label="${esc(t("login_code_h"))}">
          <span class="otp-cells" aria-hidden="true">${"<i></i>".repeat(6)}</span>
        </label>
        ${P.clipboard.can ? `<button class="login-paste" type="button" data-act="paste"><svg viewBox="0 0 24 24" width="19" height="19" aria-hidden="true"><rect x="5" y="4.5" width="14" height="16" rx="2.6" fill="none" stroke="currentColor" stroke-width="1.9"/><path d="M9 4.5V4a1.2 1.2 0 0 1 1.2-1.2h3.6A1.2 1.2 0 0 1 15 4v.5a1.7 1.7 0 0 1-1.7 1.7h-2.6A1.7 1.7 0 0 1 9 4.5zM9 11.5h6M9 15.3h4" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/></svg>${esc(t("ip_paste"))}</button>` : ""}
        <p class="login-status" id="loginStatus" role="status"><span class="login-dots"><i></i><i></i><i></i></span>${esc(t("login_wait"))}</p>
        <div class="login-bottom">
          ${P.iphone && P.standalone ? `<a class="login-tg" id="loginTg" href="${loginLink(pending.nonce)}" target="_blank" rel="noopener" hidden>${esc(t("ip_tg_stuck"))}</a>` : ""}
          <button class="btn ghost" type="button" data-act="again">${esc(t("login_again"))}</button>
        </div>
      </div>`;
    const box = $("otp"), input = $("otpInput"), status = $("loginStatus"), button = view.querySelector(".login-bottom .btn");
    let busy = false, sent = false, done = false, replied = 0;
    /** «Get a new code», or after a question without an answer «Try again»: the same six digits once more. */
    const offer = (retry) => {
      button.dataset.act = retry ? "retry" : "again";
      button.textContent = t(retry ? "retry" : "login_again");
      button.classList.toggle("ghost", !retry);
      button.disabled = false;
    };
    const say = (text, cls) => { status.className = `login-status ${cls || ""}`; status.textContent = text; };
    const draw = () => {
      const digits = input.value;
      box.querySelectorAll(".otp-cells i").forEach((cell, i) => {
        cell.textContent = digits[i] || "";
        cell.classList.toggle("on", i === Math.min(digits.length, 5) && document.activeElement === input);
        cell.classList.toggle("full", Boolean(digits[i]));
      });
    };
    const submit = async () => {
      if (busy || done) return;
      busy = true;
      button.disabled = button.dataset.act === "retry";   // (a second tap must not land on «Get a new code»)
      box.classList.add("busy");
      say(t("login_checking"));
      const slow = setTimeout(() => say(t("load_slow")), LOAD_SLOW);   // the bot takes its time: the same calm line as everywhere
      try {
        const answer = await askLogin("login_code", { nonce: pending.nonce, code: input.value, device: deviceId(), name: deviceName() }).finally(() => clearTimeout(slow));
        done = true;
        clearInterval(loginPoll);
        keep.drop(LOGIN_KEY);
        haptic("success");
        input.blur();
        box.classList.remove("busy");
        box.classList.add("ok");
        if (answer.pending) {   // the right code, but this person already uses another device: the teacher decides
          const waiting = { ticket: answer.pending, at: Date.now(), alone: answer.alone === true };
          keep.set(DEVICE_WAIT_KEY, JSON.stringify(waiting));
          say(t("login_checking"), "good");
          setTimeout(() => loginDevice(waiting), 650);
          return;
        }
        say(t("login_done"), "good");
        setTimeout(() => loggedIn(answer.token), 650);
        return;
      } catch (error) {
        const data = error.data || {}, lost = error.status !== 410 && data.error !== "wrong";   // it says nothing about the code: the digits stay
        haptic("error");
        offer(lost);
        if (error.status === 410) {
          keep.drop(LOGIN_KEY);
          clearInterval(loginPoll);
          say(t("login_expired"), "bad");
          button.classList.remove("ghost");   // «Get a new code» is the way on now, not «Paste»
          view.querySelectorAll(".login-paste").forEach((paste) => { paste.style.visibility = "hidden"; });   // its place is kept: nothing jumps
        } else if (data.error === "wrong") {
          say(t("login_wrong", { n: data.left }), "bad");
        } else {
          say(t(error.status >= 500 || error.status === 429 ? "err_server" : "err_net"), "bad");
        }
        box.classList.remove("shake"); void box.offsetWidth; box.classList.add("shake");
        if (!lost) input.value = "";
        draw();
      }
      busy = false;
      box.classList.remove("busy");
    };
    input.addEventListener("input", () => {
      box.classList.remove("shake");
      input.value = input.value.replace(/\D/g, "").slice(0, 6);
      draw();
      if (input.value.length === 6) submit(); else if (!busy && button.dataset.act === "retry") offer(false);
    });
    const fill = (code) => { box.classList.remove("shake"); input.value = code; draw(); submit(); };
    input.addEventListener("paste", (event) => {   // also Sophie's whole message, or the code with its space
      const code = sixDigits(event.clipboardData && event.clipboardData.getData("text"));
      if (code) { event.preventDefault(); fill(code); }
    });
    input.addEventListener("focus", draw);
    input.addEventListener("blur", draw);
    if (glass) {
      glass.addEventListener("resize", fitKeyboard);   // it lets go by itself once this screen is gone
      input.addEventListener("focus", fitKeyboard);
      // A tap on a button takes the focus away first: a page that jumps at that moment has moved the button from under the
      // finger, and the tap is lost.
      input.addEventListener("blur", () => setTimeout(fitKeyboard, 50));
    }
    draw();
    // Has Sophie sent it? Asked every few seconds while this screen is in front.
    clearInterval(loginPoll);
    const started = Date.now();
    let returned = 0;   // back from Telegram, and still no code: the button in the chat wasn't tapped
    let asked = 0;      // one question at a time; one from before the phone slept is no reason to wait
    const ask = async () => {
      if (!view.contains(status)) { clearInterval(loginPoll); return; }
      if (document.hidden || busy || done || sent || Date.now() - asked < LOGIN_LIMIT) return;
      const mine = asked = Date.now();
      try {
        const answer = await askLogin("login_wait", { nonce: pending.nonce }).finally(() => { if (asked === mine) asked = 0; });
        if (answer.closed && !busy && !done) { done = true; clearInterval(loginPoll); keep.drop(LOGIN_KEY); loginClosed(); return; }
        if (answer.sent && !sent && !busy && !done) { sent = true; say(t("login_sent"), "good"); $("loginLead").textContent = keepDash(t("g_code_here")); haptic("tap"); input.focus(); }
      } catch (e) { /* the next try */ }
      if (!sent && !busy && !done && (Date.now() - started > 40000 || (returned && Date.now() - returned > 5000)) && Date.now() - replied > 10000 && !status.classList.contains("bad")) say(t("login_nocode"));
    };
    loginPoll = setInterval(ask, 3000);
    ask();
    const front = () => {   // back from Telegram: ask at once, not at the next turn
      if (!view.contains(status)) document.removeEventListener("visibilitychange", front);
      else if (!document.hidden) { returned = returned || Date.now(); asked = 0; ask(); }
    };
    document.addEventListener("visibilitychange", front);
    handlers = {
      paste: () => {   // the phone may ask by itself whether we may read it; «no», or something else in it: type then
        if (busy || done) return;
        haptic("tap");
        const waits = () => !busy && !done && view.contains(status);
        const reply = (key) => { if (waits()) { replied = Date.now(); say(t(key)); } };   // stays readable: «no code?» waits for it
        const silent = setTimeout(() => reply("ip_paste_no"), 8000);   // no answer at all; a late one still counts
        P.clipboard.read().then((text) => {
          clearTimeout(silent);
          if (!waits()) return;
          const code = sixDigits(text);
          if (code) fill(code); else reply("ip_paste_none");
        }, () => { clearTimeout(silent); reply("ip_paste_no"); });
      },
      retry: () => { haptic("tap"); submit(); },
      again: () => { haptic("tap"); loginAsk(); },
      cancel: () => { haptic("tap"); keep.drop(LOGIN_KEY); loginScreen(); },
    };
  }

  /** The bot said the code login isn't open for this person yet (app_login.open_for: teacher only until
   * docs/app_plan/SHIP.md phase 2): no code is coming, so say so calmly and open the app in Telegram. */
  function loginClosed() {
    document.body.classList.add("login-open");
    view.className = "login-view";
    clearInterval(loginPoll);
    haptic("tap");
    view.innerHTML = `<div class="login login-closed">
        ${loginBack("back")}
        <span class="login-mark">${DEUS_MARK}</span>
        <h1>${esc(t("login_closed_h"))}</h1>
        <p class="login-lead">${esc(keepDash(t("login_closed_b")))}</p>
        <div class="login-bottom">
          <button class="btn" type="button" data-act="tg">${esc(t("gate_open"))}</button>
          <p class="fine">${esc(keepDash(t("login_closed_fine")))}</p>
        </div>
      </div>`;
    handlers = {
      tg: () => { haptic("tap"); P.openTelegramLink(`https://t.me/${CFG.bot}?startapp`); },
      back: () => { haptic("tap"); loginScreen(); },
    };
  }

  function loggedIn(token) {
    session = token;
    keep.set(SESSION_KEY, session);
    keep.drop(LOGIN_KEY);
    keep.drop(DEVICE_WAIT_KEY);
    document.body.classList.remove("login-open");
    if (state.me && keep.get(SESSION_KEY) === session) location.reload();   // somebody was in here before: nothing of theirs stays on the screens
    else start();
  }

  // ---- One device per person (ROADMAP step 12; app_login.py). A second device gets no token at once: the teacher
  // gets ✅ / ❌ in the bot, this device waits with a ticket (kept, so closing the app doesn't lose the place). The
  // device that is logged out that way may still send its saved results for a week, so it sends them first.
  const DEVICE_WAIT_KEY = "deus.devwait";   // {ticket, at, alone}
  const DEVICE_WAIT_SECONDS = 24 * 3600;    // the bot's REQUEST_SECONDS

  function deviceWaiting() {
    try {
      const saved = JSON.parse(keep.get(DEVICE_WAIT_KEY) || "null");
      if (saved && /^[0-9a-f]{16}\.[A-Za-z0-9_-]{32,64}$/.test(saved.ticket) && Date.now() - saved.at < DEVICE_WAIT_SECONDS * 1000) return saved;
    } catch (e) { /* a broken one: start again */ }
    keep.drop(DEVICE_WAIT_KEY);
    return null;
  }

  /** The old phone, the dots, the new phone: what a second device means, without words. */
  const devicePair = (mode) => `<div class="dev-pair ${mode}" id="devPair" aria-hidden="true">
      <span class="dev-phone old"><span class="dev-screen">${mode === "moved" ? "" : DEUS_MARK}</span></span>
      <span class="dev-flow"><i></i><i></i><i></i></span>
      <span class="dev-phone new"><span class="dev-screen">${DEUS_MARK}</span><b class="dev-badge"><svg viewBox="0 0 24 24"><path d="M6 12.5l4 4 8-9" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg></b></span>
    </div>`;

  /** This is a new device: waiting for the teacher's answer (asked every few seconds while in front). `alone`: they are in
   *  on no other device (they had said that the last one isn't theirs), so nothing here may speak of one. */
  function loginDevice(waiting) {
    const alone = waiting.alone === true, heading = alone ? "l_alone_h" : "dev_h";
    document.body.classList.add("login-open");
    view.className = "login-view";
    clearInterval(loginPoll);
    view.innerHTML = `<div class="login login-device">
        ${devicePair(alone ? "wait alone" : "wait")}
        <h1>${esc(t(heading))}</h1>
        <p class="login-lead">${esc(keepDash(t(alone ? "l_alone_b" : "dev_b")))}</p>
        <p class="login-status" id="loginStatus" role="status"><span class="login-dots"><i></i><i></i><i></i></span>${esc(t("dev_wait"))}</p>
        <div class="login-bottom" id="devBottom">
          <button class="btn ghost" type="button" data-act="cancel">${esc(t("dev_cancel"))}</button>
          <p class="fine">${esc(keepDash(t("dev_fine")))}</p>
        </div>
      </div>`;
    const status = $("loginStatus"), pair = $("devPair");
    let asked = 0, over = false;
    const say = (text, cls) => { status.className = `login-status ${cls || ""}`; status.textContent = text; };
    const end = (heading, text, button) => {   // a «no» or a ticket that ran out: one way on, back to the log-in screen
      over = true;
      clearInterval(loginPoll);
      keep.drop(DEVICE_WAIT_KEY);
      haptic("error");
      pair.classList.add("no");
      view.querySelector(".login-device h1").textContent = t(heading);
      view.querySelector(".login-device .login-lead").textContent = keepDash(t(text));
      status.hidden = true;
      $("devBottom").innerHTML = `<button class="btn" type="button" data-act="back">${esc(t(button))}</button>`;
    };
    const take = (answer) => {
      if (answer.token) {
        over = true;
        clearInterval(loginPoll);
        haptic("success");
        pair.classList.add("ok");
        say(t("login_done"), "good");
        setTimeout(() => loggedIn(answer.token), 900);
      } else if (answer.status === "no") end("dev_no_h", alone ? "l_alone_no" : "dev_no", "login_back");
      else if (answer.status === "cancelled") { over = true; clearInterval(loginPoll); keep.drop(DEVICE_WAIT_KEY); loginScreen(); }
    };
    const ask = async () => {
      if (!view.contains(status)) { clearInterval(loginPoll); return; }
      if (document.hidden || over || Date.now() - asked < LOGIN_LIMIT) return;   // one question at a time, as on the code's screen
      const mine = asked = Date.now();
      try { const answer = await askLogin("login_device", { ticket: waiting.ticket }); if (!over) take(answer); }
      catch (error) { if (!over && (error.status === 410 || error.status === 400)) end(heading, "dev_gone", "login_btn"); }
      if (asked === mine) asked = 0;
    };
    loginPoll = setInterval(ask, 4000);
    ask();
    handlers = {
      cancel: async () => {
        if (over) return;
        haptic("tap");
        over = true;
        clearInterval(loginPoll);
        try { const answer = await askLogin("login_device", { ticket: waiting.ticket, cancel: true }, 4000); if (answer.token) { take(answer); return; } }
        catch (e) { /* it runs out on its own */ }
        keep.drop(DEVICE_WAIT_KEY);
        loginScreen();
      },
      back: () => { haptic("tap"); loginScreen(); },
    };
  }

  /** The bot logged this device out: the person moved to a new one ("device"), or the teacher reset it ("reset").
   *  Results still waiting here go out first (the bot takes them for a week), then the token goes. */
  let loggingOut = false;
  // What this phone remembers of the person who is in: where they stopped, the order of their tiles, a lesson (familie.js)
  // and an exam (lid.js) left half-way. Settings and «seen» marks belong to the phone.
  const PERSONAL_KEYS = [PLACE_KEY, "deus.wk.level", TILE_KEY, "deus.fam.resume2", "deus.lid.exam"];
  /** The token is no use any more: it goes, and with it what this phone has kept of the person and of the bot's answers.
   *  Results that wait to be sent stay, marked with their account. */
  async function endSession() {
    session = null;
    keep.drop(SESSION_KEY);
    PERSONAL_KEYS.forEach(keep.drop);
    place = { open: [], paths: {}, topic: null };
    if (TODAY) await TODAY.clear();
    if (OFFLINE) await OFFLINE.forget();
  }
  async function loggedOutHere(by) {
    if (loggingOut) return;
    loggingOut = true;
    try { await flushOutbox(); } catch (e) { /* they stay in the outbox for the next login here */ }
    await endSession();
    stack.length = 0;
    loggingOut = false;
    if (by === "device") movedScreen();
    else if (by === "closed") loginClosed();   // the owner closed it again: «opens soon», not a log-in that leads nowhere
    else loginScreen();
  }

  function movedScreen() {
    document.body.classList.add("login-open");
    view.className = "login-view";
    clearInterval(loginPoll);
    view.innerHTML = `<div class="login login-device">
        ${devicePair("moved")}
        <h1>${esc(t("rep_h"))}</h1>
        <p class="login-lead">${esc(keepDash(t("rep_b")))}</p>
        <div class="login-bottom">
          <button class="btn ghost" type="button" data-act="again">${esc(t("rep_btn"))}</button>
          <p class="fine">${esc(keepDash(t("rep_fine")))}</p>
        </div>
      </div>`;
    handlers = { again: () => { haptic("tap"); loginScreen(); } };
  }

  /** Settings → «Log out» (outside Telegram): the token ends on the bot too. The progress stays there. */
  function logOut() {
    confirmThen(t("login_out_q"), async () => {
      try { await flushOutbox(); } catch (e) { /* kept here for the next login */ }
      try { await askLogin("logout", {}); } catch (e) { /* it runs out on its own */ }
      await endSession();
      location.reload();
    });
  }

  /** Where a link, a bot button or a shortcut of the Android icon leads (?open=wk): the screens from the home screen
   *  to there, a section where it was left; null for a name nobody knows. */
  function openPath(name) {
    const to = (view) => ({ view, params: {} });
    if (name === "progress") return [to("progress")];
    if (name === "club" || name === "spr") return [to("home"), to(name)];
    if (name === "wk" || name === "verbs") { const kept = keptPath(place.paths[name]); return [to("home"), ...(kept.length ? kept : [to(name)])]; }
    const course = COURSES.find((item) => item.id === name && item.views[name]);
    return course ? [to("home"), ...(name === "lid" ? [to("courses")] : []), to(name)] : null;
  }
  P.onOpen((name, gently) => {
    if (!state.me || !stack.length || current().view === "about" || stack.some((item) => item.view === name)) return;   // there already: stay
    if (gently && stack.length > 1 && !["settings", "notify"].includes(current().view)) return;   // the reminder: whatever was begun is still there
    if (stack.some((item) => item.rec || item.recTake || item.recSending)) return;   // a talk is being recorded or waits to be sent: nothing may end it
    const path = openPath(name);
    if (path) { stack.length = 0; stack.push(...path); show(); }
  });

  async function start() {
    const guess = P.language();
    setLanguage(guess);
    applyTheme();
    try {   // the choices made on another phone
      if (cloud) cloud.getItem(THEME_KEY, (error, value) => { if (!error && THEMES.includes(value) && value !== themeChoice) { themeChoice = value; applyTheme(); } });
      if (cloud && canFullscreen) cloud.getItem(FULL_KEY, (error, value) => { if (!error && (value === "on" || value === "off") && value !== fullChoice) { fullChoice = value; applyFullscreen(); } });
    } catch (e) { /* older clients */ }
    P.ready();
    applyFullscreen();
    P.onTheme(applyTheme);
    P.back.onClick(back);
    title("DEUS Lernen");
    if (guideAsked && guideFirst()) { installGuide(); return; }
    if ((!IN_TELEGRAM && !LOCAL && !session) || (LOCAL && !session && (P.standalone || new URLSearchParams(location.search).has("login")))) {
      if (guideFirst()) installGuide(); else loginScreen();
      return;
    }
    // The DEUS mark while the bot answers (after a moment, so a quick start shows nothing); a slow line after
    // LOAD_SLOW, and after LOAD_GIVE_UP «try again» (a fresh start: the first one may still be on its way).
    view.className = "center";
    view.innerHTML = `<div class="boot" aria-busy="true"><span class="boot-mark">${DEUS_MARK}</span>
      <p class="skel-slow" role="status" hidden>${esc(t("load_slow"))}</p>
      <button class="btn ghost boot-again" type="button" hidden>${esc(t("retry"))}</button></div>`;
    const bootSlow = setTimeout(() => { const line = view.querySelector(".boot .skel-slow"); if (line) line.hidden = false; }, LOAD_SLOW);
    const bootLate = setTimeout(() => {
      const again = view.querySelector(".boot-again");
      if (!again) return;
      again.hidden = false;
      again.addEventListener("click", () => { haptic("tap"); location.reload(); });
    }, LOAD_GIVE_UP);
    if (P.nativeApp) await outboxRestore();
    const saved = readPlace(); // read while the bot answers
    const savedTiles = readTiles();
    const asked = { open: true, src: openSource(), ...runsWhere() };
    const early = OFFLINE && await OFFLINE.early();   // the last answer, kept on this phone: drawn at once, the bot's own follows
    if (early) {
      try {
        state.me = early;
        openBefore = openKeys(early);
        await arrive(saved, savedTiles);
        clearTimeout(bootSlow);
        clearTimeout(bootLate);
        OFFLINE.catchUp(asked);
        return;
      } catch (error) { state.me = null; OFFLINE.spoilt(); }   // made for another version of the app: as without a copy
    }
    try {
      state.me = await api("start", asked);
      openBefore = openKeys(state.me);   // so the first result already tells what it opened
    } catch (error) {
      if (error.status === 401 && error.data && error.data.error === "replaced") return;   // api() went to loggedOutHere
      if (error.status === 401 && session) {   // the token ran out or was logged out elsewhere: log in again
        await endSession();
        loginScreen();
        return;
      }
      clearTimeout(bootSlow);
      clearTimeout(bootLate);
      view.className = "center";
      loadFailed(error);
      handlers = { retry: (tapped) => { if (tapped) haptic("tap"); start(); } };
      return;
    }
    clearTimeout(bootSlow);
    clearTimeout(bootLate);
    await arrive(saved, savedTiles);
  }

  /** The start answer is here: the courses it opens, and the screen where the app was left. */
  async function arrive(saved, savedTiles) {
    view.className = "";
    setLanguage(state.me.language);
    await loadCourses(state.me);
    place = (await saved) || place;
    tiles = (await savedTiles) || tiles;
    // Straight back to the screen the app was closed on; Back leads up to the home screen from there.
    stack.length = 0;
    // The first start: three short questions (name, level, goal) before anything else.
    // Where to open: t.me/<bot>?startapp=club, or a bot button's own address (…/app/?open=classes).
    const opened = openPath(P.startParam() || new URLSearchParams(location.search).get("open"));
    if (state.me.about && !state.me.about.done && !state.me.teacher) stack.push({ view: "about", params: { first: true } });
    else if (opened) stack.push(...opened);
    else stack.push({ view: "home", params: {} }, ...keptPath(place.open));
    show();
    // Results that couldn't be sent last time (no connection) go now; the screens catch up after.
    if (outboxRead().length) flushOutbox().then((n) => { if (n) refreshMe(); });
    loadContent().catch(() => {}); // warm up the cards while the student looks at the home screen
    tourSeenLoad();
    if (OFFLINE) OFFLINE.started();
  }

  // ---------------------------------------------------------- separate courses
  // A course kept in its own folder is loaded only for those whose start answer has its key, and
  // plugs in with DEUS.course({ id, views, kept, placeOk, tile, card? }) - `card(me)` is drawn on the
  // home screen above the tiles. It gets the shared helpers in DEUS.core and nothing else; app.js knows
  // only the file name and its version (raise it when the course's files change), and runs them in this
  // order, so the cards and tiles always come in the same order. DEUS Leben in
  // Deutschland (lid/) is in every start answer; the class schedule (classes/) for the teacher and the
  // DEUS students (a «Скоро» card until they are in a class); DEUS Familie (familie/) for the teacher
  // only until it is built; the Kaskade (kaskade/) for the students the teacher gave it to.
  const COURSE_FILES = { farsi: ["farsi/farsi", 5], lid: ["lid/lid", 7], kaskade: ["kaskade/kaskade", 4], classes: ["classes/classes", 4], familie: ["familie/familie", 5] };
  const COURSES = [];
  window.DEUS = {
    course(spec) {
      COURSES.push(spec);
      Object.assign(VIEWS, spec.views);
      SECTIONS.push(spec.id);
      KEPT_VIEWS.push(...spec.kept);
    },
    core: {
      state, view, esc, t, shuffle, haptic, toast, api, loading, go, back, backTo, swap, title, row, bar,
      show, doneScreen, showReward, drawStreak, choiceKeys, ROUND_GAP_BAD, saveResult, writeTeacher, confirmThen,
      current, loadContent, mistakeReview, dayMonth,   // the screen on top; the verbs and the rest (the Kaskade); a test's mistakes
      platform: P,   // platform.js: Telegram or not, links, downloads - a course never calls Telegram itself
      language: setLanguage,   // the install guide's switch, before anyone is logged in
      on: (map) => { handlers = map; },        // the current screen's buttons (data-act)
      onKeys: (handler) => { keys = handler; }, // the current screen's keyboard, cleared on every render
      onLeave: (handler) => { leaving = handler; }, // runs once when the next screen is drawn
      // the 🚩 in the header: shown with its label (null hides it), `sent` when this one was reported;
      // a tap calls the screen's "flag" button
      flag: (label, sent) => { wkFlag(label ? {} : null, label); $("flag").disabled = Boolean(label && sent); },
    },
  };

  const loadedCourses = new Set();
  function loadCourses(me) {
    COURSES.splice(0, COURSES.length, ...COURSES.filter((course) => !(course.id in COURSE_FILES) || me[course.id]));   // closed since the phone's copy was made
    return Promise.all(Object.entries(COURSE_FILES).filter(([key]) => me[key] && !loadedCourses.has(key) && loadedCourses.add(key)).map(([key, [file, version]]) => new Promise((resolve) => {
      const style = document.createElement("link");
      style.rel = "stylesheet";
      style.href = `${file}.css?v=${version}`;
      document.head.appendChild(style);
      const script = document.createElement("script");
      script.async = false;   // loaded side by side, run in COURSE_FILES order
      script.src = `${file}.js?v=${version}`;
      script.onload = resolve;
      script.onerror = () => { me[key] = null; loadedCourses.delete(key); resolve(); };   // without its file the course just isn't shown
      document.body.appendChild(script);
    })));
  }

  /** A file of ours that only some need, with its styles where it has some (install.js, iphone.js). */
  function loadFiles(file, version, plain) {
    const load = (node) => new Promise((resolve, reject) => { node.onload = resolve; node.onerror = reject; document.head.appendChild(node); });
    const style = plain ? null : load(Object.assign(document.createElement("link"), { rel: "stylesheet", href: `${file}.css?v=${version}` }));
    return Promise.all([style, load(Object.assign(document.createElement("script"), { src: `${file}.js?v=${version}` }))]);
  }
  if (P.standalone && P.iphone) loadFiles("iphone", IPHONE_V, true).catch(() => {});   // the swipe back and such: nice to have, never in the way

  if (TODAY) {
    TODAY.begin({
      state, api: API, ask: api, where: runsWhere, t, esc, toast, haptic,
      waits: (day, whose) => outboxRead().some(({ action, body, acct }) => body && body.at && forTheDay(action, body) && (!acct || !whose || acct === whose)
        && new Date(body.at * 1000).toISOString().slice(0, 10) === day),
    });
  }
  if (OFFLINE) {
    OFFLINE.begin({
      state, api: API, ask: askBot, session: () => session, outbox: { read: outboxRead, write: outboxWrite }, newRid, shuffle, toast, t, esc, drawStreak, confirm: confirmThen,
      view: () => (current() || {}).view,
      reward: (reward) => showReward(reward, null, null), fresh: newMe,
      expired: async () => { await endSession(); stack.length = 0; loginScreen(); },
      lastLesson: () => (([...(place.paths.wk || [])].reverse().find((item) => item.view === "wkLesson") || {}).params),
    });
  }
  start();
})();
