/* DEUS class schedule - the teacher's weekly classes, private and in groups (src/timetable.py and
   src/timetable_app.py in the bot repo). Loaded for the teacher and the DEUS students (the start
   answer's "classes"); it plugs into app.js with DEUS.course and uses only DEUS.core. A DEUS student
   the teacher hasn't put in a class yet sees «Мои уроки · Скоро» ("soon") until their classes are there.

   The teacher, in German time: the week with who is when and the free time between the classes, a
   day as a timeline, this month and the next; the postpone requests and the postponed classes that
   wait for a new time; moving, postponing and cancelling a class, attendance; an extra class, one time,
   on any day; the classes themselves and the working hours. A student: their own classes in their own
   time (asked once: Uzbekistan or Germany), the week or this month and the next; a tap on a class shows
   it, and a private class can be asked to be postponed, with a reason (at least 24 hours before, once a
   month). Holidays (one day or several, set by the teacher) take the classes off those days on both
   sides. Times are typed (02:20). */
(() => {
  "use strict";

  const D = window.DEUS, C = D.core;
  const { state, view, esc, t, haptic, toast, api, loading, go, back, title, row, show, confirmThen, backTo } = C;
  const $ = (id) => document.getElementById(id);
  const FLAG = { uz: "🇺🇿", de: "🇩🇪" };
  const MARK = { p: "✅", e: "🟡", m: "❌" };
  const DURATIONS = [30, 45, 60, 75, 90, 120];

  // ------------------------------------------------------------------ dates: "YYYY-MM-DD", no time zone
  const day0 = (s) => new Date(`${s}T00:00:00Z`);
  const iso = (d) => d.toISOString().slice(0, 10);
  const addDays = (s, n) => { const d = day0(s); d.setUTCDate(d.getUTCDate() + n); return iso(d); };
  const weekdayOf = (s) => (day0(s).getUTCDay() + 6) % 7;   // Monday 0 … Sunday 6
  const mondayOf = (s) => addDays(s, -weekdayOf(s));
  const monthStart = (s) => `${s.slice(0, 7)}-01`;
  const addMonths = (s, n) => { const d = day0(monthStart(s)); d.setUTCMonth(d.getUTCMonth() + n); return iso(d); };
  const monthEnd = (s) => addDays(addMonths(s, 1), -1);
  const toMin = (at) => Number(at.slice(0, 2)) * 60 + Number(at.slice(3, 5));
  const hhmm = (m) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
  function deviceToday() { const d = new Date(); return iso(new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()))); }
  function fmt(s, options) { try { return day0(s).toLocaleDateString(state.lang, { timeZone: "UTC", ...options }); } catch (e) { return s; } }
  const cap = (text) => text.charAt(0).toUpperCase() + text.slice(1);
  // Not every phone knows Uzbek dates (they come out as "M12 4"), so they are written out here,
  // with the names the bot's messages use (texts.MONTHS / WEEKDAYS).
  const UZ = {
    months: ["yanvar", "fevral", "mart", "aprel", "may", "iyun", "iyul", "avgust", "sentabr", "oktabr", "noyabr", "dekabr"],
    days: ["dushanba", "seshanba", "chorshanba", "payshanba", "juma", "shanba", "yakshanba"],
    short: ["Du", "Se", "Ch", "Pa", "Ju", "Sh", "Ya"],
  };
  const uz = () => state.lang === "uz";
  const uzDay = (s) => `${Number(s.slice(8, 10))}-${UZ.months[Number(s.slice(5, 7)) - 1]}`;   // "4-dekabr"
  const dayShort = (s) => (uz() ? `${UZ.short[weekdayOf(s)]}, ${uzDay(s)}` : fmt(s, { weekday: "short", day: "numeric", month: "short" }));
  const dayDate = (s) => (uz() ? uzDay(s) : fmt(s, { day: "numeric", month: "long" }));   // "4 декабря"
  const dayLong = (s) => (uz() ? `${cap(UZ.days[weekdayOf(s)])}, ${uzDay(s)}` : cap(fmt(s, { weekday: "long", day: "numeric", month: "long" })));
  const monthTitle = (s) => `${cap(uz() ? UZ.months[Number(s.slice(5, 7)) - 1] : fmt(s, { month: "long" }))} ${s.slice(0, 4)}`;
  function wdName(wd, style) {   // Monday 0; style narrow / short / long
    if (uz()) return style === "long" ? cap(UZ.days[wd]) : style === "narrow" ? UZ.short[wd][0] : UZ.short[wd];
    return cap(fmt(addDays("2024-01-01", wd), { weekday: style || "short" }));   // 1 January 2024 was a Monday
  }

  // ------------------------------------------------------------------ the bot's answers
  const teacher = () => Boolean(state.me.classes && state.me.classes.teacher);
  const soon = () => Boolean(state.me.classes && state.me.classes.soon);   // a DEUS student in no class yet
  const cache = new Map();   // "from|to" -> cl_view's answer, for a minute (cleared by every change)
  const CACHE_MS = 60 * 1000;
  let last = null;           // the teacher's last answer: classes, people, hours, requests, waiting
  let shown = {};            // the items on screen, by "id|ghost", for the screen a tap opens
  let fresh = null;          // the extra class just added ({id, day}): the schedule opens on its day and lights it up

  async function fetchRange(from, to) {
    const key = `${from}|${to}`, hit = cache.get(key);
    if (hit && Date.now() - hit.at < CACHE_MS) return hit.data;
    const data = await api("cl_view", { from, to });
    cache.set(key, { at: Date.now(), data });
    if (teacher()) {
      last = data;
      const info = state.me.classes;   // the home screen's card follows every change
      info.requests = data.requests.length;
      info.waiting = data.waiting.length;
      if (from <= data.today && data.today <= to) info.today = data.items.filter((item) => item.day === data.today && !faded(item)).length;
    }
    return data;
  }
  const forget = () => { cache.clear(); };
  async function teacherData() { return last || fetchRange(mondayOf(deviceToday()), addDays(mondayOf(deviceToday()), 6)); }

  const windowText = (first, last) => t("cl_err_extra_window", { first: dayDate(first), last: dayDate(last) });
  function errorText(error) {
    const data = error.data || {};
    const key = `cl_err_${data.error}`;
    if (data.error === "clash") return t(key, { name: data.name, when: `${wdName(data.wd)} ${data.at}` });
    if (data.error === "extra_window") return windowText(data.first, data.last);
    if (window.DEUS_I18N[key]) return t(key, data);
    return error.status === 409 ? t("cl_err_state") : t("err_net");
  }

  /** A change on the teacher's side: the bot's answer says how many students got a message. */
  async function change(action, body, node, after) {
    if (node) node.disabled = true;
    try {
      const answer = await api(action, body);
      forget();
      haptic("success");
      toast(answer.told ? t("cl_done_told", { n: answer.told }) : t("cl_done"));
      after(answer);
    } catch (error) {
      if (node) node.disabled = false;
      haptic("error");
      toast(errorText(error));
    }
  }

  // ------------------------------------------------------------------ pieces
  const keyOf = (item) => `${item.id}|${item.ghost ? 1 : 0}`;
  const remember = (items) => { for (const item of items) shown[keyOf(item)] = item; };
  const nameOf = (id) => ((last && last.people && last.people[id]) || {}).name || id;
  const placeOf = (id) => ((last && last.people && last.people[id]) || {}).place || null;
  const dots = (...parts) => parts.filter(Boolean).join(" · ");
  // An extra class says so: a private one by its name, a group's with a word more.
  const extraTag = (item) => (item.extra ? t("cl_extra_tag") : "");
  const privateText = (item) => t(item.extra ? "cl_extra" : "cl_private");
  const kindText = (item) => (item.kind === "group" ? dots(t("cl_group", { name: item.name }), extraTag(item)) : privateText(item));
  const ZONES = { uz: "Asia/Tashkent", de: "Europe/Berlin" };

  /** Minutes a time zone is ahead of UTC at a moment. */
  function zoneShift(ms, zone) {
    const parts = Object.fromEntries(new Intl.DateTimeFormat("en-US", { timeZone: zone, hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric" })
      .formatToParts(new Date(ms)).map((part) => [part.type, part.value]));
    return (Date.UTC(+parts.year, +parts.month - 1, +parts.day, +parts.hour % 24, +parts.minute) - ms) / 60000;
  }

  /** A German time on a day as a moment (ms). */
  function germanMoment(day, at) {
    const guess = Date.parse(`${day}T${at}:00Z`);
    return guess - zoneShift(guess, ZONES.de) * 60000;
  }

  /** A German time on a day as a student in Uzbekistan has it ("" for everyone else). */
  function uzTime(day, at, place) {
    if (place !== "uz") return "";
    try {
      return new Date(germanMoment(day, at)).toLocaleTimeString("en-GB", { timeZone: ZONES.uz, hour: "2-digit", minute: "2-digit" });
    } catch (e) { return ""; }
  }

  /** The teacher's line under a class: a group's size; a private student's flag and their own time. */
  function teacherKind(item) {
    const cls = ((last && last.classes) || []).find((one) => one.id === item.cls);
    if (item.kind === "group") return dots(t("cl_group_n", { n: cls ? cls.students.length : 0 }), extraTag(item));
    const place = cls && cls.students[0] ? placeOf(cls.students[0]) : null;
    if (place !== "uz") return dots(privateText(item), place ? FLAG[place] : "");
    let theirs = "";
    try { theirs = new Date(item.t * 1000).toLocaleTimeString("en-GB", { timeZone: ZONES.uz, hour: "2-digit", minute: "2-digit" }); } catch (e) { /* old phones */ }
    return dots(privateText(item), `${FLAG.uz} ${theirs}`.trim());
  }
  const faded = (item) => item.ghost || item.st === "off" || item.st === "post";
  const over = (item) => (item.t + item.min * 60) * 1000 < Date.now();   // it took place (or would have)

  // ---- holidays (one day or several): no classes on them, for the teacher and the students
  const holidayOf = (day, list) => (list || []).find((one) => one.from <= day && day <= one.to) || null;
  const holLabel = (one) => t(one.from === one.to ? "cl_day_off" : "cl_hol_many");
  const holRange = (one) => (one.from === one.to ? dayShort(one.from) : `${dayShort(one.from)} – ${dayShort(one.to)}`);
  const holLine = (one, withRange) => `<p class="cl-hol">🏖 ${esc(holLabel(one))}${withRange ? ` · ${esc(holRange(one))}` : ""}</p>`;

  // ---- the hours taught (the teacher's week and month): every class that took place counts, whoever came,
  // a moved one at its new time. Not: one postponed without a new time, a cancelled one, the old place of a
  // moved one (the "ghost"), a holiday's (they aren't in the list).
  const counts = (item) => !item.ghost && item.st !== "post" && item.st !== "off";
  const hm = (min) => (min < 60 ? t("cl_min", { n: min }) : min % 60 ? t("cl_hm", { h: Math.floor(min / 60), m: min % 60 }) : t("cl_h", { h: min / 60 }));
  function taught(items) {
    const sum = { held: 0, heldN: 0, ahead: 0, aheadN: 0 };
    for (const item of items.filter(counts)) {
      if (over(item)) { sum.held += item.min; sum.heldN += 1; } else { sum.ahead += item.min; sum.aheadN += 1; }
    }
    return sum;
  }
  const taughtLines = (sum) => `${sum.heldN ? `<b>${esc(t("cl_held", { time: hm(sum.held), n: sum.heldN }))}</b>` : ""}
    ${sum.aheadN ? `<small>${esc(t("cl_ahead", { time: hm(sum.ahead), n: sum.aheadN }))}</small>` : ""}`;
  /** A week's or a month's hours: held so far and still planned; a month also each class's share. */
  function taughtCard(heading, items, byClass) {
    const sum = taught(items);
    if (!sum.heldN && !sum.aheadN) return "";
    let parts = "";
    if (byClass) {
      const groups = new Map();
      for (const item of items.filter(counts)) {
        if (!groups.has(item.cls)) groups.set(item.cls, { name: item.name, items: [] });
        groups.get(item.cls).items.push(item);
      }
      const rows = [...groups.values()].map((group) => ({ name: group.name, sum: taught(group.items) }))
        .sort((a, b) => b.sum.held - a.sum.held || b.sum.ahead - a.sum.ahead || a.name.localeCompare(b.name));
      parts = `<details class="cl-taught-by"><summary>${esc(t("cl_taught_by"))}</summary>
        ${rows.map((row) => `<div class="cl-taught-row"><span>${esc(row.name)}</span>${taughtLines(row.sum)}</div>`).join("")}
        <p class="fine">${esc(t("cl_taught_note"))}</p></details>`;
    }
    return `<section class="cl-taught"><span class="kicker">⏱ ${esc(heading)}</span>${taughtLines(sum)}${parts}</section>`;
  }

  // ---- times are typed (02:20), not picked on a clock
  /** A box for a time: digits on the phone's number pad, the colon comes by itself (1530 → 15:30). */
  const timeBox = (value, attrs) => `<input class="cl-hhmm" type="text" inputmode="numeric" autocomplete="off" maxlength="5" placeholder="09:30" value="${esc(value || "")}" ${attrs}>`;
  /** What the box shows while typing. The colon comes by itself: after one digit when no two-digit hour
   *  can start so (930 → 9:30, 245 → 2:45), else after two (1530 → 15:30, 0220 → 02:20); one typed by
   *  hand stays where it was typed (1:50). */
  function asTyped(raw) {
    const sep = raw.search(/[:.]/);
    if (sep > 0) return `${raw.slice(0, sep).replace(/\D/g, "").slice(0, 2)}:${raw.slice(sep + 1).replace(/\D/g, "").slice(0, 2)}`;
    const d = raw.replace(/\D/g, "").slice(0, 4);
    const h = d.length > 1 && (d[0] > "2" || (d[0] === "2" && d[1] > "3")) ? 1 : 2;
    return d.length > h ? `${d.slice(0, h)}:${d.slice(h, h + 2)}` : d;
  }
  /** "HH:MM" from what was typed, or null: 9 → 09:00, 930 or 9:30 → 09:30, 1530 → 15:30. Half a minute
   *  ("15:3": 15:03 or 15:30?) is not guessed. */
  function readTime(raw) {
    const parts = asTyped(String(raw || "").trim()).match(/^(\d{1,2})(?::(\d{2}))?$/);
    if (!parts) return null;
    const h = Number(parts[1]), m = Number(parts[2] || 0);
    return h < 24 && m < 60 ? `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}` : null;
  }
  /** A time box formats itself while typing; on leaving it the time is tidied (09:30) or marked wrong. */
  function wireTime(box, store) {
    box.addEventListener("input", () => { box.value = asTyped(box.value); box.classList.remove("bad"); store(box.value); });
    box.addEventListener("change", () => {
      const value = readTime(box.value);
      if (value) box.value = value;
      box.classList.toggle("bad", !value && box.value !== "");
      store(value || box.value);
    });
  }

  function statusText(item) {
    if (item.ghost) return item.to ? t("cl_st_ghost", { when: `${dayShort(item.to.day)} ${item.to.at}` }) : "";
    if (item.st === "req") return t("cl_st_req");
    if (item.st === "post") return t("cl_st_post");
    if (item.st === "off") return t("cl_st_off");
    if (item.st === "moved" && item.from) return t("cl_st_moved", { when: `${dayShort(item.from.day)} ${item.from.at}` });
    if (item.req && item.req.res === "no") return t("cl_st_no");
    return "";
  }

  /** A class as a row: its time big on the left; `withDay` for lists that mix days. */
  function itemRow(item, withDay) {
    const status = statusText(item);
    const main = teacher() ? item.name : withDay ? dayShort(item.day) : kindText(item);
    const sub = [teacher() ? teacherKind(item) : withDay ? kindText(item) : "", status].filter(Boolean).join(" · ");
    return `<button class="row cl-row ${faded(item) ? "faded" : ""} ${over(item) ? "past" : ""} ${item.st === "req" ? "asked" : ""}" type="button" data-act="item" data-key="${esc(keyOf(item))}">
      <span class="cl-time"><b>${esc(item.at)}</b><small>${esc(item.end)}</small></span>
      <span class="row-text"><b>${esc(main)}</b>${sub ? `<small>${esc(sub)}</small>` : ""}</span>
      <svg class="chev" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>
    </button>`;
  }

  const segment = (modes, on) => `<div class="segment">${modes.map((mode) => `<button type="button" class="${mode === on ? "on" : ""}" data-act="mode" data-m="${mode}">${esc(t(`cl_${mode}`))}</button>`).join("")}</div>`;

  function nav(label, canBack, canOn, todayButton) {
    return `<div class="cl-nav">
      <button class="cl-arrow" type="button" data-act="prev" ${canBack ? "" : "disabled"} aria-label="◀">‹</button>
      <b>${esc(label)}</b>
      <button class="cl-arrow" type="button" data-act="next" ${canOn ? "" : "disabled"} aria-label="▶">›</button>
    </div>${todayButton ? `<button class="link-btn cl-today" type="button" data-act="today">${esc(t("cl_back_today"))}</button>` : ""}`;
  }

  function weekLabel(monday) {
    const sunday = addDays(monday, 6);
    const same = monday.slice(0, 7) === sunday.slice(0, 7);
    if (uz()) return `${same ? Number(monday.slice(8, 10)) : uzDay(monday)} – ${uzDay(sunday)}`;
    return `${fmt(monday, same ? { day: "numeric" } : { day: "numeric", month: "short" })} – ${fmt(sunday, { day: "numeric", month: "long" })}`;
  }

  /** A month as a grid; days with a class are marked (the teacher sees how many). */
  function monthGrid(first, data, pick) {
    const days = Number(monthEnd(first).slice(8, 10));
    const taking = (item) => !item.ghost && item.st !== "off" && item.st !== "post";
    const cells = [...Array(weekdayOf(first))].map(() => `<span aria-hidden="true"></span>`);
    for (let n = 1; n <= days; n += 1) {
      const day = `${first.slice(0, 8)}${String(n).padStart(2, "0")}`;
      const items = data.items.filter((item) => item.day === day);
      const count = items.filter(taking).length;
      const asked = items.some((item) => item.st === "req");
      cells.push(`<button type="button" class="cl-cell ${count ? "has" : ""} ${holidayOf(day, data.holidays) ? "hol" : ""} ${day === data.today ? "today" : ""} ${day === pick ? "on" : ""} ${day < data.today ? "past" : ""}" data-act="pick" data-day="${day}">
        <span>${n}</span>${count ? (teacher() ? `<em>${count}</em>` : "<i></i>") : ""}${asked && teacher() ? `<s></s>` : ""}</button>`);
    }
    return `<section class="cal cl-month"><div class="cal-head"><b>${esc(monthTitle(first))}</b></div>
      <div class="cal-grid">${[0, 1, 2, 3, 4, 5, 6].map((wd) => `<span class="cal-wd">${esc(wdName(wd, "narrow"))}</span>`).join("")}${cells.join("")}</div></section>`;
  }

  /** The heading card of one class (both sides). */
  function card(item) {
    const status = statusText(item);
    return `<section class="cl-card ${faded(item) ? "faded" : ""}">
      <p class="kicker">${esc(kindText(item))}</p>
      <h2>${esc(dayLong(item.day))}</h2>
      <p class="cl-card-time">${esc(item.at)}–${esc(item.end)} <small>${esc(teacher() ? t("cl_german_time") : t("cl_your_time"))}</small></p>
      ${status ? `<p class="cl-card-status">${esc(status)}</p>` : ""}
    </section>`;
  }

  // ------------------------------------------------------------------ the student
  /** Asked once: where the student lives, so every time is shown in their own time. */
  function placeQuestion(entry) {
    let zone = "";
    try { zone = Intl.DateTimeFormat().resolvedOptions().timeZone || ""; } catch (e) { /* old phones */ }
    const guess = zone.startsWith("Europe/") ? "de" : "uz";
    const order = guess === "de" ? ["de", "uz"] : ["uz", "de"];
    view.innerHTML = `<section class="cl-ask">
        <div class="cl-ask-icon">📅</div>
        <h2>${esc(t("cl_place_q_title"))}</h2>
        <p>${esc(t("cl_place_q"))}</p>
        <div class="stack">${order.map((place, i) => `<button class="btn ${i ? "ghost" : ""}" type="button" data-act="set" data-p="${place}">${esc(t(`cl_place_${place}`))}</button>`).join("")}</div>
      </section>`;
    C.on({
      set: async (d, node) => {
        node.disabled = true;
        try {
          const answer = await api("cl_place", { place: d.p });
          Object.assign(state.me.classes, answer);   // the place, and the next class now in its time
          forget();
          haptic("success");
          entry.asking = false;
          show();
        } catch (error) {
          node.disabled = false;
          toast(errorText(error));
        }
      },
    });
  }

  function nextCard(item, today) {
    const when = item.day === today ? t("cl_today") : item.day === addDays(today, 1) ? t("cl_tomorrow") : dayLong(item.day);
    const status = statusText(item);
    return `<button class="cl-next" type="button" data-act="item" data-key="${esc(keyOf(item))}">
      <span class="kicker">${esc(t("cl_next"))}</span>
      <b>${esc(t("cl_at", { day: when, time: item.at }))}</b>
      <small>${esc([kindText(item), status].filter(Boolean).join(" · "))}</small>
    </button>`;
  }

  function studentRange(entry) {
    if (entry.mode === "month") return [entry.anchor, monthEnd(addMonths(entry.anchor, 1))];
    return [entry.anchor, addDays(entry.anchor, 6)];
  }

  function studentView(entry) {
    title(t("cl_title"));
    const me = state.me.classes;
    if (!me.place || entry.asking) { placeQuestion(entry); return; }
    entry.mode = entry.mode || "week";
    const today = deviceToday();
    entry.anchor = entry.anchor || (entry.mode === "week" ? mondayOf(today) : monthStart(today));
    const [from, to] = studentRange(entry);
    loading(entry, () => fetchRange(from, to), (data) => drawStudent(entry, data));
  }

  function drawStudent(entry, data) {
    const today = data.today;
    // Students look one month back and up to the end of next month - the times beyond can still change.
    const lo = monthStart(addMonths(today, -1)), hi = monthEnd(addMonths(today, 1));
    const next = state.me.classes.next;
    remember(data.items);
    if (next) shown[keyOf(next)] = next;
    let body;
    if (entry.mode === "week") {
      const days = [0, 1, 2, 3, 4, 5, 6].map((i) => addDays(entry.anchor, i));
      body = `${nav(weekLabel(entry.anchor), entry.anchor > lo, addDays(entry.anchor, 7) <= hi, !days.includes(today))}
        <div class="cl-strip">${days.map((day) => {
          const has = data.items.some((item) => item.day === day && !faded(item));
          return `<span class="cl-strip-day ${day === today ? "today" : ""} ${has ? "has" : ""} ${holidayOf(day, data.holidays) ? "hol" : ""}"><small>${esc(wdName(weekdayOf(day), "narrow"))}</small><b>${Number(day.slice(8))}</b></span>`;
        }).join("")}</div>
        ${(data.holidays || []).map((one) => holLine(one, true)).join("")}
        ${data.items.length ? days.filter((day) => data.items.some((item) => item.day === day)).map((day) => `<h3 class="section">${esc(dayLong(day))}</h3>
          <div class="list">${data.items.filter((item) => item.day === day).map((item) => itemRow(item)).join("")}</div>`).join("")
        : (data.holidays || []).length ? "" : `<p class="fine center-text">${esc(t("cl_none_week"))}</p>`}`;
    } else {
      const second = addMonths(entry.anchor, 1);
      if (!entry.pick || entry.pick < entry.anchor || entry.pick > monthEnd(second)) entry.pick = today >= entry.anchor && today <= monthEnd(second) ? today : entry.anchor;
      // The classes of the day picked, right under its month.
      const picked = data.items.filter((item) => item.day === entry.pick);
      const pickedHol = holidayOf(entry.pick, data.holidays);
      const list = `<h3 class="section" id="clPicked">${esc(dayLong(entry.pick))}</h3>
        ${picked.length ? `<div class="list" id="clPickedList">${picked.map((item) => itemRow(item)).join("")}</div>`
          : pickedHol ? `<div id="clPickedList">${holLine(pickedHol, true)}</div>` : `<p class="fine" id="clPickedList">${esc(t("cl_none_day"))}</p>`}`;
      const inFirst = entry.pick <= monthEnd(entry.anchor);
      body = `${nav(`${monthTitle(entry.anchor)} – ${monthTitle(second)}`, entry.anchor > lo, monthEnd(addMonths(entry.anchor, 2)) <= hi, false)}
        ${monthGrid(entry.anchor, data, entry.pick)}${inFirst ? list : ""}${monthGrid(second, data, entry.pick)}${inFirst ? "" : list}`;
    }
    view.innerHTML = `${next ? nextCard(next, today) : ""}
      ${segment(["week", "month"], entry.mode)}
      ${body}
      <button class="link-btn cl-place" type="button" data-act="place">${esc(t("cl_place_line", { place: t(`cl_place_${data.place || "uz"}`) }))} · ${esc(t("cl_change"))}</button>`;
    if (entry.picked) {   // a day tapped in the month: the page stays where it was, its classes come into view
      entry.picked = false;
      window.scrollTo(0, entry.scroll || 0);
      requestAnimationFrame(() => { const node = $("clPickedList"); if (node) node.scrollIntoView({ block: "nearest", behavior: "smooth" }); });
    }
    C.on({
      // A week belongs to the month of its Thursday; a month opens on the week of the day picked in it.
      mode: (d) => { if (d.m === entry.mode) return; haptic("tap"); entry.mode = d.m; entry.anchor = d.m === "week" ? mondayOf(entry.pick || today) : monthStart(addDays(entry.anchor, 3)); show(); },
      prev: () => { haptic("tap"); entry.anchor = entry.mode === "week" ? addDays(entry.anchor, -7) : addMonths(entry.anchor, -1); show(); },
      next: () => { haptic("tap"); entry.anchor = entry.mode === "week" ? addDays(entry.anchor, 7) : addMonths(entry.anchor, 1); show(); },
      today: () => { entry.anchor = mondayOf(today); show(); },
      pick: (d) => { haptic("tap"); entry.pick = d.day; entry.picked = true; entry.scroll = window.scrollY; show(); },
      item: (d) => { if (shown[d.key]) go("clItem", { key: d.key }); },
      place: () => { haptic("tap"); entry.asking = true; show(); },
    });
  }

  function studentItem(entry, item) {
    title(t("cl_title"));
    const when = `${dayShort(item.day)} ${item.at}`;
    const write = `<button class="btn ghost" type="button" data-act="write">${esc(t("cl_write"))}</button>`;
    let action = "";
    if (item.ghost) action = "";
    else if (item.can === true) {
      action = `<section class="cl-ask-box">
          <h3>${esc(t("cl_postpone_title"))}</h3>
          <p class="fine">${esc(t("cl_postpone_rules", { h: 24 }))}</p>
          <textarea class="fb-text cl-reason" id="clReason" maxlength="300" placeholder="${esc(t("cl_reason_ph"))}">${esc(entry.reason || "")}</textarea>
          <button class="btn" type="button" data-act="ask">${esc(t("cl_ask"))}</button>
        </section>`;
    } else if (item.st === "req") action = `<p class="cl-note">${esc(t("cl_req_waiting", { why: item.req ? item.req.why : "" }))}</p>`;
    else if (item.st === "post") action = `<p class="cl-note">${esc(t("cl_post_note"))}</p>`;
    else if (item.st === "off") action = `<p class="cl-note">${esc(t("cl_off_note"))}</p>`;
    else if (["group", "late", "limit", "moved"].includes(item.can)) action = `<p class="cl-note">${esc(t(`cl_no_${item.can}`, { h: 24 }))}</p>${write}`;
    view.innerHTML = `${card(item)}${action}`;
    const box = $("clReason");
    if (box) box.addEventListener("input", () => { entry.reason = box.value; });
    C.on({
      write: () => C.writeTeacher(t("cl_msg", { when })),
      ask: async (d, node) => {
        const reason = box.value.trim();
        if (reason.length < 3) { box.focus(); toast(t("cl_err_reason")); return; }
        node.disabled = true;
        try {
          await api("cl_request", { occ: item.id, reason });
          entry.reason = "";
          const next = state.me.classes.next;   // the home screen's card shows it at once
          if (next && next.id === item.id) Object.assign(next, { st: "req", req: { why: reason, res: null }, can: "state" });
          forget();
          haptic("success");
          toast(t("cl_req_sent"));
          back();
        } catch (error) {
          node.disabled = false;
          haptic("error");
          toast(errorText(error));
        }
      },
    });
  }

  // ------------------------------------------------------------------ the teacher
  function teacherRange(entry) {
    if (entry.mode === "month") { const first = monthStart(entry.anchor); return [first, monthEnd(addMonths(first, 1))]; }
    const monday = mondayOf(entry.anchor);
    return [monday, addDays(monday, 6)];   // a day comes with its week: the days next to it open at once
  }

  function teacherView(entry) {
    title(t("cl_admin"));
    entry.mode = entry.mode || "week";
    entry.anchor = entry.anchor || deviceToday();
    if (fresh) { entry.anchor = fresh.day; if (entry.mode === "month") entry.mode = "day"; }   // a month only counts the classes
    const [from, to] = teacherRange(entry);
    loading(entry, () => fetchRange(from, to), (data) => drawTeacher(entry, data));
  }

  const freeChips = (day, gaps) => gaps.map(([a, b]) => `<button class="chip small cl-gap" type="button" data-act="gap" data-day="${day}" data-from="${a}" data-to="${b}">${a}–${b}</button>`).join("");

  function weekDays(entry, data) {
    const monday = mondayOf(entry.anchor);
    return [0, 1, 2, 3, 4, 5, 6].map((i) => {
      const day = addDays(monday, i);
      const items = data.items.filter((item) => item.day === day);
      const free = data.free[day] || [];
      const hol = holidayOf(day, data.holidays);
      return `<section class="cl-day ${day === data.today ? "today" : ""} ${day < data.today ? "past" : ""}">
        <button class="cl-day-head" type="button" data-act="openday" data-day="${day}"><b>${esc(dayLong(day))}</b>${day === data.today ? `<span class="pill ok">${esc(t("cl_today"))}</span>` : ""}</button>
        ${hol ? holLine(hol) : ""}
        ${items.length ? `<div class="list">${items.map((item) => itemRow(item)).join("")}</div>` : ""}
        ${free.length && day >= data.today ? `<div class="cl-free"><small>${esc(t("cl_free"))}</small>${freeChips(day, free)}</div>` : ""}
        ${!items.length && !free.length && !hol ? `<p class="fine">${esc(t("cl_none_day"))}</p>` : ""}
      </section>`;
    }).join("");
  }

  /** One day as a timeline: an hour is HOUR_PX high, the classes and the free time at their place. */
  const HOUR_PX = 64;
  function dayTimeline(day, data) {
    const hol = holidayOf(day, data.holidays);
    if (hol) return holLine(hol, true);
    const items = data.items.filter((item) => item.day === day && !item.ghost && toMin(item.end) > toMin(item.at));
    const away = data.items.filter((item) => item.day === day && item.ghost);
    const hours = data.hours[String(weekdayOf(day))] || ["08:00", "20:00"];
    const first = Math.floor(Math.min(toMin(hours[0]), ...items.map((item) => toMin(item.at))) / 60) * 60;
    const end = Math.ceil(Math.max(toMin(hours[1]), ...items.map((item) => toMin(item.end))) / 60) * 60;
    const y = (at) => ((toMin(at) - first) * HOUR_PX) / 60;
    const lines = [];
    for (let m = first; m <= end; m += 60) lines.push(`<span class="cl-hour" style="top:${((m - first) * HOUR_PX) / 60}px"><em>${hhmm(m)}</em></span>`);
    const free = day >= data.today ? (data.free[day] || []).map(([a, b]) => `<button class="cl-tl-free" type="button" data-act="gap" data-day="${day}" data-from="${a}" data-to="${b}"
        style="top:${y(a)}px;height:${y(b) - y(a)}px"><span>${esc(t("cl_free"))} ${a}–${b}</span></button>`).join("") : "";
    const blocks = items.map((item) => `<button class="cl-tl-item ${item.kind} ${faded(item) ? "faded" : ""} ${item.st === "req" ? "asked" : ""}" type="button" data-act="item" data-key="${esc(keyOf(item))}"
        style="top:${y(item.at)}px;height:${Math.max(26, y(item.end) - y(item.at))}px"><b>${esc(item.at)}–${esc(item.end)} ${esc(item.name)}</b><small>${esc(statusText(item) || teacherKind(item))}</small></button>`).join("");
    return `<div class="cl-tl" style="height:${((end - first) * HOUR_PX) / 60}px">${lines.join("")}${free}${blocks}</div>
      ${away.length ? `<div class="list">${away.map((item) => itemRow(item)).join("")}</div>` : ""}`;
  }

  function drawTeacher(entry, data) {
    last = data;
    remember(data.items);
    remember(data.requests);
    remember(data.waiting);
    const today = data.today;
    let label, inRange, body;
    if (entry.mode === "day") {
      label = dayLong(entry.anchor);
      inRange = entry.anchor === today;
      body = dayTimeline(entry.anchor, data);
    } else if (entry.mode === "week") {
      const monday = mondayOf(entry.anchor);
      label = weekLabel(monday);
      inRange = today >= monday && today <= addDays(monday, 6);
      body = taughtCard(t("cl_taught_week"), data.items, false) + weekDays(entry, data);
    } else {
      const first = monthStart(entry.anchor), second = addMonths(first, 1);
      label = `${monthTitle(first)} – ${monthTitle(second)}`;
      inRange = today >= first && today <= monthEnd(second);
      const inMonth = (start) => data.items.filter((item) => item.day.slice(0, 7) === start.slice(0, 7));
      body = `${monthGrid(first, data, null)}${taughtCard(monthTitle(first), inMonth(first), true)}
        ${monthGrid(second, data, null)}${taughtCard(monthTitle(second), inMonth(second), true)}<p class="fine">${esc(t("cl_month_hint"))}</p>`;
    }
    const hours = [0, 1, 2, 3, 4, 5, 6].filter((wd) => data.hours[String(wd)]);
    view.innerHTML = `
      ${data.requests.length ? `<h3 class="section">🔁 ${esc(t("cl_requests"))}</h3>
        <div class="list">${data.requests.map((item) => `<button class="row cl-row asked" type="button" data-act="item" data-key="${esc(keyOf(item))}">
          <span class="cl-time"><b>${esc(item.at)}</b><small>${esc(dayShort(item.day))}</small></span>
          <span class="row-text"><b>${esc(item.name)}</b><small>«${esc(item.req ? item.req.why : "")}»</small></span></button>`).join("")}</div>` : ""}
      ${data.waiting.length ? `<h3 class="section">⏸ ${esc(t("cl_waiting"))}</h3>
        <div class="list">${data.waiting.map((item) => `<button class="row cl-row" type="button" data-act="place" data-key="${esc(keyOf(item))}">
          <span class="cl-time"><b>${esc(item.at)}</b><small>${esc(dayShort(item.day))}</small></span>
          <span class="row-text"><b>${esc(item.name)}</b><small>${esc(t("cl_pick_time"))}</small></span></button>`).join("")}</div>` : ""}
      ${segment(["day", "week", "month"], entry.mode)}
      ${nav(label, true, true, !inRange)}
      <button class="btn ghost cl-extra" type="button" data-act="extra">＋ ${esc(t("cl_extra"))}</button>
      ${body}
      <div class="list">
        ${row("classes", {}, `👥 ${t("cl_classes")}`, t("cl_classes_sub", { n: data.classes.filter((cls) => cls.active).length }))}
        ${row("hours", {}, `🕘 ${t("cl_hours")}`, hours.length ? hours.map((wd) => wdName(wd)).join(", ") : t("cl_day_off"))}
        ${row("holidays", {}, `🏖 ${t("cl_holidays")}`, (data.holiday_list || []).length ? data.holiday_list.slice(0, 2).map(holRange).join(", ") : t("cl_holidays_none"))}
      </div>`;
    const step = (n) => {
      haptic("tap");
      entry.anchor = entry.mode === "day" ? addDays(entry.anchor, n) : entry.mode === "week" ? addDays(entry.anchor, 7 * n) : addMonths(entry.anchor, n);
      show();
    };
    C.on({
      mode: (d) => { if (d.m !== entry.mode) { haptic("tap"); entry.mode = d.m; show(); } },
      prev: () => step(-1),
      next: () => step(1),
      today: () => { entry.anchor = today; show(); },
      openday: (d) => { haptic("tap"); entry.mode = "day"; entry.anchor = d.day; show(); },
      pick: (d) => { haptic("tap"); entry.mode = "day"; entry.anchor = d.day; show(); },
      item: (d) => { if (shown[d.key]) go("clItem", { key: d.key }); },
      place: (d) => { if (shown[d.key]) go("clMove", { id: shown[d.key].id }); },
      gap: (d) => go("clGap", { day: d.day, from: d.from, to: d.to }),
      // For the day on screen; in a week or a month with today in it, the first day with room.
      extra: () => go("clExtra", { day: entry.mode === "day" ? entry.anchor : inRange ? "" : entry.mode === "week" ? mondayOf(entry.anchor) : monthStart(entry.anchor) }),
      classes: () => go("clClasses"),
      hours: () => go("clHours"),
      holidays: () => go("clHolidays"),
    });
    if (fresh) {
      const node = [...view.querySelectorAll('[data-act="item"]')].find((one) => one.dataset.key === `${fresh.id}|0`);
      fresh = null;
      if (node) { node.classList.add("fresh"); node.scrollIntoView({ block: "center" }); }
    }
  }

  function teacherItem(entry, item) {
    title(t("cl_admin"));
    const cls = ((last && last.classes) || []).find((one) => one.id === item.cls) || { students: [] };
    const att = item.att || {};
    const who = [...new Set([...cls.students, ...Object.keys(att)])];
    const ahead = item.ot * 1000 > Date.now();   // its usual time is still to come
    const isOver = over(item);
    const request = item.st === "req" && item.req ? `<section class="cl-req">
        <p class="kicker">${esc(t("cl_req_from", { name: nameOf(item.req.by) }))}</p>
        <p class="cl-why">«${esc(item.req.why)}»</p>
        <div class="stack">
          <button class="btn" type="button" data-act="move">${esc(t("cl_approve_move"))}</button>
          <button class="btn ghost" type="button" data-act="approve">${esc(t("cl_approve_later"))}</button>
          <button class="btn ghost" type="button" data-act="decline">${esc(t("cl_decline"))}</button>
        </div></section>` : "";
    const marks = item.ghost || ["req", "post", "off"].includes(item.st) ? "" : `<h3 class="section">${esc(t("cl_attendance"))}</h3>
      <p class="fine">${esc(t("cl_att_legend"))}</p>
      <div class="list">${who.map((id) => `<div class="row static cl-att">
          <span class="row-text"><b>${esc(nameOf(id))} ${placeOf(id) ? FLAG[placeOf(id)] : ""}</b>${cls.students.includes(id) ? "" : `<small>${esc(t("cl_left"))}</small>`}</span>
          <span class="cl-marks">${["p", "e", "m"].map((m) => `<button class="cl-mark ${att[id] === m ? `on ${m}` : ""}" type="button" data-act="mark" data-who="${esc(id)}" data-m="${m}">${MARK[m]}</button>`).join("")}</span>
        </div>`).join("")}</div>`;
    // A postponed class can always get its new time; the others only change while they are still ahead.
    const buttons = [];
    if (item.st === "post" || (!isOver && item.st !== "req")) buttons.push(["move", "", "cl_move"]);
    if (!isOver && !["req", "post"].includes(item.st)) buttons.push(["postpone", "ghost", "cl_postpone"]);
    if (item.st === "post" || (!isOver && !["req", "off"].includes(item.st))) buttons.push(["cancel", "ghost", "cl_cancel"]);
    else if (item.extra && isOver && !item.ghost) buttons.push(["remove", "ghost", "cl_extra_del"]);
    if (["post", "moved", "off"].includes(item.st) && ahead) buttons.push(["restore", "ghost", item.extra ? "cl_extra_restore" : "cl_restore"]);
    view.innerHTML = `${card(item)}${request}${marks}
      <div class="stack">${buttons.map(([act, cls, key]) => `<button class="btn ${cls}" type="button" data-act="${act}">${esc(t(key))}</button>`).join("")}</div>`;
    const done = () => backTo("classes");
    C.on({
      mark: async (d, node) => {
        const value = att[d.who] === d.m ? null : d.m;
        node.disabled = true;
        try {
          await api("cl_mark", { occ: item.id, who: d.who, mark: value });
          if (value) att[d.who] = value; else delete att[d.who];
          item.att = att;
          forget();
          haptic("tap");
          show();
        } catch (error) {
          node.disabled = false;
          toast(errorText(error));
        }
      },
      move: () => go("clMove", { id: item.id }),
      approve: (d, node) => change("cl_decide", { occ: item.id, ok: true }, node, done),
      decline: (d, node) => confirmThen(t("cl_confirm_decline"), () => change("cl_decide", { occ: item.id, ok: false }, node, done)),
      postpone: (d, node) => confirmThen(t("cl_confirm_postpone"), () => change("cl_postpone", { occ: item.id }, node, done)),
      cancel: (d, node) => confirmThen(t("cl_confirm_cancel"), () => change("cl_cancel", { occ: item.id }, node, done)),
      remove: (d, node) => confirmThen(t("cl_extra_del_q"), () => change("cl_cancel", { occ: item.id }, node, done)),
      restore: (d, node) => change("cl_restore", { occ: item.id }, node, done),
    });
  }

  // ------------------------------------------------------------------ screens
  const VIEWS = {};

  VIEWS.classes = (params, entry) => (teacher() ? teacherView(entry) : soon() ? soonView() : studentView(entry));

  VIEWS.clItem = ({ key }, entry) => {
    const item = shown[key];
    if (!item) { back(); return; }
    if (teacher()) teacherItem(entry, item); else studentItem(entry, item);
  };

  /** The start times, every half hour, at which a class of `min` minutes fits into the free times. */
  const startsIn = (gaps, min) => gaps.flatMap(([from, to]) => {
    const list = [];
    for (let m = Math.ceil(toMin(from) / 30) * 30; m + min <= toMin(to); m += 30) list.push(hhmm(m));
    return list;
  });

  /** «Another time»: a date and a typed time, for where the times on offer don't reach. */
  const otherTime = (entry, { min, max, day, button, open }) => `<details class="cl-other" ${entry.other || open ? "open" : ""}><summary>${esc(t("cl_other_time"))}</summary>
        <div class="cl-other-row"><input type="date" id="clDate" min="${esc(min)}" max="${esc(max)}" value="${esc(entry.date || day || "")}">${timeBox(entry.typed, 'id="clTime"')}</div>
        <button class="btn" type="button" data-act="other">${esc(button)}</button>
      </details>`;
  function wireOther(entry) {
    const box = view.querySelector(".cl-other");
    let open = box.open;   // one drawn open tells so, too: only a tap counts
    box.addEventListener("toggle", () => { if (box.open !== open) { open = box.open; entry.other = open; } });
    $("clDate").addEventListener("change", (event) => { entry.date = event.target.value; });
    wireTime($("clTime"), (value) => { entry.typed = value; });
  }
  /** The date and the time typed there; null, and what is missing, when they aren't complete. */
  function readOther() {
    const day = $("clDate").value, typed = $("clTime").value, at = readTime(typed);
    if (day && at) return { day, at };
    toast(t(day && typed ? "cl_err_time" : "cl_err_when"));
    return null;
  }
  const showDay = () => { const on = view.querySelector(".cl-days .chip.on"); if (on) on.scrollIntoView({ inline: "center", block: "nearest" }); };

  // Where a class can go: the free start times of the next weeks (in the working hours, where it fits),
  // with the student's own time for a private class; or any other time typed in. A row of days, and the
  // times of the one picked (at first the class's own day, if it has free time).
  VIEWS.clMove = ({ id }, entry) => {
    title(t("cl_new_time"));
    loading(entry, () => api("cl_slots", { occ: id }), (data) => drawMove(entry, id, data));
  };

  function drawMove(entry, id, data) {
    const item = data.item;
    const was = item.st === "moved" && item.from ? item.from : { day: item.day, at: item.at };
    const days = [...new Set(data.offers.map((offer) => offer.day))];
    if (!days.includes(entry.day)) entry.day = days.includes(was.day) ? was.day : days[0];
    const flag = FLAG[data.place || "uz"];
    const slots = data.offers.filter((offer) => offer.day === entry.day);
    view.innerHTML = `<p class="lead">${esc(item.name)} · ${esc(t("cl_min", { n: item.min }))} · ${esc(t("cl_was", { when: `${dayShort(was.day)} ${was.at}` }))}</p>
      ${days.length ? `<div class="chips cl-days">${days.map((day) => `<button class="chip ${day === entry.day ? "on" : ""}" type="button" data-act="day" data-day="${day}">${esc(dayShort(day))}</button>`).join("")}</div>
        <section class="cl-offer"><b>${esc(dayLong(entry.day))}</b>
          <div class="chips wide">${slots.map((offer) => `<button class="chip cl-slot" type="button" data-act="pick" data-day="${offer.day}" data-at="${offer.at}">
            ${offer.at}${offer.their && offer.their !== offer.at ? `<small>${flag} ${offer.their}</small>` : ""}</button>`).join("")}</div></section>`
        : `<p class="fine">${esc(t("cl_no_offers"))}</p>`}
      ${otherTime(entry, { min: data.window[0], max: addDays(data.window[1], -1), button: t("cl_move_here") })}`;
    showDay();
    wireOther(entry);
    const moveTo = (day, at, node) => confirmThen(t("cl_confirm_move", { when: `${dayShort(day)} ${at}` }),
      () => change("cl_move", { occ: id, to: `${day}T${at}` }, node, () => backTo("classes")));
    C.on({
      day: (d) => { haptic("tap"); entry.day = d.day; drawMove(entry, id, data); },
      pick: (d, node) => moveTo(d.day, d.at, node),
      other: (d, node) => { const to = readOther(); if (to) moveTo(to.day, to.at, node); },
    });
  }

  // A free time tapped: which waiting class goes there, and when exactly; or an extra class on that day.
  VIEWS.clGap = ({ day, from, to }) => {
    title(t("cl_free"));
    const waiting = (last && last.waiting) || [];
    const fits = waiting.filter((item) => toMin(to) - toMin(from) >= item.min);
    const placeOfClass = (item) => {   // a private student's place, for their own time under each start
      const cls = ((last && last.classes) || []).find((one) => one.id === item.cls);
      return cls && cls.kind === "private" && cls.students[0] ? placeOf(cls.students[0]) : null;
    };
    const chip = (item, at, place) => {
      const theirs = uzTime(day, at, place);
      return `<button class="chip cl-slot" type="button" data-act="pick" data-id="${esc(item.id)}" data-at="${at}">${at}${theirs && theirs !== at ? `<small>${FLAG.uz} ${theirs}</small>` : ""}</button>`;
    };
    view.innerHTML = `<section class="cl-card"><p class="kicker">${esc(t("cl_free"))}</p><h2>${esc(dayLong(day))}</h2><p class="cl-card-time">${esc(from)}–${esc(to)}</p></section>
      ${fits.length ? `<p class="lead">${esc(t("cl_gap_pick"))}</p>${fits.map((item) => `<section class="cl-offer"><b>${esc(item.name)} · ${esc(t("cl_was", { when: `${dayShort(item.day)} ${item.at}` }))}</b>
          <div class="chips wide">${startsIn([[from, to]], item.min).map((at) => chip(item, at, placeOfClass(item))).join("")}</div></section>`).join("")}` : ""}
      <h3 class="section">${esc(t("cl_extra"))}</h3>
      <p class="fine">${esc(t("cl_extra_who"))}</p>
      ${whoList((last && last.classes) || [])}
      ${fits.length ? "" : `<p class="fine">${esc(t(waiting.length ? "cl_gap_none_fit" : "cl_gap_none"))}</p>`}`;
    C.on({
      ...whoActs({ day, from, to }),
      pick: (d, node) => confirmThen(t("cl_confirm_move", { when: `${dayShort(day)} ${d.at}` }),
        () => change("cl_move", { occ: d.id, to: `${day}T${d.at}` }, node, () => backTo("classes"))),
    });
  };

  // ---- an extra class: one time, on any day, on top of the weekly ones. First who: a private student or a
  // group, or any other DEUS student alone (also one from a group). Then when, like moving a class.
  const onlyExtra = (cls) => !cls.active && !cls.from;   // no weekly times: it is there for its extra classes
  const classRow = (act, cls, more) => row(act, { id: cls.id }, cls.label, dots(cls.kind === "group" ? t("cl_group_n", { n: cls.students.length }) : t("cl_private"), more), "",
    { text: cls.kind === "group" ? "👥" : "👤" });
  const choices = (classes) => [...classes.filter((cls) => cls.active), ...classes.filter(onlyExtra)];
  const whoList = (classes) => `<div class="list">${choices(classes).map((cls) => classRow("extracls", cls)).join("")}
    ${row("extrawho", {}, t("cl_extra_other"), t("cl_extra_other_sub"), "", { text: "＋" })}</div>`;
  const whoActs = (at) => ({   // at: {day}, or the free time tapped {day, from, to}
    extracls: (d) => go("clExtraTime", { cls: d.id, ...at }),
    extrawho: () => go("clExtraWho", at),
  });

  VIEWS.clExtra = ({ day }, entry) => {
    title(t("cl_extra"));
    loading(entry, teacherData, (data) => {
      view.innerHTML = `<p class="lead">${esc(t("cl_extra_who"))}</p>${whoList(data.classes)}`;
      C.on(whoActs({ day }));
    });
  };

  VIEWS.clExtraWho = (at, entry) => {
    title(t("cl_extra_other"));
    loading(entry, async () => {
      const [data, people] = await Promise.all([teacherData(), entry.people || api("cl_people").then((answer) => answer.people)]);
      entry.people = people;
      return data;
    }, (data) => {
      const listed = new Set(choices(data.classes).filter((cls) => cls.kind === "private").flatMap((cls) => cls.students));   // on the screen before
      const people = entry.people.filter((person) => !listed.has(person.id));
      const query = (entry.q || "").toLowerCase();
      const found = people.filter((person) => !query || person.name.toLowerCase().includes(query) || (person.username || "").toLowerCase().includes(query));
      const groups = (id) => data.classes.filter((cls) => cls.active && cls.kind === "group" && cls.students.includes(id)).map((cls) => cls.label).join(", ");
      view.innerHTML = `<p class="lead">${esc(t("cl_private"))}</p>
        ${people.length > 8 ? `<input class="cl-search" id="clSearch" type="search" placeholder="${esc(t("cl_search"))}" value="${esc(entry.q || "")}">` : ""}
        ${found.length ? `<div class="list">${found.map((person) => row("who", { id: person.id }, `${person.name} ${FLAG[person.place] || ""}`.trim(), groups(person.id) || (person.username ? `@${person.username}` : ""), "", { text: "👤" })).join("")}</div>`
          : `<p class="fine">${esc(t("cl_no_people"))}</p>`}`;
      const search = $("clSearch");
      if (search) search.addEventListener("input", () => { entry.q = search.value; const caret = search.selectionStart; show(); requestAnimationFrame(() => { const again = $("clSearch"); if (again) { again.focus(); again.setSelectionRange(caret, caret); } }); });
      C.on({ who: (d) => go("clExtraTime", { student: d.id, ...at }) });
    });
  };

  VIEWS.clExtraTime = (params, entry) => {
    title(t("cl_extra"));
    loading(entry, () => api("cl_room", { cls: params.cls, student: params.student, day: params.day }), (data) => drawExtra(entry, params, data));
  };

  /** When: three weeks of days with their free start times (a day off too, with the usual hours) for the length
   *  chosen; or any other time typed in - also one that is over: a class that was held and isn't in here yet.
   *  Opened from a free time in the schedule, only the starts in it, until a day is tapped. */
  function drawExtra(entry, params, data) {
    const min = entry.min || (entry.min = data.min);
    const starts = new Map(data.days.map((one) => [one.day, startsIn(one.free, min)]));
    if (!entry.day) {
      entry.day = starts.has(params.day) ? params.day : ([...starts].find(([, list]) => list.length) || [data.today])[0];
      if (params.from && entry.day === params.day) entry.gap = [params.from, params.to];
    }
    const whole = starts.get(entry.day) || [];
    const inGap = entry.gap ? whole.filter((at) => at >= entry.gap[0] && toMin(at) + min <= toMin(entry.gap[1])) : [];
    const list = inGap.length ? inGap : whole;
    const off = data.days.some((one) => one.day === entry.day && one.off);
    const their = (day, at) => {   // a private student's own time (Uzbekistan as long as they haven't said, like in Sophie's message)
      const time = data.kind === "private" ? uzTime(day, at, data.place || "uz") : "";
      return time && time !== at ? `${FLAG.uz} ${time}` : "";
    };
    view.innerHTML = `<div class="cl-extra-head">
        <span class="row-text"><b>${esc(data.name)}</b><small>${esc(data.kind === "group" ? t("cl_group_n", { n: data.n }) : t("cl_private"))}</small></span>
        <select id="clLength" aria-label="${esc(t("cl_extra_length"))}">${DURATIONS.map((n) => `<option value="${n}" ${n === min ? "selected" : ""}>${esc(t("cl_min", { n }))}</option>`).join("")}</select>
      </div>
      ${data.days.length ? `<div class="chips cl-days">${data.days.map((one) => `<button class="chip ${one.day === entry.day ? "on" : ""}" type="button" data-act="day" data-day="${one.day}">${esc(dayShort(one.day))}</button>`).join("")}</div>
        <section class="cl-offer"><b>${esc(dots(dayLong(entry.day), inGap.length ? entry.gap.join("–") : "", off ? t("cl_day_off") : ""))}</b>
          ${list.length ? `<div class="chips wide">${list.map((at) => `<button class="chip cl-slot" type="button" data-act="pick" data-at="${at}">${at}${their(entry.day, at) ? `<small>${their(entry.day, at)}</small>` : ""}</button>`).join("")}</div>`
            : `<p class="fine">${esc(t("cl_extra_full"))}</p>`}</section>` : ""}
      ${otherTime(entry, { min: data.window[0], max: data.window[1], day: entry.day, button: t("cl_extra_here"), open: !list.length })}`;
    showDay();
    wireOther(entry);
    const length = $("clLength");
    length.addEventListener("change", () => { entry.min = Number(length.value); drawExtra(entry, params, data); });
    const add = (day, at, node) => {
      if (day < data.window[0] || day > data.window[1]) { toast(windowText(...data.window)); return; }
      let gone = false;
      try { gone = germanMoment(day, at) <= Date.now(); } catch (e) { /* old phones: the bot knows */ }
      confirmThen(t(gone ? "cl_extra_q_past" : "cl_extra_q", { name: data.name, when: dots(`${dayShort(day)} ${at}`, their(day, at)) }),
        () => change("cl_extra", { cls: params.cls, student: params.student, to: `${day}T${at}`, min }, node, (answer) => { fresh = { id: answer.id, day: answer.day }; backTo("classes"); }));
    };
    C.on({
      day: (d) => { haptic("tap"); entry.day = d.day; entry.gap = entry.date = null; drawExtra(entry, params, data); },
      pick: (d, node) => add(entry.day, d.at, node),
      other: (d, node) => { const to = readOther(); if (to) add(to.day, to.at, node); },
    });
  }

  // ---- the classes: who, private or a group, and their weekly times
  function slotsText(slots) {
    if (!slots.length) return "";
    const same = slots.every((slot) => slot.at === slots[0].at && slot.min === slots[0].min);
    if (same) return `${slots.map((slot) => wdName(slot.wd)).join(", ")} ${slots[0].at} · ${t("cl_min", { n: slots[0].min })}`;
    return slots.map((slot) => `${wdName(slot.wd)} ${slot.at} (${slot.min})`).join(", ");
  }

  VIEWS.clClasses = (params, entry) => {
    title(t("cl_classes"));
    loading(entry, teacherData, (data) => {
      const open = data.classes.filter((cls) => cls.active);
      const extra = data.classes.filter(onlyExtra), ended = data.classes.filter((cls) => !cls.active && cls.from);
      const line = (cls) => classRow("cls", cls, slotsText(cls.slots));
      view.innerHTML = `<button class="btn" type="button" data-act="add">${esc(t("cl_new"))}</button>
        ${open.length ? `<div class="list">${open.map(line).join("")}</div>` : `<p class="fine center-text">${esc(t("cl_no_classes"))}</p>`}
        ${extra.length ? `<h3 class="section">${esc(t("cl_extra_only"))}</h3><div class="list">${extra.map(line).join("")}</div>` : ""}
        ${ended.length ? `<h3 class="section">${esc(t("cl_ended"))}</h3><div class="list faded">${ended.map(line).join("")}</div>` : ""}`;
      C.on({ add: () => go("clClass", {}), cls: (d) => go("clClass", { id: d.id }) });
    });
  };

  VIEWS.clClass = (params, entry) => {
    title(t(params.id ? "cl_edit" : "cl_new_title"));
    loading(entry, async () => {
      const [data, people] = await Promise.all([teacherData(), entry.people || api("cl_people").then((answer) => answer.people)]);
      entry.people = people;
      return data;
    }, (data) => drawEditor(params, entry, data));
  };

  function drawEditor(params, entry, data) {
    const cls = params.id ? data.classes.find((one) => one.id === params.id) : null;
    const today = data.today;
    if (!entry.draft) {
      entry.draft = cls ? { kind: cls.kind, name: cls.name, students: cls.students.slice(), slots: cls.slots.map((slot) => ({ ...slot })), from: cls.from > today ? cls.from : today }
        : { kind: "private", name: "", students: [], slots: [{ wd: 0, at: "15:00", min: 60 }], from: today };
    }
    const d = entry.draft;
    const own = entry.own || (entry.own = new Set(d.students));   // who was in it when the editor opened
    const query = (entry.q || "").toLowerCase();
    const people = entry.people.filter((person) => !query || person.name.toLowerCase().includes(query) || (person.username || "").toLowerCase().includes(query) || d.students.includes(person.id))
      .sort((a, b) => Number(own.has(b.id)) - Number(own.has(a.id)));   // the class's own first (a stable sort keeps the names in order)
    const person = (p) => {
      const on = d.students.includes(p.id);
      const known = data.people[p.id];
      return `<button class="row cl-person ${on ? "on" : ""}" type="button" data-act="who" data-id="${esc(p.id)}">
        <span class="cl-check">${on ? "✓" : ""}</span>
        <span class="row-text"><b>${esc(p.name)}</b>${p.username ? `<small>@${esc(p.username)}</small>` : ""}</span>
        ${known ? `<span class="cl-flag" data-act="flag" data-id="${esc(p.id)}">${(known.place && FLAG[known.place]) || "❔"}</span>` : ""}
      </button>`;
    };
    const slotRow = (slot, i) => `<div class="cl-slot-row">
        <select data-i="${i}" data-f="wd">${[0, 1, 2, 3, 4, 5, 6].map((wd) => `<option value="${wd}" ${slot.wd === wd ? "selected" : ""}>${esc(wdName(wd))}</option>`).join("")}</select>
        ${timeBox(slot.at, `data-i="${i}" data-t="at"`)}
        <select data-i="${i}" data-f="min">${DURATIONS.map((n) => `<option value="${n}" ${slot.min === n ? "selected" : ""}>${esc(t("cl_min", { n }))}</option>`).join("")}</select>
        ${d.slots.length > 1 ? `<button class="cl-x" type="button" data-act="unslot" data-i="${i}" aria-label="✕">✕</button>` : ""}
      </div>`;
    view.innerHTML = `
      ${segment(["private_kind", "group_kind"], `${d.kind}_kind`)}
      ${d.kind === "group" ? `<label class="cl-field"><span>${esc(t("cl_name"))}</span><input id="clName" maxlength="40" value="${esc(d.name)}" placeholder="A2 · Abend"></label>` : ""}
      <h3 class="section">${esc(t(d.kind === "group" ? "cl_students" : "cl_student"))}</h3>
      ${entry.people.length > 8 ? `<input class="cl-search" id="clSearch" type="search" placeholder="${esc(t("cl_search"))}" value="${esc(entry.q || "")}">` : ""}
      ${people.length ? `<div class="list cl-people">${people.map(person).join("")}</div>` : `<p class="fine">${esc(t("cl_no_people"))}</p>`}
      <h3 class="section">${esc(t("cl_times"))}</h3>
      <div class="cl-slots">${d.slots.map(slotRow).join("")}</div>
      <div class="chips wide">${d.slots.length < 7 ? `<button class="chip cl-add" type="button" data-act="addslot">${esc(t("cl_add_day"))}</button>` : ""}
        ${cls ? `<button class="chip cl-add" type="button" data-act="extra">＋ ${esc(t("cl_extra"))}</button>` : ""}</div>
      ${d.slots.length ? `<label class="cl-field"><span>${esc(t("cl_from"))}</span><input type="date" id="clFrom" value="${esc(d.from)}"></label>
      <p class="fine">${esc(t("cl_from_note"))}</p>
      <button class="btn" type="button" data-act="save">${esc(t("cl_save"))}</button>` : ""}
      ${cls && cls.active ? (entry.ending ? `<section class="cl-end">
          <label class="cl-field"><span>${esc(t("cl_end_q"))}</span><input type="date" id="clLast" value="${esc(today)}"></label>
          <button class="btn bad" type="button" data-act="endok">${esc(t("cl_end"))}</button></section>`
        : `<button class="btn ghost" type="button" data-act="end">${esc(t("cl_end"))}</button>`) : ""}`;
    for (const node of view.querySelectorAll("[data-f]")) {   // the day and the length
      node.addEventListener("change", () => { d.slots[Number(node.dataset.i)][node.dataset.f] = Number(node.value); });
    }
    for (const node of view.querySelectorAll("[data-t]")) wireTime(node, (value) => { d.slots[Number(node.dataset.i)].at = value; });
    const nameBox = $("clName"), fromBox = $("clFrom"), search = $("clSearch");
    if (nameBox) nameBox.addEventListener("input", () => { d.name = nameBox.value; });
    if (fromBox) fromBox.addEventListener("change", () => { d.from = fromBox.value || today; });
    if (search) search.addEventListener("input", () => { entry.q = search.value; const at = search.selectionStart; show(); const again = $("clSearch"); if (again) { again.focus(); again.setSelectionRange(at, at); } });
    C.on({
      mode: (x) => { d.kind = x.m === "group_kind" ? "group" : "private"; if (d.kind === "private") d.students = d.students.slice(0, 1); haptic("tap"); show(); },
      who: (x) => {
        haptic("tap");
        if (d.kind === "private") d.students = d.students[0] === x.id ? [] : [x.id];
        else d.students = d.students.includes(x.id) ? d.students.filter((id) => id !== x.id) : [...d.students, x.id];
        show();
      },
      flag: async (x) => {
        const next = (data.people[x.id] || {}).place === "uz" ? "de" : "uz";
        try {
          await api("cl_person", { id: x.id, place: next });
          data.people[x.id] = { ...(data.people[x.id] || {}), place: next };
          forget();
          haptic("tap");
          show();
        } catch (error) { toast(errorText(error)); }
      },
      addslot: () => { const lastSlot = d.slots[d.slots.length - 1] || { wd: 4, at: "15:00", min: 60 }; d.slots.push({ wd: (lastSlot.wd + 3) % 7, at: lastSlot.at, min: lastSlot.min }); show(); },
      extra: () => go("clExtraTime", { cls: params.id }),
      unslot: (x) => { d.slots.splice(Number(x.i), 1); show(); },
      save: (x, node) => {
        if (!d.students.length) { toast(t("cl_err_students")); return; }
        if (d.kind === "group" && !d.name.trim()) { toast(t("cl_err_name")); return; }
        const wrong = d.slots.findIndex((slot) => !readTime(slot.at));
        if (wrong >= 0) {
          const box = view.querySelector(`[data-t][data-i="${wrong}"]`);
          if (box) { box.classList.add("bad"); box.focus(); }
          toast(t("cl_err_time"));
          return;
        }
        d.slots.forEach((slot) => { slot.at = readTime(slot.at); });
        change("cl_class", { class: { ...d, id: params.id || undefined } }, node, () => { last = null; entry.draft = null; back(); });
      },
      end: () => { entry.ending = true; show(); },
      endok: (x, node) => {
        const lastDay = $("clLast").value;
        if (!lastDay) return;
        confirmThen(t("cl_end_confirm", { date: dayShort(lastDay) }), () => change("cl_end", { id: params.id, last: lastDay }, node, () => { last = null; back(); }));
      },
    });
  }

  // ---- the working hours: the free time is shown inside them
  VIEWS.clHours = (params, entry) => {
    title(t("cl_hours"));
    loading(entry, teacherData, (data) => {
      const hours = entry.hours || (entry.hours = Object.fromEntries([0, 1, 2, 3, 4, 5, 6].map((wd) => [String(wd), data.hours[String(wd)] ? data.hours[String(wd)].slice() : null])));
      view.innerHTML = `<p class="lead">${esc(t("cl_hours_note"))}</p>
        <div class="list">${[0, 1, 2, 3, 4, 5, 6].map((wd) => {
          // A day: its name and a switch (on: a working day), its hours under them.
          const value = hours[String(wd)];
          return `<div class="row static cl-hours-row"><b>${esc(wdName(wd, "long"))}</b>
            <button class="cl-switch" type="button" data-act="toggle" data-wd="${wd}" role="switch" aria-checked="${Boolean(value)}" aria-label="${esc(t("cl_work"))}"><span class="switch ${value ? "on" : ""}"><i></i></span></button>
            ${value ? `<span class="cl-hours-pair">${timeBox(value[0], `data-wd="${wd}" data-k="0"`)}<span>–</span>${timeBox(value[1], `data-wd="${wd}" data-k="1"`)}</span>`
              : `<span class="fine cl-hours-pair">${esc(t("cl_day_off"))}</span>`}</div>`;
        }).join("")}</div>
        <button class="btn" type="button" data-act="save">${esc(t("cl_save"))}</button>`;
      for (const node of view.querySelectorAll("[data-k]")) wireTime(node, (value) => { hours[node.dataset.wd][Number(node.dataset.k)] = value; });
      C.on({
        toggle: (d) => { hours[d.wd] = hours[d.wd] ? null : ["08:00", "20:00"]; haptic("tap"); show(); },
        save: (d, node) => {
          const clean = {};
          for (const [wd, value] of Object.entries(hours)) {
            const pair = value ? value.map(readTime) : null;
            if (pair && (!pair[0] || !pair[1] || pair[0] >= pair[1])) {
              const box = view.querySelector(`[data-wd="${wd}"][data-k="${pair[0] ? 1 : 0}"]`);
              if (box) { box.classList.add("bad"); box.focus(); }
              toast(t(pair[0] && pair[1] ? "cl_err_hours" : "cl_err_time"));
              return;
            }
            clean[wd] = pair;
          }
          change("cl_hours", { hours: clean }, node, () => { last = null; entry.hours = null; back(); });
        },
      });
    });
  };

  // ---- holidays: one day or several; their classes leave the schedule (the students' too), and the
  // students who had one then get a message. Taken away, the classes are back.
  VIEWS.clHolidays = (params, entry) => {
    title(t("cl_holidays"));
    loading(entry, teacherData, (data) => {
      const today = data.today;
      const draft = entry.hol || (entry.hol = { from: today, to: today });
      const list = data.holiday_list || [];
      const days = (one) => Math.round((Date.parse(one.to) - Date.parse(one.from)) / 86400000) + 1;
      view.innerHTML = `<p class="lead">${esc(t("cl_hol_note"))}</p>
        ${list.length ? `<div class="list">${list.map((one) => `<div class="row static cl-hol-row">
            <span class="row-text"><b>🏖 ${esc(holRange(one))}</b><small>${esc(holLabel(one))} · ${esc(t("cl_hol_days", { n: days(one) }))}</small></span>
            <button class="cl-x" type="button" data-act="del" data-from="${esc(one.from)}" aria-label="✕">✕</button>
          </div>`).join("")}</div>` : `<p class="fine center-text">${esc(t("cl_holidays_none"))}</p>`}
        <h3 class="section">${esc(t("cl_hol_add"))}</h3>
        <label class="cl-field"><span>${esc(t("cl_hol_from"))}</span><input type="date" id="clHolFrom" min="${esc(today)}" value="${esc(draft.from)}"></label>
        <label class="cl-field"><span>${esc(t("cl_hol_to"))}</span><input type="date" id="clHolTo" min="${esc(draft.from)}" value="${esc(draft.to)}"></label>
        <button class="btn" type="button" data-act="add">${esc(t("cl_hol_add_btn"))}</button>`;
      const fromBox = $("clHolFrom"), toBox = $("clHolTo");
      fromBox.addEventListener("change", () => {
        draft.from = fromBox.value || today;
        if (draft.to < draft.from) { draft.to = draft.from; toBox.value = draft.to; }   // one day unless more is chosen
        toBox.min = draft.from;
      });
      toBox.addEventListener("change", () => { draft.to = toBox.value || draft.from; });
      C.on({
        add: (d, node) => {
          if (!draft.from || !draft.to || draft.to < draft.from || draft.to < today) { toast(t("cl_err_holiday_dates")); return; }
          const one = { from: draft.from, to: draft.to };
          confirmThen(t("cl_hol_confirm", { dates: holRange(one) }),
            () => change("cl_holiday", one, node, () => { last = null; entry.hol = null; show(); }));
        },
        del: (d, node) => {
          const one = list.find((item) => item.from === d.from);
          if (one) confirmThen(t("cl_hol_del_confirm", { dates: holRange(one) }), () => change("cl_holiday_del", { from: one.from }, node, () => { last = null; show(); }));
        },
      });
    });
  };

  // ------------------------------------------------------------------ the home screen
  /** Not in a class yet: the schedule is coming (also the screen a link to the schedule opens). */
  const soonCard = () => `<div class="cl-home soon">
      <span class="cl-home-icon">📅</span>
      <span class="cl-home-text"><span class="kicker">${esc(t("cl_title"))}</span><b>${esc(t("wk_soon"))}</b><small>${esc(t("cl_soon_sub"))}</small></span>
    </div>`;
  function soonView() {
    title(t("cl_title"));
    view.innerHTML = soonCard();
  }

  /** Above the tiles: the student's next class (or the question where they live); the teacher's day. */
  function homeCard(me) {
    const info = me.classes;
    if (!info) return "";
    if (info.soon) return soonCard();
    if (info.teacher) {
      const extra = [info.requests ? `🔁 ${t("cl_requests_n", { n: info.requests })}` : "", info.waiting ? `⏸ ${t("cl_waiting_n", { n: info.waiting })}` : ""].filter(Boolean);
      return `<button class="cl-home ${info.requests ? "asked" : ""}" type="button" data-act="classes">
        <span class="cl-home-icon">📅</span>
        <span class="cl-home-text"><span class="kicker">${esc(t("cl_admin"))}</span><b>${esc(t("cl_today_n", { n: info.today }))}</b>${extra.length ? `<small>${esc(extra.join(" · "))}</small>` : ""}</span>
      </button>`;
    }
    const next = info.next;
    let main = t("cl_none_soon"), sub = "";
    if (!info.place) { main = t("cl_place_q_title"); sub = t("cl_place_home"); }
    else if (next) {
      const today = deviceToday();
      const when = next.day === today ? t("cl_today") : next.day === addDays(today, 1) ? t("cl_tomorrow") : dayLong(next.day);
      main = t("cl_at", { day: when, time: next.at });
      sub = [kindText(next), statusText(next)].filter(Boolean).join(" · ");
    }
    return `<button class="cl-home" type="button" data-act="classes">
      <span class="cl-home-icon">📅</span>
      <span class="cl-home-text"><span class="kicker">${esc(t(info.place && next ? "cl_next" : "cl_title"))}</span><b>${esc(main)}</b>${sub ? `<small>${esc(sub)}</small>` : ""}
        ${info.place && info.holiday ? `<small class="cl-home-hol">🏖 ${esc(holLabel(info.holiday))} · ${esc(holRange(info.holiday))}</small>` : ""}</span>
    </button>`;
  }

  D.course({
    id: "classes",
    views: VIEWS,
    kept: ["classes"],
    placeOk: () => Boolean(state.me.classes) && !soon(),
    tile: () => "",
    card: homeCard,
  });
})();
