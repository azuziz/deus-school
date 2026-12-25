// The made-up student and what the app's questions get as an answer (server.mjs hands them over).
// Every device that logs in gets a student of its own, kept in memory: progress adds up while the server runs
// and is gone after a restart or /mock/reset. The numbers only have to look right on the screen; the real rules
// (points, streak, which lesson opens when) live in the bot.
import crypto from "node:crypto";
import zlib from "node:zlib";
import { THEMES, VERBS, GRAMMAR_LEVELS, GRAMMAR_TOPICS, PREPOSITION_ITEMS, LEARNERS, PHRASES, CLUB_IDEAS, TALK_TOPICS, TALK_FEEDBACK } from "./data.mjs";

const LANGS = ["ru", "uz", "en", "de"];
const PASS = 80;
const DAY = 86400;
const now = () => Math.floor(Date.now() / 1000);
const isoDay = (back = 0) => new Date(Date.now() - back * DAY * 1000).toISOString().slice(0, 10);

const STEPS = ["cards", "links", "rev", "articles", "blitz", "typing", "test"];
const LEVELS = [["a1_1", "A1.1"], ["a1_2", "A1.2"], ["a2_1", "A2.1"], ["a2_2", "A2.2"], ["b1_1", "B1.1"]];
const HERE = "a2_1";        // the level Dilnoza is in; the ones before it are done
const LESSONS = 6;

const BELL = ["Маяк ещё не горит. (Это пример.)", "Mayoq hali yonmadi. (Bu misol.)", "The lighthouse is still dark. (This is an example.)", "Der Leuchtturm ist noch dunkel. (Das ist ein Beispiel.)"];
const newTicket = () => `${crypto.randomBytes(32).toString("base64url")}.${crypto.randomBytes(32).toString("base64url")}`;

export const WHO = ["student", "guest", "new", "teacher"];

export class Student {
  /** `who`: "student" (Dilnoza), "guest" (not at DEUS), "new" (first start: name, level, goal), "teacher". */
  constructor(who, language) {
    this.who = WHO.includes(who) ? who : "student";
    this.language = LANGS.includes(language) ? language : "ru";
    this.name = this.who === "guest" ? "Aziza" : this.who === "teacher" ? "Sophie" : "Dilnoza";
    const fresh = this.who === "new";
    this.about = { name: this.name, level: fresh ? null : "a2", deus_level: fresh ? null : HERE, target: fresh ? null : "b2", hide_name: false, done: !fresh };
    this.streak = fresh ? 0 : 9;
    this.bestStreak = fresh ? 0 : 14;
    this.sparks = fresh ? 0 : 2;
    this.today = 0;            // exercises done today
    this.bell = { asked: false, phone: false, sub: null };   // the evening reminder: was the question put, does this phone do it, an iPhone's address
    this.ticket = newTicket();
    this.xpWeek = fresh ? 0 : 60;
    this.xpTotal = fresh ? 0 : 480;
    this.decks = fresh ? 0 : 12;
    this.nudge = true;
    this.best = {};            // "a2_1:4" -> { cards: 100, ... }
    this.mixes = {};
    this.finals = {};
    this.learned = fresh ? [] : [1];
    this.mistakes = fresh ? [] : ["niesen", "purzeln"];
    this.grammar = fresh ? {} : { demo_a2_1: { best: 83 } };
    this.ladder = { art: {}, praep: {} };
    this.vocab = {};
    this.stars = [];
    this.votes = [];
    this.ownIdea = null;
    this.seen = new Set();     // results already counted (their rid)
    this.talk = null;          // DEUS Sprechen: the talk going on
    this.talks = [];
    this.sprIntroSeen = false;
    this.chat = [];
    this.phrases = [];
    if (!fresh) {
      for (const [id] of LEVELS.slice(0, LEVELS.findIndex(([level]) => level === HERE))) {
        for (let k = 1; k <= LESSONS; k += 1) this.best[`${id}:${k}`] = { test: 88 };
      }
      for (let k = 1; k <= 3; k += 1) this.best[`${HERE}:${k}`] = { cards: 100, links: 92, rev: 100, articles: 90, blitz: 85, typing: 83, test: 87 };
      this.best[`${HERE}:4`] = { cards: 100 };
      this.talks = [4, 2].map((back, i) => ({ at: now() - back * DAY, topic: i, total: 68 + 6 * i }));
    }
  }

