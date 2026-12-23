/* DEUS Lernen - the app without internet: the page's side (docs/app_plan/packages/B-offline.md in the bot's repo).
   Inside Telegram this file does nothing at all, and window.DEUS_OFFLINE isn't there: app.js then works as it always did.

   1. The service worker (sw.js) keeps the app's files. It is put in place after the first screen is drawn, and sent away
      by offline-switch.js. */
(() => {
  "use strict";

  const HERE = new URL("./", location.href).pathname;   // "/app/", or "/app-next/" for the preview
  const LOCAL = ["localhost", "127.0.0.1"].includes(location.hostname);
  const quiet = (promise) => Promise.resolve(promise).catch(() => {});
  const storage = {
    get: (key) => { try { return localStorage.getItem(key); } catch (e) { return null; } },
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

  const say = (message) => { if (worker && worker.controller) worker.controller.postMessage(message); };
  const isOff = async () => /DEUS_OFFLINE_OFF\s*=\s*true/.test(await (await fetch("offline-switch.js", { cache: "no-store" })).text());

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
  let isDrawn = false, running = false, trouble = false;
  drawn.then(() => { isDrawn = true; });
  window.addEventListener("error", (event) => { if (event.target === window) trouble = true; });
  window.addEventListener("unhandledrejection", () => { trouble = true; });
  window.addEventListener("pagehide", () => { if (!isDrawn && running && !trouble) say({ deus: "left" }); });

  /** What the page has loaded from our own site, for a worker that came after it. */
  const loaded = () => performance.getEntriesByType("resource").map((row) => row.name).filter((url) => url.startsWith(location.origin) && !/\/api\//.test(url));

  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  drawn.then(() => say({ deus: "drawn", files: loaded() }));   // this version of the app works

  let placed = null;
  /** Somebody is in the app: the worker is put in place, or looks after itself. The start comes first, so a little later. */
  async function putInPlace() {
    if (!worker) return;
    const there = worker.controller;
    await wait(there ? 1500 : 3000);
    if (await isOff().catch(() => false)) { await files.drop(); return; }
    await worker.register("sw.js", { scope: "./", updateViaCache: "none" });
    if (there) return;
    if (!worker.controller) await new Promise((resolve) => worker.addEventListener("controllerchange", resolve, { once: true }));
    say({ deus: "drawn", files: loaded() });   // what came before there was a worker
  }

  window.DEUS_OFFLINE = {
    files,
    /** app.js: it has been read to its end. */
    running() { running = true; },
    /** app.js: the student is in, the first screen is drawn. */
    started() { placed = placed || quiet(putInPlace()); return placed; },   // no worker here: the app works as without one
  };
})();
