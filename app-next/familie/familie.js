/* DEUS Familie - practical German for the parents of people living in Germany, in the Mini App's Digital
   Courses. Open to the teacher only until the course is built: the bot (src/familie/api.py) puts
   "familie" into the start answer only for those it is open to, and app.js loads these files only then.
   It plugs into app.js with DEUS.course (COURSE_FILES there) and uses only DEUS.core.

   course.json and audio/ are made by scripts/familie_export.py in the bot repo from src/familie/data:
   every text in Russian, Uzbek Latin and Uzbek Cyrillic - the learner picks one with the flags at the
   top and can change it at any time - and the German read by Amazon Polly at two speeds: ▶ and the
   slow 🐢. img/ holds a few drawings of things one meets in German streets (the pharmacy's A, a taxi).
   The first visit: the language, then a few slides about the course with «Назад» and «Дальше» (the bot
   keeps that they were seen; «Как устроен курс» shows them again).
   A lesson: what it is about, a short scene, the new words one by one, a few notes, a tip about life in
   Germany, tasks (listen, choose, match, build a sentence; every wrong answer explained), sentences to
   say aloud three times each (no microphone: the learner taps «Сказал(а) ✓») and a mini test, whose
   result is the lesson's. «← Назад» goes a step back, a tap on German plays it again, ☆ keeps any
   phrase in «⭐ Мои фразы». Every lesson ends with a sentence for the family, made of what it taught
   (or one of the phrases for the family), said as a Telegram voice message to a son, daughter or
   grandchild. The bot keeps what the learner did: the language, the slides seen, every finished lesson
   with its result (it counts for the streak and the points), the sentences sent to the family, the ⭐
   phrases. A lesson left half-way goes on where it was left, on this phone. */
