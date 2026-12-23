/* The walk through the Android app in an emulator (.github/workflows/android-test.yml).

     node apk/test/walk.mjs --apk deus-test.apk --certs <folder> --name 14 --shots <folder> [--only start,mic]

   Needs a running emulator (emulator.sh) and the test build with the certificates of certs.sh. The computer plays
   deus-school.com and the bot (world.mjs, bot.mjs), so nothing here reaches the real bot or a student.
   Writes pictures and <name>.json with every step's result; ends with an error when a step failed. */
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";
import { ACTIVITY, APP, makePhone, sleep, until } from "./phone.mjs";
import { makeWorld } from "./world.mjs";

const { values: args } = parseArgs({ options: {
  apk: { type: "string" }, certs: { type: "string" }, name: { type: "string", default: "phone" }, shots: { type: "string", default: "shots" }, only: { type: "string", default: "" },
} });
const root = path.resolve(import.meta.dirname, "../..");
const adb = process.env.ANDROID_HOME ? path.join(process.env.ANDROID_HOME, "platform-tools/adb") : "adb";
const phone = makePhone({ adb, shots: args.shots, name: args.name });
const world = await makeWorld({ root, certs: path.resolve(args.certs) });
const bot = world.bot;

// ------------------------------------------------------------------ the steps
const steps = [];
/** `id` names the pictures; `needs` "in" / "out": the app must be logged in / may start fresh. */
const step = (id, title, run) => steps.push({ id, title, run });
let page = null;
const check = (ok, message) => { if (!ok) throw new Error(message); };
/** The app as after a fresh start, logged in, on the home screen. */
async function atHome({ fresh = true } = {}) {
  if (fresh) {
    await phone.kill();
    await phone.open();
  }
  page = await phone.page();
  await until("the app to be up", () => page.eval(`Boolean(document.querySelector("#tabs") && document.querySelector("#view").children.length && !document.querySelector(".boot"))`), { timeout: 40000 });
  if (await page.eval(`document.body.classList.contains("login-open")`)) await logIn();
  for (let i = 0; i < 8 && !(await page.eval(`Boolean(document.querySelector(".tiles") && document.querySelector("#tabs button.on[data-tab=home]"))`)); i++) {
    if (await page.eval(`!document.querySelector("#back").hidden`)) await page.tap("#back"); else await page.tap("#tabs [data-tab=home]");
    await sleep(250);
  }
  await page.waitFor(".tiles");
}
async function logIn() {
  if (await page.eval(`Boolean(document.querySelector('[data-act="ask"]'))`)) {
    // «open Telegram»: there is none on this phone, so the link's own path is tried in the step «links»
    await page.eval(`localStorage.setItem("deus.login", JSON.stringify({ nonce: "nonce-for-the-emulator", at: Date.now() })), location.reload()`);
    await sleep(800);
    page = await phone.page();
  }
  await page.tap("#otp");
  await phone.type(bot.code);
  await page.waitFor(".tiles", { timeout: 20000 });
}
const systemQuestion = async () => (await phone.ui()).filter((node) => /permissioncontroller|packageinstaller/.test(node.pkg));
const button = (nodes, ...ids) => nodes.find((node) => ids.some((id) => node.id.endsWith(`:id/${id}`)));

step("start", "First start: the log-in screen", async () => {
  await phone.kill();
  await phone.shell(`pm clear ${APP}`);
  const said = await phone.open();
  page = await phone.page();
  await page.waitFor('[data-act="ask"]', { timeout: 40000 });
  await sleep(900);
  await phone.shot("01-login");
  const words = await page.text("h1");
  const out = await page.sticksOut();
  check(!out.length, `sticks out: ${out.join(" | ")}`);
  return `«${words.replace(/\s+/g, " ")}», start ${(/TotalTime: (\d+)/.exec(said) || [])[1] || "?"} ms`;
});

step("login", "The code logs in, home screen", async () => {
  await logIn();
  await sleep(600);
  await phone.shot("02-home");
  check(bot.devices.length === 1 && /^DEUS app · Android$/.test(bot.devices[0].name), `the bot sees the device as «${(bot.devices[0] || {}).name}»`);
  const out = await page.sticksOut();
  check(!out.length, `sticks out: ${out.join(" | ")}`);
  return `the bot sees the device as «${bot.devices[0].name}»`;
});

