// A quick look that the stand-in answers as the app expects: node tools/mock/check.mjs
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const port = 20000 + (process.pid % 20000), base = `http://127.0.0.1:${port}`;
const server = spawn(process.execPath, [fileURLToPath(new URL("server.mjs", import.meta.url)), "--port", String(port), "--wait", "0", "--quiet"], { stdio: ["ignore", "pipe", "inherit"] });
await new Promise((resolve, reject) => { server.stdout.once("data", resolve); server.once("exit", () => reject(new Error("the server didn't start"))); });

const ask = async (action, body) => {
  const response = await fetch(`${base}/api/${action}`, { method: "POST", headers: { "Content-Type": "text/plain", "Accept-Language": "uz" }, body: JSON.stringify(body || {}) });
  return [response.status, await response.json()];
};
const get = (path, headers) => fetch(base + path, { headers, redirect: "manual" });
const nonce = () => Math.random().toString(36).slice(2).padEnd(20, "x");
const device = "test-device-0001";
let checks = 0;
const check = (name, condition) => { assert.ok(condition, name); checks += 1; };

try {
  // the pages: the app as it is, without the visitors' counter and without the real bot's address
  const html = await (await get("/app/")).text();
  check("the app's page", html.includes("app.js") && !html.includes("cloudflareinsights"));
  check("the preview's address", (await get("/app-next/app.js")).status === 200);
  check("no real bot", !/amazonaws|on\.aws/.test(await (await get("/app/config.js")).text()));
  check("nothing hidden or outside", (await get("/.git/config")).status === 404 && (await get("/app/%2e%2e/%2e%2e/etc/passwd")).status === 404);
  const piece = await get("/og.png", { Range: "bytes=0-99" });
  check("files in pieces (Safari's sound and video)", piece.status === 206 && (await piece.arrayBuffer()).byteLength === 100);
  check("no ear in the page unless asked", !html.includes("/mock/heard"));
  await get("/mock/set?watch=on");
  const watched = await (await get("/app/")).text();
  check("a watched page", watched.includes("/mock/heard") && watched.includes('"requestPermission"') && watched.includes('"getSubscription"'));
  check("what it says arrives", (await fetch(`${base}/mock/heard`, { method: "POST", body: "1.00 click button[paste]" })).status === 204
    && (await (await get("/mock/log")).json()).heard.some((entry) => entry.line === "1.00 click button[paste]"));
  // ... and its last word about each thing, only the news, a word of the walk in between
  const says = (body) => fetch(`${base}/mock/heard`, { method: "POST", body });
  await says("0.10 screen: home");
  await says("0.20 waits here: deck_done abc-1");
  await says("9.00 screen: a result");
  const words1 = await (await get("/mock/log")).json(), later = new Date(Date.now() + 5000).toISOString();
  check("the last word about each thing", words1.last.screen === "a result" && words1.last["waits here"] === "deck_done abc-1");
  const news = await (await get(`/mock/log?since=${later}`)).json();
  check("only what is new since then, but still the last words", !news.heard.length && !news.calls.length && news.last.screen === "a result");
  await new Promise((resolve) => setTimeout(resolve, 950));
  await says("0.01 opened /app/, focus: true");
  check("a new page has said nothing yet", !Object.keys((await (await get("/mock/log")).json()).last).length);
  check("a line of the walk", (await (await get("/mock/note?text=here")).json()).ok);
  check("which screen, what waits, what is on the phone", ["offline mark", "waits here", "on the phone: ", "runs: "].every((words) => watched.includes(words)));

  // a new version of the app: other numbers, nothing else
  const numbers = (text) => [...text.matchAll(/\?v=([\w.${}]+)/g)].map((found) => found[1]);
  const code = await (await get("/app/app.js")).text();
  await get("/mock/set?watch=off&release=2");
  const html2 = await (await get("/app/")).text(), code2 = await (await get("/app/app.js")).text(), worker2 = await (await get("/app/sw.js")).text();
  check("release 2 has other numbers", numbers(html).length > 2 && numbers(html2).length === numbers(html).length && numbers(html2).every((number) => number.endsWith(".r2")));
  check("... also in the files' own addresses", code2.includes("?v=${version}.r2") && !code.includes(".r2"));
  check("... and is the same app", html2.replaceAll(".r2", "") === html && code2.replaceAll(".r2", "") === code && worker2 === (await (await get("/app-next/sw.js")).text()) && worker2.includes("deus-files|"));
  await get("/mock/set?release=1");
  check("and the first one again", (await (await get("/app/")).text()) === html);

  await get("/mock/set?watch=off&work=on&offline=off");
  check("a page that finishes exercises by itself", (await (await get("/app/")).text()).includes("saveResult(\"deck_done\""));
  check("the off switch of the offline part", /DEUS_OFFLINE_OFF = true/.test(await (await get("/app/offline-switch.js")).text()));
  const work = { round: 1, when: "at once", asked: Date.now() - 50, worker: "yes", offline: "yes" };
  for (let i = 0; i < 2; i++) await ask("deck_done", { kind: "articles", rid: "work-0001", work });
  const lines = (await (await get("/mock/work?clear=1")).text()).trim().split("\n");
  check("how long they were on their way", lines.length === 2 && /^round 1, at once: \d+ ms \(worker yes, offline part yes\)$/.test(lines[0]) && lines[1].endsWith(", again") && !(await (await get("/mock/work")).text()));
  await get("/mock/set?work=off&offline=on");
  check("and the switch back", /DEUS_OFFLINE_OFF = false/.test(await (await get("/app/offline-switch.js")).text()) && !(await (await get("/app/")).text()).includes("deck_done"));

  // letter or icon? Pages that differ in one line
  const trials = await Promise.all(["alone", "manifest", "svg", "rgb", "plain"].map(async (kind) => (await get(`/app/icon-${kind}/`)).text()));
  const having = (words) => trials.filter((page) => page.includes(words)).length;
  check("the icon pages", having('rel="apple-touch-icon"') === 5 && having('rel="manifest"') === 1 && having("favicon.svg") === 1);
  const own = await (await get("/app/icon-manifest/manifest.webmanifest")).json();
  check("our manifest under another name", own.name === "Manifest" && own.icons.length === 3 && (await get(own.icons[0].src)).status === 200);
  check("our icon as ordinary RGB", Buffer.from(await (await get("/app/icon-rgb/icon.png")).arrayBuffer())[25] === 2);
  check("no other page of that kind", (await get("/app/icon-constructor/")).status === 404);

  // logging in
  let key = nonce();
  check("the code is on its way", (await ask("login_wait", { nonce: key }))[1].sent === true);
  let [status, data] = await ask("login_code", { nonce: key, code: "000000", device });
  check("a wrong code", status === 400 && data.error === "wrong" && data.left === 4);
  [status, data] = await ask("login_code", { nonce: key, code: "123 456", device });
  check("the right code", status === 200 && data.token);
  const session = data.token;
  check("a code works once", (await ask("login_code", { nonce: key, code: "123456", device }))[0] === 410);
  key = nonce();
  [status, data] = await ask("login_code", { nonce: key, code: "222222", device });
  check("a second phone waits for the teacher", status === 202 && /^[0-9a-f]{16}\.[A-Za-z0-9_-]{32,64}$/.test(data.pending) && (await ask("login_device", { ticket: data.pending }))[1].status === "wait");
  for (const [code, test] of [["111111", (me) => !me.student], ["555555", (me) => !me.about.done], ["999999", (me) => me.teacher]]) {
    const [, answer] = await ask("login_code", { nonce: nonce(), code, device });
    check(`code ${code}`, test((await ask("start", { session: answer.token }))[1]));
  }

  // the student's day: a finished exercise counts once, however often it is sent
  let me = (await ask("start", { session }))[1];
  check("the browser's language", me.language === "uz");
  const lesson = me.wortkiste.levels.find((level) => level.id === me.progress.path.id).lessons.find((item) => item.open && !item.passed);
  const words = (await ask("wk_lesson", { session, level: "a2_1", lesson: lesson.n }))[1].words;
  check("a lesson's words", words.length === 8 && words.every((word) => word.head && word.tr && word.ex));
  const result = { session, level: "a2_1", lesson: lesson.n, step: "articles", right: 4, total: 4, rid: "check-0001" };
  const first = (await ask("wk_result", result))[1], again = (await ask("wk_result", result))[1];
  check("points and the fire", first.reward.xp === 20 && first.progress.practised_today && first.progress.streak === me.progress.streak + 1);
  check("sent twice, counted once", again.duplicate && again.progress.game.xp_week === first.progress.game.xp_week);
  for (const [action, body] of [["content"], ["grammar_topic", { id: me.grammar.topics[0].id }], ["grammar_round", { id: me.grammar.topics[0].id }], ["vocab_set", { id: me.vocab.topics[0].id }], ["wb_search", { q: "igel" }],
    ["ladder_round", { game: "art" }], ["ladder_round", { game: "praep" }], ["redemittel"], ["stars"], ["spr_intro"], ["spr_state"], ["club_state"], ["settings_set", { nudge: false }], ["deck_done", { kind: "verbs", part: 2 }], ["usage"]]) {
    check(action, (await ask(action, { session, ...body }))[0] === 200);
  }
  check("an unknown question", (await ask("nonsense", { session }))[0] === 404);

  // the evening reminder on the phone: only when a switch says so
  check("no reminder unless asked", !("remind" in (await ask("start", { session, app: "iphone" }))[1]) && (await ask("remind_set", { session, app: "iphone", asked: true }))[0] === 404 && (await ask("today", { ticket: "x" }))[0] === 404);
  await get("/mock/set?remind=ask");
  const phone = (await ask("login_code", { nonce: nonce(), code: "123456", device: "test-device-0002" }))[1].token, set = (more) => ask("remind_set", { session: phone, app: "iphone", ...more });
  let remind = (await ask("start", { session: phone, app: "iphone" }))[1].remind;
  check("how the reminder stands", remind.place === "telegram" && remind.asked === false && /^[\w-]{43}\.[\w-]{43}$/.test(remind.ticket) && remind.lang === "uz" && remind.time > Date.now() / 1000
    && remind.day.done === false && remind.day.date === new Date().toISOString().slice(0, 10) && remind.then.day.done === true && remind.then.day.streak === remind.day.streak + 1 && remind.next.open === "wk" && !remind.plan.length);
  const lock = Buffer.from(remind.push, "base64url");
  check("the key for an iPhone's address", lock.length === 65 && lock[0] === 4);
  check("without a login there is none, as in Telegram", !("remind" in (await ask("start"))[1]));
  check("a phone without an address can't", (await set({ place: "phone" }))[0] === 400 && (await set({ place: "moon" }))[0] === 400);
  check("the question was seen", (await set({ asked: true }))[1].remind.asked === true && (await ask("start", { session: phone, app: "iphone" }))[1].remind.place === "telegram");
  const sub = { endpoint: "https://web.push.apple.com/a-secret-place", expirationTime: null, keys: { p256dh: "x", auth: "y" } };
  remind = (await set({ place: "phone", sub }))[1].remind;
  check("the phone does it", remind.place === "phone" && !remind.plan.length && !remind.lost);
  const done = (await ask("deck_done", { session: phone, kind: "articles", right: 5, total: 5, rid: "check-0002" }))[1].remind;
  check("a finished exercise says it too", done.day.done === true && !done.then && done.place === "phone" && done.push === remind.push);
  check("the light question, with the ticket", (await ask("today", { ticket: remind.ticket }))[1].remind.day.done === true && (await ask("today", { ticket: "made-up" }))[0] === 410);
  check("off, and Telegram again", (await set({ place: "off" }))[1].remind.place === "off" && (await set({ place: "telegram" }))[1].remind.place === "telegram");
  await set({ place: "phone", sub });
  const android = (await ask("login_code", { nonce: nonce(), code: "123456", device: "test-device-0003" }))[1].token;
  await ask("start", { session: android, app: "android" });
  const days = (await ask("remind_set", { session: android, app: "android", place: "phone" }))[1].remind;
  check("an Android phone gets a list, one a day", days.place === "phone" && days.plan.length === 4 && days.then.plan.length === 3 && !("push" in days) && new Set(days.plan.map((one) => new Date(one.at * 1000).getUTCDate())).size === 4);
  const chosen = (await (await get("/mock/log")).text());
  check("the log: what was chosen, and only whose address it was", JSON.parse(chosen).calls.some((call) => call.action === "remind_set" && call.remind.place === "phone" && call.remind.address === "web.push.apple.com") && !chosen.includes("a-secret-place"));
  await ask("logout", { session: phone });
  check("logged out: the ticket is dead", (await ask("today", { ticket: remind.ticket }))[0] === 410);
  await get("/mock/set?remind=on");
  const old = (await ask("login_code", { nonce: nonce(), code: "123456", device: "test-device-0004" }))[1].token;
  check("remind=on: the question was put on another day", (await ask("start", { session: old, app: "iphone" }))[1].remind.asked === true);
  await get("/mock/set?remind=none");
  check("and away again", !("remind" in (await ask("start", { session: old, app: "iphone" }))[1]));
  await get("/mock/out");
  const since = (await ask("login_code", { nonce: nonce(), code: "123456", device: "test-device-0005" }))[1].token;
  check("every login has run out, but not the new one", (await ask("start", { session: old }))[0] === 401 && (await ask("start", { session: since }))[0] === 200);
  await ask("logout", { session: "mock.student.never-seen-here" });
  await ask("logout", { session });
  check("logged out", (await ask("start", { session }))[0] === 401);

  // the weather
  await get("/mock/set?answer=error&for=start");
  check("a server error, only where asked", (await ask("start"))[0] === 500 && (await ask("content"))[0] === 200);
  const gone = (promise) => promise.then(() => false, () => true);
  await get("/mock/set?answer=down&for=start");
  check("the bot is away for one question", (await get("/api/")).status === 405 && await gone(ask("start")));
  await get("/mock/set?answer=down&for=all");
  check("no internet", await gone(get("/app/")) && await gone(ask("start")) && await gone(get("/api/")) && await gone(get("/app/app.js")));
  await get("/mock/set?answer=silent&for=all");
  const patient = { signal: AbortSignal.timeout(20000) }, hangs = [get("/app/"), fetch(`${base}/api/start`, { method: "POST", body: "{}", ...patient })];
  check("a line that hangs", await Promise.race([...hangs.map((one) => one.then(() => false, () => false)), new Promise((resolve) => setTimeout(() => resolve(true), 700))]));
  await get("/mock/set?answer=ok&for=api");
  check("... breaks off when the line is back", await gone(hangs[0]) && await gone(hangs[1]) && (await get("/app/")).status === 200 && (await ask("start"))[0] === 200);
  check("on to a page", (await get("/mock/set?answer=ok&then=/app/")).headers.get("location") === "/app/" && !(await get("/mock/set?then=//example.com/")).headers.get("location"));
  check("the log", (await (await get("/mock/log")).json()).calls.filter((call) => call.rid === "check-0001").length === 2);
  console.log(`The stand-in is fine: ${checks} checks.`);
} finally {
  server.kill();
}
