/* DEUS Lernen - the app without internet: the page's side (docs/app_plan/packages/B-offline.md in the bot's repo).
   Inside Telegram this file does nothing at all, and window.DEUS_OFFLINE isn't there: app.js then works as it always did.

   1. The service worker (sw.js) keeps the app's files. It is put in place after the first screen is drawn, and sent away
      by offline-switch.js.
   2. The store: what the bot answered, kept on this phone (IndexedDB). It belongs to one login and goes with it.
      Blocked or full: everything works as without it.
   3. Asking the bot: with a time limit; the bot first, the phone's copy when there is no answer.
   4. A copy from yesterday, and exercises the bot doesn't have yet: how the start answer is brought up to date. Points
      and the streak are the bot's: nothing here makes them higher.
   5. Results: they wait in the outbox (app.js) and go out one after the other, oldest first, each until the bot has it.
   6. In a calm moment the phone fetches what is needed next.
   7. On the screen: a small «offline» at the top, dimmed tiles for what needs internet, a part of the settings. */
(() => {
  "use strict";

  const HERE = new URL("./", location.href).pathname;   // "/app/", or "/app-next/" for the preview
  const LOCAL = ["localhost", "127.0.0.1"].includes(location.hostname);
  const quiet = (promise) => Promise.resolve(promise).catch(() => {});
  const storage = {
    get: (key) => { try { return localStorage.getItem(key); } catch (e) { return null; } },
    set: (key, value) => { try { localStorage.setItem(key, value); } catch (e) { /* private mode */ } },
    drop: (key) => { try { localStorage.removeItem(key); } catch (e) { /* private mode */ } },
  };

  // ---- the worker
  const worker = navigator.serviceWorker || null;
  const files = {
    prefix: `deus-files|${HERE}|`,   // the names of sw.js's caches
    /** The worker of this folder and everything it keeps are gone. */
    async drop() {
      if (worker) {
        for (const entry of await worker.getRegistrations()) {
          if (new URL(entry.scope).pathname !== HERE) continue;
          for (const one of [entry.active, entry.waiting, entry.installing]) if (one) one.postMessage({ deus: "leave" });
          await entry.unregister();
        }
      }
      if (window.caches) for (const name of await caches.keys()) if (name.startsWith(files.prefix)) await caches.delete(name);
    },
  };

  // Inside Telegram there is no worker. A browser window of Telegram that didn't show itself as one may have left its
  // own in the storage they share: it goes.
  if (window.DEUS_TG !== false) {
    if (worker && worker.controller) quiet(files.drop());
    return;
  }
  // On this computer (the dev server, the checks) only on demand: an old copy would be in the way there.
  if (LOCAL && storage.get("deus.sw") !== "on") return;

  /** The off switch on the site (offline-switch.js). null: no answer, so nothing changes. */
  const switchedOff = () => fetch("offline-switch.js", { cache: "no-store" }).then(async (answer) => (answer.ok ? /DEUS_OFFLINE_OFF\s*=\s*true/.test(await answer.text()) : null)).catch(() => null);
  const OFF_KEY = "deus.offline.off";
  // Switched off: the app works as it always did, without any of this file, until the site says otherwise.
  if (storage.get(OFF_KEY)) {
    if (worker && worker.controller) quiet(files.drop());
    quiet(switchedOff().then((off) => { if (off === false) storage.drop(OFF_KEY); }));
    return;
  }

  const say = (message) => { if (worker && worker.controller) worker.controller.postMessage(message); };

  /** A screen is there - not the mark that is shown while the app starts. */
  const drawn = new Promise((resolve) => {
    const view = document.getElementById("view");
    const look = () => { if (view.childElementCount && !view.querySelector(".boot")) { watcher.disconnect(); resolve(); } };
    const watcher = new MutationObserver(look);
    watcher.observe(view, { childList: true });
    look();
  });
  // Closed again before anything was drawn: that says nothing against this version, as long as app.js runs without a mistake
  // (it may just be waiting for the bot).
  let isDrawn = false, running = false, trouble = false, onTrouble = () => {};
  drawn.then(() => { isDrawn = true; });
  // (only real mistakes: the browser's notice about a «ResizeObserver loop» comes the same way, without an error in it)
  window.addEventListener("error", (event) => { if (event.target === window && event.error) { trouble = true; onTrouble(); } });
  window.addEventListener("unhandledrejection", () => { trouble = true; });
  window.addEventListener("pagehide", () => { if (!isDrawn && running && !trouble) say({ deus: "left" }); });

  /** What the page has loaded from our own site, for a worker that came after it. */
  const loaded = () => performance.getEntriesByType("resource").map((row) => row.name).filter((url) => url.startsWith(location.origin) && !/\/api\//.test(url));

  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  drawn.then(() => say({ deus: "drawn", files: loaded() }));   // this version of the app works

  let placed = null, givenUp = false;   // givenUp: the off switch was found at this start, so nothing is kept any more
  /** Somebody is in the app: the worker is put in place, or looks after itself. The start comes first, so a little later. */
  async function putInPlace() {
    const there = worker && worker.controller;
    await wait(there ? 1500 : 3000);
    if (await switchedOff()) { givenUp = true; storage.set(OFF_KEY, "1"); await files.drop(); await store.copies.clear(); return; }
    if (!worker) return;
    await worker.register("sw.js", { scope: "./", updateViaCache: "none" });
    if (there) return;
    if (!worker.controller) await new Promise((resolve) => worker.addEventListener("controllerchange", resolve, { once: true }));
    say({ deus: "drawn", files: loaded() });   // what came before there was a worker
  }

  // ------------------------------------------------------------------ 2. the store
  const store = (() => {
    const COPIES = "copies", WAITING = "waiting";
    let opened = null;
    const open = () => opened = opened || new Promise((resolve) => {
      setTimeout(() => resolve(null), 1500);   // some iPhones never answer here
      try {
        const ask = indexedDB.open("deus-offline", 1);
        ask.onupgradeneeded = () => { for (const shelf of [COPIES, WAITING]) ask.result.createObjectStore(shelf, { keyPath: "key" }); };
        ask.onsuccess = () => {
          ask.result.onversionchange = ask.result.onclose = () => { opened = null; try { ask.result.close(); } catch (e) { /* closed already */ } };
          opened = Promise.resolve(ask.result);   // (also when it came too late for the first question)
          resolve(ask.result);
        };
        ask.onerror = ask.onblocked = () => resolve(null);
      } catch (e) { resolve(null); }   // private mode
    });
    /** One step on a shelf; undefined when the store isn't there, is full or was closed by the phone (then once more). */
    async function step(shelf, mode, work) {
      for (let i = 0; i < 2; i++) {
        const db = await open();
        if (!db) return undefined;
        try {
          return await new Promise((resolve, reject) => {
            const deal = db.transaction(shelf, mode), ask = work(deal.objectStore(shelf));
            deal.oncomplete = () => resolve(ask.result);
            deal.onerror = deal.onabort = () => reject(deal.error || new Error("no store"));
          });
        } catch (e) {
          if (e && e.name === "QuotaExceededError") return undefined;
          opened = null;
          try { db.close(); } catch (again) { /* closed already */ }
        }
      }
      return undefined;
    }
    const shelf = (name) => ({
      get: (key) => step(name, "readonly", (rows) => rows.get(key)),
      all: async () => (await step(name, "readonly", (rows) => rows.getAll())) || [],
      names: async () => (await step(name, "readonly", (rows) => rows.getAllKeys())) || [],
      put: async (row) => (await step(name, "readwrite", (rows) => rows.put(row))) !== undefined,
      drop: (key) => step(name, "readwrite", (rows) => rows.delete(key)),
      clear: () => step(name, "readwrite", (rows) => rows.clear()),
    });
    return { copies: shelf(COPIES), waiting: shelf(WAITING) };
  })();

  const now = () => Math.floor(Date.now() / 1000);
  const hash = (text) => { let a = 0x811c9dc5, b = 0x1000193; for (let i = 0; i < text.length; i++) { const c = text.charCodeAt(i); a = Math.imul(a ^ c, 0x01000193); b = Math.imul(b ^ c, 0x5bd1e995); } return (a >>> 0).toString(36) + (b >>> 0).toString(36); };
  /** Whose copies: the login on this phone (never the token itself). */
  const owner = () => hash(app ? app.session() || "" : storage.get("deus.session") || "");
  const clone = (value) => JSON.parse(JSON.stringify(value));
  const within = (promise, ms, otherwise) => Promise.race([promise, wait(ms).then(() => otherwise)]);

  const TOO_OLD = 14 * 86400;   // so long without the bot: who may use the app isn't known any more
  let app = null;               // what app.js gives: see begin()

  /** Keep an answer. It is only written while the login that asked for it is still the one on this phone. */
  async function keepCopy(key, whose, answer, more) {
    if (givenUp || whose !== owner()) return false;
    return store.copies.put({ key, owner: whose, at: now(), text: JSON.stringify(answer), ...more });
  }
  async function readCopy(key) {
    const row = await within(store.copies.get(key), 1500);
    if (!row || row.owner !== owner()) return null;
    try { return { ...row, answer: JSON.parse(row.text) }; } catch (e) { return null; }
  }

  // ------------------------------------------------------------------ 3. asking the bot
  const LIMIT = 25000;     // no answer for so long: given up, there won't be one (app.js offers «try again» then, too)
  const PATIENCE = 2500;   // the phone has a copy: wait this long for the bot, then show it
  const DOUBT = 6000;      // still nothing: is there internet at all?
  const net = { off: navigator.onLine === false, asking: 0, heardAt: 0 };
  const listeners = [];
  const changed = () => { for (const hear of listeners) { try { hear(); } catch (e) { /* never in the way */ } } };
  function connection(there) {
    const was = net.off;
    net.off = !there;
    if (there) net.heardAt = now();
    if (was !== net.off) changed();
    if (was && there) quiet(backAgain());
    if (!there) again();
  }

  const noAnswer = () => new Error("no answer");
  /** The bot's answer. Without one the error has no status, as in app.js. */
  async function ask(action, body, limit, call) {
    const stop = limit && window.AbortController ? new AbortController() : null, timer = stop && setTimeout(() => stop.abort(), limit);
    if (call && stop) call.stop = () => { call.stopped = true; stop.abort(); };
    const doubt = setTimeout(() => quiet(look()), DOUBT);
    net.asking += 1;
    try {
      const answer = await app.ask(action, body, stop ? stop.signal : undefined);
      if (!answer || !Object.keys(answer).length) throw noAnswer();   // the line went in the middle of the answer
      connection(true);
      return answer;
    } catch (error) {
      if (error.status) connection(true); else if (navigator.onLine === false) connection(false); else quiet(look());
      throw error;
    } finally {
      net.asking -= 1;
      clearTimeout(timer);
      clearTimeout(doubt);
    }
  }
  /** One question got no answer: is it the line? Any answer from the bot's address will do. */
  let looking = null;
  function look() {
    looking = looking || within(fetch(app.api, { mode: "no-cors", cache: "no-store" }).then((answer) => answer.text()).then(() => true, () => false), 6000, false)
      .then((there) => { looking = null; connection(there); return there; });
    return looking;
  }

  const list = (value) => Array.isArray(value) && value.length > 0;
  /** What is kept, by what: `key` makes the name (`lang`: the texts are in the student's language), `good` says whether an
   *  answer is one, `days` how long the phone's copy is enough when things are fetched ahead. */
  const KEPT = {
    content: { key: () => [], good: (a) => list(a.verbs) },
    vocab_set: { key: (b) => [b.id], good: (a) => list(a.entries) },
    redemittel: { key: () => [], good: (a) => !a.error },
    grammar_topic: { key: (b) => [b.id], lang: true, good: (a) => Boolean(a.id) },
    ladder_round: { key: (b) => [b.game, b.level, b.round], lang: true, good: (a) => list(a.items) },
    wk_lesson: { key: (b) => [b.level, b.lesson], lang: true, good: (a) => list(a.words) },
    wk_mix: { key: (b) => [b.level, b.mix], lang: true, good: (a) => list(a.words) },
    grammar_round: { key: (b) => [b.id], good: (a) => list(a.tasks) },
    lid_state: { key: () => [], good: (a) => Boolean(a.answers) },
    cl_view: { key: (b) => [b.from, b.to], good: (a) => Array.isArray(a.items) },
    stars: { key: () => [], good: (a) => !a.error },
  };
  const nameOf = (action, body) => [action, ...KEPT[action].key(body).map(String), ...(KEPT[action].lang ? [app.state.lang] : [])].join("|");
  async function askAndKeep(action, body, more) {
    const whose = owner(), name = nameOf(action, body), answer = await ask(action, { ...body, ...more }, LIMIT);
    if (KEPT[action].good(answer)) quiet(keepCopy(name, whose, answer));
    return answer;
  }

  /** The bot first; the phone's copy when it doesn't answer, or not soon. */
  async function read(action, body) {
    const wasOff = net.off, fresh = askAndKeep(action, body);
    quiet(fresh);
    const kept = await readCopy(nameOf(action, body));
    if (!kept) return fresh;
    if (wasOff) return kept.answer;
    const refused = (error) => {
      if (error.status === 401) throw error;
      // closed for this student: the copy goes too - unless the bot just doesn't know yet what was done without internet
      if ([403, 404].includes(error.status) && !waiting().length) { quiet(store.copies.drop(kept.key)); throw error; }
      return kept.answer;
    };
    return Promise.race([fresh.catch(refused), wait(PATIENCE).then(() => kept.answer)]);
  }

  const reading = {
    /** The cards of the verbs, articles and prepositions: the same for everyone, new only with a new version of the bot. */
    async content(body) {
      const kept = await readCopy(nameOf("content", body));
      if (!kept) return askAndKeep("content", body);
      if (now() - kept.at > 6 * 3600) quiet(askAndKeep("content", body));
      return kept.answer;
    },
    /** The bot moves on in a topic's tasks when it hands out a round, so one that was fetched ahead is always used first.
     *  Without internet and without a new one, the last round comes again in another order. */
    async grammar_round(body) {
      const name = nameOf("grammar_round", body), kept = await readCopy(name), whose = owner();
      const next = (more) => quiet(calm(4000).then(() => askAndKeep("grammar_round", body, more)));
      if (kept && !kept.used && now() - kept.at < TOO_OLD) {
        await keepCopy(name, whose, kept.answer, { used: true });
        next();   // (one question for every round played, as before: the bot's statistics count them)
        return kept.answer;
      }
      try {
        const answer = await ask("grammar_round", body, LIMIT);
        if (KEPT.grammar_round.good(answer)) { await keepCopy(name, whose, answer, { used: true }); next(AHEAD); }
        return answer;
      } catch (error) {
        if (error.status || !kept) throw error;
        return { ...kept.answer, tasks: app.shuffle(kept.answer.tasks) };
      }
    },
    /** Every set moves the student's place in the topic, in the chat too, so none is fetched ahead: without an answer the
     *  last one can be looked at again. */
    async vocab_set(body) {
      const kept = await readCopy(nameOf("vocab_set", body));
      if (kept && net.off) return kept.answer;
      try { return await askAndKeep("vocab_set", body); }
      catch (error) { if (error.status || !kept) throw error; return kept.answer; }
    },
    /** The student's answers, with the rounds that still wait on this phone. */
    async lid_state(body) {
      const answer = clone(await read("lid_state", body));
      for (const item of waiting()) if (item.action === "lid_result") for (const [n, right] of item.body.answers || []) {
        const [ok, bad] = answer.answers[n] || [0, 0];
        answer.answers[n] = [ok + (right ? 1 : 0), bad + (right ? 0 : 1), right ? 1 : 0, item.body.at];
      }
      return answer;
    },
    /** Typed verbs are checked here when the bot doesn't answer: the same rules (src/verbtest.py), nothing is stored. */
    async verb_check(body) {
      if (!net.off) {
        try { return await ask("verb_check", body, 4000); } catch (error) { if (error.status) throw error; }
      }
      const content = await reading.content({}), answer = checkVerb(content.verbs, body);
      if (!answer) throw noAnswer();
      return answer;
    },
    start: (body) => askStart(body),
  };

  // ------------------------------------------------------------------ 4. the start answer
  const start = { base: null, at: 0, acct: null, turn: 0, drawn: 0, open: null, busy: null, timer: 0, first: within(store.copies.get("start"), 1500) };

  function saveBase() {
    clearTimeout(start.timer);
    const whose = owner();
    start.timer = setTimeout(() => {
      if (start.base && whose === owner()) quiet(store.copies.put({ key: "start", owner: whose, at: start.at, seen: net.heardAt || start.at, acct: start.acct, text: JSON.stringify(start.base) }));
    }, 300);
  }

  /** The last start answer, as the app can show it now; null when there is none for this login, or it is too old. */
  async function early() {
    const [row] = await Promise.all([start.first, outbox.restore()]);
    start.first = Promise.resolve(null);   // once: whoever logs in later in this page waits for the bot
    if (!row) return null;
    if (row.owner === owner()) start.acct = row.acct || null;   // whose results wait here: known even when the copy is too old to be shown
    if (row.owner !== owner() || now() - (row.seen || row.at) > TOO_OLD) { await within(store.copies.clear(), 1500); return null; }
    try {
      const me = JSON.parse(row.text);
      if (!me.teacher && !(me.about && me.about.done)) return null;   // the first questions are still open
      start.base = me;
      start.at = row.at;
      start.acct = row.acct || null;
      return dress(clone(me), row.at);
    } catch (e) { return null; }
  }

  let counted = 0;   // results the bot has taken since this page is open
  async function askStart(body) {
    if (body.open) start.open = body;   // counted by the bot as one opening of the app: said once, by the first question that arrives
    const whose = owner(), before = counted, turn = ++start.turn, answer = await ask("start", { ...start.open, ...body }, LIMIT);
    if (!answer.progress || !answer.verbs || !answer.wortkiste || whose !== owner()) throw noAnswer();   // (another login, meanwhile)
    start.open = null;
    if (before !== counted) return askStart({});   // a result was counted while this answer was on its way: it may be older
    if (turn < start.drawn) return dress(clone(start.base), start.at);   // a later question was answered first
    start.drawn = turn;
    start.base = answer;
    start.at = now();
    if (answer.acct) start.acct = answer.acct;
    saveBase();
    quiet(tidy(answer));
    return dress(clone(answer), start.at);
  }

  /** What isn't open to this student any more isn't kept either. */
  async function tidy(me) {
    const closed = [...(me.student ? [] : ["wk_lesson|", "wk_mix|"]), ...(me.lid && me.lid.open ? [] : ["lid_state"]), ...(me.classes ? [] : ["cl_view|"])];
    for (const name of closed.length ? await store.copies.names() : []) if (closed.some((from) => name.startsWith(from))) await store.copies.drop(name);
  }

  /** The bot's own answer, asked again: after a start from the copy, after results went out, when the internet is back. */
  function refresh() {
    start.busy = start.busy || (async () => {
      try { await app.fresh(await askStart({})); }
      catch (error) { if (error.status === 401 && !(error.data && error.data.error === "replaced") && app.session()) await app.expired(); }   // (replaced: app.js has heard it already)
    })().finally(() => { start.busy = null; });
    return start.busy;
  }

  const dayOf = (at) => Math.floor(at / 86400);   // the bot counts days in UTC (and weeks from Monday)
  /** 100 * right / total, rounded like the bot does it (Python: a half goes to the even number). */
  function percent({ right, total }) {
    const x = (100 * right) / total, low = Math.floor(x);
    return x - low === 0.5 ? low + (low % 2) : Math.round(x);
  }
  const counts = (item) => !(item.action === "lid_result" && item.body.partial);   // an exercise for the day (miniapp._reward)

  /** The bot's answer from `at`, as it is today, with what still waits on this phone. */
  function dress(me, at) {
    const items = waiting();
    today(me, at, items);
    for (const item of items) effect(me, item);
    return me;
  }

  /** Another day has begun since the bot answered, or something was done today that it doesn't know yet. The streak stays
   *  the bot's number, or goes out when more days are missed than there are sparks (gamify.streak_alive). */
  function today(me, at, items) {
    const p = me.progress, game = p.game, day = Math.max(dayOf(now()), dayOf(at)), was = dayOf(at);
    const done = items.filter(counts).map((item) => Math.min(day, dayOf(item.body.at))).sort((a, b) => a - b);
    if (day === was && !done.length) return;
    let last = p.practised_today ? was : p.streak ? was - 1 - (p.missed || 0) : null, sparks = (game && game.shields) || 0;
    const missed = (to) => (last === null ? 0 : Math.max(0, to - last - 1));
    for (const one of done) {
      if (last !== null && one <= last) continue;
      if (missed(one) > sparks) p.streak = 0; else sparks -= missed(one);
      last = one;
    }
    if (missed(day) > sparks) p.streak = 0;
    p.practised_today = last === day;
    p.missed = missed(day);
    p.waiting = done.filter((one) => one === day).length;   // today's exercises the bot doesn't have yet
    if (game) {
      game.today = (day === was ? game.today : 0) + p.waiting;
      if (Math.floor((day + 3) / 7) !== Math.floor((was + 3) / 7)) { game.xp_week = 0; game.ahead = null; game.boost = null; p.top = []; }
    }
    const cal = p.calendar, date = new Date(day * 86400e3), month = date.toISOString().slice(0, 7);
    if (cal && cal.month !== month) {
      const first = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 1)), days = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0)).getUTCDate();
      Object.assign(cal, { month, first_weekday: (first.getUTCDay() + 6) % 7, days, fire: [], spark: [] });
    }
    if (cal) {
      cal.today = date.getUTCDate();
      for (const one of done) { const then = new Date(one * 86400e3); if (then.toISOString().slice(0, 7) === month && !cal.fire.includes(then.getUTCDate())) cal.fire = [...cal.fire, then.getUTCDate()].sort((a, b) => a - b); }
    }
  }

  /** What an exercise changes besides the day: a lesson that opens, a topic that is done. The bot's rules (wortkiste.py,
   *  ladder.py, miniapp.py); a result only ever adds, and the bot's own answer replaces it as soon as there is one. */
  const LEARNING = ["cards", "rev"];   // steps for learning, they don't open the next lesson
  const EFFECTS = {
    deck_done(me, b) { if (b.kind === "verbs" && b.part && !me.verbs.learned.includes(b.part)) me.verbs.learned = [...me.verbs.learned, b.part].sort((x, y) => x - y); },
    grammar_result(me, b) {
      const was = me.grammar.done[b.id] || { best: 0, rounds: 0 };
      me.grammar.done = { ...me.grammar.done, [b.id]: { best: Math.max(was.best, percent(b)), rounds: was.rounds + 1 } };
    },
    ladder_result(me, b) {
      const game = me.ladder && me.ladder[b.game];
      if (!game) return;
      let open = true, current = null;
      for (const level of game.levels) {
        for (const round of level.rounds) {
          if (level.id === b.level && round.n === b.round) round.best = Math.max(round.best || 0, percent(b));
          round.open = open;
          open = round.best != null && round.best >= game.pass;
          if (!current && !open) current = { level: level.id, round: round.n };
        }
        level.done = level.rounds.every((round) => round.best != null && round.best >= game.pass);
      }
      if (current) game.current = current;
    },
    wk_result(me, b) {
      const level = me.wortkiste.levels.find((item) => item.id === b.level), lesson = level && level.lessons.find((item) => item.n === b.lesson);
      if (!lesson) return;
      lesson.best = { ...lesson.best, [b.step]: Math.max(lesson.best[b.step] || 0, percent(b)) };
      const passed = Object.entries(lesson.best).some(([step, best]) => !LEARNING.includes(step) && best >= me.wortkiste.pass);
      if (!passed) return;
      lesson.passed = true;
      const next = level.lessons[level.lessons.indexOf(lesson) + 1];
      if (next) next.open = true;
      const open = (from, to) => level.lessons.filter((item) => item.n >= from && item.n <= to).every((item) => item.open);
      for (const mix of level.mixes || []) mix.open = mix.open || open(mix.from, mix.to);
      if (level.final) level.final.open = level.final.open || open(-Infinity, Infinity);
      const path = me.progress.path;
      if (path && path.id === level.id) {
        path.passed = level.lessons.filter((item) => item.passed).length;
        const ahead = level.lessons.find((item) => item.open && !item.passed);
        path.next_lesson = ahead ? ahead.n : null;
      }
    },
    wk_mix_result(me, b) {
      const level = me.wortkiste.levels.find((item) => item.id === b.level), mix = level && (level.mixes || []).find((item) => item.id === b.mix);
      if (mix) mix.best = Math.max(mix.best || 0, percent(b));
    },
    wk_final_result(me, b) {
      const level = me.wortkiste.levels.find((item) => item.id === b.level);
      if (level && level.final) level.final.best = Math.max(level.final.best || 0, percent(b));
    },
    fam_result(me, b) {
      if (!me.familie || !me.familie.done) return;
      const was = me.familie.done[b.lesson] || {};
      me.familie.done = { ...me.familie.done, [b.lesson]: { right: b.right, total: b.total, best: Math.max(was.best || 0, percent(b)), times: (was.times || 0) + 1, at: b.at } };
    },
  };
  function effect(me, item) {
    try { if (EFFECTS[item.action]) EFFECTS[item.action](me, item.body); } catch (e) { /* something the bot will sort out */ }
  }

  /** The bot answered something else than a start: what it says about the student belongs into the copy of the start too. */
  function absorb(action, body, answer, whose) {
    const me = start.base;
    if (whose !== owner()) return;
    if (action.startsWith("lid_") && answer.answers) quiet(keepCopy("lid_state", whose, { ...answer, progress: undefined, reward: undefined }));
    if (!me) return;
    const before = JSON.stringify(me);
    if (answer.progress && answer.progress.game) { me.progress = clone(answer.progress); start.at = now(); }
    if (action === "deck_done" && answer.learned) me.verbs.learned = answer.learned;
    if (action === "grammar_result" && answer.done) me.grammar.done = answer.done;
    if (action.startsWith("wk_") && answer.levels) me.wortkiste.levels = answer.levels;
    if (action === "ladder_result" && answer.ladder) me.ladder[body.game] = answer.ladder;
    if (action.startsWith("lid_") && answer.total && me.lid) Object.assign(me.lid, { land: answer.land, learned: answer.learned, total: answer.total });
    if (action.startsWith("fam_") && me.familie) for (const key of ["lang", "intro", "done", "sent", "saved"]) if (key in answer) me.familie[key] = answer[key];
    if (action === "kk_result" && answer.kaskade !== undefined) me.kaskade = answer.kaskade;
    if (action === "about_set" && answer.about) Object.assign(me, answer);
    if (action === "settings_set" && answer.nudge_time) me.settings = answer;
    if (answer.remind) me.remind = answer.remind;   // (with every result too)
    if (action === "set_language") { me.language = body.language; if (answer.grammar_topics) me.grammar.topics = answer.grammar_topics; }
    if (JSON.stringify(me) !== before) saveBase();
  }

  // ------------------------------------------------------------------ 5. results
  const RESULT_LIMIT = 15000, SHOWN_AFTER = 8000;   // the student hears after 8 s that it is kept; the question itself goes on a little longer
  const KEEP_DAYS = 30;   // the bot remembers a result's id for 45 days (receipts.TTL_SECONDS)
  const ridOf = (item) => (item && item.body && item.body.rid) || "";

  const outbox = {
    extra: [],   // what app.js's storage wouldn't take (it is full or blocked): here, and in the store
    read() {
      const rows = app.outbox.read().filter(ridOf), known = new Set(rows.map(ridOf));
      return [...rows, ...outbox.extra.filter((item) => !known.has(ridOf(item)))].sort((a, b) => a.body.at - b.body.at);
    },
    put(items) {
      app.outbox.write(items);
      const kept = new Set(app.outbox.read().map(ridOf));
      outbox.extra = items.filter((item) => !kept.has(ridOf(item)));
    },
    add(item) { outbox.put([...outbox.read(), item]); quiet(store.waiting.put({ key: ridOf(item), item })); },
    change(item) { outbox.put(outbox.read().map((other) => (ridOf(other) === ridOf(item) ? item : other))); quiet(store.waiting.put({ key: ridOf(item), item })); },
    drop(rid) { outbox.put(outbox.read().filter((item) => ridOf(item) !== rid)); quiet(store.waiting.drop(rid)); },
    /** At the start: what only the store still knows (the browser has emptied the other storage, or it was full). */
    async restore() {
      const here = new Set(outbox.read().map(ridOf)), lost = (await within(store.waiting.all(), 1500, [])).map((row) => row.item).filter((item) => ridOf(item) && item.action && !here.has(ridOf(item)));
      if (lost.length) outbox.put([...outbox.read(), ...lost].sort((a, b) => a.body.at - b.body.at));
      for (const item of outbox.read()) if (here.has(ridOf(item))) quiet(store.waiting.put({ key: ridOf(item), item }));
    },
  };
  /** Results belong to the account that made them: another one on this phone never sends them (`acct`: the bot's own mark
   *  for the account, from the start answer; what has none was made before there were marks). */
  const mine = (item) => !item.acct || item.acct === start.acct;
  const waiting = () => (app ? outbox.read().filter(mine) : []);

  async function send(item) {
    const whose = owner(), call = sending = { since: Date.now(), stop() {} };
    if (!item.tried) outbox.change({ ...item, tried: true });
    try {
      const answer = await ask(item.action, { ...item.body, clock: now() }, RESULT_LIMIT, call);   // `clock`: the phone's time now, so the bot can tell how long ago `at` was even when that clock is wrong
      counted += 1;
      absorb(item.action, item.body, answer, whose);
      return { result: answer };
    } catch (error) {
      const status = error.status || 0;
      return { status, hurried: call.stopped, keep: !status || status >= 500 || [401, 408, 409, 425, 429].includes(status) };
    } finally { if (sending === call) sending = null; }
  }
  /** Somebody goes on practising while a result still has no answer: that line is dead, the next try gets a new one. */
  let sending = null;
  function hurry() {
    const call = sending;
    if (call) setTimeout(() => { if (sending === call) call.stop(); }, Math.max(0, 800 - (Date.now() - call.since)));
  }

  /** Only one page of the app sends at a time (two tabs share the outbox). */
  function alone(work) {
    let run = null;
    const once = () => (run = run || work());
    const lock = navigator.locks ? navigator.locks.request("deus-outbox", once).catch(once) : Promise.resolve().then(once);
    return Promise.race([lock, wait(20000).then(once)]);
  }

  const expecting = new Map();   // a result somebody waits for: its id -> what to do with the answer
  function tell(rid, sent) {
    const hear = expecting.get(rid);
    expecting.delete(rid);
    if (hear) hear(sent);
    return Boolean(hear);
  }
  let going = null;
  /** Send what waits, one after the other, oldest first: a lesson's result before the one of the lesson it opens.
   *  Resolves with true when the start answer is out of date now. */
  function flush() {
    going = going || alone(deliver).catch(() => false);
    return going;
  }
  async function deliver() {
    const later = new Set();   // the bot had trouble with these: not now
    let news = false, trouble = 0;
    if (start.busy) await within(start.busy, 5000);
    try {
      for (;;) {
        const item = app.session() || LOCAL ? waiting().find((one) => !later.has(ridOf(one))) : null;   // nobody is logged in: they stay
        if (!item) break;
        const rid = ridOf(item);
        if (item.tried && now() - item.body.at > KEEP_DAYS * 86400) { outbox.drop(rid); tell(rid, {}); continue; }   // the bot may have it and doesn't remember that
        const sent = await send(item);
        if (sent.hurried && !sent.result) continue;   // the same one again, at once
        if (sent.result) {
          trouble = 0;
          outbox.drop(rid);
          if (!tell(rid, sent) || sent.result.duplicate) { news = true; note(rid, sent.result); }
        } else if (sent.keep || later.size) {   // (a refusal may only mean that an older one hasn't arrived)
          later.add(rid);
          tell(rid, { keep: true });
          if (sent.status < 500 || ++trouble > 1) break;
        } else {   // refused for good, as a lesson that isn't open
          outbox.drop(rid);
          if (!tell(rid, sent)) news = true;
        }
      }
    } finally {
      going = null;   // before anything else: what is added from now on begins a new round
      const there = new Set(waiting().map(ridOf));
      for (const rid of [...expecting.keys()]) tell(rid, there.has(rid) ? { keep: true } : { result: { duplicate: true } });   // (another page of the app sent it)
      changed();
      again();
    }
    return news;
  }

  /** app.js's saveResult: on this phone first, then to the bot. Its answer, or null when it doesn't have the result yet. */
  async function save(action, body) {
    const item = { action, body: { ...body, rid: app.newRid(), at: now() }, ...(start.acct ? { acct: start.acct } : {}) };
    const rid = ridOf(item), off = net.off;
    outbox.add(item);
    hurry();
    const heard = new Promise((resolve) => expecting.set(rid, resolve));
    quiet(flush().then((news) => { if (news) refresh(); }));
    const sent = await within(heard, off ? 2500 : SHOWN_AFTER, { keep: true });
    expecting.delete(rid);
    if (sent.result && !sent.result.duplicate) return sent.result;
    if (sent.keep) kept(item);
    else if (!sent.result) app.toast(app.t("err_save"));
    return null;
  }

  /** It waits on this phone: what it changes is shown all the same - the day is done, the lesson open. No points. */
  function kept(item) {
    const me = app.state.me;
    if (me) {
      effect(me, item);
      if (start.base) me.progress = dress(clone(start.base), start.at).progress;
      app.drawStreak();
    }
    const box = document.getElementById("reward");
    if (box && box.hidden) {
      box.innerHTML = `<p>${app.esc(app.t("off_kept"))}</p>`;
      box.dataset.rid = ridOf(item);
      box.hidden = false;
    } else app.toast(app.t("off_kept"));
    changed();
  }
  /** It has arrived after all, and the student is still looking at the line that said it waits. */
  function note(rid, result) {
    const box = document.getElementById("reward");
    if (!box || box.dataset.rid !== rid) return;
    delete box.dataset.rid;
    if (result.reward) app.reward(result.reward); else { box.innerHTML = `<p>${app.esc(app.t("off_sent"))}</p>`; }
  }

  // Nobody has to tap anything: it goes out when the phone says there is internet, when the app is looked at again, and
  // every few seconds while something waits (a phone doesn't always say it, and sometimes it is wrong).
  let timer = 0, tries = 0;
  function again() {
    clearTimeout(timer);
    if (!app || !app.state.me || (!app.session() && !LOCAL) || (!net.off && !waiting().length)) { tries = 0; return; }
    const pause = net.off ? Math.min(15 + 5 * tries, 25) : Math.min(30 * 2 ** tries, 300);   // the bot answers but has trouble: slower
    tries += 1;
    timer = setTimeout(() => quiet(attempt()), pause * 1000);
  }
  async function attempt() {
    if (document.hidden) return;   // see comeBack
    if (waiting().length) { if (await flush()) await refresh(); } else if (net.off) await look();
    again();
  }
  /** The bot answers again after a time without. */
  async function backAgain() {
    tries = 0;
    const news = await flush();
    if (news || start.open || now() - start.at > 300) await refresh();
    quiet(ahead());
  }
  /** The app is looked at again after a while in the background: the day may be another one. */
  let leftAt = 0;
  function comeBack() {
    if (document.hidden) { leftAt = now(); return; }
    if (!app || !app.state.me) return;
    // another day has begun meanwhile: said at once, without internet too (or the flame of yesterday goes on burning)
    if (leftAt && start.base && dayOf(now()) !== dayOf(leftAt)) quiet(app.fresh(dress(clone(start.base), start.at)));
    if (net.off || waiting().length) { tries = 0; quiet(attempt()); }
    else if (leftAt && now() - leftAt > 900) { quiet(refresh()); say({ deus: "look" }); }
  }

  // ------------------------------------------------------------------ 6. ahead of time
  let touchedAt = 0, held = 0;
  for (const name of ["touchstart", "touchend", "touchcancel"]) document.addEventListener(name, (event) => { held = event.touches.length; touchedAt = Date.now(); }, { passive: true, capture: true });
  for (const name of ["scroll", "keydown", "pointerdown"]) document.addEventListener(name, () => { touchedAt = Date.now(); }, { passive: true, capture: true });
  const typing = () => /^(INPUT|TEXTAREA|SELECT)$/.test((document.activeElement || {}).tagName || "");
  /** Nobody has touched the screen for `ms` or is writing something, and (unless `anyway`) nothing is being asked. */
  async function calm(ms, anyway) {
    while (Date.now() - touchedAt < (held ? 5000 : ms) || typing() || (net.asking && !anyway)) await wait(120);
  }

  /** What the student needs next: the lesson they are at and the two after it, the next mixed test; a guest's next rounds of
   *  the articles and prepositions; a new round for the grammar topics used last; the answers of Leben in Deutschland. */
  async function wishes() {
    const me = app.state.me, out = [];
    if (me.student) {
      const levels = me.wortkiste.levels.filter((level) => level.ready), path = me.progress.path;
      const level = levels.find((item) => path && item.id === path.id) || levels.filter((item) => item.lessons.some((lesson) => lesson.passed)).pop();
      const from = (home, at) => home.lessons.slice(Math.max(0, at), Math.max(0, at) + 3).forEach((lesson) => out.push(["wk_lesson", { level: home.id, lesson: lesson.n }]));
      if (level) {
        const next = level.lessons.findIndex((lesson) => lesson.open && !lesson.passed);
        from(level, next < 0 ? level.lessons.length - 3 : next);
        const mix = (level.mixes || []).find((item) => item.open && !(item.best >= me.wortkiste.pass));
        if (mix) out.push(["wk_mix", { level: level.id, mix: mix.id }]);
      }
      const last = app.lastLesson(), there = last && levels.find((item) => item.id === last.level);   // where they really were last
      if (there) from(there, there.lessons.findIndex((lesson) => lesson.n === last.lesson));
    } else for (const game of Object.keys(me.ladder || {})) out.push(["ladder_round", { game, ...me.ladder[game].current }]);
    // the grammar topics looked at last, with a round of tasks for each
    const topics = (await store.copies.all()).filter((row) => /^grammar_(topic|round)\|/.test(row.key)).sort((a, b) => b.at - a.at).map((row) => row.key.split("|")[1]);
    for (const id of [...new Set(topics)].slice(0, 3)) out.push(["grammar_topic", { id }], ["grammar_round", { id }]);
    out.push(["redemittel", {}]);
    if (me.lid && me.lid.open) out.push(["lid_state", {}]);
    return out;
  }

  const AHEAD = { ahead: true };   // says to the bot: for later, nobody is practising
  let fetching = null, emptied = false;
  /** Fetch it, one by one, never while somebody is tapping; `wanted`: this list instead, at once (the settings). */
  function ahead(wanted, told) {
    fetching = (fetching || Promise.resolve()).then(async () => {
      const line = navigator.connection || {};
      if (givenUp || (!wanted && (emptied || line.saveData || /2g/.test(line.effectiveType || "")))) return 0;
      const all = wanted || await wishes();
      let done = 0;
      for (const [action, body] of all) {
        if (!wanted) await calm(2500);
        if (net.off || (!wanted && document.hidden) || !app.state.me) break;
        const row = await store.copies.get(nameOf(action, body));
        if (!row || row.owner !== owner() || row.used || now() - row.at > 5 * 86400) {
          try { await askAndKeep(action, body, AHEAD); }
          catch (error) { if (!error.status || error.status === 401) break; }
          if (!wanted) await wait(500);
        }
        done += 1;
        if (told) told(done, all.length);
      }
      return done;
    }).catch(() => 0);
    return fetching;
  }
  /** Old schedules and rounds don't pile up. */
  async function sweep() {
    const old = { cl_view: 21, ladder_round: 60, grammar_topic: 90, grammar_round: 60, wk_mix: 60, wk_lesson: 180 };
    for (const row of await store.copies.all()) {
      const days = old[row.key.split("|")[0]];
      if (row.owner !== owner() || (days && now() - row.at > days * 86400)) await store.copies.drop(row.key);
    }
  }

  // ------------------------------------------------------------------ typed verbs, checked on the phone (src/verbtest.py)
  const letters = (text) => { try { return text.replace(new RegExp("[^\\p{L}\\p{N}_\\s]", "gu"), " "); } catch (e) { return text.replace(/[^\wäöüßа-яёўқғҳʻʼ\s]/gi, " "); } };   // (a browser from before 2018)
  const words = (text) => text.split(/\s+/).filter(Boolean);
  const german = (text) => words(letters(text.toLowerCase().replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue").replace(/ß/g, "ss"))).filter((word) => word !== "sich").join(" ");
  const meaning = (text) => words(letters(text.toLowerCase().replace(/\([^)]*\)/g, "").replace(/ё/g, "е"))).join(" ").replace(/^to /, "").trim();
  const meanings = (verb) => new Set([verb.ru, verb.en].flatMap((text) => text.split(/[,;/]/)).map((piece) => meaning(piece.replace(/\([^)]*\)/g, "").trim())).filter(Boolean));
  /** Edits (insert, delete, replace, swap two neighbours) from a to b. */
  function edits(a, b) {
    const rows = [[...Array(b.length + 1).keys()]];
    for (let i = 1; i <= a.length; i++) {
      const row = [i];
      for (let j = 1; j <= b.length; j++) {
        let cost = Math.min(rows[i - 1][j] + 1, row[j - 1] + 1, rows[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
        if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) cost = Math.min(cost, rows[i - 2][j - 2] + 1);
        row.push(cost);
      }
      rows.push(row);
    }
    return rows[a.length][b.length];
  }
  function close(typed, right) {
    const a = words(typed), b = words(right);
    return a.length === b.length && a.every((word, i) => edits([...word], [...b[i]]) <= (b[i].length <= 3 ? 0 : b[i].length <= 6 ? 1 : 2));
  }
  /** The bot's answer to verb_check, or null for a verb nobody knows. */
  function checkVerb(all, body) {
    const verb = all.find((item) => item.inf === body.inf);
    if (!verb) return null;
    const given = (field) => String(body[field] || "").slice(0, 200), accepted = meanings(verb);
    const pieces = given("translation").split(/\s*(?:[,;/]|\sили\s|\sor\s)\s*/i).filter((piece) => piece.trim()).map(meaning);
    let typo = null;
    if (!pieces.some((piece) => accepted.has(piece))) {
      const others = new Set(all.filter((item) => item.inf !== verb.inf).flatMap((item) => [...meanings(item)]));
      for (const piece of pieces) {
        const right = others.has(piece) ? null : [...accepted].sort((a, b) => (a < b ? -1 : 1)).find((item) => close(piece, item));
        if (right) { typo = [piece, right]; break; }
      }
    }
    return {
      correct: {
        praeteritum: german(given("praeteritum")) === german(verb.praet),
        perfekt: [verb.perf, ...(verb.also || [])].map(german).includes(german(given("perfekt"))),
        translation: Boolean(typo) || pieces.some((piece) => accepted.has(piece)),
      },
      typo, solution: { praet: verb.praet, perf: verb.perf, en: verb.en, ru: verb.ru },
    };
  }

  // ------------------------------------------------------------------ 7. on the screen
  const view = document.getElementById("view");
  const STYLE = `
    .off-pill { flex: none; padding: 5px 11px; border: 0; border-radius: 999px; background: var(--bg-alt); color: var(--muted); font: inherit; font-weight: 800; font-size: 14px; }
    .off-note { position: fixed; z-index: 55; left: 16px; right: 16px; max-width: 420px; margin: 0 auto; padding: 14px 18px; border: 1px solid var(--line); border-radius: 16px; background: var(--card); color: var(--ink); font: inherit; line-height: 1.4; text-align: left; box-shadow: 0 10px 40px rgba(0, 0, 0, .25); }
    .off-note b, .off-note span { display: block; }
    .off-note span { margin-top: 6px; color: var(--muted); }
    .off-need > *:not(small):not(.row-text), .off-need .row-text > b { opacity: .45; }
    .off-wait { margin: -6px 4px 0; color: var(--muted); font-size: 14px; line-height: 1.4; }
    .off-set { display: flex; flex-direction: column; gap: 16px; }`;
  // what only works with the bot; the phrases too, until they are on the phone
  const NEEDS = ["wb", "vocab", "spr", "sophie", "club", "kaskade", "final", "place"];
  let pill = null, phrases = false;
  function decorate() {
    if (!app || !pill) return;
    const { t, esc } = app, inside = Boolean(app.state.me) && !document.body.classList.contains("login-open");
    pill.hidden = !net.off || !inside;
    pill.textContent = t("off_pill");
    if (pill.hidden) unsay();
    if (!inside) return;
    for (const node of view.querySelectorAll(".tile[data-act], .row[data-act]")) {
      const need = net.off && (NEEDS.includes(node.dataset.act) || (node.dataset.act === "rm" && !phrases)), small = node.querySelector("small");
      if (need === node.classList.contains("off-need")) continue;
      node.classList.toggle("off-need", need);
      if (small && need) { small.dataset.off = small.textContent; small.textContent = t("off_need"); }
      else if (small) small.textContent = small.dataset.off;
    }
    // today's goal is reached on this phone, the bot doesn't know it yet
    const goal = app.view() === "home" && view.querySelector(".goal"), line = view.querySelector(".off-wait");
    const items = goal ? waiting().filter((item) => net.off || now() - item.body.at > 15) : [];
    if (line && !items.length) line.remove();
    else if (items.length) {
      const said = esc(t("off_wait", { n: items.length }));
      if (line) line.innerHTML = said; else goal.insertAdjacentHTML("afterend", `<p class="off-wait">${said}</p>`);
    }
    if (app.view() === "settings" && !view.querySelector(".off-set")) settings();
  }
  const unsay = () => { const note = document.querySelector(".off-note"); if (note) note.remove(); };
  function explain() {
    if (document.querySelector(".off-note")) { unsay(); return; }
    const note = document.createElement("button");
    note.type = "button";
    note.className = "off-note";
    note.style.top = `${Math.round(document.getElementById("bar").getBoundingClientRect().bottom + 8)}px`;
    note.innerHTML = `<b>${app.esc(app.t("off_note_1"))}</b><span>${app.esc(app.t("off_note_2"))}</span>`;
    note.addEventListener("click", unsay);
    document.body.appendChild(note);
  }

  /** «For practising without internet» in the settings: what is on the phone, how much room it takes, two buttons. */
  async function settings() {
    const { t, esc } = app, before = view.querySelector('[data-act="fb"]'), me = app.state.me, path = me.student && me.progress.path;
    if (!before) return;
    const box = document.createElement("div"), list = before.closest(".list");
    box.className = "off-set";
    list.parentNode.insertBefore(box, list.previousElementSibling || list);
    const rows = (await store.copies.all()).filter((row) => row.owner === owner());
    const count = (name) => new Set(rows.filter((row) => row.key.startsWith(`${name}|`)).map((row) => row.key.split("|").slice(1, name === "wk_lesson" ? 3 : 2).join())).size;
    const have = [];
    if (count("wk_lesson")) have.push(t("off_h_lessons", { n: count("wk_lesson") }));
    if (rows.some((row) => row.key === "content")) have.push(t("off_h_verbs"));
    if (count("grammar_topic")) have.push(t("off_h_grammar", { n: count("grammar_topic") }));
    if (rows.some((row) => row.key === "lid_state")) have.push("Leben in Deutschland");
    let bytes = rows.reduce((sum, row) => sum + 2 * row.text.length, 0);
    try { bytes = Math.max(bytes, (await within(navigator.storage.estimate(), 1000, {})).usage || 0); } catch (e) { /* an older phone doesn't say it */ }
    const size = t("off_size", { mb: (Math.max(1, Math.round(bytes / 104857.6)) / 10).toLocaleString(app.state.lang) });
    const button = (what, icon, name, sub) => `<button class="row" type="button" data-off="${what}"><span class="row-text"><b>${icon} ${esc(name)}</b><small>${esc(sub)}</small></span></button>`;
    box.innerHTML = `<h3 class="section">${esc(t("off_set_h"))}</h3>
      <p class="fine">${esc(have.length ? `${t("off_have", { list: have.join(", ") })} · ${size}` : t("off_none"))}</p>
      <div class="list">
        ${path ? button("load", "⬇️", t("off_dl"), t("off_dl_sub", { level: path.label })) : ""}
        ${have.length ? button("drop", "🗑", t("off_del"), t("off_del_sub")) : ""}
      </div>`;
  }
  async function pressed(node) {
    const { t } = app, again = () => { const box = view.querySelector(".off-set"); if (box) { box.remove(); decorate(); } };
    if (node.dataset.off === "drop") {
      app.confirm(t("off_del_q"), async () => { emptied = true; await store.copies.clear(); app.toast(t("off_del_done")); again(); });
      return;
    }
    const path = app.state.me.progress.path, level = app.state.me.wortkiste.levels.find((item) => item.id === path.id), small = node.querySelector("small");
    node.disabled = true;
    const told = (i, n) => { small.textContent = t("off_dl_run", { i, n }); };
    told(0, level.lessons.length);
    const done = await ahead(level.lessons.map((lesson) => ["wk_lesson", { level: level.id, lesson: lesson.n }]), told);
    app.toast(done === level.lessons.length ? t("off_dl_done", { level: level.label }) : t("off_dl_part"));
    again();
  }
  function screens() {
    document.head.appendChild(Object.assign(document.createElement("style"), { textContent: STYLE }));
    pill = Object.assign(document.createElement("button"), { type: "button", className: "off-pill", hidden: true });
    const streak = document.getElementById("streak");
    streak.parentNode.insertBefore(pill, streak);
    pill.addEventListener("click", explain);
    view.addEventListener("click", (event) => { unsay(); const node = event.target.closest("[data-off]"); if (node && node.tagName === "BUTTON" && !node.disabled) quiet(pressed(node)); });
    new MutationObserver(decorate).observe(view, { childList: true });
    listeners.push(() => { quiet(store.copies.names().then((names) => { phrases = names.includes("redemittel"); decorate(); })); });
    decorate();
  }

  window.DEUS_OFFLINE = {
    files, checkVerb, dress,
    /** app.js, when it has been read to its end: {state, ask(action, body, signal), api, session(), outbox, ...}. */
    begin(given) {
      app = given;
      running = true;
      if (!app.session() && !LOCAL) quiet(store.copies.clear());   // nobody is logged in: nothing of anybody stays
      window.addEventListener("online", () => { if (net.off || waiting().length) { tries = 0; quiet(attempt()); } });
      window.addEventListener("offline", () => connection(false));
      document.addEventListener("visibilitychange", comeBack);
      screens();
    },
    early,
    /** The screen is drawn from the phone's copy: now the bot's own answer. */
    async catchUp(body) {
      start.open = body;
      const from = performance.now();
      onTrouble = () => { if (!start.drawn && performance.now() - from < 3000) window.DEUS_OFFLINE.spoilt(); };   // a mistake right after drawing from the copy: it may be the reason (later it isn't, and without the copy the app wouldn't open)
      if (waiting().length) await flush();   // results first, so the answer knows them
      return refresh();
    },
    /** Every question of the app to the bot. `limit`: so many ms, then it counts as not answered (the log-in's questions). */
    async api(action, body, limit) {
      const given = body || {};
      if (reading[action]) return reading[action](given);
      if (KEPT[action]) return read(action, given);
      const whose = owner(), answer = await ask(action, given, limit);
      absorb(action, given, answer, whose);
      if (action === "star") quiet(store.copies.drop("stars"));
      return answer;
    },
    save, flush,
    refresh,
    /** Nobody is logged in any more: the copies go. What still waits to be sent stays, marked with its account. */
    async forget() {
      if (start.acct) for (const item of outbox.read()) if (!item.acct) outbox.change({ ...item, acct: start.acct });
      clearTimeout(start.timer);
      Object.assign(start, { base: null, at: 0, acct: null, open: null, first: Promise.resolve(null) });
      await within(store.copies.clear(), 1500);
    },
    /** The copy of the start didn't fit this version of the app. */
    spoilt() { start.base = null; quiet(store.copies.drop("start")); },
    calm,
    off: () => net.off,
    waiting: () => waiting().length,
    onChange: (hear) => { listeners.push(hear); },
    /** app.js: the student is in, the first screen is drawn. */
    started() {
      placed = placed || quiet(putInPlace());   // no worker here: the app works as without one
      if (net.off || waiting().length) again();
      changed();
      quiet(wait(5000).then(() => ahead()).then(sweep));
      return placed;
    },
  };
})();