step("dark", "Dark theme", async () => {
  await atHome();
  await phone.dark(true);
  const dark = await until("the dark theme", () => page.eval(`document.documentElement.dataset.theme === "dark"`), { timeout: 6000 }).catch(() => false);
  if (!dark) {   // Android 9 and older have no dark setting: the app's own switch
    await page.tap("#tabs [data-tab=school]");
    await page.tap('[data-act="settings"]');
    await page.tap('[data-act="theme"][data-code="dark"]');
    await until("the dark theme", () => page.eval(`document.documentElement.dataset.theme === "dark"`));
    await page.tap("#back");
    await page.tap("#tabs [data-tab=home]");
  }
  await sleep(700);
  await phone.shot("03-home-dark");
  const image = await phone.pixels();
  const [r, g, b] = image.at(6, image.height * 0.5);
  check(Math.max(r, g, b) < 60, `the background is rgb(${r}, ${g}, ${b})`);
  await phone.dark(false);
  await page.eval(`localStorage.setItem("deus_theme", "auto")`);
  return dark ? "follows the phone" : "through the app's own setting (this Android has none)";
});

step("exercise", "An exercise is done and saved once", async () => {
  await atHome();
  const before = bot.results.length;
  await page.tap('[data-act="verbs"]');
  await page.tap('[data-act="part"][data-part="1"]');
  await page.tap('[data-act="cards"]');
  for (let i = 0; i < 4; i++) {
    await page.tap('.session-bottom [data-act="reveal"]');
    if (i === 1) await phone.shot("04-card");
    await page.tap('[data-act="rate"][data-r="good"]');
  }
  await page.waitFor("#reward:not([hidden])");
  await sleep(500);
  await phone.shot("05-done");
  check(bot.results.length === before + 1, `the bot has ${bot.results.length - before} results instead of 1`);
  return "stored once";
});

step("back", "Back button: screen by screen, then to the background, then open again", async () => {
  await atHome();
  await page.tap('[data-act="verbs"]');   // goes straight to where the student was: level 1
  await until("level 1", async () => (await page.text("#view")).includes("backen"));
  await page.eval(`window.__same = "yes"`);
  const seen = [await page.title()];
  for (let i = 0; i < 2; i++) { await phone.back(); await sleep(500); seen.push(await page.title()); }
  check(await page.eval(`Boolean(document.querySelector(".tiles"))`), `after two steps back: ${seen.join(" > ")}`);
  await page.tap("#tabs [data-tab=progress]");
  await phone.back();
  await sleep(500);
  check(await page.eval(`Boolean(document.querySelector(".tiles"))`), "back on another tab doesn't lead to the home tab");
  check((await phone.front()).app === APP, "the app was gone too early");
  await phone.back();
  await sleep(1200);
  const front = await phone.front();
  check(front.app !== APP, "back on the home screen doesn't leave the app");
  await phone.shot("06-back-to-background");
  await phone.open();
  await sleep(1200);
  check((await phone.front()).app === APP, "the app doesn't come back");
  check(await page.eval(`window.__same`) === "yes", "the page was loaded again after coming back");
  return `${seen.join(" > ")} > ${front.app}, the same page after opening again`;
});

step("bigtext", "Text at 130 %", async () => {
  await atHome();
  await phone.fontScale("1.3");
  await sleep(1500);
  const found = [];
  await phone.shot("07-home-130");
  found.push(...await page.sticksOut());
  await page.tap('[data-act="wk"]');
  await sleep(600);
  await page.tap('[data-act="level"]');
  await sleep(400);
  await phone.shot("08-wortkiste-130");
  found.push(...await page.sticksOut());
  await phone.fontScale("1.0");
  await sleep(800);
  check(!found.length, `sticks out: ${found.join(" | ")}`);
});

step("offline-middle", "Internet gone in the middle: the exercise waits and is counted once later", async () => {
  await atHome();
  const before = bot.results.length;
  await page.tap('[data-act="verbs"]');
  await sleep(500);
  if (await page.eval(`!document.querySelector('[data-act="part"]')`)) await page.tap("#back");
  await page.tap('[data-act="part"][data-part="2"]');
  await page.tap('[data-act="cards"]');
  await page.waitFor(".card");
  await phone.internet(false);
  for (let i = 0; i < 4; i++) {
    await page.tap('.session-bottom [data-act="reveal"]');
    await page.tap('[data-act="rate"][data-r="good"]');
  }
  const said = await page.waitFor("#toast:not([hidden])", { timeout: 25000 });
  await phone.shot("09-offline-middle");
  check(bot.results.length === before, "the bot can't have it yet");
  const waiting = await page.eval(`JSON.parse(localStorage.getItem("deus.outbox") || "[]").length`);
  check(waiting === 1, `${waiting} results wait on the phone instead of 1`);
  await phone.kill();   // the student closes the app; it must survive that
  await phone.internet(true);
  await atHome();
  await until("the result to arrive", () => bot.results.length > before, { timeout: 20000 });
  await sleep(1500);
  check(bot.results.length === before + 1, `the bot has it ${bot.results.length - before} times`);
  check(await page.eval(`JSON.parse(localStorage.getItem("deus.outbox") || "[]").length`) === 0, "it still waits on the phone");
  return `«${said}», then stored once after the next start`;
});

