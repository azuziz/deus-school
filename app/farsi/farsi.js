/* Farsi - the Persian course for the teacher and the learners in FarsiChatIds (only they get `me.farsi`).
   Kept apart from the German courses: app.js loads this file only for them, and it plugs in
   through window.DEUS.course(), using only the shared helpers app.js hands out in window.DEUS.core.
   Its material and progress come from the bot's farsi package (src/farsi/api.py). */
(() => {
  "use strict";

  const {
    state, view, esc, t, haptic, toast, api, loading, go, back, swap, title, row, bar,
    show, doneScreen, showReward, drawStreak, on, onKeys, choiceKeys, ROUND_GAP_BAD, saveResult,
  } = window.DEUS.core;
  // the 🚩 in the header (an app.js from before it, still on a phone, has none: then there is no flag)
  const headerFlag = (label, sent) => { if (window.DEUS.core.flag) window.DEUS.core.flag(label, sent); };
  // 🔊 the course's recordings (scripts/farsi_audio.py): farsi/audio/<id>.mp3, read once by a Persian
  // voice; 🐢 plays the same file slower
  const player = new Audio();
  const play = (au, slow) => {
    if (!au) return;
    player.pause();
    player.src = `farsi/audio/${au}.mp3`;
    player.defaultPlaybackRate = player.playbackRate = slow ? 0.7 : 1;
    player.preservesPitch = true;
    player.play().catch(() => {});   // no sound before a first tap on some phones: the 🔊 is there
  };
  const VIEWS = {};

  const FA_STEPS = {
    notes: ["📖", "Grammar", "Read the unit's rules"], letters: ["🔡", "Letters", "The new letters"],
    sounds: ["🔊", "Sounds", "Letter ↔ sound"], cards: ["🃏", "Words", "Vocabulary cards"],
    bridge: ["🇺🇿", "Uzbek bridge", "The Uzbek word → its Persian relative"],
    read: ["👁", "Reading", "How is it read?"], spell: ["🧩", "Spelling", "Put the letters in order"],
    meaning: ["💡", "Meaning", "Persian → English"], reverse: ["🇮🇷", "Recall", "English → Persian"],
    numbers: ["🔢", "Numbers", "Digits ↔ words"], stems: ["🌱", "Present stems", "Infinitive → stem"],
    conj: ["⚙️", "Verb forms", "Pick the right form"], spoken: ["🗣", "Spoken → written", "Colloquial forms"],
    compound: ["🔗", "Compound verbs", "Light verb and preposition"], build: ["🧱", "Sentences", "Put the words in order"],
    affix: ["🧬", "Word building", "Stem + suffix → new word"], fill: ["✏️", "Fill the verb", "The book's gap sentences"],
    rewrite: ["📝", "Rewrite", "Join, transform, report: write it"], text: ["📰", "Reading", "Questions on the text"],
    book: ["📚", "Book exercises", "Think, turn over, compare"], test: ["🏁", "Unit test", "A mix of everything"],
    listen: ["🎧", "Listening", "Hear it, then pick or build"],
    mistakes: ["🔁", "My mistakes", "The tasks you got wrong, until they are right"],
  };
  const faUnit = (n) => state.me.farsi.units.find((item) => item.n === n);
  const fa = (text, on) => (on ? `<span class="fa" dir="rtl">${esc(text)}</span>` : esc(text));

  // A unit's first task not done yet, in the book's order (the unit test is last), and the unit to go on
  // with: the first one whose test isn't passed.
  const firstOpen = (unit) => { const open = unit.steps.find((step) => step.best == null); return open ? open.id : null; };
  const doneCount = (unit) => unit.steps.filter((step) => step.best != null).length;
  const currentUnit = () => state.me.farsi.units.find((unit) => !unit.passed) || null;
  // Compliments on a unit's progress line, as on the Wortkiste lessons: the first task, half, all.
  const cheer = (done, total) => (done >= total ? "Every task done - well done!" : done * 2 >= total ? "Halfway there, keep going!"
    : done === 1 ? "Good start!" : `Tasks in the book's order. ${state.me.farsi.pass}% in the unit test ticks the unit off.`);
  const progressLine = (label, done, total, note) => `<section class="level-line">
      <div><b>${esc(label)}</b><em>${done}/${total}</em></div>${bar(done, total, true)}${note ? `<small>${esc(note)}</small>` : ""}
    </section>`;

  // A sideways swipe on a unit's screen brings the unit before (pulled to the right) or after (to the
  // left), as on the Wortkiste lessons: the box follows the finger a little, up and down stays a scroll,
  // the screen edges are left to the phone. app.js keeps its own swipe to its screens, so this one lives
  // on the unit's box and goes with it when the screen is redrawn.
  const swipeOn = (box, prev, next) => {
    let drag = null;
    box.addEventListener("touchstart", (event) => {
      const point = event.touches[0];
      drag = event.touches.length === 1 && point.clientX > 24 && point.clientX < window.innerWidth - 24 ? { x: point.clientX, y: point.clientY, side: false } : null;
    }, { passive: true });
    box.addEventListener("touchmove", (event) => {
      if (!drag) return;
      const dx = event.touches[0].clientX - drag.x, dy = event.touches[0].clientY - drag.y;
      if (!drag.side) {
        if (Math.abs(dy) > 12 && Math.abs(dy) >= Math.abs(dx)) { drag = null; return; }
        drag.side = Math.abs(dx) > 12;
      }
      if (drag.side) box.style.transform = `translateX(${dx * 0.35}px)`;
    }, { passive: true });
    const end = (event) => {
      const was = drag;
      drag = null;
      if (!was || !was.side) return;
      const dx = ((event.changedTouches && event.changedTouches[0]) || { clientX: was.x }).clientX - was.x;
      box.style.transition = "transform .18s ease";
      box.style.transform = "";
      if (event.type === "touchend" && Math.abs(dx) > 70) (dx < 0 ? next : prev)();
    };
    box.addEventListener("touchend", end, { passive: true });
    box.addEventListener("touchcancel", end, { passive: true });
  };

  VIEWS.fa = () => {
    title("Farsi");
    const units = state.me.farsi.units, now = currentUnit(), task = now && firstOpen(now);
    view.innerHTML = `
      ${now ? `<button class="btn" data-act="continue">▶ ${task ? `${esc(FA_STEPS[task][1])} · unit ${now.n}` : `Unit ${now.n} · ${esc(now.en)}`}</button>` : ""}
      ${progressLine("Units passed", units.filter((unit) => unit.passed).length, units.length, "")}
      ${state.me.farsi.mistakes ? `<div class="list">${row("mistakes", {}, FA_STEPS.mistakes[1], FA_STEPS.mistakes[2],
        `<span class="count">${state.me.farsi.mistakes}</span>`, { text: FA_STEPS.mistakes[0], cls: "gold" })}</div>` : ""}
      <div class="list">${units.map((unit) => row("unit", { n: unit.n }, `${unit.n} · ${unit.en}`, unit.title,
        `<span class="count">${doneCount(unit)}/${unit.steps.length}</span>`,
        unit.passed ? { text: "✓", cls: "ok" } : { text: String(unit.n), cls: unit === now ? "gold" : "" })).join("")}</div>`;
    on({
      unit: (data) => go("faUnit", { n: Number(data.n) }),
      mistakes: () => go("faStep", { n: 0, step: "mistakes" }),
      continue: () => { go("faUnit", { n: now.n }); if (task) go("faStep", { n: now.n, step: task }); },
    });
  };

  VIEWS.faUnit = ({ n }) => {
    const unit = faUnit(n), units = state.me.farsi.units;
    title(`${n} · ${unit.en}`);
    const before = faUnit(n - 1), after = faUnit(n + 1), task = firstOpen(unit), done = doneCount(unit);
    const toUnit = (target, dir) => {
      if (!target) return;
      haptic("tap");
      swap("faUnit", { n: target.n });
      view.classList.add(dir > 0 ? "slide-next" : "slide-prev");
    };
    const arrow = (to, act, dir) => (to ? `<button class="wk-arrow ${dir}" type="button" data-act="${act}">${dir === "prev" ? "‹ " : ""}${to.n} · ${esc(to.en)}${dir === "next" ? " ›" : ""}</button>` : "<span></span>");
    // on top: the units either side, then where to go on from here - the unit's tasks under it
    view.innerHTML = `<div class="fa-unit">
      <div class="wk-switch">${arrow(before, "prevUnit", "prev")}${arrow(after, "nextUnit", "next")}</div>
      ${task ? `<button class="btn" data-act="step" data-step="${task}">▶ Next: ${esc(FA_STEPS[task][1])}</button>`
        : after ? `<button class="btn" data-act="nextUnit">Next unit · ${after.n} ${esc(after.en)}</button>` : ""}
      ${progressLine("Tasks", done, unit.steps.length, cheer(done, unit.steps.length))}
      <div class="list">${unit.steps.map((step) => {
        const [icon, name, sub] = FA_STEPS[step.id];
        const right = step.best == null ? "" : `<span class="pill ${step.id === "test" && step.best < state.me.farsi.pass ? "red" : "ok"}">${["notes", "letters", "cards"].includes(step.id) ? "✓" : `${step.best}%`}</span>`;
        return row("step", { step: step.id }, name, sub, right, { text: icon, cls: step.id === task ? "gold" : step.best != null ? "ok" : "" });
      }).join("")}</div>
    </div>`;
    on({
      step: (data) => go("faStep", { n, step: data.step }),
      prevUnit: () => toUnit(before, -1),
      nextUnit: () => toUnit(after, 1),
    });
    swipeOn(view.querySelector(".fa-unit"), () => toUnit(before, -1), () => toUnit(after, 1));
    onKeys((event) => {   // a laptop: the arrow keys
      if (event.key === "ArrowLeft") toUnit(before, -1);
      else if (event.key === "ArrowRight") toUnit(after, 1);
      else if (event.key === "Enter" || event.key === " ") { const main = view.querySelector(".fa-unit > .btn"); if (main) { event.preventDefault(); main.click(); } }
    });
  };

  VIEWS.faStep = ({ n, step }, entry) => {
    const review = step === "mistakes";   // a My mistakes round: no unit
    title(review ? FA_STEPS.mistakes[1] : `${FA_STEPS[step][1]} · ${n}`);
    // missed: the items answered wrong (they go to My mistakes); fixed: in a My mistakes round, the
    // ones right at once (they leave it)
    const save = async (right, total, missed, fixed) => {
      const result = await saveResult("fa_result", { unit: n, step, right, total, missed, fixed });
      if (!result) return;
      state.me.farsi.units = result.units;
      if (result.mistakes != null) state.me.farsi.mistakes = result.mistakes;
      if (result.progress) { state.me.progress = result.progress; drawStreak(); }
      showReward(result.reward);
    };
    // The next step of this unit that has not been done yet: first those after this one, then earlier ones.
    const nextStep = () => {
      if (review) return null;
      const steps = faUnit(n).steps, at = steps.findIndex((item) => item.id === step);
      const open = [...steps.slice(at + 1), ...steps.slice(0, at)].find((item) => item.best == null);
      return open && open.id;
    };
    loading(entry, () => api("fa_step", { unit: n, step }), (payload) => {
      if (payload.notes) {
        view.innerHTML = payload.notes.map((note) => `<div class="panel fa-note">
            <h3>${esc(note.point)}${note.fa ? ` <span class="fa" dir="rtl">${esc(note.fa)}</span>` : ""}</h3>
            <p>${esc(note.rule)}</p>
            ${note.forms ? `<pre dir="auto">${esc(note.forms)}</pre>` : ""}
            ${note.examples.map(([text, tr, de]) => `<p class="fa-ex"><span class="fa" dir="rtl">${esc(text)}</span><small>/${esc(tr)}/ — ${esc(de)}</small></p>`).join("")}
            ${note.pitfalls.length ? `<ul>${note.pitfalls.map((line) => `<li>${esc(line)}</li>`).join("")}</ul>` : ""}
          </div>`).join("") + `<div class="sticky"><button class="btn" data-act="done">${esc(t("next"))}</button></div>`;
        on({ done: () => { save(1, 1); const next = nextStep(); if (next) swap("faStep", { n, step: next }); else back(); } });
        return;
      }
      const queue = payload.items.slice();
      const total = queue.length;
      let seen = new Set();
      const firstTry = new Set();   // the items right at the first try
      const flagged = new Set();    // the items reported with the 🚩
      let heard = null;             // the listening item played by itself last, so it plays once
      // 🔊 and 🐢: on a listening item from the start (it is the question), on a card, else once answered
      const sound = (item, big) => (item.au && (item.listen || item.t === "flip" || answered)
        ? `<div class="fa-sound ${big ? "big" : ""}"><button class="btn ghost fa-play" type="button" data-act="play" aria-label="Play">🔊</button><button class="btn ghost fa-play" type="button" data-act="slow" aria-label="Play slowly">🐢</button></div>` : "");
      let done = 0, right = 0, answered = null, open = false, placed = [];
      // "↩ Back" (or ←) steps back through the items already answered, newest first: an answered
      // item comes back as it was left (your pick and the right one marked), a card comes back
      // turned over to rate again. The items after it are asked again, so the score stays honest.
      const history = [];
      const missed = [];   // { item, given } for every wrong answer, listed on the done screen
      const snapshot = () => ({ queue: queue.slice(), done, right, seen: new Set(seen), answered, open, placed: placed.slice(), missed: missed.length });

      // The English of a sentence item's right answer (units 7 on), shown once it is answered - not when
      // the English was the question already.
      const english = (item) => (item.tr && item.tr !== item.q ? item.tr : "");
      const englishLine = (item) => (answered && english(item) ? `<span class="card-ex fa-en">${esc(english(item))}</span>` : "");
      // The right answer of an item in plain words, and how to show a given answer.
      const answerOf = (item) => (item.t === "flip" ? item.back.filter(([text]) => text).map(([text, on]) => fa(text, on)).join(" · ")
        : fa(item.a, item.t !== "choice" || item.ofa));
      const givenOf = (item, given) => fa(given, item.t !== "choice" || item.ofa);

      const missedList = () => {
        const shown = new Set();
        const rows = missed.filter(({ item }) => !shown.has(item) && shown.add(item)).map(({ item, given }) => `<li>
            <span class="fa-missed-q" dir="auto">${item.sub ? `<small>${esc(item.sub)}</small>` : ""}${fa(item.q, item.qfa)}</span>
            ${given ? `<span class="fa-missed-no" dir="auto">✗ ${givenOf(item, given)}</span>` : ""}
            <span class="fa-missed-ok" dir="auto">✓ ${answerOf(item)}</span>
            ${item.after ? `<small dir="auto">${esc(item.after)}</small>` : ""}
            ${english(item) ? `<small>${esc(english(item))}</small>` : ""}
            ${item.au ? `<button class="btn ghost fa-play" type="button" data-act="say" data-au="${esc(item.au)}" aria-label="Play">🔊</button>` : ""}
          </li>`);
        const heading = !payload.scored ? `To look at again (${rows.length})` : rows.length === 1 ? "Your mistake" : `Your ${rows.length} mistakes`;
        return rows.length ? `<div class="fa-missed"><h3>${heading}</h3><ol>${rows.join("")}</ol></div>` : "";
      };

      const finish = () => {
        const percent = payload.scored ? Math.round((100 * right) / total) : 100;
        const passed = percent >= state.me.farsi.pass;
        const next = nextStep();
        haptic(passed ? "success" : "error");
        headerFlag(null);
        // the unit's line grows with this task (the saved result comes a moment later)
        const unit = faUnit(n), steps = unit ? unit.steps.length : 0;
        const doneNow = unit ? unit.steps.filter((item) => item.best != null || item.id === step).length : 0;
        const below = (unit ? progressLine(`Unit ${n} · tasks`, doneNow, steps, cheer(doneNow, steps)) : "") + missedList();
        doneScreen({
          emoji: !payload.scored ? "🎉" : passed ? "🏆" : "💪",
          headline: payload.scored ? `${percent}%` : "Done",
          lines: payload.scored ? [`${right} / ${total}`] : [],
          buttons: [...(next ? [{ act: "next", label: `Next: ${FA_STEPS[next][1]}` }] : []), { act: "again", label: t("again") }, { act: "back", label: "Back to the unit" }],
          review: below,
        });
        if (!view.querySelector(".fa-missed, .level-line") && below) view.querySelector("#reward").insertAdjacentHTML("beforebegin", below);   // an older app.js
        on({ again: show, back, next: () => swap("faStep", { n, step: next }), say: (data) => play(data.au) });
        const wrong = [...new Set(missed.map(({ item }) => item))];
        save(payload.scored ? right : 1, payload.scored ? total : 1, payload.scored ? wrong : [],
          review ? payload.items.filter((item) => firstTry.has(item)).map((item) => item.k) : []);
      };

      const settle = (ok, given) => {
        if (answered) return;
        const item = queue[0];
        answered = { ok, given };
        if (ok && !seen.has(item)) { right += 1; firstTry.add(item); }
        if (!ok) missed.push({ item, given });
        seen.add(item);
        haptic(ok ? "success" : "error");
        draw();
      };

      const move = () => {
        const item = queue.shift();
        if (answered.ok || !payload.repeat) done += 1;
        else queue.splice(Math.min(ROUND_GAP_BAD, queue.length), 0, item);
        answered = null; open = false; placed = [];
        draw();
      };
      const remember = () => { history.push(snapshot()); if (history.length > 100) history.shift(); };
      const advance = () => { remember(); move(); };
      const stepBack = () => {
        const before = history.pop();
        if (!before) return;
        queue.splice(0, queue.length, ...before.queue);
        ({ done, right, seen, answered, open, placed } = before);
        missed.length = before.missed;
        haptic("tap");
        draw();
      };

      const draw = () => {
        if (!queue.length) return finish();
        const item = queue[0];
        const mood = answered ? (answered.ok ? "right" : "wrong") : "";
        const top = `<div class="session-top"><button class="undo" type="button" data-act="prev" ${history.length ? "" : "disabled"}>↩ ${esc(t("card_back"))}</button>${bar(done, total)}</div>`;
        const next = `<button class="btn" data-act="next">${esc(t("next"))}</button>`;
        view.className = "session";
        if (item.listen && !answered && heard !== item) { heard = item; play(item.au); }
        headerFlag(answered || (item.t === "flip" && open) ? "Something wrong with this task?" : null, flagged.has(item));
        if (item.t === "flip") {
          view.innerHTML = `${top}
            <div class="card wk ${open ? "open static" : ""}" data-act="reveal">
              ${item.sub ? `<span class="card-hint">${esc(item.sub)}</span>` : ""}
              <span class="card-word ${item.big ? "fa-big" : item.q.length > 40 ? "long" : ""}">${fa(item.q, item.qfa)}</span>
              ${sound(item)}
              ${open ? item.back.filter(([text]) => text).map(([text, on]) => `<span class="${on ? "card-tr" : "card-ex"}" dir="auto">${fa(text, on)}</span>`).join("")
                : `<span class="card-hint">Tap to turn over</span>`}
            </div>
            <div class="session-bottom">${open ? `<div class="rate two">
                <button class="btn bad" data-act="rate" data-r="bad">${esc(t("rate_bad"))}</button>
                <button class="btn good" data-act="rate" data-r="good">${esc(t("rate_good"))}</button>
              </div>` : `<button class="btn" data-act="reveal">${esc(t("show"))}</button>`}</div>`;
        } else if (item.t === "choice") {
          view.innerHTML = `${top}
            <div class="card static wk ${mood}">
              <span class="card-hint">${esc(item.sub)}</span>
              ${item.q ? `<span class="card-word ${item.q.length > 30 ? "long" : ""}">${fa(item.q, item.qfa)}</span>` : ""}
              ${sound(item, item.listen && !answered)}
              ${answered && item.after ? `<span class="card-ex" dir="auto">${esc(item.after)}</span>` : ""}
              ${englishLine(item)}
            </div>
            <div class="session-bottom">
              <div class="choices ${item.opts.length === 2 || item.opts.some((o) => o.length > 14) ? "col" : "n4"}">
                ${item.opts.map((option) => `<button class="btn choice ${item.ofa ? "fa" : ""} ${answered && option === item.a ? "is-right" : ""} ${answered && option === answered.given && !answered.ok ? "is-wrong" : ""}"
                  ${item.ofa ? 'dir="rtl"' : ""} data-act="pick" data-v="${esc(option)}" ${answered ? "disabled" : ""}>${esc(option)}</button>`).join("")}
              </div>
              ${answered ? next : ""}
            </div>`;
        } else {
          const built = placed.map((i) => item.tiles[i]).join(item.sep);
          view.innerHTML = `${top}
            <div class="card static wk ${mood}">
              <span class="card-hint">${esc(item.sub)}</span>
              ${item.q ? `<span class="card-ex" dir="auto">${fa(item.q, item.qfa)}</span>` : ""}
              ${sound(item, item.listen && !answered)}
              <span class="card-word fa-built ${item.sep ? "long" : ""}" dir="rtl">${esc(built) || "…"}</span>
              ${answered && !answered.ok ? `<span class="card-tr fa" dir="rtl">${esc(item.a)}</span>` : ""}
              ${englishLine(item)}
            </div>
            <div class="session-bottom">
              <div class="fa-tiles" dir="rtl">${item.tiles.map((tile, i) => `<button class="btn choice fa" data-act="tile" data-i="${i}" ${placed.includes(i) || answered ? "disabled" : ""}>${esc(tile)}</button>`).join("")}</div>
              ${answered ? next : `<div class="rate two">
                <button class="btn ghost" data-act="undo" ${placed.length ? "" : "disabled"}>⌫</button>
                <button class="btn" data-act="check" ${placed.length === item.tiles.length ? "" : "disabled"}>${esc(t("check"))}</button>
              </div>`}
            </div>`;
        }
      };

      // 1-4 pick, Enter or Space presses the main button, ← goes back one item.
      onKeys((event) => {
        if (event.key === "ArrowLeft" && view.querySelector('[data-act="prev"]:not(:disabled)')) { event.preventDefault(); stepBack(); } else choiceKeys(event);
      });
      on({
        next: advance,
        prev: stepBack,
        reveal: () => { if (!open) { open = true; haptic("tap"); draw(); } },
        rate: (data) => {
          remember();   // a card comes back turned over, before it was rated
          answered = { ok: data.r === "good" };
          if (answered.ok && !seen.has(queue[0])) { right += 1; firstTry.add(queue[0]); }
          if (!answered.ok) missed.push({ item: queue[0], given: "" });
          seen.add(queue[0]);
          haptic("tap");
          move();
        },
        pick: (data) => settle(data.v === queue[0].a, data.v),
        play: () => play(queue[0] && queue[0].au),
        slow: () => play(queue[0] && queue[0].au, true),
        // 🚩 "something is wrong with this task": the item as shown and the answer given go to the
        // teacher, checked by a model first (src/farsi/flag.py)
        flag: async () => {
          const item = queue[0];
          if (!item || flagged.has(item)) return;
          try {
            const result = await api("fa_flag", { unit: n, step, item, given: (answered && answered.given) || "" });
            if (result.sent) flagged.add(item);
            toast(result.sent ? "Sent to the teacher - thank you!" : t("wk_flag_limit"));
            headerFlag("Something wrong with this task?", flagged.has(item));
          } catch (error) {
            toast(t("err_net"));
          }
        },
        tile: (data) => { placed.push(Number(data.i)); haptic("tap"); draw(); },
        undo: () => { placed.pop(); draw(); },
        check: () => { const built = placed.map((i) => queue[0].tiles[i]).join(queue[0].sep); settle(built === queue[0].a, built); },
      });
      draw();
    });
  };

  window.DEUS.course({
    id: "fa",
    views: VIEWS,
    kept: ["fa", "faUnit"],   // screens the app reopens on
    placeOk: (entry) => (entry.view === "fa" ? true : state.me.farsi.units.some((unit) => unit.n === entry.params.n)),
    tile: (me, tile) => tile("fa", "🇮🇷", "Farsi", "فارسی · unit by unit", me.farsi.units.filter((unit) => unit.passed).length, me.farsi.units.length),
  });
})();
