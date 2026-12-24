/* DEUS Leben in Deutschland - the course for the test "Leben in Deutschland" / Einbürgerungstest,
   in the Mini App's Digital Courses. A paid course: open to the teacher and to whoever the teacher
   opened it for on the student card (access.has_lid in the bot, state.me.lid.open here); everyone
   else sees what it is and how to get it. It plugs into app.js with DEUS.course (COURSE_FILES there)
   and uses only DEUS.core.

   The questions are the official BAMF catalogue (questions.json, with the pictures in img/), the
   answer key (answers.json) and English and Russian translations with the harder words of every
   question (translations.json) - made by scripts/lid_*.py in the bot repo. The bot keeps what the
   student did (src/lid.py): the Bundesland, every answer, the saved questions, the exam simulations. */
(() => {
  "use strict";

  const D = window.DEUS, C = D.core;
  const { state, view, esc, t, shuffle, haptic, toast, api, loading, go, back, swap, title, row, bar, doneScreen, showReward, drawStreak, choiceKeys, saveResult } = C;

  const DATA = 2;            // the version of the files in lid/: raise it whenever they change
  const ROUND = 10;          // questions in a practice round
  const BLOCK = 20;          // questions per block in "All questions"
  const GENERAL = 300;       // the general questions; then 10 per Bundesland, in this order (lid.LANDS)
  const LANDS = [["bw", "Baden-Württemberg"], ["by", "Bayern"], ["be", "Berlin"], ["bb", "Brandenburg"], ["hb", "Bremen"],
    ["hh", "Hamburg"], ["he", "Hessen"], ["mv", "Mecklenburg-Vorpommern"], ["ni", "Niedersachsen"], ["nw", "Nordrhein-Westfalen"],
    ["rp", "Rheinland-Pfalz"], ["sl", "Saarland"], ["sn", "Sachsen"], ["st", "Sachsen-Anhalt"], ["sh", "Schleswig-Holstein"], ["th", "Thüringen"]];
  const EXAM_KEY = "deus.lid.exam";   // an exam simulation in progress, on this phone
  const TR_KEY = "deus.lid.tr";       // the translation language the student chose: "en" or "ru"
  const TR_OPEN_KEY = "deus.lid.tropen";

  const isOpen = () => Boolean(state.me.lid && state.me.lid.open);
  const range = (from, n) => Array.from({ length: n }, (_, k) => from + k);
  const landName = (code) => (LANDS.find(([c]) => c === code) || [])[1] || "";
  const landQuestions = (code) => {
    const i = LANDS.findIndex(([c]) => c === code);
    return i < 0 ? [] : range(GENERAL + 1 + i * 10, 10);
  };

  // ------------------------------------------------------------------ the data
  let data = null;   // {byN: {n: question}, key: {n: 0-3}, tr: {n: {en, ru, words}}}
  let mine = null;   // the bot's lid_state: {land, learned, total, answers: {n: [right, wrong, last ok, at]}, saved, exams, exam}

  async function loadData() {
    if (data) return data;
    const get = (name) => fetch(`lid/${name}.json?v=${DATA}`).then((response) => {
      if (!response.ok) { const error = new Error(`HTTP ${response.status}`); error.status = response.status; throw error; }
      return response.json();
    });
    const [questions, answers, tr] = await Promise.all([get("questions"), get("answers"), get("translations")]);
    const byN = {};
    for (const q of questions.questions) byN[q.n] = q;
    data = { byN, key: answers.answers, tr };
    return data;
  }

  async function loadAll() {
    const [, fresh] = await Promise.all([loadData(), mine ? null : api("lid_state")]);
    if (fresh) take(fresh);
    return data;
  }

  /** The bot's answer (lid_state, lid_land, lid_save, lid_result) becomes what the screens show. */
  function take(answer) {
    mine = { land: answer.land, learned: answer.learned, total: answer.total, answers: answer.answers || {}, saved: answer.saved || [], exams: answer.exams || [], exam: answer.exam || mine && mine.exam };
    state.me.lid = { land: mine.land, learned: mine.learned, total: mine.total, open: true };
  }

  const own = () => [...range(1, GENERAL), ...landQuestions(mine.land)];   // the student's 310 questions
  const lastOf = (n) => mine.answers[n];
  const isLearned = (n) => Boolean(lastOf(n) && lastOf(n)[2]);
  const wrongNow = () => own().filter((n) => lastOf(n) && !lastOf(n)[2]).sort((a, b) => lastOf(b)[3] - lastOf(a)[3]);
  const savedNow = () => mine.saved.slice().reverse().filter((n) => data.byN[n]);

  /** Answers count on this phone at once (the bot's answer replaces it when it comes): the screens
   *  are right even without a connection, while the result waits in the outbox. */
  function applyLocal(results) {
    const now = Math.floor(Date.now() / 1000);
    for (const [n, ok] of results) {
      const [right, wrong] = lastOf(n) || [0, 0];
      mine.answers[n] = [right + (ok ? 1 : 0), wrong + (ok ? 0 : 1), ok ? 1 : 0, now];
    }
    mine.learned = own().filter(isLearned).length;
    state.me.lid = { land: mine.land, learned: mine.learned, total: mine.total, open: true };
  }

  // ------------------------------------------------------------------ translations
  let trLang = null, trOpen = null;
  function trLanguage() {
    if (!trLang) {
      try { trLang = localStorage.getItem(TR_KEY); } catch (e) { /* private mode */ }
      if (trLang !== "en" && trLang !== "ru") trLang = ["ru", "uz"].includes(state.lang) ? "ru" : "en";
    }
    return trLang;
  }
  function keep(key, value) { try { localStorage.setItem(key, value); } catch (e) { /* private mode */ } }
  function trShown() {
    if (trOpen === null) { try { trOpen = localStorage.getItem(TR_OPEN_KEY) === "1"; } catch (e) { trOpen = false; } }
    return trOpen;
  }

  /** `text` with its hard words marked; a tap on one shows what it means. Each word once, whole words
   *  first (not "Rat" inside "Bundesrat"), never two marks overlapping. */
  function marked(text, words) {
    const spans = [];
    const edge = (ch) => !ch || !/[\p{L}\p{N}]/u.test(ch);
    words.forEach((word, k) => {
      for (let at = text.indexOf(word.de); at >= 0; at = text.indexOf(word.de, at + 1)) {
        if (edge(text[at - 1]) && edge(text[at + word.de.length])) { spans.push([at, at + word.de.length, k]); break; }
      }
    });
    spans.sort((a, b) => a[0] - b[0] || b[1] - a[1]);
    let html = "", pos = 0;
    for (const [from, to, k] of spans) {
      if (from < pos) continue;
      html += `${esc(text.slice(pos, from))}<span class="lid-w" data-act="word" data-k="${k}">${esc(text.slice(from, to))}</span>`;
      pos = to;
    }
    return html + esc(text.slice(pos));
  }

  // The meaning of a tapped word: a bubble under it, closed by the next tap anywhere else.
  function showWord(node, word) {
    if (!word) return;
    let pop = view.querySelector(".lid-pop");
    if (!pop) {
      pop = document.createElement("div");
      pop.className = "lid-pop";
      view.appendChild(pop);
    }
    const lang = trLanguage(), other = lang === "ru" ? "en" : "ru";
    // a separable verb with its dot (aus·suchen): "show"; "de" is the word as the text has it
    pop.innerHTML = `<b>${esc(word.show || word.de)}</b><span>${esc(word[lang])}</span><small>${other.toUpperCase()}: ${esc(word[other])}</small>`;
    const box = node.getBoundingClientRect(), frame = view.getBoundingClientRect();
    pop.hidden = false;
    pop.style.top = `${box.bottom - frame.top + 6}px`;
    pop.style.left = `${Math.max(8, Math.min(box.left - frame.left, frame.width - pop.offsetWidth - 8))}px`;
    haptic("tap");
  }
  view.addEventListener("click", (event) => {
    if (event.target.closest(".lid-w")) return;
    const pop = view.querySelector(".lid-pop");
    if (pop) pop.hidden = true;
  }, true);

  // ------------------------------------------------------------------ one question
  /** A question with its four answers. `picked`: the answer chosen; `reveal`: show right and wrong
   *  (practice) - in the exam the choice is only marked; `plain`: German only, without the word
   *  meanings and the translation (the exam, like the real test). */
  function questionHtml(q, { picked, reveal, extra, plain }) {
    const tr = data.tr[q.n] || { words: [] };
    const words = plain ? [] : tr.words || [];
    const answer = data.key[q.n];
    const pics = q.option_images;
    const cls = (i) => (reveal ? (i === answer ? "is-right" : i === picked ? "is-wrong" : "") : i === picked ? "is-picked" : "");
    const saved = mine.saved.includes(q.n);
    return `
      <div class="lid-q">
        <div class="lid-q-top">
          <span class="tag">${esc(t("lid_q_no", { n: q.n }))}${q.state ? ` · ${esc(landName(q.state))}` : ""}</span>
          ${extra || ""}
          <button class="lid-star ${saved ? "on" : ""}" type="button" data-act="star" aria-label="☆">${saved ? "★" : "☆"}</button>
        </div>
        <p class="lid-text">${marked(q.text, words)}</p>
        ${q.image ? `<img class="lid-img" src="lid/${esc(q.image)}?v=${DATA}" alt="">` : ""}
        ${q.credit ? `<small class="lid-credit">${esc(q.credit)}</small>` : ""}
      </div>
      <div class="lid-opts ${pics ? "pics" : ""}">
        ${q.options.map((option, i) => `<button class="lid-opt ${cls(i)} ${picked !== null && picked !== undefined ? "chosen" : ""}" type="button" data-act="pick" data-i="${i}">
          <span class="lid-letter">${"ABCD"[i]}</span>
          ${pics ? `<img src="lid/${esc(pics[i])}?v=${DATA}" alt="${esc(option)}">` : `<span class="lid-o">${marked(option, words)}</span>`}
        </button>`).join("")}
      </div>
      ${tr.en && !plain ? trBlock(tr, !pics) : ""}`;
  }

  /** The question in English or Russian - with its answers, unless they are pictures. */
  function trBlock(tr, withOptions) {
    const lang = trLanguage(), open = trShown();
    return `<div class="lid-tr">
      <div class="lid-tr-bar">
        <button class="chip ${open ? "on" : ""}" type="button" data-act="trOpen">🌐 ${esc(t("lid_translate"))}</button>
        ${["en", "ru"].map((code) => `<button class="chip small ${code === lang ? "on" : ""}" type="button" data-act="trLang" data-l="${code}">${code.toUpperCase()}</button>`).join("")}
      </div>
      ${open ? `<div class="lid-tr-body"><p>${esc(tr[lang].q)}</p>${withOptions ? `<ol type="A">${tr[lang].o.map((o) => `<li>${esc(o)}</li>`).join("")}</ol>` : ""}</div>`
        : (tr.words || []).length ? `<small class="lid-tip">${esc(t("lid_word_tip"))}</small>` : ""}
    </div>`;
  }

  /** The buttons every question screen has: a word's meaning, the translation, saving. */
  function questionHandlers(currentN, redraw) {
    return {
      word: (dataset, node) => showWord(node, ((data.tr[currentN()] || {}).words || [])[Number(dataset.k)]),
      trOpen: () => { trOpen = !trShown(); keep(TR_OPEN_KEY, trOpen ? "1" : "0"); redraw(); },
      trLang: (dataset) => { trLang = dataset.l; keep(TR_KEY, trLang); redraw(); },
      star: () => {
        const n = currentN(), on = !mine.saved.includes(n);
        mine.saved = on ? [...mine.saved, n] : mine.saved.filter((item) => item !== n);
        haptic("tap");
        if (on) toast(t("lid_save_on"));
        redraw();
        api("lid_save", { n, on }).then(take).catch(() => {
          mine.saved = on ? mine.saved.filter((item) => item !== n) : [...mine.saved, n];
          toast(t("err_net"));
          redraw();
        });
      },
    };
  }

  /** The 🚩 in the header (app.js), shown once a practice question is answered; null hides it. An
   *  app.js from before it (an old copy on the phone) has no DEUS.core.flag: then there is no flag. */
  const headerFlag = (label, sent) => { if (C.flag) C.flag(label, sent); };

  /** The questions a student got wrong, for the end of a round. */
  function review(mistakes) {
    if (!mistakes.length) return "";
    const answerText = (q, i) => (i === null || i === undefined ? t("lid_no_answer") : q.option_images ? `${"ABCD"[i]} · ${q.options[i]}` : q.options[i]);
    return `<section class="review">
      <h3>${esc(t("review_title", { n: mistakes.length }))}</h3>
      ${mistakes.map(({ n, given }) => {
        const q = data.byN[n];
        return `<div class="review-item">
          <small>${esc(t("lid_q_no", { n }))}</small>
          <b>${esc(q.text)}</b>
          <span class="review-wrong">✗ ${esc(answerText(q, given))}</span>
          <span class="review-right">✓ ${esc(answerText(q, data.key[n]))}</span>
        </div>`;
      }).join("")}
    </section>`;
  }

  // ------------------------------------------------------------------ the course's home
  const VIEWS = {};
  /** «How this course works»: app.js's intro (TOUR_SLIDES.lid). An app.js without it: nothing. */
  const how = () => (t("lidx_how") !== "lidx_how" ? `<button class="fb-link lid-how" type="button" data-act="how">${esc(t("lidx_how"))}</button>` : "");
  const big = (act, cls, icon, name, sub) => `<button class="btn lid-big ${cls}" type="button" data-act="${act}">
      <span class="lid-big-icon">${icon}</span><span class="lid-big-text"><b>${esc(name)}</b><small>${esc(sub)}</small></span></button>`;

  VIEWS.lid = (params, entry) => {
    title("Leben in Deutschland");
    if (!isOpen()) { aboutScreen("locked"); return; }
    loading(entry, loadAll, () => {
      if (!mine.land) return aboutScreen("first");
      const wrong = wrongNow().length, saved = savedNow().length;
      const running = examRunning();
      view.innerHTML = `
        <section class="lid-head">
          <span class="lid-flag">🇩🇪</span>
          <div class="lid-head-text">
            <b>Leben in Deutschland</b>
            <small>${esc(landName(mine.land))} · <button class="lid-link" type="button" data-act="land">${esc(t("lid_land_change"))}</button></small>
          </div>
        </section>
        <section class="lid-progress">
          <div><b>${esc(t("lid_learned", { n: mine.learned, total: mine.total }))}</b><em>${Math.round((100 * mine.learned) / mine.total)}%</em></div>
          ${bar(mine.learned, mine.total, true)}
        </section>
        <div class="stack">
          ${running ? big("exam", "", "⏱", t("lid_exam"), running.ends > Date.now() ? t("lid_exam_go_on", { time: clock(running.ends - Date.now()) }) : t("lid_time_up")) : ""}
          ${big("practice", running ? "ghost" : "", "▶", t("lid_practice"), t("lid_practice_sub", { n: ROUND }))}
          ${running ? "" : big("exam", "ghost", "⏱", t("lid_exam"), t("lid_exam_sub"))}
        </div>
        <div class="list">
          ${row("all", {}, t("lid_all"), t("lid_all_sub", { n: mine.total }), `<span class="count">${mine.learned}/${mine.total}</span>`, { text: "📚" })}
          ${row("saved", {}, t("lid_saved"), t("lid_saved_sub"), saved ? `<span class="pill">${saved}</span>` : "", { text: "⭐" })}
          ${row("wrong", {}, t("lid_wrong"), t("lid_wrong_sub"), wrong ? `<span class="pill red">${wrong}</span>` : "", { text: "✗", cls: wrong ? "red" : "" })}
          ${row("landBlock", {}, landName(mine.land), t("lid_land_sub"), `<span class="count">${landQuestions(mine.land).filter(isLearned).length}/10</span>`, { text: "🏛" })}
          ${row("stats", {}, t("lid_stats"), t("lid_stats_sub"), "", { text: "📊" })}
          ${row("about", {}, t("lid_about"), t("lid_about_sub"), "", { text: "ℹ" })}
        </div>
        ${how()}`;
      C.on({
        land: () => go("lidLand"),
        practice: () => go("lidPlay", { kind: "mix" }),
        exam: () => go("lidExam"),
        all: () => go("lidAll"),
        saved: () => go("lidPlay", { kind: "saved" }),
        wrong: () => go("lidPlay", { kind: "wrong" }),
        landBlock: () => go("lidPlay", { kind: "land" }),
        stats: () => go("lidStats"),
        about: () => go("lidAbout"),
        how: () => go("tourOne", { id: "lid", over: true }),   // app.js's intro, over the course
      });
    });
  };

  /** Why the test, and why with this course. The first time ("first") it is the way in, to the
   *  Bundesland; for someone it isn't open for ("locked"), the way to get it: a message to the school. */
  function aboutScreen(mode) {
    view.innerHTML = `
      <section class="lid-hero">
        <span class="lid-flag big">🇩🇪</span>
        <h2>DEUS Leben in Deutschland</h2>
      </section>
      <section class="lid-about">
        <h3 class="section">${esc(t("lid_why_h"))}</h3>
        <p>${esc(t("lid_why"))}</p>
        <p class="lead">${esc(t("lid_rules"))}</p>
      </section>
      <section class="lid-about">
        <h3 class="section">${esc(t("lid_strong_h"))}</h3>
        <ul class="lid-points">
          ${["📋", "🌐", "⏱", "📊", "⭐"].map((icon, i) => `<li><span>${icon}</span>${esc(t(`lid_s${i + 1}`))}</li>`).join("")}
        </ul>
      </section>
      <small class="lid-credit">${esc(t("lid_source"))}</small>
      ${mode === "locked" ? how() : ""}
      ${mode === "first" ? `<button class="btn" data-act="land">${esc(t("lid_start"))}</button>` : ""}
      ${mode === "locked" ? `<div class="lock">
        <div class="lock-icon">🔒</div>
        <p><b>${esc(t("lid_locked"))}</b></p>
        <button class="btn" data-act="get">${esc(t("lid_get"))}</button>
      </div>` : ""}`;
    C.on({ land: () => go("lidLand"), get: () => C.writeTeacher(t("lid_msg")), how: () => go("tourOne", { id: "lid", over: true }) });
  }

  VIEWS.lidAbout = (params, entry) => {
    title(t("lid_about"));
    if (!isOpen()) { aboutScreen("locked"); return; }
    loading(entry, loadAll, () => aboutScreen(mine.land ? "" : "first"));
  };

  VIEWS.lidLand = (params, entry) => {
    title(t("lid_land"));
    loading(entry, loadAll, () => {
      view.innerHTML = `
        <p class="lead">${esc(t("lid_land_lead"))}</p>
        <div class="list">
          ${LANDS.map(([code, name]) => row("pickLand", { land: code }, name, "", mine.land === code ? `<span class="pill ok">✓</span>` : "", { text: code.toUpperCase(), cls: mine.land === code ? "ok" : "" })).join("")}
        </div>`;
      C.on({
        pickLand: async (dataset, node) => {
          node.disabled = true;
          try {
            take(await api("lid_land", { land: dataset.land }));
            haptic("success");
            back();
          } catch (error) {
            node.disabled = false;
            toast(t("err_net"));
          }
        },
      });
    });
  };

  VIEWS.lidAll = (params, entry) => {
    title(t("lid_all"));
    loading(entry, loadAll, () => {
      const blocks = range(0, GENERAL / BLOCK).map((i) => range(1 + i * BLOCK, BLOCK));
      const line = (list, act, data_, name) => {
        const done = list.filter(isLearned).length;
        return row(act, data_, name, t("lid_learned", { n: done, total: list.length }), bar(done, list.length), done === list.length ? { text: "✓", cls: "ok" } : { text: String(list[0]) });
      };
      view.innerHTML = `
        <div class="list lid-blocks">
          ${blocks.map((list, i) => line(list, "block", { b: i }, t("lid_block", { from: list[0], to: list[list.length - 1] }))).join("")}
          ${line(landQuestions(mine.land), "landBlock", {}, landName(mine.land))}
        </div>`;
      C.on({
        block: (dataset) => go("lidPlay", { kind: "block", b: Number(dataset.b) }),
        landBlock: () => go("lidPlay", { kind: "land" }),
      });
    });
  };

  // ------------------------------------------------------------------ practice
  /** The questions of a round. "mix": new ones in catalogue order, then a few of the recent mistakes,
   *  and once all are answered, those answered longest ago. */
  function roundList({ kind, b }) {
    if (kind === "block") return range(1 + b * BLOCK, BLOCK);
    if (kind === "land") return landQuestions(mine.land);
    if (kind === "saved") return savedNow().slice(0, BLOCK);
    if (kind === "wrong") return wrongNow().slice(0, BLOCK);
    const wrong = wrongNow().slice(0, 3);
    const fresh = own().filter((n) => !lastOf(n)).slice(0, ROUND - wrong.length);
    const list = [...fresh, ...shuffle(wrong)];
    if (list.length < ROUND) {
      const oldest = own().filter((n) => !list.includes(n)).sort((x, y) => (lastOf(x) || [0, 0, 0, 0])[3] - (lastOf(y) || [0, 0, 0, 0])[3]);
      list.push(...oldest.slice(0, ROUND - list.length));
    }
    return list;
  }

  const roundTitle = ({ kind, b }) => (kind === "block" ? t("lid_block", { from: 1 + b * BLOCK, to: (b + 1) * BLOCK })
    : kind === "land" ? landName(mine.land) : kind === "saved" ? t("lid_saved") : kind === "wrong" ? t("lid_wrong") : t("lid_practice"));

  VIEWS.lidPlay = (params, entry) => {
    title(t("lid_practice"));
    loading(entry, loadAll, () => {
      title(roundTitle(params));
      const list = roundList(params);
      if (!list.length) {
        view.className = "center";
        view.innerHTML = `<div class="done"><div class="done-emoji">${params.kind === "saved" ? "☆" : "🎉"}</div>
          <p>${esc(t(params.kind === "saved" ? "lid_empty_saved" : "lid_empty_wrong"))}</p>
          <div class="stack"><button class="btn" data-act="back">${esc(t("lid_to_course"))}</button></div></div>`;
        C.on({ back });
        return;
      }
      // index: the question the round has reached; at: the one on screen. With ↩ (like a Wortkiste
      // card) the student looks back at the questions already answered - their answer and the right
      // one; an answer stays as it was given.
      let index = 0, at = 0;
      const picks = [], results = [], mistakes = [], flagged = new Set();

      const draw = () => {
        const q = data.byN[list[at]];
        const picked = picks[at] === undefined ? null : picks[at];
        const answered = picked !== null;
        const done = index + (picks[index] === undefined ? 0 : 1);
        headerFlag(answered ? t("lid_flag") : null, flagged.has(q.n));
        view.className = "session lid";
        view.innerHTML = `
          <div class="session-top"><button class="undo" type="button" data-act="prev" ${at ? "" : "disabled"}>↩ ${esc(t("card_back"))}</button>${bar(done, list.length)}<em>${at + 1}/${list.length}</em></div>
          ${questionHtml(q, { picked, reveal: answered })}
          ${answered ? `<div class="session-bottom"><button class="btn" data-act="next">${esc(t(at + 1 < list.length ? "next" : "lid_finish"))}</button></div>` : ""}`;
        if (answered && at === index) {   // a low phone: the right answer doesn't stay under «Next»
          const under = view.querySelector(".lid-opt.is-right").getBoundingClientRect().bottom + 10 - view.querySelector(".session-bottom").getBoundingClientRect().top;
          if (under > 0) window.scrollBy(0, under);
        }
      };
      const look = (to) => { at = to; draw(); window.scrollTo(0, 0); };

      // Back in the middle of a round: what was answered is kept (no points - the round isn't done).
      C.onLeave(() => {
        if (!results.length) return;
        applyLocal(results);
        saveResult("lid_result", { answers: results.slice(), partial: true }).then((result) => { if (result) take(result); });
      });

      const finish = async () => {
        C.onLeave(null);
        headerFlag(null);
        applyLocal(results);
        const right = results.filter(([, ok]) => ok).length;
        const nextBlock = params.kind === "block" && (params.b + 1) * BLOCK < GENERAL ? { kind: "block", b: params.b + 1 } : null;
        const again = params.kind === "mix" ? { kind: "mix" } : nextBlock;
        haptic(right === results.length ? "success" : "warning");
        doneScreen({
          emoji: right === results.length ? "🏆" : right * 2 >= results.length ? "💪" : "🌱",
          headline: `${right}/${results.length}`,
          lines: [right === results.length ? t("lid_all_right") : t("lid_some_wrong")],
          review: review(mistakes),
          buttons: [
            ...(again ? [{ act: "again", label: params.kind === "mix" ? t("lid_more", { n: ROUND }) : t("lid_next_block") }] : []),
            ...(mistakes.length && params.kind !== "wrong" ? [{ act: "mistakes", label: t("lid_practise_mistakes") }] : []),
            { act: "course", label: t("lid_to_course") },
          ],
        });
        C.on({ again: () => swap("lidPlay", again), mistakes: () => swap("lidPlay", { kind: "wrong" }), course: back });
        const result = await saveResult("lid_result", { answers: results });
        if (!result) return;
        take(result);
        state.me.progress = result.progress;
        drawStreak();
        showReward(result.reward, null, null);
      };

      C.on({
        ...questionHandlers(() => list[at], draw),
        pick: (dataset) => {
          if (at !== index || picks[index] !== undefined) return;   // a question looked back at stays as answered
          const picked = Number(dataset.i);
          picks[index] = picked;
          const n = list[index], ok = picked === data.key[n];
          results.push([n, ok]);
          if (!ok) mistakes.push({ n, given: picked });
          haptic(ok ? "success" : "error");
          draw();
        },
        next: () => {
          if (at < index) { look(at + 1); return; }   // forward again through the questions looked back at
          index += 1;
          at = index;
          if (index < list.length) draw(); else finish();
        },
        prev: () => { if (at) { haptic("tap"); look(at - 1); } },
        // the 🚩 in the header: something is wrong with this question - to the teacher, with the
        // answer given and the translation open or not (the bot checks it first: flag_check.py)
        flag: async (dataset, node) => {
          const n = list[at], given = picks[at] === undefined ? null : picks[at];
          node.disabled = true;
          try {
            const result = await api("lid_flag", { n, given, tr: trShown() ? trLanguage() : null });
            if (result.sent) flagged.add(n);
            toast(t(result.sent ? "lid_flag_sent" : "wk_flag_limit"));
          } catch (error) {
            node.disabled = false;
            toast(t("err_net"));
          }
        },
      });
      C.onKeys((event) => {
        if (event.key === "ArrowLeft") { if (at) { event.preventDefault(); look(at - 1); } }
        else if (event.key === "ArrowRight") {
          const node = view.querySelector('[data-act="next"]');
          if (node) { event.preventDefault(); node.click(); }
        } else choiceKeys(event);
      });
      draw();
    });
  };

  // ------------------------------------------------------------------ the exam simulation
  // 30 general questions and 3 of the Bundesland, 60 minutes, no hints - like the real test. It is
  // kept on this phone while it runs, so Back or closing the app doesn't lose it.
  const clock = (ms) => {
    const s = Math.max(0, Math.ceil(ms / 1000));
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
  };

  function examRunning() {
    try {
      const exam = JSON.parse(localStorage.getItem(EXAM_KEY) || "null");
      return exam && Array.isArray(exam.list) && exam.list.length && exam.picks && exam.ends ? exam : null;
    } catch (e) { return null; }
  }
  const examKeep = (exam) => keep(EXAM_KEY, JSON.stringify(exam));
  const examDrop = () => { try { localStorage.removeItem(EXAM_KEY); } catch (e) { /* private mode */ } };

  function newExam() {
    const rules = mine.exam || { size: 33, minutes: 60 };
    const fromLand = rules.size - 30;
    const list = [...shuffle(range(1, GENERAL)).slice(0, rules.size - fromLand), ...shuffle(landQuestions(mine.land)).slice(0, fromLand)];
    return { list, picks: {}, at: 0, ends: Date.now() + rules.minutes * 60 * 1000 };
  }

  let ticker = 0;
  const LOW = 5 * 60 * 1000;   // the last 5 minutes: the clock turns red, with one warning

  VIEWS.lidExam = (params, entry) => {
    title(t("lid_exam"));
    loading(entry, loadAll, () => {
      const running = examRunning();
      if (running) return runExam(running);
      // Before it starts: the rules of the real test. The time starts with the button, not before.
      view.innerHTML = `
        <section class="lid-hero">
          <span class="lid-flag big">⏱</span>
          <h2>${esc(t("lid_exam"))}</h2>
        </section>
        <ul class="lid-points">
          <li><span>📋</span>${esc(t("lid_er_questions", { land: landName(mine.land) }))}</li>
          <li><span>⏱</span>${esc(t("lid_er_time"))}</li>
          <li><span>🎯</span>${esc(t("lid_er_pass"))}</li>
          <li><span>🇩🇪</span>${esc(t("lid_er_german"))}</li>
          <li><span>↔️</span>${esc(t("lid_er_skip"))}</li>
        </ul>
        <button class="btn" data-act="begin">▶ ${esc(t("lid_exam_begin"))}</button>`;
      C.on({
        begin: () => {
          const exam = newExam();
          examKeep(exam);
          haptic("tap");
          runExam(exam);
        },
      });
    });
  };

  /** The exam itself: one question at a time, the clock on top, all 33 at a glance on a tap. */
  function runExam(exam) {
    let index = Math.min(exam.at || 0, exam.list.length - 1), overview = false, warned = false;

    const draw = () => {
      const q = data.byN[exam.list[index]];
      const answered = Object.keys(exam.picks).length;
      const picked = exam.picks[q.n] !== undefined ? exam.picks[q.n] : null;
      const lastOne = index === exam.list.length - 1;
      const left = exam.ends - Date.now();
      view.className = "session lid";
      view.innerHTML = `
        <div class="session-top">${bar(answered, exam.list.length, true)}<em class="lid-timer ${left < LOW ? "low" : ""}" id="lidTimer">⏱ ${clock(left)}</em></div>
        ${overview ? `<div class="lid-grid">${exam.list.map((n, i) => `<button class="lid-cell ${exam.picks[n] !== undefined ? "on" : ""} ${i === index ? "here" : ""}" type="button" data-act="jump" data-i="${i}">${i + 1}</button>`).join("")}</div>` : ""}
        ${questionHtml(q, { picked, reveal: false, plain: true, extra: `<button class="chip small ${overview ? "on" : ""}" type="button" data-act="overview">${index + 1}/${exam.list.length}</button>` })}
        <div class="session-bottom lid-nav">
          <button class="btn ghost" data-act="prev" ${index ? "" : "disabled"}>←</button>
          ${lastOne ? `<button class="btn" data-act="submit">${esc(t("lid_submit"))}</button>` : `<button class="btn" data-act="next">→</button>`}
        </div>`;
    };

    const tick = () => {
      const node = document.getElementById("lidTimer");
      if (!node) { clearInterval(ticker); return; }
      const left = exam.ends - Date.now();
      node.textContent = `⏱ ${clock(left)}`;
      node.classList.toggle("low", left < LOW);
      if (left <= 0) { finish(true); return; }
      if (left < LOW && !exam.lowWarned) {   // once per exam, also when it was reopened late
        exam.lowWarned = true;
        examKeep(exam);
        haptic("warning");
        toast(t("lid_5min"));
      }
    };

    const finish = async (timeUp) => {
      clearInterval(ticker);
      C.onLeave(null);
      examDrop();
      const results = exam.list.filter((n) => exam.picks[n] !== undefined).map((n) => [n, exam.picks[n] === data.key[n]]);
      const right = results.filter(([, ok]) => ok).length;
      const rules = mine.exam || { pass: 17, pass_lid: 15 };
      const passed = right >= rules.pass;
      const mistakes = exam.list.filter((n) => exam.picks[n] !== data.key[n]).map((n) => ({ n, given: exam.picks[n] }));
      if (results.length) applyLocal(results);
      haptic(passed ? "success" : "error");
      doneScreen({
        emoji: passed ? "🏆" : "💪",
        headline: `${right}/${exam.list.length}`,
        lines: [
          ...(timeUp ? [t("lid_time_up")] : []),
          passed ? t("lid_passed", { n: rules.pass }) : t("lid_not_passed", { n: rules.pass }),
          ...(right >= rules.pass_lid ? [t("lid_lid_passed", { n: rules.pass_lid })] : []),
        ],
        review: review(mistakes),
        buttons: [
          ...(mistakes.length ? [{ act: "mistakes", label: t("lid_practise_mistakes") }] : []),
          { act: "course", label: t("lid_to_course") },
        ],
      });
      C.on({ mistakes: () => swap("lidPlay", { kind: "wrong" }), course: back });
      if (!results.length) return;
      const result = await saveResult("lid_result", { answers: results, exam: { right, total: exam.list.length } });
      if (!result) return;
      take(result);
      state.me.progress = result.progress;
      drawStreak();
      showReward(result.reward, null, null);
    };

    if (exam.ends <= Date.now()) return finish(true);   // the time ran out while the app was closed

    C.onLeave(() => clearInterval(ticker));   // the exam stays on the phone; Back only pauses the screen
    const move = (to) => { index = to; exam.at = index; examKeep(exam); overview = false; draw(); };
    C.on({
      ...questionHandlers(() => exam.list[index], draw),
      pick: (dataset) => {
        exam.picks[exam.list[index]] = Number(dataset.i);
        examKeep(exam);
        haptic("tap");
        draw();
      },
      next: () => move(Math.min(index + 1, exam.list.length - 1)),
      prev: () => move(Math.max(index - 1, 0)),
      jump: (dataset) => move(Number(dataset.i)),
      overview: () => { overview = !overview; draw(); },
      submit: () => {
        const open = exam.list.filter((n) => exam.picks[n] === undefined).length;
        if (open && !warned) { warned = true; toast(t("lid_submit_open", { n: open })); return; }
        finish(false);
      },
    });
    C.onKeys((event) => {
      if (event.key === "ArrowRight") { event.preventDefault(); if (index < exam.list.length - 1) move(index + 1); }
      else if (event.key === "ArrowLeft") { event.preventDefault(); if (index) move(index - 1); }
      else choiceKeys(event);
    });
    draw();
    clearInterval(ticker);
    ticker = setInterval(tick, 1000);
  }

  // ------------------------------------------------------------------ statistics
  VIEWS.lidStats = (params, entry) => {
    title(t("lid_stats"));
    loading(entry, loadAll, () => {
      const mineList = own();
      const answered = mineList.filter((n) => lastOf(n)).length;
      let right = 0, all = 0;
      for (const n of mineList) {
        const item = lastOf(n);
        if (item) { right += item[0]; all += item[0] + item[1]; }
      }
      const rules = mine.exam || { pass: 17, size: 33 };
      const exams = mine.exams.slice().reverse();
      const ready = exams.length >= 3 && exams.slice(0, 3).every((exam) => exam.right >= rules.pass);
      const date = (at) => (C.dayMonth ? C.dayMonth(at, true) : new Date(at * 1000).toLocaleDateString(state.lang, { day: "numeric", month: "short" }));
      const line = (name, done, total) => `<div class="lid-stat"><div><b>${esc(name)}</b><em>${done}/${total}</em></div>${bar(done, total, true)}</div>`;
      view.innerHTML = `
        <section class="lid-stats">
          ${line(t("lid_st_learned"), mine.learned, mine.total)}
          ${line(t("lid_st_answered"), answered, mine.total)}
          ${all ? line(t("lid_st_right"), right, all) : ""}
        </section>
        <h3 class="section">${esc(t("lid_st_exams"))}</h3>
        ${exams.length ? `<div class="list">
          ${exams.map((exam) => `<div class="row static"><span class="mark ${exam.right >= rules.pass ? "ok" : "red"}">${exam.right >= rules.pass ? "✓" : "✗"}</span>
            <span class="row-text"><b>${exam.right}/${exam.total}</b><small>${esc(date(exam.at))}</small></span></div>`).join("")}
        </div>` : `<p class="lead">${esc(t("lid_st_no_exams"))}</p>`}
        <p class="lid-goal ${ready ? "ready" : ""}">${esc(ready ? `🏆 ${t("lid_ready")}` : `🎯 ${t("lid_ready_aim")}`)}</p>
        <button class="btn" data-act="exam">⏱ ${esc(t("lid_exam"))}</button>`;
      C.on({ exam: () => go("lidExam") });
    });
  };

  // ------------------------------------------------------------------ into the app
  D.course({
    id: "lid",
    views: VIEWS,
    kept: ["lid", "lidAll", "lidStats", "lidAbout"],
    placeOk: (entry) => isOpen() && (entry.view === "lid" || entry.view === "lidAbout" || Boolean(state.me.lid.land)),
    tile: () => "",   // it lives in the Digital Courses folder (app.js VIEWS.courses), not on the home screen
  });
})();
