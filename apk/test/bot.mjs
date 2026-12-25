/* A tiny stand-in for the bot, for the emulator test (world.mjs plays the internet around it).

   Just enough for the walk: the log-in with a code, the home screen, the verbs, one Wortkiste level with its test,
   and a talk in DEUS Sprechen. Everything here is made up: the person, the numbers, the everyday words. The real
   material and the real rules live in the bot. A question it doesn't know is answered 404 and noted in `unknown`,
   so a test run shows what the app asked in vain.

   What a test may set: bot.teacher, bot.language, bot.talk ("none" | "prep" | "recording"), bot.lose (action names
   whose next answer gets lost on the way), bot.sent (the talks that arrived). */
import zlib from "node:zlib";

const DAY = 86400;

const VERBS = [
  ["backen", "backte", "hat gebacken", "to bake", "печь"], ["bleiben", "blieb", "ist geblieben", "to stay", "оставаться"],
  ["bringen", "brachte", "hat gebracht", "to bring", "приносить"], ["essen", "aß", "hat gegessen", "to eat", "есть"],
  ["finden", "fand", "hat gefunden", "to find", "находить"], ["fliegen", "flog", "ist geflogen", "to fly", "летать"],
  ["geben", "gab", "hat gegeben", "to give", "давать"], ["gehen", "ging", "ist gegangen", "to go", "идти"],
  ["helfen", "half", "hat geholfen", "to help", "помогать"], ["kommen", "kam", "ist gekommen", "to come", "приходить"],
  ["lesen", "las", "hat gelesen", "to read", "читать"], ["schlafen", "schlief", "hat geschlafen", "to sleep", "спать"],
].map(([inf, praet, perf, en, ru], i) => ({ inf, praet, perf, en, ru, part: 1 + Math.floor(i / 4) }));

const WORDS = [
  ["der", "Tisch", "стол", "Der Tisch steht am Fenster."], ["die", "Lampe", "лампа", "Die Lampe ist hell."],
  ["das", "Haus", "дом", "Das Haus ist alt."], ["der", "Garten", "сад", "Der Garten ist groß."],
  ["die", "Straße", "улица", "Die Straße ist leer."], ["das", "Brot", "хлеб", "Das Brot ist frisch."],
  ["der", "Schlüssel", "ключ", "Der Schlüssel liegt hier."], ["die", "Tasche", "сумка", "Die Tasche ist rot."],
  ["das", "Fahrrad", "велосипед", "Das Fahrrad ist neu."], ["die", "Straßenbahnhaltestelle", "трамвайная остановка", "Die Straßenbahnhaltestelle ist dort."],
].map(([article, noun, tr, ex]) => ({
  kind: "n", entry: `${article} ${noun}`, head: `${article} ${noun}`, article, noun, type: null, tr, ex, fam: [], syn: [], ant: [],
}));

/** A small PNG in one colour (a picture to «save»). */
function png(width, height, [r, g, b]) {
  const chunk = (type, data) => {
    const body = Buffer.concat([Buffer.from(type), data]), out = Buffer.alloc(body.length + 8);
    out.writeUInt32BE(data.length, 0);
    body.copy(out, 4);
    out.writeUInt32BE(zlib.crc32(body) >>> 0, body.length + 4);
    return out;
  };
  const head = Buffer.alloc(13);
  head.writeUInt32BE(width, 0);
  head.writeUInt32BE(height, 4);
  head.set([8, 2, 0, 0, 0], 8);
  const line = Buffer.concat([Buffer.from([0]), ...Array.from({ length: width }, () => Buffer.from([r, g, b]))]);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", head),
    chunk("IDAT", zlib.deflateSync(Buffer.concat(Array.from({ length: height }, () => line)))), chunk("IEND", Buffer.alloc(0))]);
}

