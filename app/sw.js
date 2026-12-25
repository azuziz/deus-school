/* DEUS Lernen - the app's files on the phone (docs/app_plan/packages/B-offline.md in the bot's repo). A service worker:
   it stands between the page and the site, so the app opens at once and also without internet. offline.js puts it in
   place, only outside Telegram. It never touches the bot's answers (offline.js keeps those) nor finished exercises.

   A version of the app = index.html and every file with a ?v= number it names. A version counts only once all of it is
   here; it is used whole, and a new one comes with the next start: nothing changes under an open exercise.

   The page:  the phone's copy. The site is asked first for a moment (longer when it wasn't asked for a while); has it a
              new version and is the line quick enough, that one starts, else the next time.
   ?v= files: the phone's copy, asked for once.
   Pictures, sounds, fonts without a number: the phone's copy; pictures are looked after in the background.
   Everything else (shell.json, films, the manifest, the bot): as if this file weren't there.

   When something is wrong with what is kept: two starts in a row that never drew a screen make it fetch everything
   anew, or take the version before. And offline-switch.js on the site makes every worker clear up and leave. So does a
   page without offline.js: a release was taken back, the app from before this worker is on the site again. */
"use strict";

importScripts("offline-switch.js");   // the browser compares it with the site's at every start, whatever this file does

let off = Boolean(self.DEUS_OFFLINE_OFF);   // also set when the page sends this worker away
const PAGE = self.registration.scope, HERE = new URL(PAGE).pathname;   // https://deus-school.com/app/ - app-next/ has its own worker
const NAME = `deus-files|${HERE}|`, KEPT = `${NAME}kept`, NOTE = `${NAME}note`, VERSION = `${NAME}v-`, TODAY = `${NAME}today`;
const QUICK = 350, PATIENT = 2500;       // ms to wait for the site before the phone's page is used
const PATIENT_AFTER = 12 * 3600e3;       // the site wasn't asked for so long: rather wait the longer time
const PATCH = 4000;                      // no answer from in here for so long: ask the site as if there were no worker
const LOOK_TWICE_AFTER = 15 * 60e3;      // a new version's files are compared with the site once more, this much later

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const within = (promise, ms) => (ms > 0 ? Promise.race([promise, sleep(ms)]) : Promise.resolve());
/** The guard around everything in here: a mistake or a silence must never keep the page from the site. The browser looks
 *  for a new worker only after a page has loaded, so one that hangs could never be repaired from outside. */
async function guarded(event, answer, ms) {
  let there = false;
  const ours = answer.catch(() => fetch(event.request)).then((found) => { there = true; return found; });
  const late = sleep(ms).then(() => (there ? null : fetch(event.request))).catch(() => ours);   // no internet either: a slow phone's own copy is better than the browser's error page
  return Promise.race([ours, late]);
}
/** A short name for a text: the same text, the same name. */
function hash(text) {
  let a = 0xdeadbeef, b = 0x41c6ce57;
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    a = Math.imul(a ^ c, 2654435761);
    b = Math.imul(b ^ c, 1597334677);
  }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36);
}

// ---- the worker's note: which version is in use. It lives in a cache too, because a worker is stopped and started at any time.
// { now, before, next, making: names of versions («making»: its files are coming in, or have been); at: when `now` came; twice: its files were compared again; asked: when the site
//   last answered; tries: starts since the last one that drew a screen; bad: {id, at} of a version that never drew one }
const NOTE_URL = `${PAGE}__note`;
let noted = null;
async function note() {
  if (!noted) {
    try { const kept = await (await caches.open(NOTE)).match(NOTE_URL); noted = kept ? await kept.json() : {}; } catch (e) { noted = {}; }
  }
  return noted;
}
async function write(changes) {
  Object.assign(await note(), changes);
  if (off) return;
  try { await (await caches.open(NOTE)).put(NOTE_URL, new Response(JSON.stringify(noted))); } catch (e) { /* storage full: this worker still knows it */ }
}

