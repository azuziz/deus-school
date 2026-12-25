/* DEUS Lernen - the evening reminder on this phone (docs/app_plan/packages/H-reminders.md and src/app_today.py in the bot's repo).
   Only outside Telegram, and only where the phone can do it (platform.js, P.remind): the Android app with its plugin DeusToday, an
   iPhone from its Home Screen. Everywhere else this file does nothing, and Sophie writes in Telegram as always.

   Who hears what and when is the bot's business. It sends `remind` with every start: the list of the next days, and the same list
   as it will be once an exercise is done today (`then`) - so there are no rules here, not even without internet. This file
   - puts the one question, under a result, on the second day in a row or later, and never again;
   - draws the choice in the settings: phone, Telegram, off;
   - tells the phone how things stand after every start and every exercise (the bot's answer to a result brings it). Android reminds
     by itself from the list; an iPhone gets a push from the bot, and its worker (sw.js) only has to know whether today is done. */
(() => {
  "use strict";
  const P = window.DEUS_PLATFORM;
  if (!P || P.inTelegram) return;
  // An iPhone gets its push through the app's worker, and that comes with the offline part: switched off (offline-switch.js), it can't.
  const way = P.remind && P.remind.subscribe && !window.DEUS_OFFLINE ? null : P.remind;
  let app = null;       // what app.js gives: state, api, ask, where, t, esc, toast, haptic, waits
  let now = null;       // the bot's last word
  let acct = "";        // whose: results of somebody else may still wait on this phone
  let renewing = false, taps = 0;   // taps: the number of the newest choice. Apple may take 15 seconds, and something else may be chosen meanwhile
  let turn = 0, sure = 0, before = Promise.resolve();   // which question to the bot is the newest; the newest one when a choice or an exercise was stored

  const DAY = 86400;
  const today = () => new Date().toISOString().slice(0, 10);   // the bot counts days in UTC
  /** The time as this phone shows it, to five minutes: «around 18:05». */
  function clock(at) {
    const time = new Date(Math.round(at / 300) * 300e3);
    return [time.getHours(), time.getMinutes()].map((part) => String(part).padStart(2, "0")).join(":");
  }

  // ---- how things stand
  /** Every question to the bot and its answer come by here (app.js, askBot). An answer that was asked for before the last choice or
   *  exercise was stored may not know of it («not practised yet»): then what that one's own answer said goes on counting. */
  const asking = () => { turn += 1; return turn; };
  function answered(action, answer, asked) {
    if (!way || !app) return;
    if (answer.acct) acct = answer.acct;
    if (action === "set_language") ask();   // the sentences in the other language
    if (!answer.remind) return;
    if (action === "remind_set") sure = turn;
    else if (asked <= sure && now) { answer.remind = (app.state.me && app.state.me.remind) || answer.remind; return; }
    else if (answer.reward) sure = turn;
    heard(answer.remind);
  }
  /** One after the other. The bot has to know which phone it is. */
  function set(body) {
    const answer = before.then(() => app.ask("remind_set", { ...app.where(), ...body }));
    before = answer.catch(() => {});
    return answer;
  }
  function heard(remind) {
    now = { ...remind, push: remind.push || (now && now.push) };   // (the light question's answer comes without the key)
    if (app.state.me) app.state.me.remind = remind;
    for (const one of document.querySelectorAll(".segment.remind button")) one.classList.toggle("on", one.dataset.code === remind.place);   // the settings are open while it changes by itself
    if (app.waits(today(), acct)) exercise(); else pass();   // done here and not sent yet: the bot can't know
    look();
  }
  /** An exercise for the day is done, with internet or without. */
  function exercise() {
    now = now || (way && app.state.me && app.state.me.remind) || null;   // started without internet: from the phone's copy
    if (!way || !now) return;
    const same = now.day.date === today();
    if (!same || !now.day.done) {
      const later = (same && now.then) || { day: { ...now.day, date: today(), done: true, until: (Math.floor(Date.now() / 1000 / DAY) + 1) * DAY }, plan: [] };
      now = { ...now, ...later, then: null };
    }
    pass();
  }
  function pass() {
    way.plan({ api: app.api, ticket: now.ticket, lang: now.lang, day: now.day, next: now.next, plan: now.place === "phone" ? now.plan : [],
      said: app.t("rw_goal", { n: "{n}" }) });
  }
  /** Asked with the ticket alone: a light question. */
  async function ask() {
    const mine = now && now.ticket, asked = asking();
    if (!mine) return;
    try {
      const response = await fetch(`${app.api}today`, { method: "POST", headers: { "Content-Type": "text/plain" }, body: JSON.stringify({ ticket: mine }) });
      const answer = response.ok ? await response.json() : {};
      if (now && now.ticket === mine) answered("today", answer, asked);
    } catch (e) { /* no internet: the next start brings it */ }
  }
  /** The phone was chosen: can it still? Notifications switched off in the phone's settings, or Apple gives it no address any more
   *  (platform.js, subscribe): Sophie writes again. */
  async function look() {
    if (renewing || now.place !== "phone") return;
    renewing = true;
    const { push, lost } = now, newest = taps;
    try {
      const got = !(await way.fine()) ? null : way.subscribe ? await way.subscribe(push, lost) : {};
      const news = !got ? { place: "telegram" } : got.made || lost ? { place: "phone", sub: got.sub } : null;
      if (news && newest === taps) await set(news);
      if (!got && newest === taps && document.querySelector(".segment.remind")) app.toast(app.t("rem_no_done"));
    } catch (e) { /* the next start looks again */ }
    renewing = false;
  }

  // ---- the choice
  /** From a tap only: the phone's own question may follow. Resolves with where the reminder comes from now. That is Telegram too when the phone
   *  or Apple says no, or Apple doesn't answer. null: nothing was changed. */
  async function choose(place) {
    const allowed = place === "phone" ? way.ask() : null;   // (before anything is waited for: an iPhone asks only right after the tap)
    const mine = taps += 1;
    try {
      const got = !(place === "phone" && await allowed) ? null : way.subscribe ? await way.subscribe(now.push).catch(() => null) : {};
      if (mine !== taps) return null;
      return (await set({ place: got || place !== "phone" ? place : "telegram", ...(got && got.sub ? { sub: got.sub } : {}) })).remind.place;
    } catch (e) {
      app.toast(app.t("err_save"));
      return null;
    }
  }

  /** The bot has counted an exercise and the result is on the screen (app.js, showReward). */
  function rewarded(reward, box) {
    if (!way || !now) return;
    if (now.asked || now.place !== "telegram" || !(reward.streak >= 2) || document.querySelector(".rem-ask")) return;
    const { t, esc } = app, card = document.createElement("div"), button = (place, kind, text) => `<button class="btn ${kind}" type="button" data-rem="${place}">${esc(text)}</button>`;
    card.className = "rem-ask";
    card.innerHTML = `<b>${esc(t("rem_q"))}</b><p>${esc(t("rem_when", { time: clock(now.time) }))}</p>
      <div class="stack">${button("phone", "", t("rem_yes"))}${button("telegram", "ghost", t("rem_no"))}</div>`;
    card.addEventListener("click", async (event) => {
      const tapped = event.target.closest("[data-rem]"), buttons = [...card.querySelectorAll("button")];
      if (!tapped || tapped.disabled) return;
      app.haptic("tap");
      for (const one of buttons) one.disabled = true;
      const place = await choose(tapped.dataset.rem);
      if (place) card.innerHTML = `<p role="status">${esc(t(place === "phone" ? "rem_yes_done" : "rem_no_done"))}</p>`;
      else for (const one of buttons) one.disabled = false;
    });
    box.insertAdjacentElement("afterend", card);
    now.asked = true;
    set({ asked: true }).catch(() => {});   // seen is asked: it never comes a second time
  }

  /** The settings: phone, Telegram, off - and one line about when. "" where the phone can't: the switch stays. */
  function choice(segment) {
    const remind = way && app.state.me.remind;
    if (!remind) return "";
    const { t, esc } = app;
    return `${segment("remind", [["phone", t("rem_phone")], ["telegram", "Telegram"], ["off", t("rem_off")]], remind.place)}
      <p class="fine">${esc(remind.place === "off" ? t("nudge_off_note") : t("rem_when", { time: clock(remind.time) }))}</p>`;
  }
  async function chosen(place) {
    if (await choose(place) === "telegram" && place === "phone") app.toast(app.t("rem_no_done"));   // the phone didn't allow it, or Apple has no address for it
  }

  /** Nobody is logged in here any more: no reminder, nothing of theirs on the phone. */
  async function clear() {
    now = null;
    acct = "";
    taps += 1;
    if (way) await Promise.race([way.clear().catch(() => {}), new Promise((resolve) => { setTimeout(resolve, 2000); })]);   // (the ticket is dead anyway)
  }

  if (way) {
    const style = document.createElement("style");
    style.textContent = `
      .rem-ask { display: grid; gap: 8px; justify-items: center; width: 100%; margin-top: 10px; padding: 20px 16px 16px; border: 1px solid var(--line); border-radius: var(--radius); background: var(--card); }
      .rem-ask b { font-size: 18px; line-height: 1.3; text-wrap: balance; }
      .rem-ask p { max-width: 34ch; line-height: 1.45; text-wrap: pretty; }
      .rem-ask .stack { width: 100%; }
      .rem-ask p[role] { color: var(--ink); }
      .segment.remind button:disabled { opacity: .55; }`;
    document.head.appendChild(style);
  }
  window.DEUS_TODAY = { begin: (given) => { app = given; }, asking, answered, exercise, rewarded, choice, chosen, clear };
})();