  get isStudent() { return this.who !== "guest"; }
  text(row) { return row[LANGS.indexOf(this.language)] || row[0]; }

  // ---- progress
  /** An exercise is done: points, and the first one of a day lights the fire. */
  reward(right, total) {
    const percent = total ? Math.round((100 * right) / total) : 0;
    const xp = !total ? 10 : percent === 100 ? 20 : percent >= PASS ? 15 : 10;
    const first = this.today === 0;
    this.today += 1;
    this.decks += 1;
    this.xpWeek += xp;
    this.xpTotal += xp;
    if (first) { this.streak += 1; this.bestStreak = Math.max(this.bestStreak, this.streak); }
    return { xp, xp_week: this.xpWeek, xp_total: this.xpTotal, today: this.today, goal: 1, goal_reached_now: first, streak: this.streak,
      shields: this.sparks, shield_used: 0, shield_won: false, ahead: this.ahead() };
  }

  ahead() { return Math.round((100 * LEARNERS.filter(([, xp]) => xp < this.xpWeek).length) / LEARNERS.length); }

  progress() {
    const date = new Date(), year = date.getFullYear(), month = date.getMonth(), today = date.getDate();
    const fire = [];
    for (let day = Math.max(1, today - this.streak); day < today; day += 1) if (day !== today - 5) fire.push(day);
    if (this.today) fire.push(today);
    const level = this.levels().find((item) => item.id === (this.about.deus_level || HERE));
    const passed = level.lessons.filter((lesson) => lesson.passed).length;
    const next = LEVELS[LEVELS.findIndex(([id]) => id === level.id) + 1];
    const top = [...LEARNERS.map(([name, xp, crowns]) => ({ name, xp, me: false, crowns })), { name: this.name, xp: this.xpWeek, me: true, crowns: 1 }]
      .sort((one, two) => two.xp - one.xp).slice(0, 5);
    return {
      streak: this.streak, streak_best: this.bestStreak, practised_today: this.today > 0, missed: 0, decks: this.decks,
      level: this.about.level, target: this.about.target, level_check: null, tests: 1, tests_best: 87, certificate: false,
      game: { today: this.today, goal: 1, xp_week: this.xpWeek, xp_total: this.xpTotal, shields: this.sparks, spark_every: 7, spark_max: 5,
        ahead: this.ahead(), boost: { tasks: 2, ahead: Math.min(95, this.ahead() + 15) } },
      path: this.isStudent && this.about.done ? {
        id: level.id, label: level.label, chosen: true, lessons: LESSONS, passed, next_lesson: Math.min(LESSONS, passed + 1), next: next ? next[1] : null,
        pace: { name: "golden", classes: 7, per_day: 0.3 }, days_left: 3 * (LESSONS - passed), week: { passed: 1, golden: 2, turbo: 4 },
      } : null,
      calendar: { month: `${year}-${String(month + 1).padStart(2, "0")}`, first_weekday: (new Date(year, month, 1).getDay() + 6) % 7, days: new Date(year, month + 1, 0).getDate(),
        today, fire, spark: today > 5 && this.streak >= 5 ? [today - 5] : [] },
      top,
      medals: { rows: [{ place: 1, name: "Eule", xp: 140, me: false, run: 2 }, { place: 2, name: this.name, xp: 95, me: true, run: 0 }, { place: 3, name: "Fuchs", xp: 80, me: false, run: 0 }], crown_run: 3 },
      medal_count: { gold: 1, silver: 2, bronze: 1 }, crowns: 1, minutes: 42 + 3 * this.today,
    };
  }