// ---- finding a kept file
/** In the version in use first, then anywhere of ours. `loose`: any number after ?v= will do. */
async function find(url, loose) {
  const { now, next, before } = await note(), mine = [now, next, before].filter(Boolean).map((id) => VERSION + id).concat(KEPT);
  for (const name of mine) {
    if (!(await caches.has(name))) continue;
    const hit = await (await caches.open(name)).match(url, { ignoreSearch: Boolean(loose), ignoreVary: true });
    if (hit) return hit;
  }
  return null;
}
const good = (answer) => Boolean(answer && answer.status === 200 && answer.type === "basic" && !answer.redirected);

// ---- a version
/** The files a page names: its own scripts and styles with a number. */
function namedIn(html) {
  const found = new Set();
  for (const [, file] of html.matchAll(/\s(?:src|href)=["']([^"':?#\s]+\.(?:js|css)\?v=[\w.]+)["']/g)) found.add(new URL(file, PAGE).href);
  return [...found];
}
/** The courses app.js loads by itself (COURSE_FILES), as far as this phone has used them. */
async function coursesIn(script) {
  const list = /const COURSE_FILES = \{([^\n]*)\};/.exec(script), more = (/\$\{file\}\.js\?v=\$\{version\}([\w.]*)/.exec(script) || [])[1] || "";
  const found = [];
  for (const [, file, version] of (list ? list[1] : "").matchAll(/\["([\w./-]+)", (\d+)\]/g)) {
    if (await find(new URL(`${file}.js`, PAGE).href, true)) found.push(`${file}.js?v=${version}${more}`, `${file}.css?v=${version}${more}`);
  }
  return found.map((file) => new URL(file, PAGE).href);
}

/** The page as the site has it now. Accept: an old Android WebView writes the app's bridge only into a page asked for like this. */
async function pageFromSite(mode) {
  const answer = await fetch(new Request(PAGE, { headers: { Accept: "text/html" }, cache: mode || "no-cache", credentials: "same-origin" }));
  if (!good(answer)) throw new Error(`the page: ${answer.status}`);
  const html = await answer.text();
  if (!/<main id="view"/.test(html) || !namedIn(html).some((file) => /\/app\.js\?v=/.test(file))) throw new Error("not our page");   // a Wi-Fi's log-in page, for instance
  return html;
}

/** Everything a page needs into a cache of its own; the page itself last, so a cache with a page in it is complete.
 *  `mode` ("reload", "no-cache"): the site's files whatever is here; `changed` says if one of them was another. */
async function store(html, mode) {
  const id = hash(html);
  await write({ making: id });   // known before its first file is here, or drawn() would clear it away half-way
  const cache = await caches.open(VERSION + id);
  let changed = false;
  if (!mode && await cache.match(PAGE)) return { id, changed };
  const get = async (url) => {
    const here = await cache.match(url);
    if (here && !mode) return;
    const answer = (!mode && await find(url)) || await fetch(url, { cache: mode || "default" });
    if (!answer.ok) throw new Error(`${url}: ${answer.status}`);
    if (here && (await here.text()) === (await answer.clone().text())) return;
    changed = true;
    await cache.put(url, answer);
  };
  const files = namedIn(html);
  await Promise.all(files.map(get));
  const main = await cache.match(files.find((file) => /\/app\.js\?v=/.test(file)));
  await Promise.all((await coursesIn(await main.text())).map((url) => get(url).catch(() => {})));   // a course is missing: it comes when it is opened
  await cache.put(PAGE, new Response(html, { headers: { "Content-Type": "text/html; charset=utf-8" } }));
  return { id, changed };
}

let looking = null;
/** Ask the site for its page: {fresh: the promise of the new version's name, once all of it is here; null when it is the
 *  one in use; rest: what still goes on; gone: the site's app has no offline.js, so this worker has left}. */
function look() {
  if (looking) return looking;
  const mine = looking = (async () => {
    const html = await pageFromSite(), id = hash(html), { now, bad } = await note();
    if (!/\boffline\.js\b/.test(html)) {   // it would never say «drawn», and after two starts repair() would bring the withdrawn version back
      await leave();
      return { gone: true, fresh: null, rest: Promise.resolve() };
    }
    await write({ asked: Date.now() });
    if (id === now && await pageOf(now)) return { fresh: null, rest: lookTwice(html).catch(() => {}) };   // (the note says so, but the phone may have thrown the version away: then all of it comes again)
    const known = Boolean(bad && bad.id === id && Date.now() - bad.at < 24 * 3600e3);   // it drew nothing here: only if something in it is another now
    const fresh = store(html, known ? "no-cache" : "").then(async (made) => {
      if (known && !made.changed) return null;
      await write({ next: id, bad: null });
      return id;
    });
    return { fresh, rest: fresh.catch(() => {}) };
  })();
  mine.then((found) => found.rest).catch(() => {}).then(() => { looking = null; });
  return mine;
}

