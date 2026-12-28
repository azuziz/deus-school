(function () {
  const D = window.DEUS;
  const T = window.T;
  const LANGS = ["en", "ru", "uz", "de"];
  const PAGE = document.body.dataset.page || "home";
  const calm = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;

  // The menu: five pages and two small groups, so the bar stays short. A group opens on hover or
  // tap on a computer; in the phone menu its pages are listed under its name.
  const NAV = [
    ["kurse", "/kurse/"],
    ["germany", [["stk", "/studienkolleg/"], ["ausbildung", "/ausbildung/"], ["visum", "/visum/"]]],
    ["results", "/results/"],
    ["club", "/speaking-club/"],
    ["lernen", "/lernen/"],
    ["more", [["sophie", "/sophie/"], ["international", "/international/"]]],
  ];
  const PAGES = NAV.flatMap(([k, v]) => (Array.isArray(v) ? v : [[k, v]]));
  const LANG_NAMES = { en: "English", ru: "Русский", uz: "O'zbekcha", de: "Deutsch" };

  let lang = "en";

  function pickLang() {
    const fromUrl = new URLSearchParams(location.search).get("lang");
    if (LANGS.includes(fromUrl)) return fromUrl;
    try {
      const saved = localStorage.getItem("deus-lang");
      if (LANGS.includes(saved)) return saved;
    } catch (e) {}
    return "en";
  }

  function t(key, vars) {
    const e = T[key];
    let s = e ? (e[lang] != null ? e[lang] : e.en) : key;
    if (vars) Object.keys(vars).forEach((k) => (s = s.split("{" + k + "}").join(vars[k])));
    return s;
  }

  function esc(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }

  function num(n) {
    return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, " ");
  }
  const dec = (n) => (lang === "en" ? String(n) : String(n).replace(".", ","));
  const som = (n) => `${num(n)} ${t("cur.som")}`;
  const eur = (n) => (lang === "en" ? `€${num(n)}` : `${num(n)} €`);
  // Visitors from Uzbekistan pay the fixed so'm price, everyone else the euro price (see content.js, courses).
  const IN_UZ = (() => {
    const forced = new URLSearchParams(location.search).get("region");
    if (forced) return forced === "uz";
    try {
      return ["Asia/Tashkent", "Asia/Samarkand"].includes(Intl.DateTimeFormat().resolvedOptions().timeZone);
    } catch (e) {
      return false;
    }
  })();
  const toEur = (s) => Math.round(s / D.eurRate / 5) * 5;

  // A link into the bot says which page it was tapped on (?start=trial_home): the bot opens the same place
  // and counts who came from where (calendar-bot, handler.py SITE_PAGES - a new page has to be added there).
  const link = (key) => D.links[key] + (/[?&]start=\w+$/.test(D.links[key]) ? `_${PAGE}` : "");

  // ---------- shared header and footer ----------
  // Booking is a quiet button up here (the teacher's rule, 2026-12-28): the one yellow booking button, with
  // the free first lesson as a small line under it, stands at the end of a page.
  function shell() {
    const top = document.createElement("header");
    top.className = "top";
    const entry = ([k, href]) => `<a href="${href}"${k === PAGE ? ' aria-current="page"' : ""} data-i18n="nav.${k}"></a>`;
    const group = (k, items) => `<div class="nav-group${items.some(([key]) => key === PAGE) ? " current" : ""}">
        <button class="nav-drop" type="button" aria-expanded="false"><span data-i18n="nav.${k}"></span><svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg></button>
        <div class="nav-menu">${items.map(entry).join("")}</div>
      </div>`;
    top.innerHTML = `<div class="wrap top-in">
      <a class="logo" href="/"><span class="flag"><i></i><i></i><i></i></span><span>DEUS <small>digital school</small></span></a>
      <nav class="nav" id="nav">${NAV.map(([k, v]) => (Array.isArray(v) ? group(k, v) : entry([k, v]))).join("")}
        <a class="btn ghost nav-cta" data-link="botTrial" target="_blank" rel="noopener" data-i18n="cta.book"></a>
      </nav>
      <div class="lang-pick">
        <button class="lang-btn" type="button" aria-haspopup="true" aria-expanded="false" aria-label="Language"><svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true"><circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M3 12h18M12 3c2.8 3 2.8 15 0 18M12 3c-2.8 3-2.8 15 0 18" fill="none" stroke="currentColor" stroke-width="1.8"/></svg><span class="lang-now"></span></button>
        <div class="lang-menu" role="menu">${LANGS.map((l) => `<button type="button" role="menuitem" data-lang="${l}">${LANG_NAMES[l]}</button>`).join("")}</div>
      </div>
      <a class="btn ghost top-cta" data-link="botTrial" target="_blank" rel="noopener" data-i18n="course.book"></a>
      <button class="burger" aria-label="Menu" aria-expanded="false" aria-controls="nav"><i></i><i></i><i></i></button>
    </div>`;
    document.body.prepend(top);

    const foot = document.createElement("footer");
    foot.className = "foot";
    foot.innerHTML = `<div class="wrap">
      <div class="foot-grid">
        <div><a class="logo" href="/"><span class="flag"><i></i><i></i><i></i></span><span>DEUS <small>digital school</small></span></a>
          <p class="foot-tag" data-i18n="foot.tag"></p></div>
        <div class="foot-links">${PAGES.map(([k, href]) => `<a href="${href}" data-i18n="nav.${k}"></a>`).join("")}</div>
        <div class="foot-links">
          <a data-link="bot" target="_blank" rel="noopener">Sophie · @attemptobot</a>
          <a data-link="channel" target="_blank" rel="noopener" data-i18n="foot.channel"></a>
          <a data-link="teacher" target="_blank" rel="noopener" data-i18n="footer.teacher"></a>
        </div>
      </div>
      <div class="foot-bottom"><span>© ${new Date().getFullYear()} DEUS digital school · deus-school.com</span><span>Tashkent, Uzbekistan</span></div>
    </div>`;
    document.body.append(foot);

    const burger = top.querySelector(".burger");
    burger.addEventListener("click", () => {
      const open = document.body.classList.toggle("menu-open");
      burger.setAttribute("aria-expanded", open);
    });
    top.querySelectorAll(".nav a").forEach((a) => a.addEventListener("click", () => document.body.classList.remove("menu-open")));

    // The two little menus (a group, the language): a tap opens one, a tap anywhere else or Esc closes it.
    const closeAll = (except) => top.querySelectorAll(".nav-group.open, .lang-pick.open").forEach((box) => {
      if (box === except) return;
      box.classList.remove("open");
      box.querySelector("[aria-expanded]").setAttribute("aria-expanded", "false");
    });
    top.querySelectorAll(".nav-drop, .lang-btn").forEach((button) => button.addEventListener("click", (event) => {
      event.stopPropagation();
      const box = button.parentElement;
      closeAll(box);
      button.setAttribute("aria-expanded", String(box.classList.toggle("open")));
    }));
    document.addEventListener("click", () => closeAll());
    document.addEventListener("keydown", (event) => { if (event.key === "Escape") closeAll(); });
    top.querySelectorAll(".lang-menu button").forEach((button) => button.addEventListener("click", () => closeAll()));
  }

  // ---------- cards ----------
  // Prices the Apple way (the teacher's rule, 2026-12-13): small and plain at the bottom of a card and clear
  // about what they are; the big type is for what the course gives. Booking is a quiet link; where there is
  // more to see (home, international: data-more), "Learn more" is the shiny button.
  const CHEVRON = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>`;
  function courseCard(c, i, more) {
    const [lo, hi] = c.size;
    const size = hi === 1 ? t("course.one") : t("course.size", { lo, hi });
    const price = IN_UZ ? som(c.uzs) : eur(c.eur);
    return `<article class="tier tier-${c.id}">
      <div class="tier-head"><span class="tier-step">${i + 1}</span><span class="tier-kind">${esc(t(`course.${c.id}.kind`))}</span></div>
      <h3 class="tier-name">${esc(t(`course.${c.id}.name`))}</h3>
      <p class="tier-sub">${esc(t(`course.${c.id}.sub`))}</p>
      <ul>
        <li>${esc(size)}</li>
        <li>${esc(t("course.schedule", { n: c.perWeek, m: c.minutes }))}</li>
        <li>${esc(t("course.lessons", { n: c.lessons }))}</li>
      </ul>
      <p class="tier-text">${esc(t(`course.${c.id}.text`))}</p>
      <div class="tier-foot">
        <p class="tier-price"><b>${esc(price)}</b> ${esc(t(c.id === "privat" ? "course.perMonth" : "course.perPersonMonth"))}</p>
        <div class="tier-acts">
          ${more ? `<a class="btn primary" href="/kurse/">${esc(t("course.more"))}</a>` : ""}
          <a class="link-buy" href="${esc(link("botTrial"))}" target="_blank" rel="noopener">${esc(t("course.book"))}${CHEVRON}</a>
        </div>
      </div>
    </article>`;
  }

  function resultCard(r) {
    const rows = r.scores
      .map(([label, got, max, shown]) => {
        const pct = Math.round((got / max) * 100);
        return `<div class="row"><span>${esc(label)}</span><span class="bar"><i style="width:${pct}%"></i></span><b>${esc(shown || `${got}/${max}`)}</b></div>`;
      })
      .join("");
    const extra = r.next ? `<div class="extra">${esc(t("results.next", { exam: r.next.exam, level: r.next.level, n: dec(r.next.months) }))}</div>` : "";
    const via = r.via ? t("results.via", { level: r.via.level, n: dec(r.via.months) }) : "";   // a level on the way, before the time to the end
    const who = [r.name, r.country && t("country." + r.country)].filter(Boolean).join(" · ");
    const time = r.months ? (r.from ? t("results.fromTo", { from: r.from, level: r.level, n: dec(r.months) }) : t("results.months", { n: dec(r.months) })) : "";
    const months = via || time ? `<span class="months">${esc([via, time].filter(Boolean).join(" · "))}</span>` : "";
    const grade = r.grade ? `<span class="grade">${esc(r.grade)}</span>` : "";
    return `<article class="res">
      <div class="res-top"><span class="lvl">${esc(r.level)}</span><div><div class="exam">${esc(r.exam)}</div><div class="who">${esc(who)}</div></div>${grade}</div>
      <div class="scores">${rows}</div>${extra}${months}
    </article>`;
  }

  const isIntl = (r) => Boolean(r.country) && r.country !== "uz";   // shown on /international/ too
  // The last card on the results page: "the next one is yours". Its scores are still open, so it can't be
  // taken for a real certificate.
  function yourCard() {
    const rows = ["Lesen", "Hören", "Schreiben", "Sprechen"]
      .map((label) => `<div class="row"><span>${esc(label)}</span><span class="bar"></span><b>?</b></div>`).join("");
    return `<article class="res res-you">
      <div class="res-top"><span class="lvl">C1</span><div><div class="exam">${esc(t("you.title"))}</div><div class="who">${esc(t("you.who"))}</div></div></div>
      <div class="scores">${rows}</div>
      <p class="you-text">${esc(t("you.text"))}</p>
    </article>`;
  }

  // The home page: the strongest certificates (home: 1, 2, 3 in content.js), and on its first screen number 1,
  // told in one number.
  const homeResults = D.results.filter((r) => r.home).sort((a, b) => a.home - b.home);
  function heroWin() {
    const r = homeResults[0];
    return `<div class="win-head"><span>${esc(r.exam)}</span><span>${esc(r.from)} → ${esc(r.level)}</span></div>
      <b class="win-n">${esc(dec(r.months))}</b><span class="win-u">${esc(monthsWord(r.months))}</span>
      <blockquote><q>${esc(r.quote[lang] || r.quote.en)}</q></blockquote>
      <figcaption>${esc(r.name)}</figcaption>`;
  }

  const LONG_REVIEW = 700; // characters; longer reviews start folded with a "Read more" button

  function reviewCard(r) {
    const shown = r.text[lang] ? lang : r.text.en ? "en" : Object.keys(r.text)[0];
    const time = r.months && t(r.level ? "reviews.meta" : "reviews.monthsOnly", { level: r.level, n: dec(r.months) });
    const meta = [time || r.level, r.country && t("country." + r.country)]
      .filter(Boolean)
      .join(" · ");
    const note = r.original && shown !== r.original ? `<small class="tr">${esc(t("reviews.translated", { from: t("lang." + r.original) }))}</small>` : "";
    const text = r.text[shown] || "";
    const long = text.length > LONG_REVIEW;
    return `<figure class="rev${long ? " long" : ""}">
      <blockquote>${text.split(/\n+/).map((p) => `<p>${esc(p)}</p>`).join("")}</blockquote>
      ${long ? `<button class="more" type="button">${esc(t("reviews.more"))}</button>` : ""}
      <figcaption><b>${esc(r.name)}</b><span>${esc(meta)}</span>${note}</figcaption>
    </figure>`;
  }

  function visaCard(p) {
    const items = Array.from({ length: p.items }, (_, i) => `<li>${esc(t(`visa.${p.id}.i${i + 1}`))}</li>`).join("");
    return `<article class="tier visa-${p.id}${p.popular ? " featured" : ""}">
      ${p.popular ? `<span class="badge">${esc(t("visa.popular"))}</span>` : ""}
      <h3 class="tier-name">${esc(t(`visa.${p.id}.name`))}</h3>
      <p class="tier-sub">${esc(t(`visa.${p.id}.for`))}</p>
      <ul>${items}</ul>
      <div class="tier-foot">
        <p class="tier-price"><b>${som(p.founder)}</b> <s>${num(p.regular)}</s><br>≈ ${eur(toEur(p.founder))}</p>
        <div class="tier-acts"><a class="link-buy" href="${esc(D.links.teacher)}" target="_blank" rel="noopener">${esc(t("visa.cta"))}${CHEVRON}</a></div>
      </div>
    </article>`;
  }

  function visaExtras() {
    return `<table class="extras"><thead><tr><th>${esc(t("visa.x.service"))}</th><th>${esc(t("visa.x.what"))}</th><th>${esc(t("visa.x.price"))}</th></tr></thead><tbody>${D.visa.extras
      .map(([id, price]) => {
        const p = Array.isArray(price) ? `${num(price[0])}–${num(price[1])}` : num(price);
        const note = T[`visa.x.${id}.note`] ? `<small>${esc(t(`visa.x.${id}.note`))}</small>` : "";
        return `<tr><td>${esc(t(`visa.x.${id}`))}</td><td>${esc(t(`visa.x.${id}.d`))}${note}</td><td class="num">${p}</td></tr>`;
      })
      .join("")}</tbody></table>`;
  }

  const LOCALES = { en: "en-GB", ru: "ru-RU", uz: "uz-Latn-UZ", de: "de-DE" };
  const MYSTERY_AVATAR = `<span class="avatar mystery" aria-hidden="true"><svg viewBox="0 0 64 64"><circle cx="32" cy="25" r="12"/><path d="M8 64c1-15 11-23 24-23s23 8 24 23z"/></svg><i>?</i></span>`;

  // Blurred placeholders use dummy text, so a hidden date or topic can't be read from the page source.
  function blurred(dummy, label) {
    return `<span class="blur" aria-hidden="true">${dummy}</span><span class="soon">${esc(label)}</span>`;
  }

  // Some browsers have no Uzbek date names and print "M11 29, Sun", so the Uzbek date is built by hand.
  // Tashkent is UTC+5 all year (no daylight saving time).
  const UZ_MONTHS = ["yanvar", "fevral", "mart", "aprel", "may", "iyun", "iyul", "avgust", "sentabr", "oktabr", "noyabr", "dekabr"];
  const UZ_DAYS = ["Yakshanba", "Dushanba", "Seshanba", "Chorshanba", "Payshanba", "Juma", "Shanba"];
  function uzDay(date) {
    const tashkent = new Date(date.getTime() + 5 * 3600 * 1000);
    return `${UZ_DAYS[tashkent.getUTCDay()]}, ${tashkent.getUTCDate()}-${UZ_MONTHS[tashkent.getUTCMonth()]}`;
  }

  // A guest note is either plain text or { en, ru, uz, de }.
  function guestNote(note) {
    if (note && typeof note === "object") return note[lang] || note.en || "";
    return note || "";
  }

  function clubUpcoming(s) {
    let date = `<div class="up-when">${blurred("<b>Sonntag, 00. Monat</b><span>00:00 · 00:00</span>", t("club.dateSoon"))}</div>`;
    if (s.when) {
      const when = new Date(s.when);
      const at = (timeZone, options) => new Intl.DateTimeFormat(LOCALES[lang] || "en-GB", { timeZone, ...options }).format(when);
      const day = lang === "uz" ? uzDay(when) : at("Asia/Tashkent", { weekday: "long", day: "numeric", month: "long" });
      const clock = { hour: "2-digit", minute: "2-digit" };
      const times = `${at("Asia/Tashkent", clock)} ${t("club.tz.uz")} · ${at("Europe/Berlin", clock)} ${t("club.tz.de")}`;
      date = `<div class="up-when"><b>${esc(day)}</b><span>${esc(times)}</span></div>`;
    }
    const topic = s.topic
      ? `<h3>${esc(t(`club.topic.${s.topic}`))}</h3>${T[`club.topic.${s.topic}.d`] ? `<p class="up-desc">${esc(t(`club.topic.${s.topic}.d`))}</p>` : ""}`
      : `<h3 class="up-teaser">${blurred("Ein neues Thema, das du lieben wirst", t("club.topicSoon"))}</h3>`;
    const guest = s.guest === false ? ""
      : s.guest
        ? `<span class="avatar">${esc(s.guest.name.slice(0, 1))}</span><div><b>${esc(s.guest.name)}</b><span>${esc(guestNote(s.guest.note))}</span></div>`
        : `${MYSTERY_AVATAR}<div><b>${esc(t("club.mystery"))}</b><span>${esc(t("club.mystery.d"))}</span></div>`;
    return `<article class="up card${s.topic ? "" : " teaser"}">
      ${date}
      ${topic}
      ${guest ? `<div class="up-guest">${guest}</div>` : ""}
      <a class="btn ghost" href="${esc(D.links.channel)}" target="_blank" rel="noopener">${esc(t("club.cta"))}</a>
    </article>`;
  }

  function clubSession(s) {
    const note = s.guestNote ? ` (${esc(s.guestNote)})` : "";
    const guest = s.guest ? `<span>${esc(t("club.guest"))}: ${esc(s.guest)}${note}</span>` : "";
    return `<li><div><b>${esc(t(`club.topic.${s.topic}`))}</b>${guest}</div></li>`;
  }

  // FAQ on the Courses page (texts in i18n/faq.js); visitors from Uzbekistan get a ".uz" answer where there is one
  const FAQ = ["lessons", "books", "method", "free", "level", "time", "price", "refund", "germany", "switch"];
  function faqItem(id) {
    const key = IN_UZ && T[`faq.${id}.a.uz`] ? `faq.${id}.a.uz` : `faq.${id}.a`;
    const prices = {};
    D.courses.forEach((c) => (prices[c.id] = IN_UZ ? som(c.uzs) : eur(c.eur)));
    const answer = t(key, prices).split(/\n+/).map((p) => `<p>${esc(p)}</p>`).join("");
    return `<details class="faq-item"><summary>${esc(t(`faq.${id}.q`))}</summary>${answer}</details>`;
  }

  // "3 months", "3 месяца", "8 месяцев", "2,5 месяца"
  function monthsWord(n) {
    if (lang === "ru") {
      if (n % 1) return "месяца";
      const a = n % 10, b = n % 100;
      return a === 1 && b !== 11 ? "месяц" : a >= 2 && a <= 4 && (b < 12 || b > 14) ? "месяца" : "месяцев";
    }
    if (lang === "uz") return "oy";
    if (lang === "de") return n === 1 ? "Monat" : "Monate";
    return n === 1 ? "month" : "months";
  }

  // The results shown on the Courses page (featured: true in content.js), as big numbers and as cards
  const featured = () => D.results.filter((r) => r.featured);
  function proofStat(r) {
    const quote = r.quote ? r.quote[lang] || r.quote.en : "";
    return `<div class="pstat"><b>${esc(dec(r.months))}</b><span class="unit">${esc(monthsWord(r.months))}</span>
      <p>${esc(t("story.p.fromTo", { from: r.from, level: r.level }))} · ${esc(r.exam)}</p>${quote
        ? `<blockquote class="pquote"><q>${esc(quote)}</q><cite>${esc(r.name)}</cite></blockquote>` : ""}</div>`;
  }

  // "How long will it take you?" on the Courses page. Every level has two halves (A1.1, A1.2 ...) and at
  // an average pace a half takes 3/4 to 1 month: A1 to B1 is then 5–6 months and A1 to B2 6–8, the
  // school's own averages, certificate included. Under it the fastest real result on the same route
  // (results with "from" in content.js; an A1 certificate always starts at A1).
  const PACE = ["A1", "A2", "B1", "B2", "C1"];
  const pace = { start: "A1", goal: "B1" };
  function paceView() {
    const s = PACE.indexOf(pace.start), g = PACE.indexOf(pace.goal);
    const halves = 2 * (g - s + 1);
    const low = Math.ceil(halves * 0.75);
    const span = low === halves ? String(halves) : `${low}–${halves}`;
    const buttons = (kind, levels) => levels.map((lv) => {
      const off = kind === "goal" && PACE.indexOf(lv) < s;
      const zero = kind === "start" && lv === "A1" ? `<small>${esc(t("story.pace.zero"))}</small>` : "";
      return `<button type="button" data-pace="${kind}" data-lv="${lv}" aria-pressed="${pace[kind] === lv}"${off ? " disabled" : ""}>${lv}${zero}</button>`;
    }).join("");
    const best = D.results.filter((r) => r.months && r.level === pace.goal && (r.from || (r.level === "A1" ? "A1" : "")) === pace.start)
      .sort((a, b) => a.months - b.months)[0];
    const example = best
      ? `<p class="pace-ex">${esc(t("story.pace.example", { name: best.name, months: `${dec(best.months)} ${monthsWord(best.months)}` }))}</p>` : "";
    return `<div class="pace-row"><span>${esc(t("story.pace.start"))}</span><div class="seg">${buttons("start", PACE.slice(0, 4))}</div></div>
      <div class="pace-row"><span>${esc(t("story.pace.goal"))}</span><div class="seg">${buttons("goal", PACE)}</div></div>
      <div class="pace-out" aria-live="polite"><b>${esc(span)}</b><span class="unit">${esc(monthsWord(halves))}</span>
        <p>${esc(t("story.pace.note"))}</p>${example}</div>`;
  }

  const RENDER = {
    faq: () => FAQ.map(faqItem).join(""),
    featuredResults: () => featured().map(resultCard).join(""),
    proofStats: () => featured().filter((r) => r.from && r.months).map(proofStat).join(""),
    pace: paceView,
    courses: (el) => D.courses.map((c, i) => courseCard(c, i, el.hasAttribute("data-more"))).join(""),
    results: () => D.results.map(resultCard).join("") + yourCard(),
    resultsTeaser: () => homeResults.map(resultCard).join(""),
    heroWin,
    intlResults: () => D.intlResults.map(resultCard).join(""),
    reviews: () => D.reviews.map(reviewCard).join(""),
    intlReviews: () => D.reviews.filter(isIntl).map(reviewCard).join(""),
    visaPackages: () => D.visa.packages.map(visaCard).join(""),
    visaExtras,
    clubSessions: () => D.clubSessions.map(clubSession).join(""),
    clubUpcoming: () => upcoming.map(clubUpcoming).join(""),
    countries: () => D.countries.map((c) => `<li>${esc(t("country." + c))}</li>`).join(""),
    clubCloud,
  };

  // a tap in the pace picker: the goal can't be below the start
  document.addEventListener("click", (event) => {
    const button = event.target.closest("[data-pace]");
    if (!button || button.disabled) return;
    pace[button.dataset.pace] = button.dataset.lv;
    if (PACE.indexOf(pace.goal) < PACE.indexOf(pace.start)) pace.goal = pace.start;
    const box = button.closest('[data-render="pace"]');
    box.innerHTML = paceView();
    const again = box.querySelector(`[data-pace="${button.dataset.pace}"][data-lv="${button.dataset.lv}"]`);
    if (again) again.focus({ preventScroll: true });
  });

  // The Sprachclub topics from the bot (club.py), fetched once per visit: the more votes, the bigger.
  let clubCloudData = null;
  function clubCloud() {
    if (!clubCloudData) return "";
    const ideas = clubCloudData.ideas || [];
    if (!ideas.length) return `<p class="sec-lead">${esc(t("club.ideas.empty"))}</p>`;
    const max = Math.max(1, ...ideas.map((idea) => idea.votes));
    return ideas.map((idea) => `<span class="word" style="--s:${16 + Math.round((26 * idea.votes) / max)}">${esc(idea.text)}${idea.votes ? `<sup>${idea.votes}</sup>` : ""}</span>`).join("");
  }
  if (document.querySelector('[data-render="clubCloud"]')) {
    fetch(D.links.clubCloud, { method: "POST", headers: { "Content-Type": "text/plain" }, body: "{}" })
      .then((response) => response.json())
      .catch(() => ({ ideas: [] }))
      .then((data) => {
        clubCloudData = data;
        document.querySelectorAll('[data-render="clubCloud"]').forEach((el) => (el.innerHTML = clubCloud()));
      });
  }
  // A meeting leaves the club page three hours after it starts, so an old date never stands there as the next one.
  const upcoming = D.clubUpcoming.filter((s) => !s.when || Date.now() < new Date(s.when).getTime() + 3 * 3600 * 1000);
  const SIZE = { intlReviews: D.reviews.filter(isIntl).length, results: D.results.length, resultsTeaser: homeResults.length, intlResults: D.intlResults.length, reviews: D.reviews.length, clubUpcoming: upcoming.length };

  // ---------- render everything for one language ----------
  function render(l) {
    lang = l;
    document.documentElement.lang = l;
    document.querySelectorAll("[data-i18n]").forEach((el) => (el.textContent = t(el.dataset.i18n, { rate: num(D.eurRate), seats: D.visa.seats })));
    document.querySelectorAll("[data-lang]").forEach((b) => b.classList.toggle("on", b.dataset.lang === l));
    document.querySelectorAll(".lang-now").forEach((el) => (el.textContent = l.toUpperCase()));
    document.querySelectorAll("[data-link]").forEach((a) => (a.href = link(a.dataset.link)));
    document.querySelectorAll("[data-val]").forEach((el) => (el.textContent = D.experience[el.dataset.val]));
    document.querySelectorAll("[data-render]").forEach((el) => {
      const k = el.dataset.render;
      el.innerHTML = RENDER[k](el);
      const hideId = el.dataset.hideEmpty;
      if (hideId && SIZE[k] != null) document.getElementById(hideId).hidden = SIZE[k] === 0;
      const showId = el.dataset.showEmpty;
      if (showId && SIZE[k] != null) document.getElementById(showId).hidden = SIZE[k] !== 0;
    });
    const title = document.body.dataset.title;
    document.title = title ? `${t(title)} · DEUS digital school` : "DEUS digital school";
    motion.mark();
    document.dispatchEvent(new CustomEvent("deus:render", { detail: { lang: l } }));   // page scripts (kurse.js) follow the language
  }

  // ---------- motion: optional decoration; without JS or with reduced motion the page is static ----------
  const motion = (function () {
    let first = true;
    const io = "IntersectionObserver" in window && !calm
      ? new IntersectionObserver((entries) => entries.forEach((e) => {
          if (!e.isIntersecting) return;
          e.target.classList.add("in");
          io.unobserve(e.target);
          if (e.target.dataset.count != null) countUp(e.target);
        }), { threshold: 0.12, rootMargin: "0px 0px -40px 0px" })
      : null;

    const SELECTOR = ".sec h2, .sec-lead, .card, .steps li, .tier, .res, .rev, .tg-card, .path li, .feat, .sessions li, .final-in > *, .extras, .note";

    function mark() {
      document.querySelectorAll(SELECTOR).forEach((el) => {
        if (el.classList.contains("reveal")) return;
        el.classList.add("reveal");
        const p = el.parentNode;
        const i = Array.prototype.indexOf.call(p.children, el);
        const grid = /\b(grid|steps|path|sessions)\b/.test(p.className);
        el.style.transitionDelay = grid ? `${(i % 3) * 90}ms` : "";
        if (io && first) io.observe(el);
        else el.classList.add("in");
      });
      first = false;
    }

    function countUp(el) {
      const end = Number(el.dataset.count);
      const t0 = performance.now();
      const step = (now) => {
        const k = Math.min(1, (now - t0) / 1200);
        el.textContent = Math.round(end * (1 - Math.pow(1 - k, 3)));
        if (k < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    }

    function stats() {
      if (!io) return;
      document.querySelectorAll("[data-val]").forEach((el) => {
        el.dataset.count = el.textContent;
        el.textContent = "0";
        io.observe(el);
      });
    }

    function hero() {
      const chat = document.querySelector(".chat");
      if (calm || !chat) return;
      const levels = document.querySelectorAll(".levels span");
      chat.classList.add("typing");
      levels.forEach((l, i) => setTimeout(() => {
        levels.forEach((x) => x.classList.remove("on"));
        l.classList.add("on");
      }, 250 + i * 350));
      setTimeout(() => levels[3] && (levels.forEach((x) => x.classList.remove("on")), levels[3].classList.add("on")), 250 + levels.length * 350);
      setTimeout(() => chat.classList.remove("typing"), 1400);
    }

    return { mark, stats, hero };
  })();

  shell();
  // the note under the prices: fixed so'm prices in Uzbekistan, none for euro
  document.querySelectorAll('[data-i18n="course.rateNote"]').forEach((el) => {
    if (IN_UZ) el.dataset.i18n = "course.fixedNote";
    else el.remove();
  });
  document.querySelectorAll("[data-lang]").forEach((b) =>
    b.addEventListener("click", () => {
      try { localStorage.setItem("deus-lang", b.dataset.lang); } catch (e) {}
      render(b.dataset.lang);
    })
  );
  document.addEventListener("click", (e) => {
    const more = e.target.closest(".rev .more");
    if (!more) return;
    const open = more.closest(".rev").classList.toggle("open");
    more.textContent = t(open ? "reviews.less" : "reviews.more");
  });
  render(pickLang());
  motion.stats();
  motion.hero();
})();
