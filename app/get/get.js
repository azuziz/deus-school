/* DEUS Lernen, «Get the app» (docs/app_plan/packages/A-iphone.md in the bot's repo): one link for everyone.
   An Android phone gets the app's file and three calm steps, a computer a QR code for the phone; an iPhone never gets
   here (index.html sends it to the app's own guide). The address of the file is in ../shell.json, so a new version
   changes one file. The texts are here and not in ../i18n.js: this page must open at once on a slow line. */
(() => {
  "use strict";

  const TEXTS = {   // [English, German, Russian, Uzbek], as in ../i18n.js
    lang: ["Language", "Sprache", "Язык", "Til"],
    and_h: ["DEUS Lernen for Android", "DEUS Lernen für Android", "DEUS Lernen для Android", "Android uchun DEUS Lernen"],
    s1: ["Download the app", "Lade die App herunter", "Скачай приложение", "Ilovani yuklab oling"],
    s1b: ["3 MB", "3 MB", "3 МБ", "3 MB"],
    s2: ["Open the file and install it", "Öffne die Datei und installiere sie", "Открой файл и установи", "Faylni ochib, o'rnating"],
    s2b: ["Android asks for permission once", "Android fragt einmal um Erlaubnis", "Android один раз спросит разрешение", "Android bir marta ruxsat so'raydi"],
    s2c: ["It is in the notifications at the top or in «Downloads»", "Sie ist oben in den Mitteilungen oder unter «Downloads»", "Он в уведомлениях сверху или в «Загрузках»", "U yuqoridagi bildirishnomalarda yoki «Yuklanmalar»da"],
    s3: ["Log in with Telegram", "Melde dich über Telegram an", "Войди через Telegram", "Telegram orqali kiring"],
    s3b: ["All your progress is already there", "Dein ganzer Fortschritt ist schon da", "Весь прогресс уже там", "Butun natijangiz o'sha yerda"],
    get: ["Download", "Herunterladen", "Скачать", "Yuklab olish"],
    more: ["Download again", "Noch einmal herunterladen", "Скачать ещё раз", "Yana yuklab olish"],
    fine: ["The app isn't from Google Play, so Android checks with you. The file is signed by the DEUS school.", "Die App kommt nicht aus Google Play, darum fragt Android noch einmal nach. Die Datei ist von der DEUS-Schule signiert.", "Приложение не из Google Play, поэтому Android переспросит. Файл подписан школой DEUS.", "Ilova Google Play'dan emas, shuning uchun Android qayta so'raydi. Faylni DEUS maktabi imzolagan."],
    no: ["No file? Copy the link for Chrome", "Keine Datei? Link für Chrome kopieren", "Файла нет? Скопируй ссылку для Chrome", "Fayl yo'qmi? Chrome uchun havolani nusxalang"],
    copied: ["✓ Copied. Now open Chrome and paste it", "✓ Kopiert. Öffne Chrome und füg ihn ein", "✓ Готово. Открой Chrome и вставь её", "✓ Tayyor. Chrome'ni ochib, qo'ying"],
    net: ["No connection. Please try again.", "Keine Verbindung. Versuch es noch einmal.", "Нет связи. Попробуй ещё раз.", "Aloqa yo'q. Yana urinib ko'ring."],
    pc_h: ["Point your phone's camera here", "Richte die Kamera deines Handys hierher", "Наведи камеру телефона", "Telefon kamerasini shu yerga tuting"],
    pc_b: ["DEUS Lernen lives on your phone: iPhone or Android.", "DEUS Lernen wohnt auf deinem Handy: iPhone oder Android.", "DEUS Lernen живёт на телефоне: iPhone или Android.", "DEUS Lernen telefoningizda yashaydi: iPhone yoki Android."],
    tg: ["Open in Telegram", "In Telegram öffnen", "Открыть в Telegram", "Telegramda ochish"],
    qr: ["QR code of this page", "QR-Code dieser Seite", "QR-код этой страницы", "Bu sahifaning QR-kodi"],
  };
  const LANGS = ["en", "de", "ru", "uz"], NAMES = { ru: "Русский", uz: "O‘zbekcha", de: "Deutsch", en: "English" };
  const COOKIE = "deus_lang";   // the app's own (../platform.js): chosen here, right there

  const known = (code) => { const two = String(code || "").slice(0, 2).toLowerCase(); return LANGS.includes(two) ? two : ""; };
  const kept = (/(?:^|; )deus_lang=(\w+)/.exec(document.cookie) || [])[1];
  let lang = known(new URLSearchParams(location.search).get("lang")) || known(kept) || (navigator.languages || [navigator.language]).map(known).find(Boolean) || "ru";
  const esc = (text) => String(text).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const t = (key) => esc(TEXTS[key][LANGS.indexOf(lang)]);

  const line = (d, width) => `<path d="${d}" fill="none" stroke="currentColor" stroke-width="${width || 1.9}" stroke-linecap="round" stroke-linejoin="round"/>`;
  const svg = (body) => `<svg viewBox="0 0 24 24" aria-hidden="true">${body}</svg>`;
  const MARK = `<span class="mark"><svg viewBox="0 0 32 32" aria-hidden="true"><rect width="32" height="32" rx="7" fill="#16181d"/><rect x="7" y="8" width="18" height="4.5" rx="2" fill="#f6f3ec"/><rect x="7" y="14" width="18" height="4.5" rx="2" fill="#c8352c"/><rect x="7" y="20" width="18" height="4.500" rx="2" fill="#e3a414"/></svg></span>`;
  const CHECK = svg(line("M5 12.5l4.6 4.6L19 7.5", 2.4));

  // ---- which phone. An Android tablet may ask for desktop pages and then calls itself Linux; it still has fingers on it.
  const agent = navigator.userAgent;
  const android = /Android/.test(agent) || (/Linux/.test(agent) && navigator.maxTouchPoints > 1 && !/CrOS/.test(agent) && window.matchMedia("(pointer: coarse)").matches);

  const page = document.getElementById("get");
  let open = false, at = 1, file = "", trouble = false, copied = false;   // at: the step that is lit

  const step = (n, key, sub) => `<li class="step ${n === at ? "on" : n < at ? "done" : ""}"${n === at ? ' aria-current="step"' : ""}><span class="n">${n < at ? CHECK : n}</span><span><b>${t(key)}</b><small>${t(sub)}</small></span></li>`;
  const phone = () => `${MARK}
      <h1>${t("and_h")}</h1>
      <ol class="steps">${step(1, "s1", "s1b")}${step(2, "s2", at === 2 ? "s2c" : "s2b")}${step(3, "s3", "s3b")}</ol>
      <div class="bottom${at === 2 ? " still" : ""}">
        <a class="btn${at > 1 ? " ghost" : ""}" id="file" href="${esc(file || "#")}">${t(at > 1 ? "more" : "get")}</a>
        <p class="fine" role="status">${t(trouble ? "net" : "fine")}</p>
        ${at === 2 && !inChrome ? `<button class="quiet" type="button" id="copy">${t(copied ? "copied" : "no")}</button>` : ""}
      </div>`;

  const address = location.origin + location.pathname.replace(/index\.html$/, "");

  function code() {
    const rows = window.DEUS_QR(address);
    if (!rows) return "";
    const path = rows.map((row, y) => row.map((on, x) => (on ? `M${x} ${y}h1v1h-1z` : "")).join("")).join("");
    const size = rows.length + 8;   // four empty squares all around: cameras need them
    return `<svg class="qr" viewBox="-4 -4 ${size} ${size}" role="img" aria-label="${t("qr")}" shape-rendering="crispEdges"><path fill="#16181d" d="${path}"/></svg>`;
  }
  const computer = () => `<h1>${t("pc_h")}</h1>
      <p class="lead">${t("pc_b")}</p>
      ${code()}
      <div class="bottom"><a class="btn ghost" href="https://t.me/${esc(window.DEUS_APP.bot)}?startapp" target="_blank" rel="noopener">${t("tg")}</a></div>`;

  function draw() {
    document.documentElement.lang = lang;
    page.className = android ? "phone" : "pc";
    page.innerHTML = `<div class="lang${open ? " open" : ""}">${open
        ? Object.keys(NAMES).map((code) => `<button type="button" data-lang="${code}" class="${code === lang ? "on" : ""}">${NAMES[code]}</button>`).join("")
        : `<button type="button" data-lang="" aria-label="${t("lang")}">${lang.toUpperCase()}${svg(line("M6 9.5l6 6 6-6", 2.2))}</button>`}</div>
      ${(android ? phone : computer)()}`;
  }

  // ---- the app's file
  async function find() {
    try {
      const answer = await fetch("../shell.json", { cache: "no-cache" });
      const url = (await answer.json()).android.url;
      if (!/^https:\/\//.test(url)) throw new Error("no address");
      file = url;
      trouble = false;
    } catch (error) { trouble = true; }
    return file;
  }
  /** Opened inside another app (Instagram, a mail) the file may never come: there the page can only be taken along to
   *  Chrome, in the language chosen here. An old browser has no clipboard for pages, but knows the command. */
  const inChrome = ((navigator.userAgentData || {}).brands || []).some((one) => /Google Chrome|Samsung Internet/.test(one.brand));
  async function copy() {
    const link = `${address}?lang=${lang}`;
    try { await navigator.clipboard.writeText(link); return true; } catch (error) { /* the old way */ }
    const field = Object.assign(document.createElement("textarea"), { value: link, readOnly: true });
    field.style.cssText = "position: fixed; top: 0; opacity: 0";
    document.body.appendChild(field);
    field.select();
    try { return document.execCommand("copy"); } catch (error) { return false; } finally { field.remove(); }
  }
  /** The download runs in the browser; the page only moves its light on to the next step. */
  const loading = () => setTimeout(() => { at = 2; draw(); }, 700);

  page.addEventListener("click", async (event) => {
    const pick = event.target.closest("[data-lang]"), link = event.target.closest("#file");
    if (pick) {
      open = !open;
      if (pick.dataset.lang) { lang = pick.dataset.lang; document.cookie = `${COOKIE}=${lang}; path=/; max-age=31536000; samesite=lax`; }
      draw();
    } else if (event.target.closest("#copy")) {
      copied = await copy();
      draw();
    } else if (link) {
      if (file) { loading(); return; }   // the link itself does it
      event.preventDefault();
      if (await find()) { location.href = file; loading(); } else draw();
    }
  });
  // Away for a while after the download: that was the installing.
  let left = 0;
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) { left = Date.now(); return; }
    if (at === 2 && left && Date.now() - left > 4000) { at = 3; draw(); }
  });

  draw();
  if (android) find().then(() => { if (trouble) trouble = false; const link = document.getElementById("file"); if (file && link) link.href = file; });
})();