step("offline-start", "Start without internet: a calm page, then on by itself", async () => {
  await atHome();
  await phone.kill();
  await phone.internet(false);
  await phone.open();
  page = await phone.page();
  await sleep(2500);
  await phone.shot("10-offline-start");
  const said = (await page.text("body")).replace(/\s+/g, " ").trim();
  check(said.length > 20, "an empty page");
  check(!/ERR_|Webpage not available|веб-страница/i.test(said), `the WebView's own error page: ${said.slice(0, 80)}`);
  await phone.back();
  await sleep(1200);
  const left = (await phone.front()).app !== APP;
  if (!left) await phone.home();
  await phone.open();
  await sleep(500);
  await phone.internet(true);
  await until("the app by itself", async () => {
    page = await phone.page("deus-school.com", { timeout: 4000 });
    return page.eval(`Boolean(document.querySelector("#tabs") && !document.querySelector(".boot") && document.querySelector("#view").children.length)`);
  }, { timeout: 40000 });
  await phone.shot("11-online-again");
  check(left, `«${said.slice(0, 60)}…» comes, but the back button does nothing there`);
  return `«${said.slice(0, 60)}…»`;
});

step("protected", "A protected test: the screenshot is black, elsewhere it isn't", async () => {
  bot.teacher = true;   // for now only the teacher has protected tests (NO_SHOT_FOR in app.js)
  try {
    await atHome();
    const before = await phone.blackness();
    await page.tap('[data-act="wk"]');
    await sleep(500);
    await page.tap('[data-act="level"]');
    await page.tap('[data-act="final"]');
    await page.waitFor(".card");
    await sleep(700);
    await phone.shot("12-protected-test");
    const during = await phone.blackness();
    const word = await page.text(".card-word");
    await phone.key(187);   // the recent apps
    await sleep(1500);
    await phone.shot("13-protected-recents");
    await phone.open();
    await sleep(800);
    await phone.back();
    await sleep(900);
    const after = await phone.blackness();
    check(before < 0.2, `the home screen's picture is ${Math.round(before * 100)} % black`);
    check(during > 0.99, `the test's picture is only ${Math.round(during * 100)} % black`);
    check(after < 0.2, `after leaving the test still ${Math.round(after * 100)} % black`);
    return `the page shows «${word}», the picture is ${Math.round(during * 100)} % black; after leaving ${Math.round(after * 100)} %`;
  } finally { bot.teacher = false; }
});

/** DEUS Sprechen with a prepared talk, then «I'm starting». */
async function beginTalk() {
  bot.talk = "prep";
  bot.talkStart = 0;
  await atHome();
  await page.tap('[data-act="spr"]');
  await page.tap('[data-act="ready"]');
}
const recording = () => page.eval(`Boolean(document.querySelector(".spr-rec.on"))`);

step("mic", "Microphone: the phone asks, after «allow» the talk is recorded and sent", async () => {
  await phone.shell(`pm revoke ${APP} android.permission.RECORD_AUDIO`, { quiet: true });
  check(!/RECORD_AUDIO: granted=true/.test(await phone.shell(`dumpsys package ${APP}`)), "allowed before anyone asked");
  await beginTalk();
  let question = null;
  try { question = await until("the phone's question about the microphone", async () => { const nodes = await systemQuestion(); return nodes.length ? nodes : null; }, { timeout: 12000 }); }
  catch (error) {
    await phone.shot("14-mic-question");
    throw new Error(`the phone never asks for the microphone; the app says «${(await page.text("#sprRecNote")).trim()}»`);
  }
  await phone.shot("14-mic-question");
  const words = question.map((node) => node.text).filter(Boolean);
  const allow = button(question, "permission_allow_foreground_only_button", "permission_allow_button", "permission_allow_one_time_button");
  check(allow, `no «allow» in the question: ${words.join(" | ")}`);
  await phone.tap(allow.x, allow.y);
  await until("the recorder to run", recording, { timeout: 20000 });
  await sleep(5000);
  await phone.shot("15-mic-recording");
  const clock = await page.text("#sprClock");
  await page.tap('[data-act="stop"]');
  const dialog = await until("the question before sending", async () => (await phone.ui()).find((node) => node.id === "android:id/button1"));
  await phone.shot("16-mic-confirm");
  await phone.tap(dialog.x, dialog.y);
  await until("the talk at the bot", () => bot.sent.length > 0, { timeout: 30000 });
  const talk = bot.sent[bot.sent.length - 1];
  check(talk.mp3 && talk.seconds >= 3, `what arrived: ${JSON.stringify(talk)}`);
  return `«${words[0]}», clock at ${clock}, ${talk.seconds} s of mp3 (${Math.round(talk.bytes / 1024)} KB) arrived`;
});

