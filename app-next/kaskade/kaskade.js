/* DEUS Kaskade - the 10 verb levels, a Fehlerjagd after every third and the Supertest at the end, on a
   weekly plan the teacher starts for a student (src/kaskade.py in the bot repo). Loaded only for those
   the teacher gave it to (the start answer's "kaskade"); plugs into app.js with DEUS.course and uses
   only DEUS.core.

   Home: a card with a short message for where the student is (the chat's reminders, made for the app),
   what is still to do and until when (red when a week is late); the same message tops the path. The
   Kaskade: the 4 weeks with their steps (✓ passed, ▶ open, 🔒 locked) and three tips. A step: a level's
   verbs, its cards (the verbs section's own deck) and the test; the Fehlerjagd and the Supertest with
   what they are. A round: the chat's verb test - each verb's Präteritum, Perfekt and translation within
   the time, checked by the bot after each verb (verb_check). The whole round goes to the bot as one
   result through the outbox (it stays on the phone until stored); the bot grades it again and decides
   whether the step is passed. */
(() => {
  "use strict";

  const D = window.DEUS, C = D.core;
  const { state, view, esc, t, haptic, toast, api, loading, go, backTo, swap, title, row, bar, doneScreen, showReward, drawStreak, saveResult, current, loadContent, mistakeReview } = C;
  const $ = (id) => document.getElementById(id);
  const kk = () => state.me.kaskade;
  const STEP_COUNT = 14;
  const LATE_SLACK = 5;   // the bot's kaskade.LATE_SLACK_SECONDS

  // ------------------------------------------------------------------ days: "YYYY-MM-DD" (Uzbekistan's, from the bot)
  const UZ_MONTHS = ["yanvar", "fevral", "mart", "aprel", "may", "iyun", "iyul", "avgust", "sentabr", "oktabr", "noyabr", "dekabr"];
  const UZ_DAYS = ["dushanba", "seshanba", "chorshanba", "payshanba", "juma", "shanba", "yakshanba"];
  const day0 = (s) => new Date(`${s}T00:00:00Z`);
  const daysFrom = (a, b) => Math.round((day0(b) - day0(a)) / 86400000);
  function deviceToday() { const d = new Date(); return new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())).toISOString().slice(0, 10); }
  /** The day as the texts need it after "until": "Sunday, 20 December", "20 декабря (воскресенье)", "yakshanba, 20-dekabr". */
  function dayText(s) {
    const d = day0(s);
    if (state.lang === "uz") return `${UZ_DAYS[(d.getUTCDay() + 6) % 7]}, ${d.getUTCDate()}-${UZ_MONTHS[d.getUTCMonth()]}`;
    try {
      if (state.lang === "ru") return `${d.toLocaleDateString("ru", { timeZone: "UTC", day: "numeric", month: "long" })} (${d.toLocaleDateString("ru", { timeZone: "UTC", weekday: "long" })})`;
      return d.toLocaleDateString(state.lang, { timeZone: "UTC", weekday: "long", day: "numeric", month: "long" });
    } catch (error) { return s; }
  }

  // ------------------------------------------------------------------ steps: L1 … L10, F1 … F3, S
  const stepName = (step) => (step === "S" ? "Supertest" : step[0] === "F" ? "Fehlerjagd" : `${t("level")} ${step.slice(1)}`);
  const stepIcon = (step) => (step === "S" ? "★" : step[0] === "F" ? "🎯" : step.slice(1));
  const rule = (step) => kk().rules[step[0]];   // [verbs, % to pass]
  const FJ_MAX = 20;   // a Fehlerjagd is every open mistake, at least rules.F[0] verbs, at most this (verb_mistakes.py)
  const passedCount = (info) => Object.values(info.steps).filter((item) => item.state === "passed").length;
  const levelOf = (step) => (step[0] === "L" ? Number(step.slice(1)) : null);

  function stepSub(step) {
    const item = kk().steps[step];
    if (item.state === "open" && item.tries) return t("kk_tries", { n: item.tries, pct: item.best || 0 });   // a passed one has its % on the right
    if (step[0] === "L") {
      const part = state.me.verbs.parts[levelOf(step) - 1];
      return part ? `${part.first} – ${part.last}` : "";
    }
    if (step[0] === "F") return t("kk_fj_sub", { pct: rule(step)[1] });
    return t("kk_super_sub", { n: rule(step)[0], pct: rule(step)[1] });
  }

  /** What a week still needs: "2 levels + Fehlerjagd". */
  function leftText(week) {
    const left = week.steps.filter((step) => kk().steps[step].state !== "passed");
    const levels = left.filter((step) => step[0] === "L");
    const parts = [];
    if (levels.length) parts.push(levels.length > 1 ? t("kk_lv_many", { n: levels.length }) : levels[0] === "L10" ? t("kk_lv_last") : t("kk_lv_one"));
    if (left.some((step) => step[0] === "F")) parts.push("Fehlerjagd");
    if (left.includes("S")) parts.push("Supertest");
    return parts.join(" + ");
  }

  // ------------------------------------------------------------------ the message: the chat's reminders, for the app
  const thisWeek = (info) => info.weeks.find((item) => !item.done);
  const daysLeft = (week) => daysFrom(deviceToday(), week.due) + 1;   // today included

  /** A short push for where the student is: late, the last day, the last 3 days, a week not begun, under way. */
  function message(info) {
    if (info.done) return t("kk_done_home");
    const week = thisWeek(info);
    if (!week.open) return t("kk_week_done_wait", { n: week.n - 1 });
    if (week.late) return t("kk_msg_late");
    const days = daysLeft(week);
    if (days <= 1) return t("kk_msg_last");
    if (days <= 3) return t("kk_msg_soon", { n: days });
    if (week.steps.some((step) => info.steps[step].state === "passed")) return t("kk_msg_going");
    return week.n === 1 ? t("kk_msg_start") : week.n === info.weeks.length ? t("kk_msg_final") : t("kk_msg_new", { n: week.n });
  }

  /** The facts under it: what the week still needs and until when, or when the next week opens. */
  function facts(info) {
    if (info.done) return t("kk_done_sub");
    const week = thisWeek(info);
    if (!week.open) return t("kk_opens", { n: week.n, day: dayText(week.opens) });
    const left = leftText(week);
    if (week.late) return t("kk_facts_late", { left, day: dayText(week.due) });
    return daysLeft(week) <= 1 ? t("kk_left", { left }) : t("kk_facts", { left, day: dayText(week.due) });
  }

  // ------------------------------------------------------------------ home
  function homeCard(me) {
    const info = me.kaskade;
    if (!info) return "";
    const done = passedCount(info);
    const week = info.done ? null : thisWeek(info);
    const kicker = week ? `DEUS Kaskade · ${t("kk_week_n", { n: week.n })}` : "DEUS Kaskade";
    const cls = info.done ? "finished" : week.open && week.late ? "late" : "";
    return `<button class="kk-home ${cls}" type="button" data-act="kaskade">
      <span class="kk-home-icon">${info.done ? "🏆" : "🪜"}</span>
      <span class="kk-home-text"><span class="kicker">${esc(kicker)}</span><b>${esc(message(info))}</b><small>${esc(facts(info))}</small>
        <span class="kk-home-bar">${bar(done, STEP_COUNT, true)}<em>${done}/${STEP_COUNT}</em></span></span>
    </button>`;
  }

  // ------------------------------------------------------------------ the path
  const VIEWS = {};

  VIEWS.kaskade = () => {
    const info = kk();
    title("DEUS Kaskade");
    if (!info) { backTo("home"); return; }
    const done = passedCount(info);
    view.className = "";
    view.innerHTML = `
      <section class="kk-top">
        <div class="kk-top-row"><b>${esc(info.done ? t("kk_done_home") : t("kk_day", { day: Math.min(info.day, info.days), days: info.days }))}</b><em>${esc(t("kk_steps_done", { done, total: STEP_COUNT }))}</em></div>
        ${bar(done, STEP_COUNT, true)}
        ${info.done ? "" : `<p class="kk-msg ${thisWeek(info).open && thisWeek(info).late ? "late" : ""}">${esc(message(info))}</p>`}
      </section>
      ${info.weeks.map(weekBlock).join("")}
      <section class="kk-tips">
        <h3>${esc(t("kk_tips_title"))}</h3>
        <ul>${["kk_tip_1", "kk_tip_2", "kk_tip_3"].map((key) => `<li>${esc(t(key))}</li>`).join("")}</ul>
      </section>
      <button class="fb-link kk-how" type="button" data-act="how">${esc(t("kkx_how"))}</button>`;
    C.on({
      how: () => go("tourOne", { id: "kaskade", over: true }),   // app.js's intro, over the path
      step: (data) => go("kkStep", { step: data.step }),
      locked: (data) => toast(data.opens ? t("kk_locked_week", { day: dayText(data.opens) }) : t("kk_locked")),
    });
  };

  function weekBlock(week) {
    const info = kk();
    const label = week.n === info.weeks.length ? t("kk_final_week") : t("kk_week", { n: week.n });
    const pill = week.done ? `<span class="pill ok">✓</span>`
      : week.late ? `<span class="pill red">${esc(t("kk_week_late"))}</span>`
        : week.open ? `<span class="pill">${esc(t("kk_until", { day: dayText(week.due) }))}</span>`
          : `<span class="pill">🔒 ${esc(dayText(week.opens))}</span>`;
    return `<h3 class="section kk-week"><span>${esc(label)}</span>${pill}</h3>
      <div class="list">${week.steps.map((step) => stepRow(step, week)).join("")}</div>`;
  }

  function stepRow(step, week) {
    const item = kk().steps[step];
    if (item.state === "locked") {
      return row("locked", week.open ? {} : { opens: week.opens }, stepName(step), stepSub(step), `<span class="pill">🔒</span>`, { text: stepIcon(step) });
    }
    const passed = item.state === "passed";
    return row("step", { step }, stepName(step), stepSub(step), passed ? `<span class="pill ok">${item.best} %</span>` : `<span class="pill gold">▶</span>`,
      passed ? { text: "✓", cls: "ok" } : { text: stepIcon(step), cls: "gold" });
  }

  // ------------------------------------------------------------------ a step: what it is, the cards, writing (no clock), the test
  VIEWS.kkStep = ({ step }, entry) => {
    const info = kk();
    if (!info || !info.steps[step]) { backTo("kaskade"); return; }
    title(stepName(step));
    const item = info.steps[step];
    const [least, pct] = rule(step);
    const part = levelOf(step);
    const count = step[0] === "F" ? Math.min(FJ_MAX, Math.max(least, state.me.verbs.mistakes.length)) : least;
    const lead = part ? "" : step[0] === "F" ? t("kk_fj_lead", { pct }) : t("kk_super_lead", { n: count });   // a level's rules are on its test
    loading(entry, loadContent, (content) => {
      const verbs = part ? content.verbs.filter((verb) => verb.part === part) : [];
      const mistakes = state.me.verbs.mistakes.length;
      const learned = state.me.verbs.learned.includes(part);   // the cards gone through once to the end: writing opens
      view.className = "";
      view.innerHTML = `
        ${lead ? `<p class="lead">${esc(lead)}</p>` : ""}
        ${item.state === "passed" ? `<p class="kk-passed">${esc(t("kk_step_passed", { pct: item.best }))}</p>` : ""}
        <div class="list">
          ${part ? row("cards", {}, t("kk_learn"), t("mode_cards_sub"), learned ? `<span class="pill ok">✓</span>` : "", { text: "🃏" }) : ""}
          ${part ? row(learned ? "typing" : "typing-locked", {}, t("mode_typing"), t("mode_typing_sub"), learned ? "" : `<span class="pill">🔒</span>`, { text: "✍️" }) : ""}
          ${step[0] === "F" && mistakes ? row("mistakes", {}, t("mistakes"), t("mistakes_sub"), `<span class="pill red">${mistakes}</span>`, { text: "🃏" }) : ""}
          ${item.state === "open" ? row("test", {}, part ? t("kk_test") : stepName(step),
            item.tries ? t("kk_tries", { n: item.tries, pct: item.best || 0 }) : t("kk_test_sub", { n: count, s: info.rules.seconds, pct }), "", { text: "⏱", cls: "gold" }) : ""}
        </div>
        ${part ? `<h3 class="section">${esc(t("verbs_count", { n: verbs.length }))}</h3>
          <div class="verbs">${verbs.map((verb) => `<div class="verb"><b>${esc(verb.inf)}</b><span>${esc(verb.praet)} · ${esc(verb.perf)}</span><small>${esc(state.lang === "ru" || state.lang === "uz" ? verb.ru : verb.en)}</small></div>`).join("")}</div>` : ""}`;
      C.on({
        cards: () => go("deck", { kind: "verbs", part }),
        typing: () => go("typing", { part }),
        "typing-locked": () => { haptic("tap"); toast(t("kk_typing_locked")); },
        mistakes: () => go("deck", { kind: "mistakes" }),
        test: () => go("kkTest", { step }),
      });
    });
  };

  // ------------------------------------------------------------------ a round
  VIEWS.kkTest = ({ step }, entry) => {
    title(stepName(step));
    const load = async () => {
      const [content, handed] = await Promise.all([loadContent(), api("kk_round", { step }).catch((error) => {
        if (error.status === 409) return { closed: error.data || {} };
        throw error;
      })]);
      return { content, handed };
    };
    loading(entry, load, ({ content, handed }) => {
      if (handed.closed) {   // done meanwhile, or not open yet: the path as it is now
        if (handed.closed.kaskade !== undefined) state.me.kaskade = handed.closed.kaskade;
        toast(t("kk_not_open"));
        backTo(state.me.kaskade ? "kaskade" : "home");
        return;
      }
      const verbs = handed.verbs.map((inf) => content.verbs.find((verb) => verb.inf === inf) || { inf });
      const limit = handed.seconds, hard = handed.seconds + handed.grace;
      const answers = [];   // what goes to the bot: {inf, p, f, t, s}
      const checks = [];    // the bot's check of each verb ({correct, typo, late}) or null without a connection
      let index = 0, timer = 0;

      const ready = () => {
        view.className = "center";
        view.innerHTML = `<div class="done kk-ready">
          <div class="done-emoji">${step === "S" ? "🏁" : step[0] === "F" ? "🎯" : "⏱"}</div>
          <h2>${esc(t("kk_ready"))}</h2>
          <p>${esc(t("kk_test_sub", { n: verbs.length, s: limit, pct: handed.pass }))}</p>
          <p class="note">${esc(t("kk_ready_how"))}</p>
          <div class="stack"><button class="btn" data-act="go">${esc(t("kk_go"))}</button></div>
        </div>`;
        C.on({ go: ask });
      };

      const ask = () => {
        const verb = verbs[index];
        const started = Date.now();
        let sent = false;
        view.className = "session";
        view.innerHTML = `
          <div class="session-top">${bar(index, verbs.length)}<em>${index + 1}/${verbs.length}</em></div>
          <div class="kk-clock"><span class="meter"><i id="kk-time" style="width:100%"></i></span><b id="kk-sec">${limit}</b></div>
          <form class="typing" data-form autocomplete="off">
            <div class="typing-word">${esc(verb.inf)}</div>
            <label><span>Präteritum</span><input name="p" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="next"></label>
            <label><span>Perfekt</span><input name="f" placeholder="hat / ist …" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="next"></label>
            <label><span>${esc(t("translation"))}</span><input name="t" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="done"></label>
            <button class="btn" type="submit">${esc(t("check"))}</button>
          </form>`;
        const form = view.querySelector("form");
        const inputs = [...form.querySelectorAll("input")];
        inputs[0].focus({ preventScroll: true });
        inputs.forEach((input, i) => input.addEventListener("keydown", (event) => {
          if (event.key === "Enter" && i < inputs.length - 1) { event.preventDefault(); inputs[i + 1].focus(); }
        }));
        const submit = async (timeUp) => {
          if (sent) return;
          sent = true;
          clearInterval(timer);
          const seconds = Math.round((Date.now() - started) / 1000);
          const given = Object.fromEntries(inputs.map((input) => [input.name, input.value.trim()]));
          inputs.forEach((input) => { input.readOnly = true; });
          form.querySelector("button").disabled = true;
          answers.push({ inf: verb.inf, ...given, s: seconds });
          const late = seconds > hard + LATE_SLACK;   // the bot gives such an answer nothing
          let result = null;
          try { result = await api("verb_check", { inf: verb.inf, praeteritum: given.p, perfekt: given.f, translation: given.t }); } catch (error) { result = null; }
          if (current() !== entry) return;
          checks.push(result ? { ...result, late } : null);
          feedback(verb, given, result, late, timeUp || late);
        };
        form.addEventListener("submit", (event) => { event.preventDefault(); submit(false); });
        // The time runs on the clock, not on the ticks: a phone that puts the app to sleep doesn't stop it.
        timer = setInterval(() => {
          if (current() !== entry) { clearInterval(timer); return; }
          const gone = (Date.now() - started) / 1000;
          const left = Math.max(0, limit - gone);
          const meter = $("kk-time"), sec = $("kk-sec");
          if (meter) {
            meter.style.width = `${(100 * left) / limit}%`;
            meter.parentNode.classList.toggle("low", left <= 5);
          }
          if (sec) sec.textContent = String(Math.ceil(left));
          if (gone >= hard) submit(true);
        }, 200);
      };

      const feedback = (verb, given, result, late, timeUp) => {
        const ok = result ? result.correct : null;
        const points = ok && !late ? Object.values(ok).filter(Boolean).length : 0;
        haptic(points === 3 ? "success" : "error");
        const solution = result ? result.solution : { praet: verb.praet, perf: verb.perf, ru: verb.ru, en: verb.en };
        const line = (label, field, typed, right) => {
          const good = ok ? ok[field] && !late : null;
          return `<div class="check ${good === null ? "" : good ? "ok" : "no"}"><span>${esc(label)}</span><b>${esc(right || "")}</b>${good === false ? `<s>${esc(typed || "—")}</s>` : ""}</div>`;
        };
        view.className = "session";
        view.innerHTML = `
          <div class="session-top">${bar(index + 1, verbs.length)}<em>${index + 1}/${verbs.length}</em></div>
          <div class="typing">
            <div class="typing-word">${esc(verb.inf)}</div>
            ${timeUp ? `<p class="note kk-late">${esc(t("kk_time_up"))}</p>` : ""}
            ${result ? "" : `<p class="note">${esc(t("kk_check_later"))}</p>`}
            ${line("Präteritum", "praeteritum", given.p, solution.praet)}
            ${line("Perfekt", "perfekt", given.f, solution.perf)}
            ${line(t("translation"), "translation", given.t, [solution.ru, solution.en].filter(Boolean).join(" · "))}
            ${result && result.typo && !late ? `<p class="note">✏️ ${esc(t("typo", { typed: result.typo[0], correct: result.typo[1] }))}</p>` : ""}
            <button class="btn" data-act="next">${esc(t(index + 1 < verbs.length ? "next" : "finish"))}</button>
          </div>`;
        C.on({ next: () => { index += 1; if (index < verbs.length) ask(); else finish(); } });
        view.querySelector("[data-act=next]").focus({ preventScroll: true });
      };

      const finish = async () => {
        clearInterval(timer);
        const points = checks.map((check) => (check && !check.late ? Object.values(check.correct).filter(Boolean).length : 0));
        const estimate = Math.round((100 * points.reduce((sum, n) => sum + n, 0)) / (3 * verbs.length));
        view.className = "center";
        view.innerHTML = `<div class="loading"><i></i><i></i><i></i></div>`;
        const result = await saveResult("kk_result", { round: handed.round, step, answers });
        if (current() !== entry) return;
        if (result) {
          if (result.kaskade !== undefined) state.me.kaskade = result.kaskade;
          if (result.progress) state.me.progress = result.progress;
          drawStreak();
        }
        const outcome = result ? result.result : { pct: estimate, passed: estimate >= handed.pass, full: points.filter((n) => n === 3).length };
        const wrong = result ? new Set(result.wrong.map((item) => item.inf)) : null;
        const mistakes = answers.map((answer, i) => ({ answer, verb: verbs[i], check: checks[i], points: points[i] }))
          .filter((item) => (wrong ? wrong.has(item.verb.inf) : item.points < 3))
          .map(({ answer, verb, check }) => ({
            sub: check && check.late ? t("kk_time_up") : "",
            prompt: verb.inf,
            given: [answer.p, answer.f, answer.t].map((part) => part || "—").join(" · "),
            answer: [verb.praet, verb.perf, state.lang === "ru" || state.lang === "uz" ? verb.ru : verb.en].filter(Boolean).join(" · "),
          }));
        const info = kk();
        const lines = [t("kk_full", { full: outcome.full, total: verbs.length })];
        if (outcome.passed) {
          lines.push(step === "S" ? t("kk_passed_S") : step[0] === "F" ? t("kk_passed_F") : t("kk_passed_L", { n: step.slice(1) }));
          const week = info && info.weeks.find((item) => item.steps.includes(step));
          if (week && week.done && step !== "S") {
            lines.push(t("kk_week_complete", { n: week.n }));
            const following = info.weeks[week.n];
            if (following) lines.push(following.open ? t("kk_next_open_now", { n: following.n }) : t("kk_opens", { n: following.n, day: dayText(following.opens) }));
          }
        } else {
          lines.push(t(outcome.pct >= handed.pass - 10 ? "kk_almost" : "kk_not_yet", { pct: handed.pass }));
        }
        const next = info && !info.done ? info.next : null;
        haptic(outcome.passed ? "success" : "error");
        doneScreen({
          emoji: outcome.passed ? (step === "S" ? "🏆" : "🎉") : "💪",
          headline: `${outcome.pct} %`,
          lines,
          review: mistakeReview(mistakes),
          buttons: outcome.passed
            ? [...(next ? [{ act: "next", label: t("kk_next", { step: stepName(next) }) }] : []), { act: "path", label: t("kk_to_path") }]
            : [{ act: "again", label: t("again") }, ...(levelOf(step) ? [{ act: "cards", label: t("kk_learn") }] : []), { act: "path", label: t("kk_to_path") }],
        });
        if (result) showReward(result.reward, null, null);
        C.on({
          again: () => swap("kkTest", { step }),
          cards: () => swap("deck", { kind: "verbs", part: levelOf(step) }),
          next: () => { backTo("kaskade"); go("kkStep", { step: next }); },
          path: () => backTo(state.me.kaskade ? "kaskade" : "home"),
        });
      };

      ready();
    });
  };

  D.course({
    id: "kaskade",
    views: VIEWS,
    kept: ["kaskade", "kkStep"],
    placeOk: () => Boolean(kk()),
    tile: () => "",
    card: homeCard,
  });
})();