/** Two starts in a row that drew nothing. Everything anew from the site; was it all the same before, the release itself is
 *  broken (or there is no internet): back to the version before, and this one isn't used again until it changes. */
async function repair(event) {
  const state = await note(), before = await pageOf(state.before);
  const anew = pageFromSite("reload").then((html) => store(html, "reload")).catch(() => null);
  event.waitUntil(anew);
  const found = navigator.onLine === false ? null : await within(anew, PATIENT + PATCH - 500);
  if (found && found.id !== state.now) await take(found.id);
  else if (before && !(found && found.changed)) await write({ now: state.before, before: null, next: null, bad: { id: state.now, at: Date.now() }, tries: 0 });
}

/** Right after a release a server may still hand out an old file under a new number; kept for good, it would stay wrong.
 *  So a version's files are compared with the site once more, a while after it came. */
async function lookTwice(html) {
  const { now, at, twice } = await note();
  if (twice === now || !(Date.now() - (at || 0) > LOOK_TWICE_AFTER)) return;
  const cache = await caches.open(VERSION + now);
  await Promise.all(namedIn(html).map(async (url) => {
    const [kept, fresh] = await Promise.all([cache.match(url), fetch(url, { cache: "no-cache" })]);
    if (!good(fresh)) throw new Error(url);
    const copy = fresh.clone();
    if (!kept || (await kept.text()) !== (await fresh.text())) await cache.put(url, copy);
  }));
  await write({ twice: now });
}

const pageOf = async (id) => (id && await caches.has(VERSION + id) ? (await caches.open(VERSION + id)).match(PAGE) : null);

/** The new version becomes the one in use; the one before stays until this one has drawn a screen. */
async function take(id) {
  const { now, before } = await note();
  if (!id || id === now) return;   // nothing new
  await write({ now: id, before: now || before, next: null, at: Date.now(), tries: 0 });
}

// ---- the page is opened
async function open(event) {
  const from = Date.now(), state = await note();   // the note itself, not a copy: take() and write() change it
  if (state.next && await pageOf(state.next)) await take(state.next);
  const kept = await pageOf(state.now), answer = (page) => { event.waitUntil(write({ tries: (state.tries || 0) + 1 })); return page; };
  if (!kept) {   // nothing here (yet, or the browser has thrown it away): as without a worker, and fetched for the next time
    event.waitUntil(look().then((found) => found.rest).catch(() => {}));
    return fetch(event.request);
  }
  if ((state.tries || 0) >= 2) {
    await repair(event);
    return answer((await pageOf(state.now)) || kept);
  }
  const waited = Date.now() - (state.asked || 0) > PATIENT_AFTER ? PATIENT : QUICK, looked = look();
  event.waitUntil(looked.then((found) => found.rest).catch(() => {}));   // it goes on after the page has its answer
  if (navigator.onLine !== false) {
    const found = await within(looked.catch(() => null), waited);
    if (found && found.gone) return fetch(event.request);
    if (found && found.fresh) await take(await within(found.fresh.catch(() => null), PATIENT - (Date.now() - from)));
  }
  return answer((await pageOf(state.now)) || kept);
}

// ---- the files
/** A numbered file: the phone's copy, else the site's, and kept. No internet and this number isn't here: a script or
 *  style of another version is better than none. */
async function numbered(event, url) {
  const hit = await within(find(url.href), PATCH).catch(() => null);
  if (hit) return hit;
  const code = /\.(js|css)$/.test(url.pathname);
  try {
    const answer = await fetch(event.request);
    if (good(answer)) event.waitUntil(keep(url, answer.clone(), code));
    return answer;
  } catch (error) {
    const other = code && await find(url.href, true);
    if (other) return other;
    throw error;
  }
}
async function keep(url, answer, code) {
  try {
    const { now } = await note(), cache = await caches.open(code && now ? VERSION + now : KEPT);
    await cache.put(url.href, answer);
    if (code || !url.search) return;
    for (const old of await cache.keys(url.href, { ignoreSearch: true })) if (old.url !== url.href) await cache.delete(old);   // its older numbers
  } catch (e) { /* storage full: the app goes on without a copy */ }
}