  // ---- the evening reminder on the phone (app/today.js; the shape is described there and in app/platform.js, every number and word here is made up)
  /** `app`: "iphone", "android" or "web"; `push`: the key for an iPhone's address; `asked`: act as if the question was put on another day. */
  remind({ app, push, asked }) {
    const midnight = Math.floor(now() / DAY) * DAY, at = midnight + 14 * 3600, done = this.today > 0, { phone, sub } = this.bell;   // 14:00 UTC: 19:00 in Tashkent
    const place = !this.nudge ? "off" : phone ? "phone" : "telegram";
    const day = { date: isoDay(), done, streak: this.streak, sparks: this.sparks, until: midnight + DAY };
    // Android reminds by itself from a list, one a day; an iPhone gets a push at that moment, so its list is empty
    const list = (from) => (place === "phone" && app === "android" ? [0, 1, 2, 3].slice(from).map((ahead) => ({ at: at + ahead * DAY, kind: "nudge", text: this.text(BELL), open: "wk" })) : []);
    return {
      place, asked: Boolean(asked) || this.bell.asked, ticket: this.ticket, lang: this.language, time: done || at < now() ? at + DAY : at, day,
      next: this.isStudent ? { open: "wk", text: "Wortkiste · Lektion 4" } : { open: "", text: "" }, plan: list(done ? 1 : 0),
      ...(done ? {} : { then: { day: { ...day, done: true, streak: this.streak + 1 }, plan: list(1) } }),
      ...(app === "iphone" ? { push, ...(place === "phone" && !sub ? { lost: true } : {}) } : {}),
    };
  }
  /** The choice, or «the question was seen» ({asked: true}). null: this phone can't, or that isn't a choice. */
  setBell({ place, asked, sub }, app) {
    if (!["telegram", "phone", "off"].includes(place) && asked !== true) return null;
    if (place === "phone" && (app === "iphone" ? !(sub && /^https:\/\//.test(sub.endpoint) && sub.keys) : app !== "android")) return null;
    this.bell.asked = true;
    if (place) {
      this.nudge = place !== "off";
      Object.assign(this.bell, { phone: place === "phone", sub: place === "phone" && sub ? sub : null });
    }
    return true;
  }
  /** Logged out: the phone's ticket is good for nothing any more, and its address is forgotten. */
  hush() { this.ticket = newTicket(); Object.assign(this.bell, { phone: false, sub: null }); }

  // ---- Wortkiste
  levels() {
    return LEVELS.map(([id, label], at) => {
      const ready = at < LEVELS.length - 1;   // the last one is «coming soon»
      const lessons = [];
      for (let k = 1; k <= LESSONS; k += 1) {
        const best = this.best[`${id}:${k}`] || {};
        const before = this.best[`${id}:${k - 1}`];
        const scores = Object.entries(best).filter(([step]) => !["cards", "rev"].includes(step)).map(([, value]) => value);
        lessons.push({ n: k, label: `Lektion ${k}`, words: 8, open: k === 1 || Boolean(before && Object.entries(before).some(([step, value]) => !["cards", "rev"].includes(step) && value >= PASS)),
          passed: scores.some((value) => value >= PASS), best, steps: STEPS });
      }
      const done = lessons.filter((lesson) => lesson.passed).length;
      const mix = (mixId, kind, from, to, size) => ({ id: mixId, kind, after: to, from, to, size, open: done >= to, best: this.mixes[`${id}:${mixId}`] ?? null });
      return { id, label, german: false, ready, lessons, mixes: [mix("m1", "mix", 1, 3, 10), mix("m2", "big", 1, 6, 15)],
        final: { open: done >= LESSONS, best: this.finals[id] ?? null, size: 15 } };
    });
  }

  words(lesson) {
    const theme = THEMES[(lesson - 1) % THEMES.length];
    return theme.words.map((word) => ({ ...word, tr: this.text(word.tr) }));
  }

  mixed(count) {
    const all = THEMES.flatMap((theme) => theme.words);
    return all.sort(() => Math.random() - 0.5).slice(0, count).map((word) => ({ ...word, tr: this.text(word.tr) }));
  }

  // ---- everything the app reads when it starts
  start() {
    const teacher = this.who === "teacher", student = this.isStudent;
    return {
      name: this.name, about: this.about, teacher, language: this.language, languages: ["ru", "uz", "de", "en"], student,
      booster: student ? "student" : null, booster_until: null, sprechen: student, premium: this.premium(),
      settings: this.settings(), progress: this.progress(),
      verbs: { parts: this.verbParts(), learned: this.learned, mistakes: this.mistakes, supertest: 10 },
      grammar: { levels: GRAMMAR_LEVELS, topics: this.grammarTopics(), done: this.grammar },
      vocab: { topics: THEMES.map((theme) => ({ id: theme.id, name: theme.name, pos: this.vocab[theme.id] || 0, total: theme.words.length })), set: 4 },
      wortkiste: { levels: this.levels(), pass: PASS },
      lid: { open: false }, familie: null, kaskade: null, classes: student && !teacher ? { soon: true } : null,
      ladder: { art: this.ladderState("art"), praep: this.ladderState("praep") },
    };
  }

  settings() { return { nudge: this.nudge, nudge_time: "19:00" }; }
  premium() {
    return { eur: 20, stars: 1000, som: 280000, card: false, until: null, claimed: false, offer: null, student: { was: 40, off: 50 },
      students: { eur: 20, stars: 1000, som: 280000, off: 50 }, regular: 40 };
  }
  verbParts() {
    return [1, 2, 3].map((part) => {
      const verbs = VERBS.filter((verb) => verb.part === part);
      return { part, count: verbs.length, first: verbs[0].inf, last: verbs[verbs.length - 1].inf };
    });
  }
  grammarTopics() { return GRAMMAR_TOPICS.map((topic) => ({ id: topic.id, level: topic.level, title: this.text(topic.title), tasks: 6 })); }

  // ---- Artikel and Präpositionen, round by round
  ladderState(game) {
    const bests = this.ladder[game];
    let open = true, current = null;
    const levels = ["a1", "a2", "b1", "b2", "c1", "c2"].map((id) => {
      const rounds = [1, 2, 3, 4].map((round) => {
        const best = bests[`${id}:${round}`] ?? null;
        const row = { n: round, best, open };
        if (open && !(best >= PASS) && !current) current = { level: id, round };
        open = open && best >= PASS;
        return row;
      });
      return { id, rounds, done: rounds.every((round) => round.best >= PASS) };
    });
    return { levels, current: current || { level: "c2", round: 4 }, pass: PASS };
  }
  ladderItems(game) {
    if (game === "praep") return PREPOSITION_ITEMS.map(([q, options, answer, solution], i) => ({ id: `p${i}`, q, sub: "", options, answer, rule: null, solution, hint: "" }));
    const nouns = THEMES.flatMap((theme) => theme.words).filter((word) => word.noun).sort(() => Math.random() - 0.5).slice(0, 8);
    return nouns.map((word) => ({ id: word.noun, q: word.noun, sub: this.text(word.tr), options: ["der", "die", "das"], answer: ["der", "die", "das"].indexOf(word.article), rule: null, solution: word.head }));
  }

  // ---- DEUS Sprechen
  sprState() {
    const talkRow = ({ at, topic, total }) => ({ at, level: "b1", topic: TALK_TOPICS[topic][0], scores: { inhalt: total + 4, grammatik: total - 5, wortschatz: total, kohaerenz: total + 2, aussprache: total + 1, gesamt: total } });
    if (this.talk && this.talk.sent && now() - this.talk.sent > 12) {   // Sophie has listened
      this.talks.push({ at: now(), topic: this.talk.topic, total: 78 });
      this.talk = null;
      this.chat = [];
    }
    const rows = this.talks.map(talkRow), last = rows[rows.length - 1];
    const topics = TALK_TOPICS.map(([title], i) => ({ id: `t${i}`, title, done: this.talks.some((talk) => talk.topic === i) }));
    const week = this.talks.filter((talk) => now() - talk.at < 7 * DAY).length;
    const level = (n, open) => ({ n, key: n === 1 ? "b1" : "b2", open, talks: open ? rows.length : 0, best: open && rows.length ? Math.max(...rows.map((row) => row.scores.gesamt)) : null,
      last: open && last ? last.scores.gesamt : null, next: topics.filter((topic) => !topic.done).map((topic) => topic.id).slice(0, 3), topics });
    return {
      session: this.talkNow(),
      history: rows.slice().reverse().map((row) => ({ ...row, focus: "von einem Ort zum anderen: mit sein", text: TALK_FEEDBACK })),
      reminder: last ? { focus: "von einem Ort zum anderen: mit sein", practice: 2, frequent: [] } : null,
      program: { started: now() - 5 * DAY, week: 1, weeks: 12, month: 1, target: 4, topics: topics.map((topic) => ({ ...topic, level: "b1" })), done: week, week_ends: now() + 3 * DAY, finished: false, left: 44 },
      forecast: last ? { current: last.scores.gesamt, predicted: rows.length > 2 ? 84 : null, talks: rows.length, criteria: last.scores } : null,
      levels: { level: 1, pass: PASS, levels: [level(1, true), level(2, false)], offer: null, one: { total: 85, good: PASS, talks: 3, strong: 0 }, avg: { avg: null, talks: 0, need: 3 },
        cert: null, name: this.name, can_up: false, stay: false, week: { done: week, target: 4, ends: now() + 3 * DAY, bonus: false, full: false }, series: rows },
      intro_seen: this.sprIntroSeen, left: 5, per_day: 5, prep: 900, record: 600, strict_from: 4, talks: rows.length, now: now(),
    };
  }
  talkNow() {
    if (!this.talk) return null;
    const [title, points] = TALK_TOPICS[this.talk.topic];
    return { topic: { id: `t${this.talk.topic}`, title, points }, level: "b1", info: { exam: "Beispiel", part: "Teil 2", minutes: 4, allowed: 240 }, stage: this.talk.stage,
      started: this.talk.started, prep_end: this.talk.prepEnd, deadline: this.talk.deadline || 0, via: this.talk.via || null, sent: Boolean(this.talk.sent), strict: false, overtime: 60, phrases: this.phrases };
  }
}

// ---- the questions the app asks. Each gets (student, body) and gives the answer, or [status, answer].
const norm = (text) => String(text || "").trim().toLowerCase().replace(/\s+/g, " ").replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue").replace(/ß/g, "ss");
const bad = [400, { error: "bad request" }];
const locked = [403, { error: "locked" }];
const score = (body) => (Number.isInteger(body.right) && Number.isInteger(body.total) && body.total > 0 && body.right >= 0 && body.right <= body.total ? Math.round((100 * body.right) / body.total) : null);
const keepBest = (table, key, percent) => { table[key] = Math.max(table[key] ?? 0, percent); };

export const ACTIONS = {
  start: (s) => s.start(),
  content: () => ({
    verbs: VERBS,
    articles: THEMES.flatMap((theme) => theme.words).filter((word) => word.noun).slice(0, 12).map((word) => ({ noun: word.noun, article: word.article, en: word.tr[2] })),
    prepositions: [["auf", "Wechselpräposition", "auf dem Leuchtturm"], ["aus", "Dativ", "aus der Backstube"], ["ohne", "Akkusativ", "ohne die Strickleiter"], ["seit", "Dativ", "seit dem Trödelmarkt"]].map(([word, kase, example]) => ({ word, case: kase, example })),
  }),
  usage: () => ({ ok: true }),
  settings_set: (s, body) => { s.nudge = Boolean(body.nudge); return s.settings(); },
  set_language: (s, body) => {
    if (!LANGS.includes(body.language)) return bad;
    s.language = body.language;
    return { language: s.language, grammar_topics: s.grammarTopics() };
  },
  about_set: (s, body) => {
    const name = String(body.name || "").trim().slice(0, 40);
    if (!name) return bad;
    const deus = LEVELS.some(([id]) => id === body.deus_level) ? body.deus_level : s.about.deus_level;
    s.name = name;
    s.about = { name, level: body.level || (deus ? deus.slice(0, 2) : null), deus_level: deus, target: body.target || null, hide_name: Boolean(body.hide_name), done: true };
    return { about: s.about, name, progress: s.progress(), wortkiste: { levels: s.levels(), pass: PASS } };
  },
  feedback: () => ({ sent: true }),

  // Wortkiste
  wk_lesson: (s, body) => (s.isStudent ? { words: s.words(Number(body.lesson) || 1) } : locked),
  wk_result: (s, body) => {
    const percent = score(body);
    if (percent == null || !STEPS.includes(body.step)) return bad;
    const best = s.best[`${body.level}:${body.lesson}`] || (s.best[`${body.level}:${body.lesson}`] = {});
    keepBest(best, body.step, percent);
    const reward = s.reward(body.right, body.total);
    return { levels: s.levels(), progress: s.progress(), reward };
  },
  wk_mix: (s) => (s.isStudent ? { words: s.mixed(10) } : locked),
  wk_mix_result: (s, body) => {
    const percent = score(body);
    if (percent == null) return bad;
    keepBest(s.mixes, `${body.level}:${body.mix}`, percent);
    const reward = s.reward(body.right, body.total);
    return { levels: s.levels(), progress: s.progress(), reward };
  },
  wk_final: (s) => (s.isStudent ? { words: s.mixed(15) } : locked),
  wk_final_result: (s, body) => {
    const percent = score(body);
    if (percent == null) return bad;
    keepBest(s.finals, body.level, percent);
    const reward = s.reward(body.right, body.total);
    return { levels: s.levels(), progress: s.progress(), reward };
  },
  wk_place: (s, body) => {
    for (let k = 1; k < Number(body.lesson); k += 1) s.best[`${body.level}:${k}`] = { test: PASS, ...s.best[`${body.level}:${k}`] };
    return { levels: s.levels() };
  },
  wk_flag: () => ({ sent: true }),

  // verbs, and the older two decks
  deck_done: (s, body) => {
    if (body.kind === "verbs" && body.part && !s.learned.includes(body.part)) s.learned = [...s.learned, body.part].sort();
    if (body.kind === "mistakes") s.mistakes = [];
    const reward = s.reward(body.right || 0, body.total || 0);
    return { progress: s.progress(), reward, learned: s.learned };
  },
  verb_check: (s, body) => {
    const verb = VERBS.find((item) => item.inf === body.inf);
    if (!verb) return bad;
    const meaning = norm(body.translation).replace(/^to /, "");
    return {
      correct: { praeteritum: norm(body.praeteritum) === norm(verb.praet), perfekt: norm(body.perfekt) === norm(verb.perf),
        translation: Boolean(meaning) && [verb.en.replace(/^to /, ""), verb.ru].map(norm).includes(meaning) },
      typo: null, solution: { praet: verb.praet, perf: verb.perf, en: verb.en, ru: verb.ru },
    };
  },

  // grammar
  grammar_topic: (s, body) => {
    const topic = GRAMMAR_TOPICS.find((item) => item.id === body.id);
    if (!topic) return bad;
    return { id: topic.id, level: topic.level, title: s.text(topic.title), title_de: topic.title_de, rule: s.text(topic.page.rule), table: topic.page.table, examples: topic.page.examples, related: [] };
  },
  grammar_round: (s, body) => {
    const topic = GRAMMAR_TOPICS.find((item) => item.id === body.id);
    return topic ? { tasks: topic.page.tasks.map(([q, options, answer, solution]) => ({ q, options, answer, hint: "", solution })) } : bad;
  },
  grammar_result: (s, body) => {
    const percent = score(body);
    if (percent == null) return bad;
    s.grammar[body.id] = { best: Math.max((s.grammar[body.id] || {}).best || 0, percent) };
    const reward = s.reward(body.right, body.total);
    return { done: s.grammar, progress: s.progress(), reward };
  },

  // the Booster, the dictionary, the ladder games, the exam phrases, the club
  vocab_set: (s, body) => {
    const theme = THEMES.find((item) => item.id === body.id);
    if (!theme) return bad;
    if (!s.isStudent) return { locked: true, entries: [], pos: 0, total: theme.words.length };
    const from = (s.vocab[theme.id] || 0) % theme.words.length;
    s.vocab[theme.id] = from + 4;
    return { entries: theme.words.slice(from, from + 4).map((word) => ({ kind: word.kind, head: word.head, example: word.ex })), pos: from + 4, total: theme.words.length, locked: false };
  },
  vocab_search: (s, body) => {
    const text = norm(body.text);
    return { ids: THEMES.filter((theme) => norm(theme.name).includes(text) || theme.words.some((word) => norm(word.head).includes(text))).map((theme) => theme.id) };
  },
  wb_search: (s, body) => {
    const q = norm(body.q);
    const found = THEMES.flatMap((theme, i) => theme.words.map((word) => ({ ...word, tr: s.text(word.tr), level: "A2.1", lesson: `Lektion ${i + 1}` })));
    return { words: found.filter((word) => norm(word.head).includes(q) || norm(word.tr).includes(q)).slice(0, 8) };
  },
  ladder_round: (s, body) => ({ items: s.ladderItems(body.game) }),
  ladder_result: (s, body) => {
    const percent = score(body);
    if (percent == null || !s.ladder[body.game]) return bad;
    keepBest(s.ladder[body.game], `${body.level}:${body.round}`, percent);
    const reward = s.reward(body.right, body.total);
    return { ladder: s.ladderState(body.game), progress: s.progress(), reward };
  },
  redemittel: () => PHRASES,
  stars: (s) => ({ stars: s.stars }),
  star: (s, body) => {
    s.stars = s.stars.filter((word) => word.head !== body.head);
    if (body.on && body.head) s.stars.unshift({ kind: body.kind, head: body.head, example: body.example });
    return { stars: s.stars };
  },
  club_state: (s) => ({
    ideas: [...CLUB_IDEAS.map(([id, text, votes]) => ({ id, text, votes: votes + (s.votes.includes(id) ? 1 : 0) })), ...(s.ownIdea ? [{ id: "own", text: s.ownIdea, votes: 1 }] : [])],
    mine: { voted: s.votes, own: s.ownIdea ? "own" : null, votes_left: 3 - s.votes.length, can_suggest: !s.ownIdea },
  }),
  club_vote: (s, body) => { if (s.votes.length < 3 && !s.votes.includes(body.id)) s.votes.push(body.id); return ACTIONS.club_state(s); },
  club_suggest: (s, body) => { s.ownIdea = String(body.text || "").slice(0, 40) || null; return ACTIONS.club_state(s); },

  // DEUS Sprechen: fifteen minutes to prepare, then the talk recorded in the app (the microphone!), then feedback
  spr_intro: (s) => {
    const first = !s.sprIntroSeen;
    s.sprIntroSeen = true;
    return { seen: !first, student: s.isStudent, teacher: s.who === "teacher", access: s.isStudent, trial: null, premium: s.premium(), eligible: false, pass: PASS, pass1: 85, good1: PASS, cert_talks: 3,
      trial_days: 7, trial_talks: 4, prep: 15, cert: false };
  },
  spr_state: (s) => (s.isStudent ? s.sprState() : locked),
  spr_start: (s, body) => {
    const topic = Number(String(body.topic || "").slice(1));
    if (!TALK_TOPICS[topic]) return bad;
    s.talk = { topic, stage: "prep", started: now(), prepEnd: now() + 900 };
    return s.sprState();
  },
  spr_ready: (s, body) => {
    if (!s.talk) return [409, { error: "none" }];
    Object.assign(s.talk, { stage: "record", via: body.app ? "app" : "chat", deadline: now() + 600 });
    return s.sprState();
  },
  spr_to_chat: (s) => { if (s.talk) s.talk.via = "chat"; return s.sprState(); },
  spr_cancel: (s) => { s.talk = null; return s.sprState(); },
  spr_audio: (s, body) => {
    if (!s.talk) return [409, { error: "none" }];
    s.audio = { bytes: Buffer.byteLength(String(body.audio || ""), "base64"), seconds: body.duration };   // for /mock/log: did the microphone give anything?
    s.talk.sent = now();
    return s.sprState();
  },
  spr_chat: (s) => ({ feedback: s.talks.length ? { at: now(), level: "b1", topic: TALK_TOPICS[s.talks[s.talks.length - 1].topic][0], text: TALK_FEEDBACK } : null, msgs: s.chat, left: 8 - s.chat.length / 2, max: 8 }),
  spr_chat_ask: (s, body) => {
    s.chat.push({ who: "me", text: String(body.text || "").slice(0, 800) }, { who: "sophie", text: "Gute Frage! (Das ist nur eine Beispielantwort.)" });
    return ACTIONS.spr_chat(s);
  },
  spr_phrases: (s, body) => ({ level: body.level, chosen: s.phrases, check: null, per_section: 2,
    pool: [{ id: "start", title: "Leinen los!", part: "start", phrases: PHRASES.levels[0].exams[0].sprechen[0].blocks[0].items }, { id: "middle", title: "Überleitung", part: "middle", phrases: PHRASES.levels[0].exams[0].sprechen[1].blocks[0].items }] }),
  spr_phrases_save: (s, body) => { if (Array.isArray(body.phrases)) s.phrases = body.phrases.map(String).slice(0, 10); return ACTIONS.spr_phrases(s, body); },
  spr_phrases_check: () => ({ note: "Gute Auswahl. (Beispielantwort)", suggest: [] }),
  spr_cert_dl: () => ({ token: "example", file: "DEUS-Beispiel.png" }),
  spr_cert_img: () => ({ img: `data:image/png;base64,${examplePicture().toString("base64")}`, cert: { id: "DS-BEISPIEL", grade: 83, name: "Dilnoza" } }),
  spr_cert_send: () => ({ sent: true }),
};

/** Finished exercises: the same one sent twice (its rid) counts once, like on the bot. */
export const RESULTS = ["deck_done", "grammar_result", "wk_result", "wk_final_result", "wk_mix_result", "ladder_result"];

export function answer(student, action, body) {
  const handler = Object.hasOwn(ACTIONS, action) ? ACTIONS[action] : null;
  if (!handler) return [404, { error: "unknown action" }];
  const rid = RESULTS.includes(action) && typeof body.rid === "string" ? body.rid : null;
  if (rid && student.seen.has(rid)) return [200, { duplicate: true, progress: student.progress() }];
  const result = handler(student, body);
  const [status, data] = Array.isArray(result) ? result : [200, result];
  if (rid && status === 200) student.seen.add(rid);
  return [status, data];
}

/** A picture to download (the certificate's place): the three DEUS bars on dark, 1200 x 850. */
let picture = null;
export function examplePicture() {
  if (picture) return picture;
  const width = 1200, height = 850, raw = Buffer.alloc((width * 3 + 1) * height);
  const bars = [[440, 250, [245, 197, 66]], [560, 170, [226, 88, 62]], [680, 330, [240, 240, 240]]];
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const bar = bars.find(([left, top]) => x >= left && x < left + 80 && y >= top && y < 620);
      const at = y * (width * 3 + 1) + 1 + x * 3;
      const [red, green, blue] = bar ? bar[2] : [22, 24, 29];
      raw[at] = red; raw[at + 1] = green; raw[at + 2] = blue;
    }
  }
  const chunk = (type, data) => {
    const body = Buffer.concat([Buffer.from(type), data]), out = Buffer.alloc(body.length + 8);
    out.writeUInt32BE(data.length, 0);
    body.copy(out, 4);
    out.writeUInt32BE(crc(body), body.length + 4);
    return out;
  };
  const head = Buffer.alloc(13);
  head.writeUInt32BE(width, 0);
  head.writeUInt32BE(height, 4);
  head.set([8, 2, 0, 0, 0], 8);
  picture = Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", head), chunk("IDAT", zlib.deflateSync(raw)), chunk("IEND", Buffer.alloc(0))]);
  return picture;
}
function crc(buffer) {
  let value = ~0;
  for (const byte of buffer) {
    value ^= byte;
    for (let k = 0; k < 8; k += 1) value = (value >>> 1) ^ (value & 1 ? 0xedb88320 : 0);
  }
  return ~value >>> 0;
}

export const newId = (bytes = 16) => crypto.randomBytes(bytes).toString("hex");