step("backup", "The backup doesn't take the login to another phone", async () => {
  await atHome();
  await phone.home();
  await phone.shell("bmgr enable true");
  const transports = await phone.shell("bmgr list transports");
  const local = (/\S*LocalTransport\S*/.exec(transports) || [])[0];
  check(local, `no test transport: ${transports}`);
  await phone.shell(`bmgr transport ${local}`);
  await phone.shell("settings put secure backup_local_transport_parameters 'is_encrypted=true'");
  const said = await phone.shell(`bmgr backupnow ${APP}`, { timeout: 120000 });
  const result = (new RegExp(`Package ${APP} with result: (.*)`).exec(said) || [])[1] || said.split("\n").slice(-2).join(" ");
  await phone.adb("uninstall", APP);
  await install();
  await phone.shell(`bmgr restore ${APP}`, { quiet: true, timeout: 120000 });
  await phone.open();
  page = await phone.page();
  await until("the app to be up", () => page.eval(`Boolean(document.querySelector("#view").children.length && !document.querySelector(".boot"))`), { timeout: 40000 });
  await sleep(800);
  await phone.shot("17-after-restore");
  const inside = await page.eval(`Boolean(localStorage.getItem("deus.session"))`);
  check(!inside, `backup: «${result}»; a new installation is logged in by itself with the old session and device id`);
  return `backup: «${result}»; a new installation starts at the log-in screen`;
});

// ------------------------------------------------------------------ the run
async function install() {
  await phone.adb("install", "-r", "-g", args.apk).catch(() => phone.adb("install", "-r", args.apk));
  await phone.shell(`pm revoke ${APP} android.permission.RECORD_AUDIO`, { quiet: true });
}

const only = args.only.split(",").filter(Boolean);
const results = [];
let failed = 0;
phone.sdk = Number(await phone.prop("ro.build.version.sdk"));
const about = { name: args.name, android: await phone.prop("ro.build.version.release"), sdk: phone.sdk, webview: "", language: "" };
await phone.shell(`settings put global http_proxy 10.0.2.2:${world.proxyPort}`);
await phone.adb("install", "-r", args.apk);
const provider = await phone.shell("dumpsys webviewupdate | grep -E 'Current WebView package'", { quiet: true });
about.webview = (/\(([^)]+)\)/.exec(provider) || [])[1] || (await phone.shell("dumpsys package com.google.android.webview com.android.webview com.android.chrome | grep -m1 versionName", { quiet: true })).trim();
about.language = await phone.shell("getprop persist.sys.locale; getprop ro.product.locale", { quiet: true }).then((text) => text.split("\n").filter(Boolean)[0] || "");
console.log(`Android ${about.android} (API ${about.sdk}), WebView ${about.webview}, ${about.language}`);

for (const { id, title, run } of steps) {
  if (only.length && !only.includes(id)) continue;
  const began = Date.now();
  phone.errors.length = 0;
  const result = { id, title, ok: true, detail: "", errors: [], seconds: 0 };
  try {
    result.detail = (await run()) || "";
  } catch (error) {
    result.ok = false;
    result.detail = error.message;
    failed += 1;
    await phone.shot(`${id}-FAILED`).catch(() => {});
    if (page && !page.closed) result.page = await page.text("body").then((text) => text.replace(/\s+/g, " ").slice(0, 300)).catch(() => "");
    result.log = await phone.log("capacitor|chromium|AndroidRuntime|deusschool", 300).then((text) => text.split("\n").slice(-25)).catch(() => []);
    await phone.internet(true).catch(() => {});
    await phone.fontScale("1.0").catch(() => {});
  }
  result.errors = [...new Set(phone.errors)].slice(0, 6);
  result.seconds = Math.round((Date.now() - began) / 1000);
  results.push(result);
  console.log(`${result.ok ? "ok  " : "FAIL"} ${id} (${result.seconds} s): ${title}${result.detail ? ` - ${result.detail}` : ""}`);
  if (result.page) console.log(`     the page says: ${result.page}`);
  for (const line of result.errors) console.log(`     ${line}`);
  for (const line of result.log || []) console.log(`     | ${line.slice(0, 220)}`);
}
about.unknown = [...bot.unknown];
about.refused = [...world.refused];
fs.writeFileSync(path.join(args.shots, `${args.name}.json`), JSON.stringify({ about, results }, null, 1));
console.log(`${results.length - failed} of ${results.length} steps fine; asked in vain: ${about.unknown.join(", ") || "nothing"}; hosts turned away: ${about.refused.join(", ") || "none"}`);
if (page) page.close();
world.close();
process.exit(failed ? 1 : 0);
