/* DEUS Lernen - what only the installed app needs (apk/). platform.js loads this file there and nowhere else, so
   Telegram and browsers never see it. Everything the shell can do natively is behind platform.js (P.*); texts are the
   nat_ keys at the end of i18n.js.

   1. The launch screen goes as soon as the page has drawn something.
   2. «A new version is ready». Students get the app from a chat, so nobody updates it for them. Most news come with
      the page itself and need nothing; this is only for a new shell. app/shell.json says which one is the newest:
        { "android": { "latest": "1.0.12", "min": "1.0.9", "url": "https://…" } }
      Older than `min`: a calm full page with one button, before anything else. Older than `latest`: a line in the
      settings (settingsRow) and one quiet hint, once per version. No file, no internet, a version the app can't
      name, the teacher's own build: nothing happens.
   3. A WebView before Chrome 84 puts everything in a flex box edge to edge: there the distance is made of margins.
   4. The row «Widget for the home screen» in the settings: only while the phone can do it and there is none yet. */
(() => {
  "use strict";

  const P = window.DEUS_PLATFORM;
  if (!P || !P.nativeApp) return;

  const LANGS = ["en", "de", "ru", "uz"];
  const t = (key) => { const row = window.DEUS_I18N[key] || []; return row[LANGS.indexOf(document.documentElement.lang)] || row[0] || ""; };
  const esc = (text) => String(text).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

  // ---- 1. the launch screen
  function watchStart() {
    const view = document.getElementById("view");
    /** Something to look at: a screen, not the waiting mark (the launch screen shows the same mark already). */
    const drawn = () => view.childElementCount > 0 && !view.querySelector(".boot");
    // two frames later it is really on the glass
    const look = () => { if (drawn()) { watcher.disconnect(); requestAnimationFrame(() => requestAnimationFrame(() => P.shellReady())); } };
    const watcher = new MutationObserver(look);
    watcher.observe(view, { childList: true });
    look();
  }
  const begin = () => { addGaps(); watchStart(); };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", begin); else begin();

  // ---- 2. a new version
  const STYLE = `
    .nat-must { position: fixed; top: 0; right: 0; bottom: 0; left: 0; z-index: 90; overflow-y: auto; display: flex; background: var(--bg); color: var(--ink);
      padding: calc(24px + var(--safe-area-inset-top, env(safe-area-inset-top, 0px))) 24px calc(24px + var(--safe-area-inset-bottom, env(safe-area-inset-bottom, 0px))); }
    .nat-box { margin: auto; width: 100%; max-width: 420px; display: flex; flex-direction: column; align-items: center; text-align: center; gap: 14px; }
    .nat-mark svg { width: 76px; height: 76px; display: block; border-radius: 19px; }
    .nat-box h1 { margin: 10px 0 0; }
    .nat-box p { margin: 0; }
    .nat-box .btn { width: 100%; margin-top: 14px; }
    body.nat-open { overflow: hidden; }
    .nat-hint { position: fixed; left: 16px; right: 16px; z-index: 60; bottom: calc(84px + var(--safe-area-inset-bottom, env(safe-area-inset-bottom, 0px))); max-width: 420px; margin: 0 auto;
      padding: 13px 18px; border: 0; border-radius: 16px; background: var(--ink); color: var(--bg); font: inherit; font-weight: 700; text-align: center; animation: nat-in .35s ease both; }
    @keyframes nat-in { from { opacity: 0; transform: translateY(12px); } }`;
  const HINT_KEY = "deus.shell.hint";   // the version the hint was shown for
  const parts = (version) => String(version || "").split(".").map((part) => parseInt(part, 10) || 0);
  /** Is version `a` older than `b`? "1.0.9" is older than "1.0.12". */
  const older = (a, b) => {
    const x = parts(a), y = parts(b);
    for (let i = 0; i < Math.max(x.length, y.length); i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) < (y[i] || 0);
    return false;
  };
  const styled = () => { if (!document.getElementById("nat-style")) document.head.appendChild(Object.assign(document.createElement("style"), { id: "nat-style", textContent: STYLE })); };
  let ready = null;   // { latest, url } when a newer shell is there

  /** Older than the oldest one that still works: nothing else first. The results waiting on this phone stay in its
   *  outbox and go out from the new version (it installs over this one and keeps the storage). */
  function mustUpdate(url) {
    styled();
    const page = document.createElement("div");
    page.className = "nat-must";
    page.setAttribute("role", "dialog");
    page.innerHTML = `<div class="nat-box">
        <span class="nat-mark" aria-hidden="true"><svg viewBox="0 0 32 32"><rect width="32" height="32" rx="7" fill="#16181d"/><rect x="7" y="8" width="18" height="4.5" rx="2" fill="#f6f3ec"/><rect x="7" y="14" width="18" height="4.5" rx="2" fill="#c8352c"/><rect x="7" y="20" width="18" height="4.5" rx="2" fill="#e3a414"/></svg></span>
        <h1>${esc(t("nat_must_h"))}</h1>
        <p>${esc(t("nat_must_b"))}</p>
        <button class="btn" type="button">${esc(t("nat_get"))}</button>
        <p class="fine">${esc(t("nat_how"))}</p>
      </div>`;
    page.querySelector("button").addEventListener("click", () => { P.haptic("tap"); P.openLink(url); });
    document.body.appendChild(page);
    document.body.classList.add("nat-open");
    P.covered = true;
    P.shellReady();
  }

  /** One quiet line at the top for a few seconds, once per version. */
  function hint(latest) {
    let seen = null;
    try { seen = localStorage.getItem(HINT_KEY); } catch (e) { return; }
    if (seen === latest) return;
    styled();
    const line = document.createElement("button");
    line.type = "button";
    line.className = "nat-hint";
    let leaving = 0;
    const gone = () => { clearInterval(leaving); line.remove(); };
    line.addEventListener("click", () => { P.haptic("tap"); gone(); P.openLink(ready.url); });
    // only on the home screen: it goes with it, so it never lies over the buttons of an exercise
    const atHome = () => Boolean(document.querySelector("#tabs button.on[data-tab=home]")) && !document.getElementById("tabs").hidden;
    const show = () => {
      if (!atHome()) { setTimeout(show, 3000); return; }
      try { localStorage.setItem(HINT_KEY, latest); } catch (e) { return; }   // no storage: better none than one at every start
      line.textContent = t("nat_hint");   // only now: at the start the app doesn't know the student's language yet
      document.body.appendChild(line);
      leaving = setInterval(() => { if (!atHome()) gone(); }, 200);
      setTimeout(gone, 9000);
    };
    setTimeout(show, 2500);
  }

  fetch("shell.json", { cache: "no-cache" }).then((response) => (response.ok ? response.json() : null)).then((file) => {
    const news = file && file[window.Capacitor.getPlatform ? window.Capacitor.getPlatform() : "android"];   // an iPhone has its own entry, or none
    if (!news || !/^https:\/\//.test(news.url || "") || !parts(P.shellVersion).some(Boolean)) return;
    if (/^0\./.test(P.shellVersion)) return;   // the teacher's build (0.1.9, app-next): the file counts the students' (1.0.9) and leads to theirs
    if (news.min && older(P.shellVersion, news.min)) { mustUpdate(news.url); return; }
    if (!news.latest || !older(P.shellVersion, news.latest)) return;
    ready = { latest: news.latest, url: news.url };
    hint(news.latest);
  }).catch(() => { /* no internet: another time */ });

  // ---- 4. the widget: a row in the settings (app.js), as long as this phone can put one on the home screen and there is none
  let widget = false;   // as the phone said last
  function lookForWidget() {
    if (!P.remind || !P.remind.pin) return;   // an app from before it (0.1.9), an iPhone
    P.remind.wantsWidget().then((wants) => {
      widget = wants;
      const row = document.querySelector('[data-act="widget"]');
      if (row && !wants) row.remove();
    }).catch(() => {});
  }
  lookForWidget();
  // back from Android's question or from the home screen; the phone needs a moment to put the widget there
  for (const [target, name] of [[window, "focus"], [document, "visibilitychange"]]) target.addEventListener(name, () => { if (!document.hidden) { lookForWidget(); setTimeout(lookForWidget, 2000); } });

  // ---- 3. an old WebView: `gap` between the parts of a flex box (a grid knows it since Chrome 66, a flex box since 84)
  function addGaps() {
    const probe = document.createElement("div");
    probe.style.cssText = "position:absolute;visibility:hidden;display:flex;flex-direction:column;row-gap:1px";
    probe.append(document.createElement("i"), document.createElement("i"));
    document.body.appendChild(probe);
    const known = probe.scrollHeight === 1;
    probe.remove();
    if (known) return;
    const given = new Map();   // element -> { side: what its own style said before }
    const spread = () => {
      for (const [el, own] of given) Object.assign(el.style, own);
      given.clear();
      const todo = [];
      for (const box of document.body.getElementsByTagName("*")) {   // first read everything, then write
        if (!box.firstElementChild) continue;
        const style = getComputedStyle(box);
        if (style.display !== "flex" && style.display !== "inline-flex") continue;
        const across = parseFloat(style.columnGap) || 0, down = parseFloat(style.rowGap) || 0;
        const column = style.flexDirection.startsWith("column"), turned = style.flexDirection.endsWith("reverse");
        const [after, before] = column ? ["marginBottom", "marginTop"] : ["marginRight", "marginLeft"], room = column ? down : across;
        const items = [...box.childNodes].filter((node) => {
          if (node.nodeType === 3) return node.data.trim();
          if (node.nodeType !== 1) return false;
          const own = getComputedStyle(node);
          return own.display !== "none" && own.position !== "absolute" && own.position !== "fixed";
        });
        const add = (el, side, size) => { if (size) todo.push([el, side, `${(parseFloat(getComputedStyle(el)[side]) || 0) + size}px`]); };
        items.forEach((item, i) => {
          const next = items[i + 1];
          if (next && item.nodeType === 1) add(item, turned ? before : after, room);
          else if (next && next.nodeType === 1) add(next, turned ? after : before, room);
          if (!column && style.flexWrap !== "nowrap" && item.nodeType === 1) add(item, "marginBottom", down);
        });
      }
      for (const [el, side, value] of todo) {
        if (!given.has(el)) given.set(el, {});
        given.get(el)[side] = el.style[side];
        el.style[side] = value;
      }
    };
    new MutationObserver(spread).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["class", "hidden", "open"] });
    spread();
  }

  window.DEUS_NATIVE = {
    /** «Widget for the home screen» in the settings: does it belong there now? A tap: Android asks. */
    offersWidget: () => widget,
    pinWidget() { P.remind.pin().then(() => setTimeout(lookForWidget, 2000)).catch(() => {}); },
    /** The line in the settings (app.js): null when this is the newest version, else what the row says and does. */
    settingsRow: () => (ready ? { title: `⬆️ ${t("nat_row")}`, sub: t("nat_row_sub"), open: () => P.openLink(ready.url) } : null),
  };
})();