const looked = new Set();   // pictures compared with the site since this worker started
/** A sound, or a picture or font without a number. Sounds and fonts never change under their name; pictures may. */
async function plain(event, url) {
  const hit = await within(find(url.href), PATCH).catch(() => null), range = event.request.headers.get("range");
  const fresh = () => fetch(url.href, { cache: hit ? "no-cache" : "default" }).then(async (answer) => {
    if (good(answer)) { const copy = answer.clone(); if (hit) await keep(url, copy); else event.waitUntil(keep(url, copy)); }
    return answer;
  });
  if (!hit) { const answer = await fresh(); return range && good(answer) ? part(answer, range) : answer; }
  if (/\.(svg|png|jpg|webp)$/.test(url.pathname) && !looked.has(url.href)) { looked.add(url.href); event.waitUntil(fresh().catch(() => {})); }
  return range ? part(hit, range) : hit;
}
/** An iPhone asks for a sound piece by piece and takes nothing else. */
async function part(answer, range) {
  const data = await answer.arrayBuffer(), [, a, b] = /^bytes=(\d*)-(\d*)$/.exec(range) || [];
  if (a === undefined || (!a && !b)) return new Response(data, { headers: answer.headers });
  const from = a ? Number(a) : Math.max(0, data.byteLength - Number(b)), to = a && b ? Math.min(Number(b), data.byteLength - 1) : data.byteLength - 1;
  if (from > to) return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${data.byteLength}` } });
  return new Response(data.slice(from, to + 1), { status: 206, headers: {
    "Content-Type": answer.headers.get("Content-Type") || "audio/mpeg", "Accept-Ranges": "bytes",
    "Content-Range": `bytes ${from}-${to}/${data.byteLength}`, "Content-Length": String(to + 1 - from) } });
}

const numberedFile = (url) => /^\?v=[\w.]+$/.test(url.search) && /\.(js|css|json|svg|png|jpg|webp|woff2)$/.test(url.pathname);
const plainFile = (url, inside) => Boolean(inside) && !/^(icons|get)\//.test(inside) && (/\.mp3$/.test(inside) || (!url.search && /\.(svg|png|jpg|webp|woff2)$/.test(inside)));

self.addEventListener("fetch", (event) => {
  const { request } = event, url = new URL(request.url);
  if (off || request.method !== "GET" || url.origin !== self.location.origin) return;
  if (request.mode === "navigate") {
    const ours = (url.pathname === HERE || url.pathname === `${HERE}index.html`) && !/tgWebApp/.test(url.search + url.hash);
    if (ours && (!request.destination || request.destination === "document")) event.respondWith(guarded(event, open(event), PATIENT + PATCH));   // not in a frame: that is Telegram
    return;
  }
  const inside = url.pathname.startsWith(HERE) ? url.pathname.slice(HERE.length) : null;
  const ours = numberedFile(url) ? numbered : plainFile(url, inside) ? plain : null;
  if (ours) event.respondWith(ours(event, url));
});

// ---- coming and going
self.addEventListener("install", (event) => {
  if (off) { self.skipWaiting(); return; }   // to clear up at once, also behind a worker that is broken
  event.waitUntil((async () => {
    const { now } = await note();
    if (await pageOf(now)) return;   // a newer worker: what is kept stays
    await write({ now: (await store(await pageFromSite())).id, at: Date.now(), asked: Date.now(), tries: 0 });
  })());
});

self.addEventListener("activate", (event) => { event.waitUntil(off ? leave() : self.clients.claim()); });

async function leave() {
  off = true;
  for (const name of await caches.keys()) if (name.startsWith(NAME)) await caches.delete(name);
  noted = {};
  await self.registration.unregister();
  for (const client of await self.clients.matchAll({ includeUncontrolled: true })) client.postMessage({ deus: "off" });
}

/** From the page (offline.js):
 *  drawn: a screen is there, so this version works. `files`: what the page has loaded so far, also before this worker came.
 *  left:  the app was closed again before it could draw anything: that says nothing against the version.
 *  look:  the app comes back after a while: anything new? The answer is «ready» when a new version is complete.
 *  leave: the switch is off, or the page is inside Telegram after all. */
self.addEventListener("message", (event) => {
  const { deus, files } = event.data || {};
  if (off || !event.source) return;
  if (deus === "leave") event.waitUntil(leave());
  if (deus === "left") event.waitUntil(note().then((state) => write({ tries: Math.max(0, (state.tries || 0) - 1) })));
  if (deus === "look") event.waitUntil(look().then((found) => Promise.all([found.fresh, found.rest])).then(([id]) => { if (id) event.source.postMessage({ deus: "ready" }); }).catch(() => {}));
  if (deus === "drawn") event.waitUntil(drawn(event.source.id, files || []).catch(() => {}));
});

async function drawn(page, files) {
  const state = await note();
  await write({ tries: 0 });
  const others = (await self.clients.matchAll({ type: "window" })).filter((client) => client.id !== page);
  if (!others.length) {   // this window is the only one: nobody needs the version before any more
    const stay = () => [state.now, state.next, state.making, state.bad && state.bad.id].filter(Boolean).map((id) => VERSION + id).concat(KEPT, NOTE, TODAY);   // asked anew each time: a new version may begin to come in meanwhile
    for (const name of await caches.keys()) if (name.startsWith(NAME) && !stay().includes(name)) await caches.delete(name);
    if (state.before) await write({ before: null });
  }
  for (const file of files) {
    const url = new URL(file, PAGE), inside = url.pathname.startsWith(HERE) ? url.pathname.slice(HERE.length) : null;
    if (off || url.origin !== self.location.origin || !(numberedFile(url) || plainFile(url, inside)) || await find(url.href)) continue;
    const answer = await fetch(url.href).catch(() => null);
    if (good(answer)) await keep(url, answer, /\.(js|css)$/.test(url.pathname));
  }
}

// ---- the evening reminder on an iPhone: a push from the bot (its src/app_today.py), once a day at most
/** Every push must show something, or the phone takes the permission away. The bot sends none for a day that is done; but a phone may
 *  have been off since, and an exercise done meanwhile, here (the page's note) or in Telegram (the bot knows it): then it says that. */
async function remind(said) {
  const note = await caches.match(`${PAGE}__today`, { cacheName: TODAY }).then((kept) => (kept ? kept.json() : {})).catch(() => ({}));
  let body = said.text || "", done = !said.test && Boolean(said.date) && note.done === said.date, streak = note.streak;
  if (!said.test && !done && note.api && said.ticket) {
    const asked = await within(fetch(`${note.api}today`, { method: "POST", headers: { "Content-Type": "text/plain" }, body: JSON.stringify({ ticket: said.ticket }) })
      .then(async (answer) => (answer.status === 410 ? { gone: true } : (await answer.json()).remind)).catch(() => null), 4000);
    if (asked && asked.gone) body = "";   // logged out since: how somebody practises is nobody else's business
    done = Boolean(asked && asked.day && asked.day.done && asked.day.date === said.date);
    if (done) streak = asked.day.streak;
  }
  await self.registration.showNotification("DEUS Lernen", { body: done ? (note.said || "").replace("{n}", streak) : body, tag: "deus-today", icon: "icons/icon-192.png", silent: done, data: { open: said.open || "" } });
}
self.addEventListener("push", (event) => {
  let said = {};
  try { said = event.data.json() || {}; } catch (e) { /* nothing in it: the app's name is shown */ }
  event.waitUntil(remind(said));
});
/** A tap: the open app comes to the front, as it is or at the exercise (platform.js, onOpen); else it is opened there. */
self.addEventListener("notificationclick", (event) => {
  const { open } = event.notification.data || {};
  event.notification.close();
  event.waitUntil((async () => {
    const pages = await self.clients.matchAll({ type: "window", includeUncontrolled: true }), here = pages.find((page) => new URL(page.url).pathname === HERE);
    if (!here) return self.clients.openWindow(`${PAGE}?${open ? `open=${open}&` : ""}src=nudge`);
    here.postMessage({ deus: "open", open });
    return here.focus();
  })());
});
