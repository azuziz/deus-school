/* DEUS Lernen on an iPhone, the way onto the Home Screen (docs/app_plan/packages/A-iphone.md and design/iphone.html in
   the bot's repo). app.js loads this only on an iPhone or iPad whose browser shows the app without a log-in
   (installGuide there): Apple lets only the student put an icon on the Home Screen, so these screens show how.
   - in the built-in browser of Telegram or another app: «Open in Safari»
   - in Safari: three steps, with the buttons this Safari has (they moved in 26 and again in 27)
   - back from there: «Is the icon on your Home Screen?» - Safari never tells a page, so nothing here says it is
   Apple's buttons have Apple's own names, in the language of the phone and not of this page. */
(() => {
  "use strict";

  const { view, esc, t, on, haptic, language, state, platform: P } = window.DEUS.core;
  const MARK = `<svg viewBox="0 0 32 32" aria-hidden="true"><rect width="32" height="32" rx="7" fill="#16181d"/><rect x="7" y="8" width="18" height="4.5" rx="2" fill="#f6f3ec"/><rect x="7" y="14" width="18" height="4.5" rx="2" fill="#c8352c"/><rect x="7" y="20" width="18" height="4.5" rx="2" fill="#e3a414"/></svg>`;
  const line = (d, width) => `<path d="${d}" fill="none" stroke="currentColor" stroke-width="${width || 1.9}" stroke-linecap="round" stroke-linejoin="round"/>`;
  const icon = (body, cls) => `<svg class="ip-i ${cls || ""}" viewBox="0 0 24 24" aria-hidden="true">${body}</svg>`;
  const I = {
    share: line("M12 15V3.5M8.2 7 12 3.2 15.8 7M8 10.5H6.6A1.6 1.6 0 0 0 5 12.1v7.3A1.6 1.6 0 0 0 6.6 21h10.8a1.6 1.6 0 0 0 1.6-1.6v-7.3a1.6 1.6 0 0 0-1.6-1.6H16"),
    dots: `<g fill="currentColor"><circle cx="5.5" cy="12" r="1.9"/><circle cx="12" cy="12" r="1.9"/><circle cx="18.5" cy="12" r="1.9"/></g>`,
    lines: line("M4.5 7h15M4.5 12h15M4.5 17h15", 2.1),
    down: line("M6 9.5l6 6 6-6", 2.2),
    plus: `<rect x="3.8" y="3.8" width="16.4" height="16.4" rx="4.4" fill="none" stroke="currentColor" stroke-width="1.9"/>${line("M12 8.2v7.6M8.2 12h7.6")}`,
    check: line("M5 12.5l4.6 4.6L19 7.5", 2.4),
    back: line("M14.5 5l-7 7 7 7", 2.1),
    next: line("M9.5 5l7 7-7 7", 2.1),
    page: `<rect x="5" y="5" width="14" height="8" rx="2" fill="none" stroke="currentColor" stroke-width="1.8"/>${line("M5 16.8h14M5 20h9", 1.8)}`,
    turn: line("M18.5 9.5A7 7 0 1 0 19 12M19 5v4.8h-4.8"),
    tabs: `<rect x="4" y="8" width="12" height="12" rx="2.6" fill="none" stroke="currentColor" stroke-width="1.8"/>${line("M8.5 4.5H17A2.6 2.6 0 0 1 19.6 7v8.4", 1.8)}`,
    book: line("M12 6.4C10.3 5 7.700 4.600 4 4.900v13c3.700-.3 6.300.1 8 1.500 1.700-1.400 4.300-1.800 8-1.500v-13c-3.700-.3-6.300.1-8 1.500zM12 6.400v13", 1.8),
  };

  // ---- Apple's own words: seen on an iPhone in Russian (Safari 26), the others from Apple's pages. An iPhone has no
  // Uzbek menus: a phone in a language that isn't here is in Russian or English, so both names stand next to the picture.
  const NAMES = {
    ru: { share: "Поделиться", home: "На экран «Домой»", home26: "Добавить на экран «Домой»", add: "Добавить" },
    de: { share: "Teilen", home: "Zum Home-Bildschirm", add: "Hinzufügen" },
    en: { share: "Share", home: "Add to Home Screen", add: "Add" },
  };
  const phone = (navigator.language || "").slice(0, 2).toLowerCase();
  function apple(key, newer) {
    const name = (code) => (newer && NAMES[code][`${key}26`]) || NAMES[code][key];
    return NAMES[phone] ? name(phone) : `${name("ru")} / ${name("en")}`;
  }

  /** iOS 26 changed the sheet behind «Share»: a few round buttons, and the list with «Add to Home Screen» only behind the last
   *  of them. That one shows an arrow down in 26.5 (seen in Apple's simulator) and ··· on the school's own recording of an
   *  earlier 26; between the two both are drawn. A ··· in a square is there as well, among the apps, and leads nowhere.
   *  In 18 the sheet is the list itself, a little further down (simulator, 18.5). Chrome says iOS's version, Safari its own. */
  const [system, minor] = (/Version\/(\d+)\.(\d+)/.exec(navigator.userAgent) || / OS (\d+)_(\d+)/.exec(navigator.userAgent) || [0, 0, 0]).slice(1).map(Number);

  /** Which buttons this browser has: "lines" (Safari 27: ≡ left of the address), "dots" (26: ··· on the right),
   *  "share" (18 and older, and every Safari set to the wide bar: the Share button in the middle below), "pad", "chrome";
   *  "" when it isn't clear - then the student picks the bar that looks like theirs. */
  function layout() {
    if (P.browser === "chrome") return "chrome";
    if (P.ipad) return "pad";
    return P.safariVersion >= 27 ? "lines" : P.safariVersion === 26 ? "dots" : P.safariVersion ? "share" : "";
  }

  const html = (text) => esc(text).replace(/ ([—–]) /g, "\u00a0$1 ");
  /** A text with little pictures in it: {dots}, {lines}, {down}, {share}. `round`: buttons that are circles on the phone,
   *  each on one line with the word before it. */
  const drawn = (text, round) => html(text).replace(/(\S+ )?\{(dots|lines|down|share)\}/g, (all, word, key) => (round
    ? `<span class="ip-pair">${word || ""}${icon(I[key], "in ip-circle")}</span>` : `${word || ""}${icon(I[key], "in")}`));
  const LANG_NAMES = { ru: "Русский", uz: "O‘zbekcha", de: "Deutsch", en: "English" };
  let langOpen = false, again = null, stay = null, timer = 0;

  /** Little room (a small phone, big type): the picture gives way first, then «Start here», which must never lie on
   *  something to tap. Asked again when the bars of the browser move or the type has loaded. */
  function fit() {
    if (!view.querySelector(".ip")) return;
    const point = view.querySelector(".ip-point"), links = view.querySelector(".ip-links");
    const covered = () => Boolean(point && links) && point.getBoundingClientRect().top < links.getBoundingClientRect().bottom + window.scrollY + 4;
    view.classList.remove("ip-tight", "ip-full");
    if (covered() || document.documentElement.scrollHeight > window.innerHeight + 1) view.classList.add("ip-tight");
    if (covered()) view.classList.add("ip-full");
  }

  /** One screen of the guide. `draw` is kept, so that a change of the language can draw it once more. */
  function screen(draw) {
    again = () => screen(draw);
    clearTimeout(timer);
    const { cls, body, acts } = draw();
    view.className = `login-view ip-view ${cls || ""}`;
    view.innerHTML = `<div class="ip">
        <div class="ip-lang${langOpen ? " open" : ""}">${langOpen
          ? Object.keys(LANG_NAMES).map((code) => `<button type="button" data-act="lang" data-code="${code}" class="${code === state.lang ? "on" : ""}">${LANG_NAMES[code]}</button>`).join("")
          : `<button type="button" data-act="langs" aria-label="${esc(t("language"))}">${esc(state.lang.toUpperCase())}${icon(I.down)}</button>`}</div>
        ${body}</div>`;
    window.scrollTo(0, 0);
    fit();
    on({
      ...acts,
      langs: () => { haptic("tap"); langOpen = true; again(); },
      lang: (d) => { haptic("tap"); langOpen = false; P.keepLanguage(d.code); language(d.code); again(); },
      stay: () => { haptic("tap"); stop(); stay(); },
    });
  }

  const art = `<div class="ip-art" aria-hidden="true">${"<i></i>".repeat(4)}<i class="on">${MARK}</i>${"<i></i>".repeat(4)}</div>`;
  const step = (i, picture, main, sub) => `<li class="ip-step" style="--i:${i}"><span class="ip-n">${picture}</span><span><b>${main}</b>${sub ? `<small>${sub}</small>` : ""}</span></li>`;
  const quiet = (act, key) => `<button class="ip-quiet" type="button" data-act="${act}">${esc(t(key))}</button>`;

  // ---- 1. Not in Safari: over there first
  const here = location.href.split("#")[0];
  const link = new URL(`get/${location.search}`, here).href;   // to copy: the page that leads here from any phone
  let copied = false, stuck = false;
  async function copy() {
    haptic("tap");
    copied = await P.copy(link);
    if (copied) { again(); clearTimeout(timer); timer = setTimeout(() => { copied = false; if (view.querySelector(".ip-out")) again(); }, 4000); }
  }
  const outside = () => ({
    body: `<div class="ip-main ip-out${stuck ? " stuck" : ""}">
        ${stuck ? `<span class="ip-mark">${MARK}</span>` : art}
        <h1>${html(t("ip_out_h"))}</h1>
        ${stuck ? `<ol class="ip-steps still">
          ${step(0, "1", html(t("ip_out_copy")))}
          ${step(1, "2", html(t("ip_out_2")), html(t("ip_out_2s")))}
          ${step(2, "3", html(t("ip_out_3")), html(t("ip_out_3s")))}</ol>` : `<p class="ip-lead">${html(t("ip_out_b"))}</p>`}
      </div>
      <div class="ip-bottom">
        ${stuck ? `<button class="btn" type="button" data-act="copy">${esc(t(copied ? "ip_out_copied" : "ip_out_copy"))}</button>
          <a class="btn ghost" data-act="safari" href="${esc(`x-safari-${here}#safari`)}">${esc(t("ip_out_btn"))}</a>`
        : `<a class="btn" data-act="safari" href="${esc(`x-safari-${here}#safari`)}">${esc(t("ip_out_btn"))}</a>
          <button class="btn ghost" type="button" data-act="copy">${esc(t(copied ? "ip_out_copied" : "ip_out_copy"))}</button>
          <p class="fine">${html(t("ip_out_fine"))}</p>`}
        ${P.browser !== "telegram" && "serviceWorker" in navigator ? quiet("stay", "ip_stay") : ""}
      </div>`,
    acts: {
      copy,
      safari: () => {   // the link itself does it; still here after a while: the way that always works
        haptic("tap");
        clearTimeout(timer);
        timer = setTimeout(() => { if (!document.hidden && !stuck && view.querySelector(".ip-out")) { stuck = true; again(); } }, 2500);
      },
    },
  });

  // ---- 2. In Safari: three steps. The first line is what to tap first, the small one what comes with it.
  const steps = (kind) => () => {
    const newer = system >= 26 || kind === "lines" || kind === "dots";
    const share = `${icon(I.share, "in")} <span class="ip-name">${esc(apple("share"))}</span>`;
    const first = {
      dots: [I.dots, "ip_1_dots", drawn(t("ip_then")).replace("{x}", share)],
      lines: [I.lines, "ip_1_lines", drawn(t("ip_then")).replace("{x}", share)],
      share: [I.share, "ip_1_share", html(t("ip_1_share_s"))],
      pad: [I.share, "ip_1_pad", html(t("ip_1_share_s"))],
      chrome: [I.share, "ip_1_chrome", html(t("ip_1_share_s"))],
    }[kind];
    const find = !newer ? "ip_2_list" : system > 26 || minor >= 5 || kind === "lines" ? "ip_2_down" : "ip_2_dots";
    const point = ["dots", "lines", "share"].includes(kind);   // only where the button's place is known
    return {
      cls: `ip-safari ${kind}`,
      body: `<div class="ip-main">
          <span class="ip-mark">${MARK}</span>
          <h1>${html(t("ip_h"))}</h1>
          <ol class="ip-steps">
            ${step(0, icon(first[0]), drawn(t(first[1])), first[2])}
            ${step(1, icon(I.plus), esc(apple("home", newer)), drawn(t(find), true))}
            ${step(2, icon(I.check), esc(apple("add")), html(t("ip_3_s")))}
          </ol>
          <div class="ip-links">${kind === "chrome" ? quiet("out", "ip_out_btn") : quiet("which", "ip_other")}${quiet("stay", "ip_stay")}</div>
        </div>
        ${point ? `<span class="ip-point" aria-hidden="true">${esc(t("ip_point"))}</span>` : ""}`,
      acts: { which: () => { haptic("tap"); screen(which); }, out: () => { haptic("tap"); screen(outside); } },
    };
  };

  // ---- 2b. «My buttons look different»: the bars Safari can have, tap the one that is yours
  const hit = (picture) => `<span class="hit">${icon(picture)}</span>`;
  const address = (left, right) => `<span class="ip-address">${left}<em>${esc(location.hostname)}</em>${right}</span>`;
  const BARS = [
    ["dots", `<span class="dot">${icon(I.back)}</span>${address(icon(I.page), icon(I.turn))}<span class="dot">${hit(I.dots)}</span>`],
    ["lines", `<span class="dot">${icon(I.back)}</span>${address(hit(I.lines), icon(I.turn))}<span class="dot">${icon(I.tabs)}</span>`],
    ["share", `<span class="wide">${icon(I.back)}${icon(I.next)}${hit(I.share)}${icon(I.book)}${icon(I.tabs)}</span>`],
  ];
  const which = () => ({
    cls: "ip-which",
    body: `<div class="ip-main">
        <span class="ip-mark">${MARK}</span>
        <h1>${html(t("ip_which_h"))}</h1>
        <p class="ip-lead">${html(t("ip_which_b"))}</p>
        <div class="ip-bars">${BARS.map(([kind, bar]) => `<button class="ip-bar" type="button" data-act="bar" data-kind="${kind}" aria-label="${esc(t("ip_which_h"))}">${bar}</button>`).join("")}</div>
        <div class="ip-links">${quiet("out", "ip_which_no")}</div>
      </div>`,
    acts: { out: () => { haptic("tap"); screen(outside); }, bar: (d) => { haptic("tap"); chosen = d.kind; screen(steps(d.kind)); } },
  });
  let chosen = "";

  // ---- 3. Back again. Adding the icon leads out of Safari; whoever returns here has it - or was only looking for it.
  // Safari keeps the page open for weeks, so the question is also what a later visit begins with.
  const BACK_KEY = "deus.guide";
  const remember = (yes) => { try { if (yes) localStorage.setItem(BACK_KEY, "1"); else localStorage.removeItem(BACK_KEY); } catch (e) { /* private mode */ } };
  const remembered = () => { try { return localStorage.getItem(BACK_KEY) === "1"; } catch (e) { return false; } };
  const back = () => ({
    body: `<div class="ip-main ip-back">
        ${art}
        <h1>${html(t("ip_back_h"))}</h1>
        <p class="ip-lead">${html(t("ip_back_b"))}</p>
      </div>
      <div class="ip-bottom"><button class="btn ghost" type="button" data-act="steps">${esc(t("ip_again"))}</button></div>`,
    acts: { steps: () => { haptic("tap"); remember(false); first(); } },
  });

  // iOS may freeze the page before it hears that it is hidden (it hears it on coming back then), or throw it away and load
  // it anew. So the last tick says when it was last awake, and the question is noted on leaving, not on coming back - but
  // not when the page itself goes (loaded again, another page): only another app counts.
  let left = 0, awake = 0, ticks = 0, going = false;
  const goes = () => { going = true; if (left && Date.now() - left < 500) remember(false); };
  const stays = () => { going = false; };
  function seen() {
    if (!view.querySelector(".ip")) { stop(); return; }   // another screen took over
    const steps = Boolean(view.querySelector(".ip-steps:not(.still)"));
    if (document.hidden) { left = Math.min(Date.now(), awake + 1000); if (steps && !going) remember(true); return; }
    if (left && steps) { if (Date.now() - left > 1200) screen(back); else remember(false); }
    left = 0;
    awake = Date.now();
  }
  function stop() {
    clearTimeout(timer);
    clearInterval(ticks);
    document.removeEventListener("visibilitychange", seen);
    window.removeEventListener("pagehide", goes);
    window.removeEventListener("pageshow", stays);
    window.removeEventListener("resize", fit);
  }

  function first() {
    const kind = chosen || layout();
    if (!["safari", "chrome"].includes(P.browser)) screen(outside);
    else screen(kind ? steps(kind) : which);
  }

  window.DEUS.install = (how) => {
    stay = how.stay;
    if (/^#(get|safari)$/.test(location.hash)) {   // our own marks (platform.js, app.js), read by now: the steps are wanted
      history.replaceState(null, "", here);
      remember(false);
    }
    document.removeEventListener("visibilitychange", seen);
    document.addEventListener("visibilitychange", seen);
    window.addEventListener("pagehide", goes);
    window.addEventListener("pageshow", stays);
    clearInterval(ticks);
    awake = Date.now();
    ticks = setInterval(() => { if (!document.hidden && !left) awake = Date.now(); }, 500);
    window.addEventListener("resize", fit);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(fit);
    if (remembered() && ["safari", "chrome"].includes(P.browser)) screen(back); else first();
  };
})();