export function makeBot() {
  const now = () => Math.floor(Date.now() / 1000) + bot.ahead;
  const bot = {
    ahead: 0,                   // seconds: the bot's clock before this computer's (the steps about the reminder live some days on)
    name: "Nodira", teacher: false, language: "ru", code: "427913",
    talk: "none",               // DEUS Sprechen: "none", "prep" (the 15 minutes before) or "recording"
    talkStart: 0,
    sent: [],                   // talks that came in: { seconds, bytes, at }
    judged: false,              // true: a talk has its feedback, and Sophie can be asked about it
    chat: [],                   // these questions and answers: { who, text }
    results: [],                // stored exercises: { action, rid, ... }
    learned: [],
    sessions: new Set(),        // tokens that are valid
    devices: [],                // { device, name } of every log-in
    lose: new Set(),            // the next answer to these actions gets lost
    unknown: new Set(),
    asked: [],                  // every action, in order
    // The evening reminder on this phone and the widget (`remind` in the bot's src/app_today.py). Null: the app hears nothing of
    // it, as before there was one; so the question under a result doesn't come into the other steps.
    //   { place, asked, streak, done: the date of the last exercise, plan: [{ at, kind, text, open, ask? }] }
    remind: null,
    todays: [],                 // the phone asked by itself: { at, can }
  };

  const steps = ["cards", "article", "test"];
  const level = () => ({
    id: "a1_1", label: "A1.1", german: false, ready: true,
    lessons: [1, 2, 3].map((n) => ({ n, label: `Lektion ${n}`, words: WORDS.length, open: n < 3, passed: n < 2, best: n < 2 ? { cards: 100, article: 90, test: 85 } : {}, steps })),
    mixes: [], final: { open: true, best: null, size: 8 },
  });
  const day = () => new Date();
  const progress = () => ({
    streak: 4, streak_best: 9, practised_today: bot.results.length > 0, missed: 0, decks: 6 + bot.results.length, level: "a1", target: "b1", level_check: null,
    tests: 0, tests_best: 0, certificate: false,
    game: { today: bot.results.length, goal: 1, xp_week: 40 + 20 * bot.results.length, xp_total: 260 + 20 * bot.results.length, shields: 1, spark_every: 7, spark_max: 5, ahead: 55, boost: { tasks: 2, ahead: 60 } },
    path: null,
    calendar: { month: day().toISOString().slice(0, 7), first_weekday: new Date(day().getFullYear(), day().getMonth(), 1).getDay() || 7, days: new Date(day().getFullYear(), day().getMonth() + 1, 0).getDate(), today: day().getDate(), fire: [], spark: [] },
    top: [{ name: "Madina", xp: 120, me: false, crowns: 0 }, { name: bot.name, xp: 40, me: true, crowns: 0 }],
    medals: { rows: [], crown_run: 0 }, medal_count: { gold: 0, silver: 1, bronze: 0 }, crowns: 0, minutes: 34,
  });
  const premium = { eur: 20, stars: 1000, som: 250000, card: false, until: null, claimed: false, offer: null, regular: 40, student: { was: 40, off: 50 }, students: { eur: 20, stars: 1000, som: 250000, off: 50 } };

  const start = () => ({
    name: bot.name, about: { name: bot.name, level: "a1", deus_level: "a1_1", target: "b1", hide_name: false, done: true },
    teacher: bot.teacher, language: bot.language, languages: ["uz", "ru", "en", "de"], student: true, booster: "student", booster_until: null, sprechen: true,
    premium, settings: { nudge: true, nudge_time: "18:00" }, progress: progress(),
    verbs: { parts: [1, 2, 3].map((part) => { const list = VERBS.filter((verb) => verb.part === part); return { part, count: list.length, first: list[0].inf, last: list[list.length - 1].inf }; }), learned: bot.learned, mistakes: [], supertest: 6 },
    grammar: { levels: ["A1"], topics: [{ id: "a1_demo", level: "A1", title: "Präsens", tasks: 5 }], done: {} },
    vocab: { topics: [{ id: "demo", name: "Alltag", pos: 0, total: 20 }], set: 6 },
    wortkiste: { levels: [level()], pass: 80 },
    lid: null, familie: null, classes: null, kaskade: null, ladder: null,
  });

  const date = (at) => new Date(at * 1000).toISOString().slice(0, 10);
  const ticket = () => `ticket-${bot.devices.length}`;   // one for each log-in
  /** How things stand, as the bot says it: the list for the next days, and the same as it will be after an exercise today. */
  const remind = () => {
    const mine = bot.remind, today = date(now()), done = mine.done === today;
    const plan = mine.place === "phone" ? mine.plan : [], later = plan.filter((row) => date(row.at) !== today);
    const day = { date: today, done, streak: mine.streak, sparks: 0, until: (Math.floor(now() / DAY) + 1) * DAY };
    return {
      place: mine.place, asked: mine.asked, ticket: ticket(), lang: bot.language, time: (mine.plan.find((row) => row.at > now()) || { at: now() + DAY }).at,
      day, next: { open: "wk", text: "Wortkiste · Lektion 2" }, plan: done ? later : plan, ...(done ? {} : { then: { day: { ...day, done: true, streak: mine.streak + 1 }, plan: later } }),
    };
  };
  const practised = (again) => {
    const mine = bot.remind;
    if (!mine) return {};
    if (!again && mine.done !== date(now())) Object.assign(mine, { done: date(now()), streak: mine.streak + 1 });
    return { remind: remind() };
  };

  const reward = () => ({ xp: 20, today: bot.results.length, xp_week: 40 + 20 * bot.results.length, xp_total: 260 + 20 * bot.results.length, shields: 1, ahead: 55, streak: 5, goal_reached_now: bot.results.length === 1, shield_used: false, shield_won: false });

  const topic = { id: "b1-demo", title: "Mein Alltag in der Stadt", points: ["Erzählen Sie von sich.", "Was machen Sie morgens?", "Was gefällt Ihnen, was nicht?", "Was sagen Ihre Freunde dazu?", "Beenden Sie Ihren Vortrag."] };
  const talkState = () => {
    const begun = bot.talkStart || now();
    const session = bot.talk === "none" ? null : {
      level: "b1", stage: bot.talk === "prep" ? "prep" : "recording", sent: false, started: begun, prep_end: begun + 900,
      deadline: begun + 600, topic, info: { exam: "Goethe B1", part: "Sprechen, Teil 2", minutes: 3, allowed: 240 }, strict: false, overtime: 180, via: "app", phrases: [],
    };
    const topics = [{ id: "b1-demo", title: topic.title, level: "b1", done: bot.sent.length > 0 }, { id: "b1-demo2", title: "Sport und Freizeit", level: "b1", done: false }];
    return {
      session, history: bot.judged ? [{ at: now() - 5 * 3600, level: "b1", topic: topic.title, scores: { gesamt: 71 }, focus: "", text: "" }] : [], reminder: { focus: "", practice: 0, frequent: [] },
      program: { started: now() - 2 * DAY, week: 1, weeks: 12, month: 1, target: 4, topics, done: bot.sent.length, week_ends: now() + 5 * DAY, finished: false, left: 80 },
      forecast: null,
      levels: {
        level: 1, pass: 80,
        levels: [{ n: 1, key: "b1", open: true, talks: 0, best: 0, last: 0, next: topics.map((item) => item.id), topics: topics.map(({ id, title, done }) => ({ id, title, done })) },
          { n: 2, key: "b2", open: false, talks: 0, best: 0, last: 0, next: [], topics: [] }],
        offer: null, one: { total: 85, good: 80, talks: 3, strong: 0 }, avg: { avg: null, talks: 0, need: 3 }, cert: null, name: bot.name, can_up: false, stay: false,
        week: { done: bot.sent.length, target: 4, ends: now() + 5 * DAY, bonus: false, full: false }, series: [],
      },
      intro_seen: true, left: 5, per_day: 5, prep: 900, record: 600, strict_from: 4, talks: bot.sent.length, now: now(),
    };
  };

  const store = (action, body) => {
    const again = body.rid && bot.results.some((item) => item.rid === body.rid);
    if (!again) bot.results.push({ action, rid: body.rid, at: body.at, ...body, initData: undefined, session: undefined });
    return again;
  };

  const actions = {
    // ---- the log-in: the app shows a code field, the code «comes» in Telegram
    login_wait: () => [200, { sent: true }],
    login_code: (body) => {
      if (body.code !== bot.code) return [400, { error: "wrong", left: 4 }];
      const token = `test-${bot.sessions.size + 1}.${"0123456789abcdef".repeat(2)}`;
      bot.sessions.add(token);
      bot.devices.push({ device: body.device, name: body.name });
      return [200, { token }];
    },
    logout: (body) => { bot.sessions.delete(body.session); return [200, {}]; },

    start: () => [200, { ...start(), ...(bot.remind ? { remind: remind() } : {}) }],
    // the phone by itself, with its ticket alone: the log-in it belongs to is over -> 410
    today: (body) => {
      bot.todays.push({ at: now(), can: body.can !== false });
      return bot.remind && bot.sessions.size && body.ticket === ticket() ? [200, { remind: remind() }] : [410, { error: "expired" }];
    },
    remind_set: (body) => {
      if (body.place) bot.remind.place = body.place;
      if (body.asked) bot.remind.asked = true;
      return [200, { remind: remind() }];
    },
    content: () => [200, { verbs: VERBS, articles: [{ noun: "Tisch", article: "der", en: "table" }], prepositions: [{ word: "mit", case: "Dativ", example: "mit dem Bus" }] }],
    usage: () => [200, {}],
    set_language: (body) => { bot.language = body.language; return [200, { grammar_topics: start().grammar.topics }]; },
    settings_set: (body) => [200, { nudge: Boolean(body.nudge), nudge_time: "18:00" }],
    feedback: () => [200, { sent: true }],

    deck_done: (body) => {
      const duplicate = store("deck_done", body);
      if (body.kind === "verbs" && !bot.learned.includes(body.part)) bot.learned.push(body.part);
      return [200, { duplicate, progress: progress(), learned: bot.learned, reward: reward(), ...practised(duplicate) }];
    },
    wk_lesson: () => [200, { words: WORDS }],
    wk_final: () => [200, { words: WORDS.slice(0, 8).map((word) => ({ ...word, lesson: 1 })) }],
    wk_result: (body) => [200, { duplicate: store("wk_result", body), levels: [level()], progress: progress(), reward: reward() }],
    wk_final_result: (body) => [200, { duplicate: store("wk_final_result", body), levels: [level()], progress: progress(), reward: reward() }],

    spr_state: () => [200, talkState()],
    spr_intro: () => [200, { seen: true, student: true, teacher: bot.teacher, access: true, trial: null, premium, eligible: false, pass: 80, pass1: 85, good1: 80, cert_talks: 3, trial_days: 7, trial_talks: 4, prep: 15, cert: false }],
    spr_offer: () => actions.spr_intro(),
    spr_start: () => { bot.talk = "prep"; bot.talkStart = now(); return [200, talkState()]; },
    spr_ready: () => { bot.talk = "recording"; bot.talkStart = now(); return [200, talkState()]; },
    spr_cancel: () => { bot.talk = "none"; return [200, talkState()]; },
    spr_to_chat: () => { bot.talk = "none"; return [200, talkState()]; },
    spr_chat: () => [200, { feedback: { level: "b1", topic: topic.title, text: "Gut gemacht! Sprich beim nächsten Mal etwas langsamer und nenne mehr Beispiele." }, msgs: bot.chat, left: 10 - bot.chat.length / 2 }],
    spr_chat_ask: (body) => { bot.chat.push({ who: "me", text: body.text }, { who: "sophie", text: "Eine gute Frage! Ein Beispiel macht deine Meinung klarer." }); return actions.spr_chat(); },
    spr_audio: (body) => {
      const audio = Buffer.from(String(body.audio || ""), "base64");
      bot.sent.push({ seconds: body.duration, bytes: audio.length, mp3: audio[0] === 0xff && (audio[1] & 0xe0) === 0xe0, at: now() });
      bot.talk = "none";
      return [200, talkState()];
    },
  };
  const OPEN = ["login_wait", "login_code", "login_device", "today"];   // before there is a session, or without one

  /** [status, answer]; status 0: the bot did it, but the answer gets lost on the way. */
  bot.answer = async (action, body) => {
    bot.asked.push(action);
    if (!OPEN.includes(action) && !bot.sessions.has(body.session)) return [401, { error: "session" }];
    if (!actions[action]) { bot.unknown.add(action); return [404, { error: "unknown action" }]; }
    const answer = actions[action](body);
    if (bot.lose.delete(action)) return [0, null];
    return answer;
  };
  bot.picture = () => png(320, 200, [227, 164, 20]);
  bot.words = WORDS;
  return bot;
}