(() => {
  "use strict";

  const D = window.DEUS, C = D.core;
  const { state, view, esc, t, shuffle, haptic, toast, api, loading, go, back, swap, title, row, bar, doneScreen, drawStreak, choiceKeys, saveResult } = C;

  const DATA = 3;            // the version of course.json: raise it whenever it changes
  const SAY_TIMES = 3;       // a sentence to say aloud: this many times (✅), then on
  // Two flags, three choices: Russian, Uzbek in Latin letters, Uzbek in Cyrillic letters
  const LANGS = [["ru", "🇷🇺", "Русский", "RU"], ["uz", "🇺🇿", "O'zbekcha", "UZ"], ["uzc", "🇺🇿", "Ўзбекча", "ЎЗ"]];
  const LANG_KEY = "deus.fam.lang";
  const INTRO_KEY = "deus.fam.intro";      // the first visit's slides seen on this phone (the bot keeps it too)
  // lessons left half-way, on this phone: {id: {at, right, total, answered, states, orders, when}}
  const RESUME_KEY = "deus.fam.resume2";
  const RESUME_MS = 3 * 24 * 60 * 60 * 1000;
  const VIEWS = {};

  let course = null;   // course.json
  // the lesson being done: {id, steps, at, right, total, answered, states, orders, said, quiet, task}
  let run = null;

  const mine = () => state.me.familie || { open: false, lang: null, intro: false, done: {}, sent: {}, saved: [] };

  // ------------------------------------------------------------------ language and texts
  function lang() {
    let own = mine().lang;
    if (!own) { try { own = localStorage.getItem(LANG_KEY); } catch (e) { own = null; } }
    if (LANGS.some(([code]) => code === own)) return own;
    return state.me.language === "uz" ? "uz" : "ru";
  }

  function setLang(code, chosen) {
    if ((code === lang() && !chosen) || !LANGS.some(([item]) => item === code)) return;
    haptic("tap");
    try { localStorage.setItem(LANG_KEY, code); } catch (e) { /* private mode: the bot keeps it */ }
    if (state.me.familie) state.me.familie.lang = code;
    api("fam_lang", { lang: code }).then(take).catch(() => { /* kept on this phone */ });
  }

  const nextLang = () => LANGS[(LANGS.findIndex(([code]) => code === lang()) + 1) % LANGS.length][0];
  const L = (text) => (text ? text[lang()] || text.ru || "" : "");
  const fill = (text, vars) => (vars ? text.replace(/\{(\w+)\}/g, (all, key) => (key in vars ? String(vars[key]) : all)) : text);
  const ut = (key, vars) => fill(L(course.ui[key]), vars);   // a text of the course's screens
  const u = (key, vars) => esc(ut(key, vars));
  const rich = (text) => esc(text).replace(/\{([^}]*)\}/g, '<b class="fam-de">$1</b>');   // German in braces shown as German

  /** The bot's answer (fam_lang, fam_intro, fam_result, fam_sent, fam_save) becomes what the screens show. */
  function take(answer) {
    if (!answer || !state.me.familie) return;
    for (const key of ["lang", "intro", "done", "sent", "saved"]) if (key in answer) state.me.familie[key] = answer[key];
  }

  const flags = () => `<div class="fam-langs">${LANGS.map(([code, flag, name]) =>
    `<button class="fam-lang ${code === lang() ? "on" : ""}" type="button" data-act="lang" data-l="${code}"><span>${flag}</span>${esc(name)}</button>`).join("")}</div>`;

  function langMini() {
    const [, flag, , short] = LANGS.find(([code]) => code === lang());
    return `<button class="fam-lang-mini" type="button" data-act="lang-next" aria-label="${esc(short)}">${flag} ${esc(short)}</button>`;
  }

  // ------------------------------------------------------------------ sound
  const player = new Audio();
  let chain = 0;   // a new sound stops a scene that is being played

  function stop() {
    chain += 1;
    try { player.pause(); } catch (e) { /* nothing playing */ }
  }

  function sound(key, slow) {
    return new Promise((resolve) => {
      player.onended = player.onerror = () => resolve();
      player.src = `familie/audio/${key}${slow ? "s" : ""}.mp3`;
      const started = player.play();
      if (started && started.catch) started.catch(() => resolve());
    });
  }

  function play(key, slow) {
    if (!key) return;
    stop();
    sound(key, slow);
  }

  async function playAll(keys) {
    stop();
    const turn = chain;
    for (const key of keys) {
      if (turn !== chain) return;
      await sound(key, false);
      await new Promise((resolve) => setTimeout(resolve, 350));
    }
  }

  const plays = (key, big) => (key ? `<span class="fam-sound${big ? " big" : ""}">
      <button class="fam-play" type="button" data-act="play" data-a="${esc(key)}" aria-label="▶">▶</button>
      <button class="fam-play slow" type="button" data-act="play" data-a="${esc(key)}" data-slow="1" aria-label="${u("slow")}">🐢</button>
    </span>` : "");
  const onPlay = (data) => play(data.a, data.slow === "1");
  const dots = (n) => `<div class="fam-dots">${Array.from({ length: SAY_TIMES }, (_, k) => `<i class="${k < n ? "on" : ""}"></i>`).join("")}</div>`;

  // German that plays again when it is tapped («хотите послушать ещё раз? просто нажмите на фразу»)
  const tapDe = (text, key, cls) => (key
    ? `<button class="fam-tap ${cls || ""}" type="button" data-act="play" data-a="${esc(key)}">${esc(text)}</button>`
    : `<div class="${cls || ""}">${esc(text)}</div>`);

  // ☆ on any phrase of the course: a tap keeps it in «⭐ Мои фразы» (course.index has every one)
  const isStarred = (de) => mine().saved.includes(de);
  const starBtn = (de) => (course.index[de]
    ? `<button class="fam-star-btn ${isStarred(de) ? "on" : ""}" type="button" data-act="star" data-de="${esc(de)}" aria-label="⭐">${isStarred(de) ? "⭐" : "☆"}</button>`
    : "");

  // a picture: one of the course's drawings (img/*.svg) or an emoji; with its caption under a word or a tip
  const picHtml = (pic, cls) => (/\.svg$/.test(pic)
    ? `<img class="fam-img ${cls || ""}" src="familie/img/${esc(pic)}" alt="">`
    : `<span class="fam-pic ${cls || ""}">${pic}</span>`);
  const figure = (pic) => (pic ? `<figure class="fam-fig">${picHtml(pic.src)}<figcaption>${rich(L(pic.tr))}</figcaption></figure>` : "");

  // ------------------------------------------------------------------ the data
  async function loadCourse() {
    if (course) return course;
    const response = await fetch(`familie/course.json?v=${DATA}.0e16b6a`);
    if (!response.ok) { const error = new Error(`HTTP ${response.status}`); error.status = response.status; throw error; }
    course = await response.json();
    return course;
  }

  const parts = () => course.map.flatMap((block) => (block.items ? block.items : [block.item]));
  const isDone = (id) => Boolean(mine().done[id]);
  const waits = (id) => Boolean(course.lessons[id] && course.lessons[id].family && isDone(id) && !mine().sent[id]);
  const savedList = () => mine().saved.filter((de) => course.index[de]);

  // A lesson left half-way, kept on this phone for a few days
  function resumes() {
    try { return JSON.parse(localStorage.getItem(RESUME_KEY)) || {}; } catch (e) { return {}; }
  }
  function writeResumes(all) {
    try { localStorage.setItem(RESUME_KEY, JSON.stringify(all)); } catch (e) { /* private mode */ }
  }
  function keep() {
    if (!run || run.at === 0) return;
    const all = resumes();
    all[run.id] = { at: run.at, right: run.right, total: run.total, answered: run.answered, states: run.states, orders: run.orders, when: Date.now() };
    writeResumes(all);
  }
  function forget(id) {
    const all = resumes();
    delete all[id];
    writeResumes(all);
  }
  function resumable(id) {
    const saved = resumes()[id];
    return saved && Date.now() - saved.when < RESUME_MS ? saved : null;
  }

  // ------------------------------------------------------------------ the course's home
  VIEWS.familie = (params, entry) => {
    title("DEUS Familie");
    C.onLeave(stop);
    loading(entry, loadCourse, () => {
      if (!seenIntro()) { swap("famIntro", { first: 1 }); return; }   // the first visit: the slides first
      drawHome();
    });
  };

  function seenIntro() {
    if (mine().intro) return true;
    try { return localStorage.getItem(INTRO_KEY) === "1"; } catch (e) { return false; }
  }

  function drawHome() {
    const next = parts().find((item) => item.ready && !isDone(item.id));
    const started = next && resumable(next.id);
    const open = course.map.filter((block) => block.items && block.items.some((item) => item.ready));
    const later = course.map.filter((block) => !open.includes(block));
    view.className = "fam";
    view.innerHTML = `
      ${flags()}
      <div class="fam-head"><span class="fam-head-icon">👪</span><div class="fam-head-text"><b>DEUS Familie</b><small>${u("tagline")}</small></div></div>
      ${next ? `<button class="btn fam-next" type="button" data-act="open" data-id="${esc(next.id)}">
        <span class="fam-next-icon">▶</span><span class="fam-next-text"><small>${started ? u("continue") : u("next_up")}</small><b>${esc(L(next.title))}</b></span></button>` : ""}
      ${open.map((block) => `<p class="section">${esc(topicName(block))}</p>
        <div class="list">${block.items.map(itemRow).join("")}</div>`).join("")}
      <div class="list">
        ${row("saved", {}, ut("my_phrases"), savedList().length ? ut("saved_n", { n: savedList().length }) : ut("saved_none"), "", { text: "⭐", cls: "gold" })}
        ${row("phrases", {}, ut("phrases"), ut("phrases_sub"), "", { text: "📖" })}
        ${row("intro", {}, ut("intro_again"), ut("intro_again_sub"), "", { text: "ℹ️" })}
      </div>
      ${later.length ? `<p class="section">${u("later")}</p><div class="list fam-later">${later.map(laterRow).join("")}</div>` : ""}`;
    C.on({
      lang: (data) => { setLang(data.l); drawHome(); },
      open: (data) => { haptic("tap"); go("famLesson", { id: data.id }); },
      saved: () => { haptic("tap"); go("famSaved"); },
      phrases: () => { haptic("tap"); go("famPhrases"); },
      intro: () => { haptic("tap"); go("famIntro", {}); },
      soon: () => { haptic("tap"); toast(ut("soon_topic")); },
    });
  }

  // ------------------------------------------------------------------ the first visit
  // The language first (asked in all three), then the slides of data/intro.py with «Назад» and «Дальше»:
  // what the course gives, how a lesson goes, ▶ / 🐢 / a tap, speaking aloud, a notebook, ⭐, the family.
  // Seen once (the bot keeps it: fam_intro); «Как устроен курс» on the home shows the slides again.
  VIEWS.famIntro = (params, entry) => {
    title("DEUS Familie");
    C.onLeave(stop);
    loading(entry, loadCourse, () => drawIntro(params.first ? 0 : 1, Boolean(params.first)));
  };

  function drawIntro(at, first) {
    stop();
    view.className = "session fam";
    if (at === 0) {
      view.innerHTML = `<div class="fam-welcome">
          <div class="fam-emoji">👪</div>
          <h2>DEUS Familie</h2>
          ${LANGS.map(([code]) => `<p>${esc(course.ui.intro_lang[code])}</p>`).join("")}
        </div>
        <div class="fam-lang-big">${LANGS.map(([code, flag, name]) =>
          `<button class="fam-lang-pick" type="button" data-act="pick" data-l="${code}"><span>${flag}</span>${esc(name)}</button>`).join("")}</div>`;
      C.on({ pick: (data) => { setLang(data.l, true); haptic("tap"); drawIntro(1, first); } });
      return;
    }
    const slides = course.intro, slide = slides[at - 1], last = at === slides.length;
    view.innerHTML = `<div class="session-top">${bar(at, slides.length)}${langMini()}</div>
      <div class="card fam-card fam-slide">
        <div class="fam-emoji">${slide.icon}</div>
        <h2>${esc(L(slide.title))}</h2>
        <div class="fam-slide-lines">${slide.lines.map((line) => `<p>${rich(L(line))}</p>`).join("")}</div>
        ${slide.demo ? `<div class="fam-demo"><small>${u("intro_try")}</small>${tapDe(slide.demo.de, slide.demo.a, "card-word")}${plays(slide.demo.a, true)}</div>` : ""}
        ${slide.say ? `<div class="fam-says">${slide.say.map((say) => `<button class="fam-say" type="button" data-act="play" data-a="${esc(say.a)}">
            <b>${esc(say.de)}</b><small>${rich(L(say.tr))}</small></button>`).join("")}</div>` : ""}
      </div>
      <div class="session-bottom"><div class="fam-nav">
        ${at > 1 || first ? `<button class="btn ghost fam-prev" type="button" data-act="prev">← ${u("back")}</button>` : ""}
        <button class="btn" type="button" data-act="next">${last ? u(first ? "intro_start" : "to_course") : u("next")}</button>
      </div></div>`;
    C.on({
      play: onPlay,
      "lang-next": () => { setLang(nextLang()); drawIntro(at, first); },
      prev: () => { haptic("tap"); drawIntro(at - 1, first); window.scrollTo(0, 0); },
      next: () => {
        haptic("tap");
        if (!last) { drawIntro(at + 1, first); window.scrollTo(0, 0); return; }
        finishIntro(first);
      },
    });
  }

  function finishIntro(first) {
    stop();
    try { localStorage.setItem(INTRO_KEY, "1"); } catch (e) { /* private mode: the bot keeps it */ }
    if (state.me.familie) state.me.familie.intro = true;
    api("fam_intro", {}).then(take).catch(() => { /* seen on this phone; another one shows the slides again */ });
    if (first) swap("familie"); else back();
  }

  const topicName = (block) => `${ut("topic", { n: block.id.slice(1) })} · ${L(block.title)}`;

  function itemRow(item, index) {
    if (!item.ready) return row("soon", {}, L(item.title), ut("soon"), "", { text: "·" });
    const done = mine().done[item.id];
    const sub = [item.title.de, done ? ut("score", { right: done.right, total: done.total }) : ut("minutes", { n: course.minutes })];
    if (waits(item.id)) sub.push(ut("family_waits"));
    else if (mine().sent[item.id]) sub.push(ut("family_ok"));
    const mark = done ? { text: "✓", cls: "ok" } : { text: item.kind === "test" ? "✅" : String(index + 1) };
    return row("open", { id: item.id }, L(item.title), sub.join(" · "), "", mark);
  }

  function laterRow(block) {
    if (block.items) return row("soon", {}, topicName(block), `${ut("lessons_n", { n: block.items.length })} · ${ut("soon")}`, "", { text: block.id.slice(1) });
    const icon = { practice: "🔁", grammar: "🧩", test: "🏁" }[block.item.kind] || "·";
    return row("soon", {}, L(block.item.title), ut("soon"), "", { text: icon });
  }

  // ------------------------------------------------------------------ a lesson, step by step
  function stepsOf(part) {
    const steps = [{ type: "intro" }];
    if (part.kind === "lesson") {
      part.scenes.forEach((_, i) => steps.push({ type: "scene", i }));
      part.words.forEach((_, i) => steps.push({ type: "word", list: "words", i }));
      part.examples.forEach((_, i) => steps.push({ type: "word", list: "examples", i }));
      if (part.notes.length) steps.push({ type: "notes" });
      steps.push({ type: "tip" });
    }
    const counted = part.tasks.filter((task) => task.kind !== "say").length;
    let k = 0;
    part.tasks.forEach((task, i) => {
      if (task.kind === "say") task.lines.forEach((_, j) => steps.push({ type: "say", i, j }));
      else steps.push({ type: "task", i, k: ++k, n: counted });
    });
    if (part.mini && part.mini.length) {   // a lesson ends with its mini test
      steps.push({ type: "minihead" });
      part.mini.forEach((_, i) => steps.push({ type: "mini", i, k: i + 1, n: part.mini.length }));
    }
    return steps;
  }

  const isTask = (step) => step.type === "task" || step.type === "mini";
  const keyOf = (step) => `${step.type === "mini" ? "m" : "t"}${step.i}`;
  const taskOf = (part, step) => (step.type === "mini" ? part.mini[step.i] : part.tasks[step.i]);
  // the result: a lesson's mini test (its tasks are practice, every mistake explained), a test's tasks
  const counts = (step) => (course.lessons[run.id].kind === "lesson" ? step.type === "mini" : step.type === "task");

  function begin(part) {
    const fresh = { id: part.id, steps: stepsOf(part), at: 0, right: 0, total: 0, answered: {}, states: {}, orders: {}, said: 0, quiet: false, task: null };
    const saved = resumable(part.id);
    if (saved && saved.at < fresh.steps.length) {
      Object.assign(fresh, { at: saved.at, right: saved.right, total: saved.total, answered: saved.answered || {}, states: saved.states || {}, orders: saved.orders || {} });
    }
    skipAnswered(fresh);
    return fresh;
  }

  // an answered task isn't shown again when a lesson goes on where it was left
  function skipAnswered(lesson) {
    while (lesson.at < lesson.steps.length && isTask(lesson.steps[lesson.at]) && lesson.answered[keyOf(lesson.steps[lesson.at])] !== undefined) lesson.at += 1;
  }

  function count(step, ok) {
    const key = keyOf(step);
    run.answered[key] = ok;
    run.states[key] = run.task;   // «← Назад» shows it again as it was answered, without counting it twice
    if (!counts(step)) return;
    run.total += 1;
    if (ok) run.right += 1;
  }

  VIEWS.famLesson = (params, entry) => {
    title("DEUS Familie");
    loading(entry, loadCourse, () => {
      const part = course.lessons[params.id];
      if (!part) { back(); return; }
      title(L(part.title));
      if (!run || run.id !== part.id) run = begin(part);
      C.onLeave(() => { stop(); keep(); });
      drawStep(false);
    });
  };

  function moveTo(at) {
    run.at = at;
    run.said = 0;
    run.task = null;
    drawStep(true);
    window.scrollTo(0, 0);
  }

  function nextStep() {
    haptic("tap");
    let at = run.at + 1;
    if (run.quiet) while (at < run.steps.length && run.steps[at].type === "say") at += 1;
    moveTo(at);
  }

  // «← Назад»: the step before - the word before, or a task as it was answered
  function prevStep() {
    haptic("tap");
    let at = run.at - 1;
    if (run.quiet) while (at > 0 && run.steps[at].type === "say") at -= 1;
    moveTo(Math.max(0, at));
  }

  function drawStep(fresh) {
    if (run.at >= run.steps.length) { finish(); return; }
    const part = course.lessons[run.id], step = run.steps[run.at];
    if (isTask(step) && !run.task) run.task = run.states[keyOf(step)] || null;
    const handlers = {
      play: onPlay,
      next: nextStep,
      prev: prevStep,
      star: (data) => star(data.de),
      "lang-next": () => { setLang(nextLang()); title(L(part.title)); drawStep(false); },
    };
    let body = "", main = `<button class="btn" type="button" data-act="next">${u("next")}</button>`, extra = "", voice = null;
    switch (step.type) {
      case "intro": {
        const test = part.kind === "test";
        body = `<div class="card fam-card">
          <div class="fam-emoji">${test ? "✅" : "📘"}</div>
          <h2>${esc(L(part.title))}</h2>
          <p class="fam-de-title">${esc(part.title.de)}</p>
          ${test ? `<p class="fam-text">${rich(L(part.intro))}</p>` : `<div class="fam-goal"><small>${u("goal")}</small><p>${rich(L(part.goal))}</p></div>`}
          <small class="fam-muted">${u("minutes", { n: course.minutes })}</small>
        </div>`;
        main = `<button class="btn" type="button" data-act="next">${u("start")}</button>`;
        break;
      }
      case "scene": {
        const scene = part.scenes[step.i];
        body = `<div class="fam-scene">
          <p class="fam-kicker">🎬 ${u("scene")} · ${esc(L(scene.title))}</p>
          ${scene.lines.map((line) => `<div class="fam-line ${line.m ? "m" : ""}"><small>${esc(line.who)}</small>
            <div class="fam-line-row"><button class="fam-bubble" type="button" data-act="play" data-a="${esc(line.a)}"><b>${esc(line.de)}</b><span>${rich(L(line.tr))}</span></button>${starBtn(line.de)}</div></div>`).join("")}
          <button class="btn ghost fam-all" type="button" data-act="all">▶ ${u("play_all")}</button>
        </div>`;
        handlers.all = () => playAll(scene.lines.map((line) => line.a));
        voice = handlers.all;
        break;
      }
      case "word": {
        const list = part[step.list], word = list[step.i];
        body = `<div class="card fam-card">
          ${starBtn(word.de)}
          <p class="fam-kicker">${u(step.list)} · ${step.i + 1}/${list.length}</p>
          ${figure(word.pic)}
          ${tapDe(word.de, word.a, "card-word")}
          ${plays(word.a, true)}
          ${step.list === "words" && step.i === 0 ? `<small class="fam-legend">${u("legend")}</small>` : ""}
          <div class="fam-hint">🗣 ${esc(L(word.hint))}</div>
          <div class="fam-meaning">${rich(L(word.tr))}</div>
          ${word.like ? `<div class="fam-like">≈ ${rich(L(word.like))}</div>` : ""}
          ${word.note ? `<div class="fam-note">${rich(L(word.note))}</div>` : ""}
        </div>`;
        voice = () => play(word.a);
        break;
      }
      case "notes":
        body = `<div class="fam-box"><p class="fam-kicker">📝 ${u("notes")}</p>${part.notes.map((note) => `<p>${rich(L(note))}</p>`).join("")}</div>`;
        break;
      case "tip":
        body = `<div class="fam-box tip"><p class="fam-kicker">💡 ${u("tip")}</p>${figure(part.tip_pic)}<p>${rich(L(part.tip))}</p></div>
          ${part.extra.map((extra) => `<div class="fam-box warn"><p class="fam-kicker">⚠️ ${u("warn")}</p><p>${rich(L(extra))}</p></div>`).join("")}`;
        break;
      case "say": {
        const task = part.tasks[step.i], line = task.lines[step.j];
        body = `<div class="card fam-card">
          ${starBtn(line.de)}
          <p class="fam-kicker">🗣 ${rich(L(task.q))}</p>
          ${tapDe(line.de, line.a, "card-word")}
          ${plays(line.a, true)}
          ${line.hint ? `<div class="fam-hint">🗣 ${esc(L(line.hint))}</div>` : ""}
          ${line.tr ? `<div class="fam-meaning">${rich(L(line.tr))}</div>` : ""}
          ${dots(run.said)}
          <small class="fam-muted">${u("say_times")}</small>
        </div>`;
        main = `<button class="btn fam-said" type="button" data-act="said">${u("say_done")}</button>`;
        extra = `<button class="fam-link" type="button" data-act="quiet">${u("no_voice")}</button>`;
        handlers.said = () => {
          run.said += 1;
          if (run.said >= SAY_TIMES) { haptic("success"); nextStep(); return; }
          haptic("tap");
          drawStep(false);
          play(line.a);   // hear it again, then say it again
        };
        handlers.quiet = () => { run.quiet = true; nextStep(); };
        voice = () => play(line.a);
        break;
      }
      case "minihead":
        body = `<div class="card fam-card">
          <div class="fam-emoji">✅</div>
          <h2>${u("mini_head")}</h2>
          <p class="fam-text">${u("mini_intro", { n: part.mini.length })}</p>
        </div>`;
        main = `<button class="btn" type="button" data-act="next">${u("start")}</button>`;
        break;
      default: {
        const task = taskOf(part, step);
        const drawn = task.kind === "match" ? matchTask(task, step, handlers) : task.kind === "build" ? buildTask(task, step, handlers) : choiceTask(task, step, handlers);
        body = drawn.body;
        main = drawn.bottom;
        voice = drawn.voice;
      }
    }
    const prev = run.at > 0 ? `<button class="btn ghost fam-prev" type="button" data-act="prev">← ${u("back")}</button>` : "";
    view.className = "session fam";
    view.innerHTML = `<div class="session-top">${bar(run.at, run.steps.length)}${langMini()}</div>${body}
      <div class="session-bottom"><div class="fam-nav">${prev}${main}</div>${extra}</div>`;
    C.on(handlers);
    C.onKeys(choiceKeys);
    if (fresh && voice) voice();
  }

  const taskHead = (task, step, hint) => `<p class="fam-kicker">${step.type === "mini" ? `✅ ${u("mini_head")}` : u("task")} ${step.k}/${step.n}</p>
    <div class="task-q">${rich(L(task.q))}</div>${hint ? `<p class="fam-muted">${u(hint)}</p>` : ""}`;

  // listen (what did you hear?) and choose (what do you say?): the options in their own order for this lesson
  function choiceTask(task, step, handlers) {
    const key = keyOf(step);
    if (!run.task) run.task = { picked: null };
    if (!run.orders[key]) {
      const order = task.options.map((_, k) => k);
      run.orders[key] = order.length > 2 ? shuffle(order) : order;   // Ja / Nein stay in their order
    }
    const picked = run.task.picked, answered = picked !== null;
    const pics = task.options.every((option) => option.pic);
    const option = (k) => {
      const item = task.options[k];
      const inner = item.pic ? picHtml(item.pic) : item.de ? `<b>${esc(item.de)}</b>` : `<span>${rich(L(item.tr))}</span>`;
      if (!answered) return `<button class="fam-opt" type="button" data-act="pick" data-k="${k}">${inner}</button>`;
      const cls = item.right ? "is-right" : k === picked ? "is-wrong" : "dim";
      return `<div class="fam-opt ${cls}">${inner}${item.de ? `<button class="fam-mini" type="button" data-act="play" data-a="${esc(item.a)}" aria-label="▶">▶</button>` : ""}</div>`;
    };
    const chosen = answered ? task.options[picked] : null;
    const feedback = !answered ? "" : `<div class="fam-feedback ${chosen.right ? "right" : "wrong"}">
      <b>${chosen.right ? `✓ ${u("right")}` : u("wrong")}</b>${chosen.why ? `<p>${rich(L(chosen.why))}</p>` : ""}</div>`;
    handlers.pick = (data) => {
      if (run.task.picked !== null) return;
      const k = Number(data.k), ok = task.options[k].right;
      run.task.picked = k;
      count(step, ok);
      haptic(ok ? "success" : "error");
      drawStep(false);
      const good = task.options.find((item) => item.right);
      if (good.de) play(good.a);   // the right German once more
      const box = view.querySelector(".fam-feedback");
      if (box) box.scrollIntoView({ block: "nearest" });
    };
    return {
      body: `<div class="task fam-task">${taskHead(task, step)}
          ${task.pic ? picHtml(task.pic, "big") : ""}
          ${task.a ? plays(task.a, true) : ""}
          ${answered && task.kind === "listen" && task.de ? `<p class="fam-heard">${u("heard")} ${tapDe(task.de, task.a, "fam-de")}</p>` : ""}
        </div>
        <div class="fam-opts ${pics ? "pics" : ""}">${run.orders[key].map(option).join("")}</div>
        ${feedback}`,
      bottom: answered ? `<button class="btn" type="button" data-act="next">${u("next")}</button>` : "",
      voice: task.a ? () => play(task.a) : null,
    };
  }

  // match: a German word, then its meaning (or the other way round); a wrong pair plays the German again
  function matchTask(task, step, handlers) {
    if (!run.task) run.task = { sel: null, done: [], bad: null, mistakes: 0, order: shuffle(task.pairs.map((_, k) => k)) };
    const m = run.task, finished = m.done.length === task.pairs.length;
    const cell = (side, k) => {
      const pair = task.pairs[k], done = m.done.includes(k);
      const sel = m.sel && m.sel.side === side && m.sel.k === k, bad = m.bad && m.bad.side === side && m.bad.k === k;
      const text = side === "de" ? `<b>${esc(pair.de)}</b>` : `<span>${rich(L(pair.tr))}</span>`;
      return `<button class="fam-m${done ? " ok" : ""}${sel ? " sel" : ""}${bad ? " bad" : ""}" type="button" data-act="m" data-side="${side}" data-k="${k}" ${done ? "disabled" : ""}>${text}</button>`;
    };
    handlers.m = (data) => {
      const side = data.side, k = Number(data.k);
      m.bad = null;
      if (!m.sel || m.sel.side === side) {
        m.sel = { side, k };
        haptic("tap");
        if (side === "de") play(task.pairs[k].a);
      } else if (m.sel.k === k) {
        m.done.push(k);
        m.sel = null;
        haptic("success");
        play(task.pairs[k].a);
        if (m.done.length === task.pairs.length) count(step, m.mistakes === 0);
      } else {
        const german = side === "de" ? k : m.sel.k;
        m.mistakes += 1;
        m.bad = { side, k };
        m.sel = null;
        haptic("error");
        play(task.pairs[german].a);
      }
      drawStep(false);
    };
    return {
      body: `<div class="task fam-task small">${taskHead(task, step, "match_hint")}</div>
        <div class="fam-match">
          <div class="fam-col">${task.pairs.map((_, k) => cell("de", k)).join("")}</div>
          <div class="fam-col">${m.order.map((k) => cell("tr", k)).join("")}</div>
        </div>
        ${finished ? `<div class="fam-feedback ${m.mistakes ? "wrong" : "right"}"><b>${m.mistakes ? "" : "✓ "}${u("pairs_found")}</b></div>` : ""}`,
      bottom: finished ? `<button class="btn" type="button" data-act="next">${u("next")}</button>` : "",
      voice: null,
    };
  }

  // build: tap the words in order; a tap on a placed word puts it back
  function buildTask(task, step, handlers) {
    if (!run.task) run.task = { placed: [], checked: null };
    const b = run.task, checked = b.checked !== null;
    const left = task.tiles.map((_, k) => k).filter((k) => !b.placed.includes(k));
    handlers.place = (data) => { if (b.checked === null) { b.placed.push(Number(data.k)); haptic("tap"); drawStep(false); } };
    handlers.unplace = (data) => { if (b.checked === null) { b.placed.splice(Number(data.at), 1); haptic("tap"); drawStep(false); } };
    handlers.check = () => {
      if (b.checked !== null || b.placed.length < task.tiles.length) return;
      b.checked = b.placed.map((k) => task.tiles[k]).join(" ") === task.target;
      count(step, b.checked);
      haptic(b.checked ? "success" : "error");
      drawStep(false);
      play(task.a);
    };
    return {
      body: `<div class="task fam-task small">${taskHead(task, step, "build_hint")}</div>
        <div class="fam-built ${checked ? (b.checked ? "right" : "wrong") : ""}">${b.placed.map((k, at) =>
          `<button class="fam-tile" type="button" data-act="unplace" data-at="${at}" ${checked ? "disabled" : ""}>${esc(task.tiles[k])}</button>`).join("")}</div>
        <div class="fam-tiles">${left.map((k) => `<button class="fam-tile" type="button" data-act="place" data-k="${k}">${esc(task.tiles[k])}</button>`).join("")}</div>
        ${checked ? `<div class="fam-feedback ${b.checked ? "right" : "wrong"}"><b>${b.checked ? `✓ ${u("right")}` : u("wrong")}</b>
          ${b.checked ? "" : `<p>${u("answer")} ${tapDe(task.target, task.a, "fam-de")}</p>`}<p>${rich(L(task.why))}</p>${plays(task.a)}</div>` : ""}`,
      bottom: checked ? `<button class="btn" type="button" data-act="next">${u("next")}</button>`
        : `<button class="btn" type="button" data-act="check" ${left.length ? "disabled" : ""}>${u("check")}</button>`,
      voice: null,
    };
  }

  // The box under the result: the bot's numbers (points, days in a row, sparks) in the course's own words
  // (ui.py rw_*): «вы» and «siz» in the course's language, and - unlike the app's other exercises - no
  // comparison with the school's students
  function reward(rw, right, total) {
    const box = document.getElementById("reward");
    if (!box || !rw) return;
    const lines = [];
    if (rw.shield_used) lines.push(u("rw_spark_used"));
    if (rw.goal_reached_now) lines.push(`<b>${rw.streak > 1 ? u("rw_goal", { n: rw.streak }) : u("rw_goal_first")}</b>`);
    else if (rw.today === 2) lines.push(u("rw_two"));
    else if (rw.today > 2) lines.push(u("rw_more", { n: rw.today }));
    if (rw.shield_won) lines.push(u("rw_spark_won", { n: rw.shields, m: (state.me.progress.game || {}).spark_max || 5 }));
    lines.push(right / total >= 0.8 ? u(`rw_good_${1 + Math.floor(Math.random() * 3)}`) : u("rw_step"));
    box.innerHTML = `<span class="xp">+${rw.xp} XP</span>${lines.map((line) => `<p>${line}</p>`).join("")}`;
    box.hidden = false;
    haptic(rw.goal_reached_now ? "success" : "tap");
  }

  // The end of a lesson: the result (a lesson's mini test or a test's tasks; kept in the bot, it counts for
  // the streak and the points), the way to the sentence for the family, then the lesson's words once more
  // with ▶ and ☆
  async function finish() {
    const part = course.lessons[run.id];
    const { right, total } = run;
    forget(run.id);
    run = null;
    stop();
    doneScreen({
      emoji: !total || right / total >= 0.8 ? "🎉" : "👏",
      headline: ut(part.kind === "test" ? "done_test" : "done_lesson"),
      lines: total ? [ut(part.kind === "lesson" ? "mini_score" : "score", { right, total })] : [],
      buttons: [...(part.family ? [{ act: "family", label: ut("family_btn") }] : []), { act: "home", label: ut("to_course") }],
    });
    const recap = recapHtml(part);
    if (recap) {
      view.className = "";   // a long list scrolls from the top
      view.querySelector(".done").insertAdjacentHTML("beforeend", recap);
    }
    title(L(part.title));
    C.on({ family: () => swap("famFamily", { id: part.id }), home: back, star: (data) => star(data.de), play: onPlay });
    if (!total) return;
    const result = await saveResult("fam_result", { lesson: part.id, right, total });
    if (!result) return;
    take(result);
    state.me.progress = result.progress;
    drawStreak();
    reward(result.reward, right, total);
  }

  function recapHtml(part) {
    const items = part.kind === "lesson" ? [...part.words, ...part.examples] : [];
    if (!items.length) return "";
    return `<section class="fam-save"><p class="fam-kicker">${u("save_title")}</p>
      ${items.map((word) => {
        const on = isStarred(word.de);
        return `<div class="fam-save-row"><button class="fam-star ${on ? "on" : ""}" type="button" data-act="star" data-de="${esc(word.de)}">
            <span>${on ? "⭐" : "☆"}</span><b>${esc(word.de)}</b><small>${rich(L(word.tr))}</small></button>
          <button class="fam-mini" type="button" data-act="play" data-a="${esc(word.a)}" aria-label="▶">▶</button></div>`;
      }).join("")}</section>`;
  }

  // ☆ → ⭐: the phrase goes to «Мои фразы» (the bot keeps the list); every ☆ of it on the screen follows
  async function star(de) {
    const me = state.me.familie;
    if (!me) return;
    const on = !me.saved.includes(de);
    me.saved = on ? [...me.saved, de] : me.saved.filter((text) => text !== de);
    for (const node of view.querySelectorAll('[data-act="star"]')) {
      if (node.dataset.de !== de) continue;
      node.classList.toggle("on", on);
      (node.querySelector("span") || node).textContent = on ? "⭐" : "☆";
    }
    haptic(on ? "success" : "tap");
    toast(ut(on ? "star_on" : "star_off"));
    try { take(await api("fam_save", { text: de, on })); } catch (error) { toast(t("err_net")); }
  }

  // ------------------------------------------------------------------ the sentence for the family
  // No microphone in the app: the learner practises it here (three times aloud), then says it as a
  // Telegram voice message in the chat with their son, daughter or grandchildren, and taps «Отправил(а) ✓».
  // The lesson's own sentence (made of what it taught) comes first; any phrase for the family
  // (data/fuer_familie.py: «Wie geht's?», «Ich hab dich lieb!» …) can be said instead.
  VIEWS.famFamily = (params, entry) => {
    title("DEUS Familie");
    C.onLeave(stop);
    loading(entry, loadCourse, () => drawFamily(params.id, 0, true, 0));
  };

  function drawFamily(id, said, fresh, pick) {
    const part = course.lessons[id];
    if (!part || !part.family) { back(); return; }
    const choices = [part.family, ...course.family_phrases.filter((item) => item.de !== part.family.de)];
    const fam = choices[pick] || part.family, sent = Boolean(mine().sent[id]), ready = said >= SAY_TIMES;
    title(ut("family_title"));
    view.className = "session fam";
    view.innerHTML = `
      <div class="session-top"><span class="fam-kicker fam-grow">${sent ? u("family_ok") : ""}</span>${langMini()}</div>
      <p class="fam-to">${pick ? u("family_other") : rich(L(part.family.to))}</p>
      <div class="card fam-card">
        ${starBtn(fam.de)}
        ${tapDe(fam.de, fam.a, "card-word")}
        ${plays(fam.a, true)}
        <div class="fam-hint">🗣 ${esc(L(fam.hint))}</div>
        <div class="fam-meaning">${rich(L(fam.tr))}</div>
        ${fam.note ? `<div class="fam-note">${rich(L(fam.note))}</div>` : ""}
        ${dots(Math.min(said, SAY_TIMES))}
        ${ready ? "" : `<small class="fam-muted">${u("family_practice")}</small>`}
      </div>
      ${ready ? `<div class="fam-box"><p class="fam-kicker">${u("family_now")}</p>
        <ol class="fam-steps"><li>${u("family_step1")}</li><li>${u("family_step2")}</li><li>${u("family_step3")}</li></ol></div>` : ""}
      <div class="fam-more"><p class="fam-kicker">💌 ${u("family_more")}</p>
        <div class="fam-chips">${choices.map((item, k) => `<button class="fam-chip ${k === pick ? "on" : ""}" type="button" data-act="pick" data-k="${k}">${esc(item.de)}</button>`).join("")}</div>
      </div>
      <div class="session-bottom">${ready
        ? `<button class="btn" type="button" data-act="sent">${u("family_sent")}</button><button class="btn ghost" type="button" data-act="later">${u("family_later")}</button>`
        : `<button class="btn fam-said" type="button" data-act="said">${u("say_done")}</button>`}</div>`;
    C.on({
      play: onPlay,
      star: (data) => star(data.de),
      "lang-next": () => { setLang(nextLang()); drawFamily(id, said, false, pick); },
      pick: (data) => { haptic("tap"); drawFamily(id, 0, true, Number(data.k)); window.scrollTo(0, 0); },
      said: () => {
        haptic(said + 1 >= SAY_TIMES ? "success" : "tap");
        drawFamily(id, said + 1, false, pick);
        if (said + 1 < SAY_TIMES) play(fam.a);
      },
      sent: async () => {
        haptic("success");
        try {
          take(await api("fam_sent", { lesson: id }));
          toast(ut("family_thanks"));
          back();
        } catch (error) {
          toast(t("err_net"));
        }
      },
      later: back,
    });
    if (fresh) play(fam.a);
  }

  // ------------------------------------------------------------------ Mein Sprachführer
  // Phrases to show a German or let the phone say, in groups (data/sprachfuehrer.py).
  VIEWS.famPhrases = (params, entry) => {
    title("DEUS Familie");
    C.onLeave(stop);
    loading(entry, loadCourse, drawPhrases);
  };

  function drawPhrases() {
    title(ut("phrases"));
    const list = (rows) => `<div class="list">${rows.join("")}</div>`;
    view.className = "fam";
    view.innerHTML = `${flags()}<p class="lead">${u("phrases_sub")}</p>
      ${course.phrases.groups.map((group) => `<p class="section">${esc(L(group.title))}</p>
        ${list(course.phrases.items.filter((item) => item.g === group.id).map((item) => row("show", { de: item.de }, item.de, L(item.tr))))}`).join("")}`;
    C.on({
      lang: (data) => { setLang(data.l); drawPhrases(); },
      show: (data) => { haptic("tap"); go("famPhrase", { de: data.de }); },
    });
  }

  // ------------------------------------------------------------------ ⭐ Мои фразы
  // Every phrase the learner marked with ☆ anywhere in the course, the newest first.
  VIEWS.famSaved = (params, entry) => {
    title("DEUS Familie");
    C.onLeave(stop);
    loading(entry, loadCourse, drawSaved);
  };

  function drawSaved() {
    title(ut("my_phrases"));
    const items = savedList().reverse();
    view.className = "fam";
    view.innerHTML = `${flags()}<p class="lead">${u(items.length ? "saved_sub" : "saved_empty")}</p>
      ${items.length ? `<div class="list">${items.map((de) => row("show", { de }, de, L(course.index[de].tr), "", { text: "⭐", cls: "gold" })).join("")}</div>` : ""}`;
    C.on({
      lang: (data) => { setLang(data.l); drawSaved(); },
      show: (data) => { haptic("tap"); go("famPhrase", { de: data.de }); },
    });
  }

  // One phrase, big: to show a German, or ▶ and the phone says it
  VIEWS.famPhrase = (params, entry) => {
    title("DEUS Familie");
    C.onLeave(stop);
    loading(entry, loadCourse, () => drawPhrase(params.de, true));
  };

  function drawPhrase(de, fresh) {
    const item = course.index[de];
    if (!item) { back(); return; }
    title(ut("phrases"));
    view.className = "fam center";
    view.innerHTML = `<div class="card fam-card fam-show">
        ${starBtn(de)}
        ${tapDe(de, item.a, "fam-show-de")}
        ${plays(item.a, true)}
        ${item.hint ? `<div class="fam-hint">🗣 ${esc(L(item.hint))}</div>` : ""}
        <div class="fam-meaning">${rich(L(item.tr))}</div>
        ${item.note ? `<div class="fam-note">${rich(L(item.note))}</div>` : ""}
      </div>
      <p class="fam-muted center-text">${u("phrases_show")}</p>
      <div class="fam-mini-row">${langMini()}</div>`;
    C.on({ play: onPlay, star: (data) => star(data.de), "lang-next": () => { setLang(nextLang()); drawPhrase(de, false); } });
    if (fresh) play(item.a);
  }

  D.course({
    id: "familie",
    views: VIEWS,
    kept: ["familie", "famPhrases", "famSaved"],
    placeOk: () => Boolean(state.me.familie && state.me.familie.open),
    tile: () => "",
  });
})();
