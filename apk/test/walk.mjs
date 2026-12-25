/* The walk through the Android app in an emulator (.github/workflows/android-test.yml).

     node apk/test/walk.mjs --apk deus-test.apk --certs <folder> --name 14 --shots <folder> [--part today] [--only start,mic]

   Four parts, each on an emulator of its own: the app; the evening reminder (`today`), also while the phone sleeps (`asleep`);
   today's fire on the home screen (`widget`).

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
  apk: { type: "string" }, certs: { type: "string" }, name: { type: "string", default: "phone" }, part: { type: "string", default: "app" }, shots: { type: "string", default: "shots" }, only: { type: "string", default: "" },
} });
const home = path.resolve(import.meta.dirname, "../..");
const adb = process.env.ANDROID_HOME ? path.join(process.env.ANDROID_HOME, "platform-tools/adb") : "adb";
const phone = makePhone({ adb, shots: args.shots, name: args.name });
const world = await makeWorld({ root: home, certs: path.resolve(args.certs) });
const bot = world.bot;

// ------------------------------------------------------------------ the steps
const steps = [];
/** `id` names the pictures; `needs` "in" / "out": the app must be logged in / may start fresh. */
const step = (id, title, run) => steps.push({ id, title, run, part });
let part = "app";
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
/** As a student does it: the button opens Telegram (the stand-in of the test build), back to the app, the code. */
async function logIn() {
  if (await page.eval(`Boolean(document.querySelector('[data-act="ask"]'))`)) {
    await page.tap('[data-act="ask"]');
    await inTelegram();
    await backFromTelegram();
  }
  // typed again when the digits didn't arrive: a slow phone loses keys while the window is still opening
  const there = () => page.eval(`(() => { const field = document.getElementById("otpInput"); return !field || field.value.replace(/\\D/g, "").length >= 6; })()`);
  await until("the code in its field", async () => {
    if (await there()) return true;
    await page.eval(`(() => { const field = document.getElementById("otpInput"); field.value = ""; field.dispatchEvent(new Event("input", { bubbles: true })); })()`);
    await sleep(500);
    await page.tap("#otp");
    await sleep(500);
    await phone.type(bot.code);
    await sleep(1000);
    return there();
  }, { timeout: 40000 });
  // The line broke while the code was on its way (a slow emulator does that): the digits stay and the button at the bottom tries again.
  for (;;) {
    const next = await until(".tiles on the page", () => page.eval(`document.querySelector(".tiles") ? "in" : document.querySelector('.login-bottom [data-act="retry"]:not([disabled])') ? "retry" : ""`), { timeout: 25000 });
    if (next === "in") return;
    about.again = (about.again || 0) + 1;
    check(about.again < 6, "the code is sent again and again, and nobody gets in");
    await page.tap('[data-act="retry"]');
    await sleep(400);
  }
}
// Telegram's activity on top is enough: a launcher that hangs («Pixel Launcher isn't responding», Android 14 on a slow
// emulator) can hold the window focus meanwhile, so that window is put away instead of waiting for the focus.
const inTelegram = () => until("Telegram", async () => { await phone.clear(); const front = await phone.front(); return /TelegramStandIn/.test(front.activity); }, { timeout: 25000 });
/** One «back», and time for a slow phone; a key pressed while a window is just opening gets lost, so then once more. */
async function backFromTelegram() {
  for (let i = 0; i < 4; i++) {
    await phone.back();
    if (await until("the app again", async () => /MainActivity/.test((await phone.front()).activity), { timeout: 6000 }).then(() => true, () => false)) return;
  }
  throw new Error("no way back from Telegram to the app");
}
/** «Back», once: does the app leave the front? */
async function backLeaves() {
  await phone.back();
  return until("the app to leave", async () => { const app = (await phone.front()).app; return app && app !== APP; }, { timeout: 8000 }).then(() => true, () => false);
}
/** The stand-in for the Telegram app (certs.sh) there or not. Android closes the app when this changes. */
async function telegram(there) {
  await phone.shell(`pm ${there ? "enable" : "disable"} ${APP}/.TelegramStandIn`);
  await sleep(800);
}
/** Back in the app, and still the same page: nothing was loaded again. */
async function comeBack() {
  await phone.open();
  await sleep(700);
  check((await phone.front()).app === APP, "the app doesn't come back");
  check(await page.eval(`window.__same`) === "yes", "the page was loaded again");
}
/** The home screen by itself, while nobody touches the phone. */
async function byItself() {
  const began = Date.now();
  await until("the home screen without a tap", async () => {
    if (!page || page.closed || !(await page.eval("location.host")).includes("deus-school.com")) page = await phone.page("deus-school.com", { timeout: 4000 });
    return page.eval(`Boolean(document.querySelector(".tiles"))`);
  }, { timeout: 40000 });
  return Math.round((Date.now() - began) / 1000);
}
const systemQuestion = async () => (await phone.ui()).filter((node) => /permissioncontroller|packageinstaller/.test(node.pkg));
const button = (nodes, ...ids) => nodes.find((node) => ids.some((id) => node.id.endsWith(`:id/${id}`)));

/** The colour at the left edge, where every screen of the app shows its background, picture after picture. */
const edge = (frame) => frame.at(5, frame.height * 0.62);
const isLight = ([r, g, b]) => Math.min(r, g, b) > 200, isDark = ([r, g, b]) => Math.max(r, g, b) < 50;
/** The page on the glass, not only in the browser: right after a start the emulator needs a second or two to paint it. */
async function onTheGlass() {
  const began = Date.now();
  await until("the page to be seen on the screen", async () => {
    const frame = await phone.pixels(), ground = edge(frame).join();
    let other = 0;
    for (let x = 1; x < 12; x++) for (let y = 4; y < 17; y++) if (frame.at(Math.round((frame.width * x) / 12), Math.round((frame.height * y) / 20)).join() !== ground) other += 1;
    return other > 6;
  }, { timeout: 6000, every: 200 });
  await sleep(300);
  return ((Date.now() - began) / 1000).toFixed(1);
}
/** A cold start on film: from the first picture of the app on, no flash of the other light. */
async function coldStart(label, dark) {
  await phone.kill();
  await phone.home();
  await sleep(800);
  const before = edge(await phone.pixels()).join();
  const frames = await phone.film(() => phone.open(), phone.sdk < 31 ? 30 : 24);
  phone.strip(label, frames);
  const colours = frames.map(edge), first = colours.findIndex((colour) => colour.join() !== before && (dark ? isDark(colour) : isLight(colour)));
  check(first >= 0, `the app never showed its ${dark ? "dark" : "light"} background: ${colours.map((c) => c.join("/")).join(" ")}`);
  const other = (list) => list.filter((colour) => colour.join() !== before && (dark ? isLight(colour) : isDark(colour)));
  const allowed = phone.sdk < 31 ? other(colours.slice(0, first)).length : 0;   // up to Android 11 the launch screen can only follow the phone
  const wrong = other(phone.sdk < 31 ? colours.slice(first) : colours);
  check(!wrong.length, `a flash of ${wrong.length} pictures: ${colours.map((c) => c.join("/")).join(" ")}`);
  page = await phone.page();
  return `${frames.length - first} pictures of the start, no flash${allowed ? ` (before them ${allowed} of the launch screen in the phone's own light: this Android can't do better)` : ""}`;
}

step("start", "First start: the log-in screen", async () => {
  await phone.kill();
  await phone.shell(`pm clear ${APP}`);
  await telegram(true);
  const said = await phone.open();
  await until("the log-in screen", async () => {   // Android may have started a moment before its network
    if (!page || page.closed || !(await page.eval("location.host")).includes("deus-school.com")) page = await phone.page("", { timeout: 4000 });
    return page.eval(`Boolean(document.querySelector('[data-act="ask"]'))`);
  }, { timeout: 60000 });
  await sleep(900);
  await phone.shot("01-login");
  const words = await page.text("h1");
  const out = await page.sticksOut();
  check(!out.length, `sticks out: ${out.join(" | ")}`);
  const version = await page.eval("window.DEUS_PLATFORM.shellVersion");
  // Capacitor's first try to write them can come before the page is there («Error injecting safe area CSS»); it writes them again
  const top = await page.eval(`getComputedStyle(document.documentElement).getPropertyValue("--safe-area-inset-top").trim()`);
  check(/^\d+px$/.test(top), `the page doesn't know the height of the status bar: «${top}»`);
  return `«${words.replace(/\s+/g, " ")}», start ${(/TotalTime: (\d+)/.exec(said) || [])[1] || "?"} ms, the page knows the app's version: ${version}`;
});

step("login", "«Log in with Telegram» opens Telegram, the code logs in", async () => {
  await page.tap('[data-act="ask"]');
  await inTelegram();
  await sleep(500);
  await phone.shot("02-telegram-opened");
  const link = (await phone.ui()).map((node) => node.text).find((text) => text.includes("tg://")) || "";
  check(/tg:\/\/resolve\?domain=\w+&start=\w+/.test(link), `Telegram got: ${link}`);
  await backFromTelegram();
  await page.waitFor("#otp");
  await sleep(500);
  await phone.shot("03-code");
  await logIn();
  await sleep(600);
  await phone.shot("04-home");
  check(bot.devices.length === 1 && /^DEUS app · Android$/.test(bot.devices[0].name), `the bot sees the device as «${(bot.devices[0] || {}).name}»`);
  const out = await page.sticksOut();
  check(!out.length, `sticks out: ${out.join(" | ")}`);
  return `${(/tg:\S+/.exec(link) || [""])[0].replace(/start=.*/, "start=…")}; the bot sees the device as «${bot.devices[0].name}»`;
});

step("launch", "The start without a flash, light and dark", async () => {
  await atHome();
  const light = await coldStart("05-start-light", false);
  await atHome({ fresh: false });
  await page.tap("#tabs [data-tab=school]");
  await page.tap('[data-act="settings"]');
  await page.tap('[data-act="theme"][data-code="dark"]');   // dark in the app while the phone is light: the harder case
  await until("the dark theme", () => page.eval(`document.documentElement.dataset.theme === "dark"`));
  await sleep(8000);   // the WebView writes the choice to the phone only after some seconds
  let dark;
  try {
    dark = await coldStart("06-start-dark", true);
    check(await page.eval(`document.documentElement.dataset.theme === "dark"`), "the app has forgotten its dark theme");
  }
  finally {
    await atHome();
    await page.tap("#tabs [data-tab=school]");
    await page.tap('[data-act="settings"]');
    await page.tap('[data-act="theme"][data-code="auto"]');
    await sleep(500);
  }
  return `light: ${light}; dark in the app on a light phone: ${dark}`;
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
  await phone.shot("07-home-dark");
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
    if (i === 1) await phone.shot("08-card");
    await page.tap('[data-act="rate"][data-r="good"]');
  }
  await page.waitFor("#reward:not([hidden])");
  await sleep(500);
  await phone.shot("09-done");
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
  await phone.shot("10-back-to-background");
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
  await phone.shot("11-home-130");
  found.push(...await page.sticksOut());
  await page.tap('[data-act="wk"]');
  await sleep(700);
  if (!(await page.eval(`Boolean(document.querySelector('[data-act="final"]'))`))) await page.tap('[data-act="level"]');
  await sleep(400);
  await phone.shot("12-wortkiste-130");
  found.push(...await page.sticksOut());
  await phone.fontScale("1.0");
  await sleep(800);
  check(!found.length, `sticks out: ${found.join(" | ")}`);
});

/** A round of verb cards from the home screen; `begun` runs when the first card is there. Gives what the app says at the end. */
async function verbCards(part, begun = async () => {}, said = true) {
  await page.tap('[data-act="verbs"]');
  await sleep(500);
  if (await page.eval(`!document.querySelector('[data-act="part"]')`)) await page.tap("#back");
  await page.tap(`[data-act="part"][data-part="${part}"]`);
  await page.tap('[data-act="cards"]');
  await page.waitFor(".card");
  await begun();
  for (let i = 0; i < 4; i++) {
    await page.tap('.session-bottom [data-act="reveal"]');
    await page.tap('[data-act="rate"][data-r="good"]');
  }
  // that it is kept: a toast, or with the offline layer (app/offline.js) a line on the result screen
  return said ? page.waitFor("#toast:not([hidden]), #reward:not([hidden])", { timeout: 25000 }) : "";
}
step("offline-middle", "Internet gone in the middle: the exercise waits and is counted once later", async () => {
  await atHome();
  const before = bot.results.length;
  const said = await verbCards(2, () => phone.internet(false));
  await phone.shot("14-offline-middle");
  check(bot.results.length === before, "the bot can't have it yet");
  const waiting = await page.eval(`JSON.parse(localStorage.getItem("deus.outbox") || "[]").length`);
  check(waiting === 1, `${waiting} results wait on the phone instead of 1`);
  await page.eval(`localStorage.setItem("deus.test", "written just now")`);
  await phone.kill();   // the student closes the app at once; the exercise must survive that
  await phone.internet(true);
  await phone.open();
  page = await phone.page();
  await until("the result to arrive", () => bot.results.length > before, { timeout: 20000 }).catch(async (error) => {
    throw new Error(`${error.message}; waiting on the phone after the start: ${await page.eval(`localStorage.getItem("deus.outbox")`)}`);
  });
  const forgot = await page.eval(`localStorage.getItem("deus.test")`) === null;
  await sleep(1500);
  check(bot.results.length === before + 1, `the bot has it ${bot.results.length - before} times`);
  check(await page.eval(`JSON.parse(localStorage.getItem("deus.outbox") || "[]").length`) === 0, "it still waits on the phone");
  return `«${said}», the app closed at once${forgot ? " (the WebView's own storage had forgotten it)" : ""}, stored once after the next start`;
});

/** `kept`: the WebView still has the page from the last time (ten minutes), else the app's own page comes. */
async function startWithout(label, kept) {
  await atHome();
  if (!kept) await page.send("Network.clearBrowserCache");
  await sleep(500);
  await phone.kill();
  await phone.internet(false);
  await phone.open();
  page = await phone.page();
  await sleep(3000);
  await phone.shot(label);
  const said = (await page.text("body")).replace(/\s+/g, " ").trim(), host = await page.eval("location.host");
  check(said.length > 20, "an empty page");
  check(!/ERR_|Webpage not available|веб-страница/i.test(said), `the WebView's own error page: ${said.slice(0, 80)}`);
  const left = await backLeaves();
  if (!left) await phone.home();
  await phone.open();
  await sleep(500);
  await phone.internet(true);
  const seconds = await byItself();
  await phone.shot(`${label}-online-again`);
  check(left, `«${said.slice(0, 60)}…» comes, but the back button does nothing there`);
  return `«${said.slice(0, 70)}…» (${host}), back leaves the app, ${seconds} s after the internet is back the home screen is there without a tap`;
}
step("offline-start", "Start without internet, the page still kept from the last time", () => startWithout("15-offline-start", true));
step("offline-empty", "Start without internet, nothing kept", () => startWithout("16-offline-empty", false));

step("offline-learn", "Practising with no internet from the start (the web app's service worker in the WebView)", async () => {
  if (!fs.existsSync(path.join(home, "app/sw.js"))) return "NOT CHECKED: this branch has no service worker yet (app/sw.js, lane B)";
  await atHome();
  await until("the service worker", () => page.eval("navigator.serviceWorker.ready.then(() => true)"), { timeout: 20000 });
  await sleep(5000);   // it keeps what the next start needs
  await atHome();
  check(await page.eval("Boolean(navigator.serviceWorker.controller)"), "the worker is there, but the page doesn't come through it");
  const before = bot.results.length;
  await phone.kill();
  await phone.internet(false);
  try {
    await phone.open();
    page = await phone.page();
    await page.waitFor(".tiles", { timeout: 20000 });
    await phone.shot("17-offline-home");
    // a WebView before about Chrome 83 gets Capacitor's bridge written into the page, and only when the page is asked for as text/html
    check(await page.eval("DEUS_PLATFORM.nativeApp"), "the worker's copy of the page has no native bridge: it was fetched without «Accept: text/html»");
    await verbCards(3);
    const line = await until("the line that says it is kept", () => page.eval("(document.querySelector('#reward:not([hidden])') || {}).textContent || ''"), { timeout: 12000 });
    check(!/XP/.test(line), `points the bot hasn't given: ${line}`);
    await phone.shot("17-offline-done");
    check(bot.results.length === before, "the bot can't have it yet");
  } finally { await phone.internet(true); }
  await until("the result to arrive without a tap", () => bot.results.length > before, { timeout: 30000 });
  await sleep(1500);
  check(bot.results.length === before + 1, `the bot has it ${bot.results.length - before} times`);
  return "home screen and an exercise without internet, stored once when it was back, without a tap";
});

step("protected", "A protected test: the screenshot is black, elsewhere it isn't", async () => {
  bot.teacher = true;   // for now only the teacher has protected tests (NO_SHOT_FOR in app.js)
  try {
    await atHome();
    const before = await phone.blackness();
    await page.tap('[data-act="wk"]');
    await sleep(700);
    if (!(await page.eval(`Boolean(document.querySelector('[data-act="final"]'))`))) await page.tap('[data-act="level"]');   // else already in the level
    await page.tap('[data-act="final"]');
    await page.waitFor(".card");
    await sleep(700);
    await phone.shot("18-protected-test");
    const during = await phone.blackness();
    const word = await page.text(".card-word");
    await phone.key(187);   // the recent apps
    await sleep(1500);
    await phone.shot("19-protected-recents");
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

const askedForMic = (timeout = 12000) => until("the phone's question about the microphone", async () => { const nodes = await systemQuestion(); return nodes.length ? nodes : null; }, { timeout });
const allowed = async () => /RECORD_AUDIO: granted=true/.test(await phone.shell(`dumpsys package ${APP}`));

/** The student's way through the phone's settings, by the words of our text: «Разрешения» > «Микрофон» > allow. */
async function allowInSettings(words) {
  for (const word of words) {
    const node = await until(`«${word}» in the phone's settings`, async () => (await phone.ui()).find((item) => item.text === word), { timeout: 25000, every: 700 });
    await phone.tap(node.x, node.y);
    await sleep(1200);
  }
  const allow = await until("the choices for the microphone", async () => {
    const nodes = await phone.ui();
    return nodes.find((node) => /:id\/allow(_foreground_only)?_radio_button$/.test(node.id)) || nodes.find((node) => /RadioButton$/.test(node.cls));
  }, { timeout: 20000 });
  await phone.tap(allow.x, allow.y);
  await until("the permission", allowed, { timeout: 10000 });
  await phone.shot("22-mic-allowed");
  return `«${words.join("» > «")}» > «${allow.text || "allow"}»`;
}

step("mic-refused", "Microphone, «don't allow»: the app says what to do, the button leads there", async () => {
  await phone.shell(`pm revoke ${APP} android.permission.RECORD_AUDIO`, { quiet: true });
  await phone.shell(`pm clear-permission-flags ${APP} android.permission.RECORD_AUDIO user-set user-fixed`, { quiet: true });
  await beginTalk();
  const deny = async (label) => {
    const question = await askedForMic();
    if (label) await phone.shot(label);
    const no = button(question, "permission_deny_button", "permission_deny_and_dont_ask_again_button", "permission_no_upgrade_button");
    check(no, `no «don't allow» in the question: ${question.map((node) => node.text).filter(Boolean).join(" | ")}`);
    await phone.tap(no.x, no.y);
    await until("the question to go", async () => !(await systemQuestion()).length && /MainActivity/.test((await phone.front()).activity), { timeout: 10000 });
    await page.waitFor('[data-act="phone"]', { timeout: 10000 });
    await sleep(700);   // a tap while the question is still leaving gets lost
  };
  await deny("20-mic-question");
  await sleep(500);
  await phone.shot("21-mic-refused");
  const said = (await page.text("#sprRecNote")).trim(), out = await page.sticksOut();
  check(!out.length, `sticks out: ${out.join(" | ")}`);
  await page.tap('[data-act="go"]');   // asked again, refused again: from now on Android doesn't ask any more
  const again = await askedForMic(6000).then(() => true, () => false);
  if (again) await deny();
  // what the text tells to tap, in the phone's own language
  const words = [...(await page.eval(`window.DEUS_I18N.nat_mic_no[${Math.max(0, ["en", "de", "ru", "uz"].indexOf(about.language.slice(0, 2)))}]`)).matchAll(/[«“]([^»”]+)[»”]/g)].map((match) => match[1]);
  await page.tap('[data-act="phone"]');
  await until("the phone's settings", async () => /settings/i.test((await phone.front()).app), { timeout: 20000 });
  await sleep(900);
  await phone.shot("22-mic-settings");
  const way = await allowInSettings(words);
  await phone.open();
  await sleep(700);
  await page.tap('[data-act="go"]');
  await until("the recorder to run", recording, { timeout: 15000 });
  return `«${said}», then the settings of the app, there ${way}, and it records`;
});

/** Does the app keep the screen on? Chrome itself does as long as somebody watches the page as this test does, so it lets go for the look. */
async function awake() {
  page.close();
  await sleep(1200);
  const on = /KEEP_SCREEN_ON/.test(await phone.flags());
  page = await phone.page();
  return on;
}
step("mic", "Microphone: the phone asks at the first recording, after «allow» the talk is recorded and sent", async () => {
  await phone.shell(`pm revoke ${APP} android.permission.RECORD_AUDIO`, { quiet: true });
  await phone.shell(`pm clear-permission-flags ${APP} android.permission.RECORD_AUDIO user-set user-fixed`, { quiet: true });
  check(!(await allowed()), "allowed before anyone asked");
  bot.talk = "prep";
  bot.talkStart = 0;
  await atHome();
  await page.tap('[data-act="spr"]');
  await page.waitFor('[data-act="ready"]');
  check(!(await awake()), `the screen stays on before anything is recorded: ${await phone.flags()}`);
  await page.tap('[data-act="ready"]');
  let question = null;
  try { question = await askedForMic(); }
  catch (error) { throw new Error(`the phone never asks for the microphone; the app says «${(await page.text("#sprRecNote")).trim()}»`); }
  const words = question.map((node) => node.text).filter(Boolean);
  const allow = button(question, "permission_allow_foreground_only_button", "permission_allow_button", "permission_allow_one_time_button");
  check(allow, `no «allow» in the question: ${words.join(" | ")}`);
  await phone.tap(allow.x, allow.y);
  await until("the recorder to run", recording, { timeout: 20000 });
  const stays = await awake();
  await sleep(2500);
  await phone.shot("23-mic-recording");
  await phone.turn(true);   // turning the phone doesn't stop it
  const turned = await recording();
  await phone.shot("24-mic-turned");
  await phone.turn(false);
  await sleep(1500);
  const clock = (await page.text("#sprClock")).trim();
  await page.tap('[data-act="stop"]');
  const dialog = await until("the question before sending", async () => (await phone.ui()).find((node) => node.id === "android:id/button1"));
  await phone.shot("25-mic-confirm");
  await phone.tap(dialog.x, dialog.y);
  await until("the talk at the bot", () => bot.sent.length > 0, { timeout: 30000 });
  await sleep(500);
  const talk = bot.sent[bot.sent.length - 1];
  check(talk.mp3 && talk.seconds >= 3, `what arrived: ${JSON.stringify(talk)}`);
  check(turned, "turning the phone stopped the recording");
  check(stays, "the screen may go dark while recording");
  check(!(await awake()), `the screen still stays on after the recording: ${await phone.flags()}`);
  return `«${words[0]}», clock at ${clock}, ${talk.seconds} s of mp3 (${Math.round(talk.bytes / 1024)} KB) arrived; goes on while the phone is turned, the screen stays on until the end, the buttons say «${dialog.text}»`;
});

step("turned", "Turned sideways and in a small window: the same page, nothing cut", async () => {
  await atHome();
  await page.eval(`window.__same = "yes"`);
  await phone.turn(true);
  await sleep(600);
  await phone.shot("26-sideways");
  const wide = await page.eval("innerWidth > innerHeight"), out = await page.sticksOut();
  await phone.turn(false);
  await phone.shell("wm size 720x960");   // the upper half of a split screen
  phone.moved();
  await sleep(1800);
  await phone.shot("27-small-window");
  out.push(...await page.sticksOut());
  const same = await page.eval(`window.__same`);
  await phone.shell("wm size reset");
  phone.moved();
  await sleep(1200);
  check(wide, "it doesn't turn");
  check(same === "yes", "the page was loaded again");
  check(!out.length, `sticks out: ${out.join(" | ")}`);
});

step("links", "Links: Telegram opens Telegram (or the browser), the website the browser, and the app stays as it was", async () => {
  await atHome();
  await page.eval(`window.__same = "yes"`);
  await page.tap("#tabs [data-tab=school]");
  const opened = [];
  const go = async (selector, label) => {
    await page.tap(selector);
    const front = await until("something in front of the app", async () => { const now = await phone.front(); return now.app && !/MainActivity/.test(now.activity) ? now : null; }, { timeout: 12000 });
    await sleep(1200);
    if (label) await phone.shot(label);
    opened.push(`${selector.replace(/[^\w/ -]/g, " ").replace(/data-(act|path)/g, "").trim().replace(/\s+/g, " ")} > ${front.app === APP ? "Telegram" : front.app}`);
    return front;
  };
  check(/TelegramStandIn/.test((await go('[data-act="channel"]')).activity), "the channel doesn't open Telegram");
  const link = (await phone.ui()).map((node) => node.text).find((text) => text.includes("tg://")) || "";
  await phone.back();
  await comeBack();
  await telegram(false);
  await atHome();
  await page.eval(`window.__same = "yes"`);
  await page.tap("#tabs [data-tab=school]");
  check((await go('[data-act="channel"]', "28-no-telegram")).app !== APP, "without Telegram nothing opens");
  await comeBack();
  check((await go('[data-act="site"][data-path="/results/"]', "29-website")).app !== APP, "a page of the website stays in the app");
  await comeBack();
  await telegram(true);
  page = null;
  return `${opened.join("; ")}; Telegram got ${(/tg:\S+/.exec(link) || ["?"])[0]}`;
});

step("app-links", "A link to the app opens the app at its section, the download page stays in the browser", async () => {
  await phone.shell(phone.sdk >= 31 ? `pm set-app-links --package ${APP} 2 deus-school.com` : `pm set-app-link --user 0 ${APP} always`);   // what assetlinks.json on the site does by itself
  const follow = (url) => phone.shell(`am start -W -a android.intent.action.VIEW -c android.intent.category.BROWSABLE -d '${url}'`);
  await atHome();
  await phone.kill();
  await follow("https://deus-school.com/app-next/?open=wk");
  check(/MainActivity/.test((await phone.front()).activity), "the app doesn't open");
  page = await phone.page();
  await page.waitFor("#title");
  const cold = await until("Wortkiste", async () => { const text = await page.title(); return /Wortkiste/.test(text) ? text : null; });
  await page.eval(`window.__same = "yes"`);
  await follow("https://deus-school.com/app-next/?open=progress");
  await until("the progress tab", () => page.eval(`Boolean(document.querySelector("#tabs button.on[data-tab=progress]"))`));
  check(await page.eval(`window.__same`) === "yes", "an open app was loaded again");
  const elsewhere = [];
  for (const url of ["https://deus-school.com/app-next/get/", "https://deus-school.com/kurse/"]) {
    await follow(url);
    await sleep(700);
    const front = await phone.front();
    check(front.app !== APP, `${url} opens the app`);
    elsewhere.push(front.app);
  }
  return `closed: «${cold}», open: the progress tab without loading again; /get/ and /kurse/ go to ${[...new Set(elsewhere)].join(", ")}`;
});

step("shortcuts", "Long press on the icon: three sections in the phone's language", async () => {
  await atHome();
  await phone.home();
  await sleep(1200);
  const icon = async () => (await phone.ui()).find((node) => node.pkg !== APP && /^DEUS Lernen\b/.test(node.desc || node.text) && node.right - node.left < 400);
  let spot = await icon();   // in the dock it may be a guess of the launcher («suggested app: …»): that one has another menu
  const allApps = [() => phone.swipe(360, 1300, 360, 300, 250), () => phone.swipe(360, 980, 360, 150, 180), () => phone.shell("am start -a android.intent.action.ALL_APPS", { quiet: true })];
  while (!spot && allApps.length) {   // every launcher has its own way to the list of all apps
    await allApps.shift()();
    await sleep(1500);
    spot = await icon();
  }
  if (!spot) await phone.shot("30-no-icon");
  check(spot, `the icon is nowhere to be found: ${(await phone.ui()).map((node) => node.desc || node.text).filter(Boolean).join(" | ").slice(0, 300)}`);
  await phone.press(spot.x, spot.y - 10, 1100);
  await sleep(1200);
  await phone.shot("30-shortcuts");
  const theVerbs = (all) => all.find((node) => /^(Verbs|Verben|Глаголы|Fe'llar)$/.test(node.text || node.desc));
  let nodes = await phone.ui();
  const fold = !theVerbs(nodes) && nodes.find((node) => /^(Shortcuts|Tezkor tugmalar)$/.test(node.text));
  if (fold) {   // Android 17 folds them up since «Widgets» is in this menu too: one tap more, on the arrow beside the word
    const arrow = nodes.filter((node) => Math.abs(node.y - fold.y) < 40 && node.left >= fold.right - 5).sort((a, b) => a.left - b.left)[0];
    await phone.tap((arrow || fold).x, fold.y);
    await sleep(1200);
    await phone.shot("31-shortcuts-unfolded");
    nodes = await phone.ui();
  }
  const words = nodes.map((node) => node.text || node.desc).filter(Boolean), verbs = theVerbs(nodes);
  check(verbs, `after a long press: ${words.join(" | ").slice(0, 200)}`);
  await phone.tap(verbs.x, verbs.y);
  await until("the verbs", async () => (await phone.front()).app === APP && /Verb|Глаголы|Fe'llar|Уровень/.test(await page.title()), { timeout: 15000 });
  return words.filter((word) => /^(Wortkiste|Verbs|Verben|Глаголы|Fe'llar|Progress|Fortschritt|Прогресс|Natijalar)$/.test(word)).join(", ") + (fold ? `; folded up under «${fold.text}»` : "");
});

step("update", "A new version: a line and one quiet hint, a full page only when the old one no longer works", async () => {
  const file = (latest, min) => { const text = JSON.stringify({ android: { latest, min, url: "https://deus-school.com/new.apk" } }); for (const where of ["/app/shell.json", "/app-next/shell.json"]) world.files.set(where, text); };
  try {
    file("9.9.9", "0.0.1");
    await atHome();
    // the hint comes 2.5 s after the start and stays 9 s; a slow phone may spend that long in atHome(). The app notes the
    // version the moment it shows it, so that counts too.
    const hint = await until("the quiet hint", () => page.eval(`(() => {
      const line = document.querySelector(".nat-hint");
      if (line) return line.textContent;
      return localStorage.getItem("deus.shell.hint") === "9.9.9" ? "(shown, and gone again before the test looked)" : null;
    })()`), { timeout: 15000 });
    await sleep(500);
    if (await page.eval(`Boolean(document.querySelector(".nat-hint"))`)) await phone.shot("31-update-hint");
    await page.tap("#tabs [data-tab=school]");
    await page.tap('[data-act="settings"]');
    const line = await page.waitFor('[data-act="shell"]');
    await sleep(400);
    await phone.shot("32-update-line");
    let out = await page.sticksOut();
    await atHome();
    await sleep(4500);
    check(!(await page.eval(`Boolean(document.querySelector(".nat-hint"))`)), "the hint comes a second time");
    file("9.9.9", "9.0.0");
    await phone.kill();
    await phone.open();
    page = await phone.page();
    const must = await page.waitFor(".nat-must", { timeout: 20000 });
    await sleep(500);
    await phone.shot("33-update-must");
    out = out.concat(await page.sticksOut());
    check(!out.length, `sticks out: ${out.join(" | ")}`);
    await page.tap(".nat-must .btn");
    await until("the browser with the download", async () => { const app = (await phone.front()).app; return app && app !== APP; }, { timeout: 10000 });
    await phone.open();
    await sleep(500);
    check(await backLeaves(), "back on that page does nothing");
    return `«${hint}» once; «${String(line).replace(/\s+/g, " ")}»; «${String(must).split("\n")[0]}»`;
  } finally { for (const where of ["/app/shell.json", "/app-next/shell.json"]) world.files.delete(where); }
});

step("over", "The new version is installed over the old one: still logged in, a waiting exercise goes out", async () => {
  await atHome();
  const before = bot.results.length;
  await verbCards(3, () => phone.internet(false), false);
  await until("the exercise to wait on the phone", () => page.eval(`JSON.parse(localStorage.getItem("deus.outbox") || "[]").length === 1`), { timeout: 5000 });
  await phone.adb("install", "-r", args.apk);
  await phone.internet(true);
  await phone.open();
  page = await phone.page();
  await until("the app to be up", () => page.eval(`Boolean(document.querySelector("#view").children.length && !document.querySelector(".boot"))`), { timeout: 40000 });
  check(!(await page.eval(`document.body.classList.contains("login-open")`)), "the new version asks for the log-in again");
  await until("the result to arrive", () => bot.results.length > before, { timeout: 25000 });
  await sleep(1500);
  check(bot.results.length === before + 1, `the bot has it ${bot.results.length - before} times`);
  return "no new log-in, the exercise from before is stored once";
});

step("crash", "The page's own process dies: the app loads it again by itself", async () => {
  await atHome();
  await page.tap('[data-act="verbs"]');
  await sleep(1500);
  const before = await page.title();
  page.send("Page.crash").catch(() => {});
  await sleep(2500);
  check((await phone.front()).app === APP, "the whole app closed");
  page = await phone.page("deus-school.com");
  const after = await until("the page again", async () => (await page.eval(`Boolean(document.querySelector("#view").children.length && !document.querySelector(".boot"))`)) && page.title(), { timeout: 20000 });
  check(after === before, `it was on «${before}», now it is on «${after}»`);
  return `«${before}» again`;
});

step("keyboard", "The keyboard: the field and its button stay in sight above it, «back» closes only the keyboard", async () => {
  await phone.shell("settings put secure show_ime_with_hard_keyboard 1");
  bot.judged = true;   // a talk has its feedback: the question to Sophie is written at the very bottom of the page
  const said = [];
  const above = async (label, field, act, text) => {
    const room = () => page.eval(`Math.round(window.visualViewport.height)`);
    const before = await room();
    await page.tap(field);
    await until("the phone's keyboard", phone.keyboard, { timeout: 12000 });
    await phone.type(text.replace(/ /g, "%s"));
    await sleep(900);
    await phone.shot(label);
    const after = await room(), out = await page.eval(`[...document.querySelectorAll(${JSON.stringify(`${field}, ${act}`)})].map((el) => { const r = el.getBoundingClientRect(), v = window.visualViewport; return { what: el.id || el.dataset.act, wide: Math.round(r.width), top: Math.round(r.top - v.offsetTop), bottom: Math.round(r.bottom - v.offsetTop) }; })`);
    check(out[0].wide > 200, `the field is only ${out[0].wide} wide`);
    check(after < before - 150, `the page doesn't make room for the keyboard: ${before} > ${after}`);
    for (const part of out) check(part.top >= 0 && part.bottom <= after + 1, `behind the keyboard: ${part.what} ${part.top}-${part.bottom} of ${after}`);
    check((await page.eval(`document.querySelector(${JSON.stringify(field)}).value`)).includes(text.split(" ")[0]), "the typed text isn't in the field");
    await phone.back();
    await until("the keyboard to go", async () => !(await phone.keyboard()), { timeout: 8000 });
    await sleep(600);
    check(await page.eval(`Boolean(document.querySelector(${JSON.stringify(field)}))`), "«back» left the page as well");
    check(Math.abs((await room()) - before) < 3, `the room doesn't come back: ${before} > ${await room()}`);
    said.push(`${before} > ${after}`);
  };
  try {
    await atHome();
    await page.tap('[data-act="spr"]');
    await page.tap('[data-act="talk"]');
    await page.waitFor("#sprAsk");
    await above("37-keyboard-question", "#sprAsk", '[data-act="ask"]', "Warum ein Beispiel");
    await page.tap('[data-act="ask"]');
    await until("Sophie's answer", () => page.eval(`document.querySelectorAll("#sprChat .chat-msg.sophie:not(.typing)").length === 2`), { timeout: 10000 });
    await atHome({ fresh: false });
    await page.tap('[data-act="fb"]');
    await page.waitFor("#fbText");
    await above("38-keyboard-feedback", "#fbText", '[data-act="send"]', "Alles gut");
    return `both fields and their buttons above the keyboard (room ${said.join(", ")}), the question was answered`;
  } finally {
    bot.judged = false;
    await phone.shell("settings put secure show_ime_with_hard_keyboard 0");
  }
});

step("abilities", "Sound without a tap, copying, a picture into the gallery", async () => {
  await atHome();
  // half a second of silence as a wav, played by the page itself (the music in DEUS Familie, the words' sound)
  const sound = await page.eval(`(() => { const n = 4000, b = new DataView(new ArrayBuffer(44 + n)), w = (at, text) => [...text].forEach((c, i) => b.setUint8(at + i, c.charCodeAt(0)));
    w(0, "RIFF"); b.setUint32(4, 36 + n, true); w(8, "WAVEfmt "); b.setUint32(16, 16, true); b.setUint16(20, 1, true); b.setUint16(22, 1, true); b.setUint32(24, 8000, true); b.setUint32(28, 8000, true); b.setUint16(32, 1, true); b.setUint16(34, 8, true); w(36, "data"); b.setUint32(40, n, true); for (let i = 0; i < n; i++) b.setUint8(44 + i, 128);
    return new Audio(URL.createObjectURL(new Blob([b.buffer], { type: "audio/wav" }))).play().then(() => "plays", (error) => error.name); })()`);
  await page.eval(`(() => { const b = document.createElement("button"); b.id = "tryCopy"; b.textContent = "copy"; b.style.cssText = "position:fixed;z-index:99;left:40px;right:40px;top:40%;height:80px"; b.onclick = () => window.DEUS_PLATFORM.copy("DEUS Lernen").then((there) => { window.__copied = there ? "copies" : "refused"; b.outerHTML = '<textarea id="tryPaste" style="' + b.style.cssText + '"></textarea>'; }); document.body.appendChild(b); })()`);
  await page.tap("#tryCopy");
  let copied = await until("an answer about copying", () => page.eval("window.__copied || null"), { timeout: 8000 }).catch(() => "no answer");
  if (copied === "copies") {   // is it really there? put it into a field
    await page.tap("#tryPaste");
    await sleep(500);
    await phone.key(279);
    await sleep(500);
    const pasted = await page.eval(`document.getElementById("tryPaste").value`);
    if (pasted !== "DEUS Lernen") copied = `says it copied, but the field gets «${pasted}»`;
  }
  await page.eval(`document.querySelectorAll("#tryCopy, #tryPaste").forEach((el) => el.remove())`);
  const saved = await savePicture();
  check(sound === "plays", `sound without a tap: ${sound}`);
  check(copied === "copies", `copying: ${copied}`);
  return `sound ${sound}, ${copied}, ${saved}`;
});
/** The certificate's way out of the app: into the gallery (Android 10 and newer), else the phone's «share with …». */
async function savePicture() {
  const answer = await page.eval(`(() => { const c = document.createElement("canvas"); c.width = c.height = 40; c.getContext("2d").fillRect(0, 0, 40, 40);
    return window.Capacitor.Plugins.DeusScreen.saveImage({ data: c.toDataURL("image/png").split(",")[1], name: "DEUS test.png" }).then((a) => JSON.stringify(a), (e) => "refused: " + e.message); })()`);
  check(!/refused/.test(answer), `the picture: ${answer}`);
  if (phone.sdk >= 29) {
    const there = await phone.shell(`content query --uri content://media/external/images/media --projection _display_name:relative_path --where "_display_name LIKE 'DEUS test%'"`);
    check(/DEUS Lernen/.test(there), `not in the gallery: ${there.slice(0, 120)}`);
    return `the picture is in the gallery (${(/relative_path=([^,\n]*)/.exec(there) || [])[1]})`;
  }
  await until("«share with …»", async () => { const front = await phone.front(); return front.app && !/MainActivity/.test(front.activity); }, { timeout: 10000 });
  await sleep(800);
  await phone.shot("35-share");
  await phone.back();
  return "the phone offers to share the picture";
}

step("no-webview", "A phone without a WebView: a page that says what to do", async () => {
  const packages = (await phone.shell("pm list packages")).split("\n").map((line) => line.replace("package:", "").trim()).filter((name) => /webview$/.test(name) || (phone.sdk < 29 && name === "com.android.chrome"));
  for (const name of packages) await phone.shell(`pm disable ${name}`, { quiet: true });
  await sleep(1500);
  try {
    await phone.kill();
    await sleep(2500);   // Android also ends every app that had the WebView open
    let words = [], said = "";
    for (let i = 0; i < 3 && !words.length; i++) {
      said = await phone.open();
      await sleep(2500);
      words = (await phone.ui()).filter((node) => node.pkg === APP).map((node) => node.text).filter(Boolean);
    }
    await phone.shot("36-no-webview");
    const here = `on the screen: ${words.join(" | ").slice(0, 160) || `nothing; the start said: ${said.replace(/\s+/g, " ").slice(0, 200)}`} (switched off: ${packages.join(", ")})`;
    if (/Привет|Глаголы/.test(words.join(" "))) return "NOT CHECKED: this Android doesn't let its WebView be switched off, the app simply runs";
    if (phone.sdk < 29) {   // up to Android 9 another one steps in for Chrome: too old in this image
      check(/WebView/.test(words.join(" ")), here);
      return `another old WebView steps in here: «${words[1]}»`;
    }
    check(/Не хватает одной части Android|Android.ning bir qismi yetishmayapti|Ein Teil von Android fehlt|One part of Android is missing/.test(words.join(" ")), here);
    check(words.length === 3, here);
    return `«${words[0]}», button «${words[2]}»`;
  } finally {
    for (const name of packages) await phone.shell(`pm enable ${name}`, { quiet: true });
    await sleep(2500);
    page = null;
  }
});

step("away", "The phone throws the app out while the student fetches the code in Telegram", async () => {
  await phone.kill();
  await phone.shell(`pm clear ${APP}`);
  await phone.open();
  page = await phone.page();
  await page.waitFor('[data-act="ask"]', { timeout: 40000 });
  await sleep(500);
  await page.tap('[data-act="ask"]');
  await inTelegram();
  await sleep(6000);   // reading the message
  await phone.home();
  const pid = await phone.pid();
  await phone.shell(`kill -9 ${pid}`, { quiet: true });   // what Android does when it needs the memory
  await until("the app to be gone", async () => (await phone.pid()) !== pid, { timeout: 5000 });
  await phone.open();
  if (/TelegramStandIn/.test((await phone.front()).activity)) await backFromTelegram();   // the stand-in lives in the same app
  page = await phone.page();
  await page.waitFor("#otp", { timeout: 30000 });
  await logIn();
  return "the screen for the code is there again, the code logs in";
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
  await calm(20000);
  await phone.open();
  page = await phone.page();
  await until("the app to be up", () => page.eval(`Boolean(document.querySelector("#view").children.length && !document.querySelector(".boot"))`), { timeout: 40000 });
  await sleep(800);
  await phone.shot("34-after-restore");
  const inside = await page.eval(`Boolean(localStorage.getItem("deus.session"))`);
  check(!inside, `backup: «${result}»; a new installation is logged in by itself with the old session and device id`);
  let direct = "";
  if (phone.sdk >= 31) {   // straight from the old phone to the new one: Android asks no «allowBackup» there
    await logIn();
    await phone.home();
    const other = "com.google.android.gms/.backup.migrate.service.D2dTransport";
    await phone.shell(`settings put secure backup_enable_d2d_test_mode 1; bmgr transport ${other}; bmgr init ${other}`, { quiet: true });
    const told = await phone.shell(`bmgr backupnow ${APP}`, { timeout: 120000, quiet: true });
    direct = (new RegExp(`Package ${APP} with result: (.*)`).exec(told) || [])[1] || told.split("\n").slice(-2).join(" ");
    await phone.adb("uninstall", APP);
    await phone.shell("bmgr transport com.google.android.gms/.backup.BackupTransportService", { quiet: true });
    await install();
    await phone.open();
    page = await phone.page();
    await until("the app to be up", () => page.eval(`Boolean(document.querySelector("#view").children.length && !document.querySelector(".boot"))`), { timeout: 40000 });
    const moved = await page.eval(`Boolean(localStorage.getItem("deus.session"))`);
    await phone.shell(`bmgr init ${other}; settings put secure backup_enable_d2d_test_mode 0; bmgr transport ${local}`, { quiet: true });
    check(!moved, `from phone to phone: «${direct}»; the new phone is logged in by itself`);
  }
  return `backup: «${result}»${direct ? `, from phone to phone: «${direct}»` : ""}; a new installation starts at the log-in screen`;
});

step("old", "A WebView that is too old: a page that says what to do", async () => {
  await phone.shell(`pm clear ${APP}`);
  await phone.open();
  page = await phone.page();
  await sleep(2500);
  await phone.shot("01-old-webview");
  const said = (await page.text("body")).replace(/\s+/g, " ").trim(), out = await page.sticksOut();
  check(/WebView/.test(said), `the page says: ${said.slice(0, 120)}`);
  check(!out.length, `sticks out: ${out.join(" | ")}`);
  await page.tap("#again");
  await until("the way to the update", async () => { const app = (await phone.front()).app; return app && app !== APP; }, { timeout: 10000 });
  await sleep(1500);
  await phone.shot("02-old-webview-update");
  return `«${said.slice(0, 90)}…», the button leads to ${(await phone.front()).app}`;
});

// ------------------------------------------------------------------ the evening reminder and the widget (--part today, asleep, widget)
part = "today";
const DAY = 24 * 60 * 60;
/** The app's language, on purpose another one than the phone's on Android 10: the widget and the reminder go by the app. */
const SPOKEN = args.name.startsWith("17") ? "uz" : "ru";
const REMINDERS = { ru: "🔥 5 дней подряд. Ещё одно упражнение, и огонь горит дальше!", uz: "🔥 Ketma-ket 5 kun. Yana bitta mashq, va olov yonaveradi!" };   // made up; the real ones come from the bot
const CHANNEL = { ru: "Напоминания", uz: "Eslatmalar" }[SPOKEN];
const WIDGET = {
  ru: { done: "Сегодня есть!", yet: "Ещё одно упражнение", over: "Начни новую серию", out: "Открой DEUS Lernen" },
  uz: { done: "Bugun bajarildi!", yet: "Yana bitta mashq", over: "Yangi seriyani boshlang", out: "DEUS Lernen'ni oching" },
}[SPOKEN];
const seconds = () => Math.floor(Date.now() / 1000) + bot.ahead;
/** The bot's list from that moment on, one a day; from the fourth on only with the bot's yes. */
const list = (first) => Array.from({ length: 7 }, (_, i) => ({ at: Math.floor(first) + i * DAY, kind: i ? "comeback" : "nudge", text: i ? `${REMINDERS[SPOKEN]} (${i + 1})` : REMINDERS[SPOKEN], open: "wk", ...(i > 2 ? { ask: true } : {}) }));
/** The clocks of the phone and of the bot at noon (UTC) of the next day: nothing is done on it yet, and nothing was shown. */
let noon = Math.floor(Date.now() / 1000 / DAY) * DAY + DAY / 2;
async function nextDay() {
  noon += DAY;
  bot.ahead = noon - Math.floor(Date.now() / 1000);
  await phone.clock(bot.ahead);
}
async function toSettings() {
  await page.tap("#tabs [data-tab=school]");
  await page.tap('[data-act="settings"]');
  await page.waitFor('[data-act="logout"]');
}
/** The app opened again as it is: no force-stop, which would delete its alarms and its notifications. */
async function openAgain() {
  await phone.open();
  await atHome({ fresh: false });
}
async function logOut() {
  await toSettings();
  phone.moved();        // measured anew: right after a restart of Android the bars at the top and the bottom come later than the page
  await sleep(1000);
  await page.tap('[data-act="logout"]');
  await sleep(1200);
  const yes = button(await phone.ui(), "button1");   // the page's confirm(), shown by Android
  if (yes) await phone.tap(yes.x, yes.y); else await page.send("Page.handleJavaScriptDialog", { accept: true });
  await until("the log-in screen", () => page.eval(`document.body.classList.contains("login-open")`), { timeout: 30000 });
}
const REMIND = "REMIND REMIND_ASLEEP";
const alarms = (what, wanted, options) => until(`${what} (now: ${wanted || "none"})`, async () => (await phone.alarms()) === wanted, { timeout: 25000, ...options })
  .catch(async (error) => { throw new Error(`${error.message}; Android has: ${(await phone.alarms()) || "none"}`); });
/** From Android 13 on a phone has to allow it; the first step does it with a tap. */
const mayShow = async () => { if (phone.sdk >= 33) await phone.shell(`pm grant ${APP} android.permission.POST_NOTIFICATIONS`); };
const shown = (options) => until("the reminder on the phone", async () => (await phone.notes())[0], { timeout: 20000, every: 1000, ...options });
/** The page is at the Wortkiste, whether it was open or had to start. */
async function atWortkiste() {
  await until("the app in front", async () => (await phone.front()).app === APP, { timeout: 20000 });
  page = await phone.page("deus-school.com");
  await until("the Wortkiste", async () => /Wortkiste/.test(await page.title()), { timeout: 40000 });
  return page.eval("location.search");
}

step("remind", "The evening reminder: Android asks only after the tap; with the app closed it comes at its time, and a tap leads to the exercise", async () => {
  await telegram(true);
  if (phone.sdk >= 33) await phone.shell(`pm revoke ${APP} android.permission.POST_NOTIFICATIONS; pm clear-permission-flags ${APP} android.permission.POST_NOTIFICATIONS user-set user-fixed`, { quiet: true });
  bot.language = SPOKEN;
  bot.remind = { place: "telegram", asked: true, streak: 5, done: "", plan: [] };
  await nextDay();
  await atHome();
  check(!(await systemQuestion()).length, "Android asks before anybody has tapped on anything");
  await alarms("no alarm while Sophie writes", "");
  await toSettings();
  await sleep(600);
  await phone.shot("50-settings");
  bot.remind.plan = list(seconds() + 80);
  await page.tap('[data-act="remind"][data-code="phone"]');
  if (phone.sdk >= 33) {
    const yes = await until("Android's question", async () => button(await systemQuestion(), "permission_allow_button"), { timeout: 15000 });
    await phone.shot("51-android-asks");
    await phone.tap(yes.x, yes.y);
  }
  await until("the bot to hear it", () => bot.remind.place === "phone", { timeout: 15000 });
  await alarms("the reminder's alarms", REMIND);
  await phone.close();
  await alarms("the alarms with the app closed", REMIND);
  const { at, text } = bot.remind.plan[0], before = bot.todays.length;
  check(seconds() < at, "too slow: the reminder's time came before the app was closed");
  const note = await shown({ timeout: 240000, every: 2000 }), late = seconds() - at;
  check(late >= 0, `it came ${-late} s too early`);
  check(note.text === text && note.channel === CHANNEL, `it says «${note.text}», its channel is called «${note.channel}»`);
  check(bot.todays.length === before + 1 && bot.todays[before].can, `the phone asked the bot ${bot.todays.length - before} times: ${JSON.stringify(bot.todays.slice(before))}`);
  for (const dark of [false, true]) {
    await phone.dark(dark);
    await sleep(1500);
    await phone.shell("cmd statusbar expand-notifications");
    await sleep(1500);
    await phone.shot(`52-reminder${dark ? "-dark" : ""}`);
  }
  await phone.dark(false);
  await sleep(1500);
  await phone.shell("cmd statusbar expand-notifications");
  await sleep(1200);
  const line = await until("the reminder in the list", async () => (await phone.ui()).find((node) => node.text.startsWith(text.slice(0, 16))), { timeout: 15000 });
  await phone.tap(line.x, line.y);
  const search = await atWortkiste(), painted = await onTheGlass();
  await phone.shot("53-reminder-tapped");
  check(/open=wk/.test(search) && /src=nudge/.test(search), `the app opened with «${search}»`);
  check(!(await phone.notes()).length, "the reminder is still there after the tap");
  await phone.home();
  await phone.ring();
  await sleep(1500);
  check(!(await phone.notes()).length, "a second reminder on the same day");
  return `«${note.text}» ${late} s after its time, in the channel «${note.channel}»; one question to the bot; after the tap the exercise is on the screen (${painted} s to paint it); no second one that day`;
});

step("remind-done", "No reminder while the app is open or after an exercise, whatever the bot says; set again after a restart; nothing left after the log-out", async () => {
  await mayShow();
  bot.language = SPOKEN;
  bot.remind = { place: "phone", asked: true, streak: 5, done: "", plan: [] };
  await nextDay();
  await openAgain();
  bot.remind.plan = list(seconds() + 45);
  await atHome();
  await alarms("the next reminder's alarms", REMIND);
  await until("its time", () => seconds() > bot.remind.plan[0].at, { timeout: 60000 });
  await phone.ring();                                      // (Android may take a minute longer; the first step waits for it)
  await sleep(2500);
  check(!(await phone.notes()).length, "a reminder popped up while the app is open");
  await alarms("the alarms for a quarter of an hour later", REMIND);
  await phone.close();
  await phone.ring();                                      // that quarter of an hour is over, and the app is closed
  await shown();                                           // so the way works; and now an exercise
  await openAgain();
  check((await phone.notes()).length === 1, "it went away although nothing was done yet");
  await verbCards(1);
  await until("the reminder to go away after the exercise", async () => !(await phone.notes()).length);
  bot.remind.done = "";                                    // the bot doesn't know of it, as when the result still waits on the phone
  bot.remind.plan = list(seconds() - 60);
  await phone.close();
  await phone.ring();
  await sleep(2000);
  check(!(await phone.notes()).length, "a reminder although an exercise was done on this phone today");
  await phone.restart();
  await alarms("the alarms after Android's restart, the app wasn't opened", REMIND, { timeout: 90000 });
  check(!(await phone.notes()).length, "a reminder after the restart although an exercise was done today");
  await phone.internet(true);
  await openAgain();
  await logOut();
  await alarms("no alarm after the log-out", "");
  const before = bot.todays.length;
  await nextDay();
  await phone.ring();
  await sleep(1500);
  check(!(await phone.notes()).length && bot.todays.length === before, "after the log-out the phone still asks or reminds");
  return "not while the app is open, later yes; gone with the exercise, silent the rest of the day; back after the restart; after the log-out no alarm and no question";
});

part = "asleep";
/** The battery saver on, the screen off, and Android's deepest sleep at once instead of after an hour. */
async function fallAsleep() {
  await phone.shell(`dumpsys battery unplug; settings put global low_power 1; input keyevent 223; sleep 2; dumpsys deviceidle enable all; dumpsys deviceidle force-idle deep`);
  const state = await phone.shell("dumpsys deviceidle get deep; settings get global low_power; dumpsys power | grep -m1 mWakefulness=");
  check(/IDLE\s+1/.test(state), `the phone doesn't sleep: ${state.replace(/\s+/g, " ")}`);
}
async function wakeUp() {
  await phone.shell("dumpsys deviceidle unforce; dumpsys battery reset; settings put global low_power 0; input keyevent 224; input keyevent 82", { quiet: true });
  await sleep(1500);
}
step("remind-elsewhere", "Practised in Telegram, the app closed, the phone in deep sleep with the battery saver on: it asks the bot and stays silent", async () => {
  await mayShow();
  bot.language = SPOKEN;
  await nextDay();
  bot.remind = { place: "phone", asked: true, streak: 5, done: "", plan: [] };
  await openAgain();
  bot.remind.plan = list(seconds() + 75);
  await atHome();
  await alarms("the reminder's alarms", REMIND);
  const { at } = bot.remind.plan[0], before = bot.todays.length;
  await phone.close();
  Object.assign(bot.remind, { done: new Date(seconds() * 1000).toISOString().slice(0, 10), streak: 6, plan: list(at + DAY) });   // this phone hears nothing of it
  try {
    await fallAsleep();
    const asked = await until("the phone to ask the bot", () => bot.todays[before], { timeout: 300000, every: 1000 });
    await sleep(7000);
    check(!(await phone.notes()).length, "a reminder although an exercise was done in Telegram");
    return `asked ${Math.floor(asked.at) - at} s after the reminder's time, and no reminder`;
  } finally {
    await wakeUp();
  }
});

step("remind-asleep", "The reminder with the battery saver on and the phone in deep sleep", async () => {
  await mayShow();
  bot.language = SPOKEN;
  await nextDay();
  bot.remind = { place: "phone", asked: true, streak: 5, done: "", plan: [] };
  await openAgain();
  bot.remind.plan = list(seconds() + 75);
  await atHome();
  await alarms("the reminder's alarms", REMIND);
  const { at } = bot.remind.plan[0], before = bot.todays.length;
  await phone.close();
  try {
    await fallAsleep();
    const note = await shown({ timeout: 300000, every: 3000 }), late = seconds() - at;
    check(note.text === bot.remind.plan[0].text && late >= 0, `it says «${note.text}», ${late} s after its time`);
    check(bot.todays.length > before, "it came without asking the bot");
    return `${late} s after its time; the bot was asked ${bot.todays.length - before} times`;
  } finally {
    await wakeUp();
  }
});

part = "widget";
/** The widget on the home screen; on which of its pages it is, the launcher decides. (Android calls it a part of our app, also there.) */
const fire = async () => (await phone.ui()).find((node) => /^DEUS Lernen\. /.test(node.desc));
async function atWidget() {
  await phone.home();
  await sleep(1200);
  for (let i = 0; i < 4; i++) {
    const node = await fire();
    if (node) return node;
    await phone.swipe(640, 700, 80, 700, 200);
    await sleep(1000);
  }
  throw new Error(`no widget on the home screen: ${(await phone.ui()).map((node) => node.desc || node.text).filter(Boolean).join(" | ").slice(0, 300)}`);
}
// (closing the app or changing light and dark can take the launcher back to its first page: then the widget is looked for again)
const says = (words, options) => until(`the widget to say «${words}»`, async () => { const node = await fire() || await atWidget().catch(() => null); return node && node.desc.endsWith(words) ? node : null; }, { timeout: 30000, every: 1000, ...options })
  .catch(async (error) => { throw new Error(`${error.message}; it says: ${((await fire()) || {}).desc}`); });
/** Pulled wider as a finger does it: held until the launcher shows its handles, then the right one pulled two fields on. */
async function pullWider(words) {
  const spot = await atWidget(), field = (spot.right - spot.left) / 2, [width] = await phone.size();
  await phone.swipe(spot.x, spot.y, spot.x, spot.y, 1300);
  await sleep(1500);
  await phone.shot("62-widget-pulled");
  await phone.swipe(spot.right - 4, spot.y, Math.min(Math.round(spot.right + 2 * field), width - 12), spot.y, 1500);
  await sleep(1500);
  await atWidget();       // (the frame goes, and the launcher is at its first page again)
  return until("the words next to the fire", async () => { const all = await phone.ui(); return all.some((node) => node.text === words) && all.find((node) => /^DEUS Lernen\. /.test(node.desc)); }, { timeout: 12000, every: 1000 });
}
/** The home screen with the widget, light and dark. */
async function widgetShots(label) {
  for (const dark of [false, true]) {
    await phone.dark(dark);
    await sleep(2500);
    if (!(await fire())) await atWidget();
    await phone.shot(`${label}${dark ? "-dark" : ""}`);
  }
  await phone.dark(false);
  await sleep(1500);
}

step("widget", "Today's fire on the home screen: from the settings, in every state, also without internet; a tap leads to the exercise", async () => {
  await mayShow();
  bot.language = SPOKEN;
  await nextDay();
  bot.remind = { place: "phone", asked: true, streak: 5, done: "", plan: list(seconds() + 5 * 3600) };
  await openAgain();
  await atHome();
  await toSettings();
  await page.waitFor('[data-act="widget"]');
  await page.eval(`document.querySelector('[data-act="widget"]').scrollIntoView({ block: "center" })`);
  await sleep(600);
  await phone.shot("54-settings-widget");
  await page.tap('[data-act="widget"]');
  const add = await until("the launcher's question", async () => {
    const words = (await phone.ui()).filter((node) => node.pkg !== APP && node.pkg !== "com.android.systemui" && node.text), buttons = words.filter((node) => /Button$/.test(node.cls));
    // Android 17 doesn't call its buttons buttons: there they are the two words next to each other at the very bottom
    const low = Math.max(...words.map((node) => node.y)), last = words.filter((node) => node.y > low - 25);
    return (buttons.length ? buttons : last.length > 1 && low > (await phone.size())[1] * 0.85 ? last : []).sort((a, b) => b.right - a.right)[0];
  }, { timeout: 20000 });
  await sleep(600);
  await phone.shot("55-widget-question");
  await phone.tap(add.x, add.y);
  await sleep(1500);
  const first = await atWidget();
  check(first.desc.endsWith(` 5. ${WIDGET.yet}`), `the widget says: ${first.desc}`);
  await widgetShots("56-widget-yet");
  await alarms("the widget's alarm beside the reminder's", `LOOK ${REMIND}`);
  await phone.open();
  await until("the row in the settings to go", () => page.eval(`!document.querySelector('[data-act="widget"]')`), { timeout: 15000 });
  await atHome({ fresh: false });
  await verbCards(1);
  await sleep(500);
  await atWidget();
  const done = await says(` 6. ${WIDGET.done}`);
  await widgetShots("57-widget-done");
  // midnight comes by itself: the app is closed, and there is no internet
  await phone.internet(false);
  await phone.close();
  const now = () => Math.floor(Date.now() / 1000), midnight = noon + DAY / 2;
  await phone.clock(midnight - 45 - now());
  await sleep(2500);
  const before = await atWidget();
  check(before.desc === done.desc, `before midnight it says: ${before.desc}`);
  await says(` 6. ${WIDGET.yet}`, { timeout: 200000, every: 2000 });
  const after = Number(await phone.shell("date +%s")) - midnight;
  await widgetShots("58-widget-after-midnight");
  await phone.clock(midnight + DAY + 600 - now());       // a whole day without an exercise
  await says(WIDGET.over);
  await widgetShots("59-widget-over");
  await phone.clock(bot.ahead);
  await phone.internet(true);
  await says(` 6. ${WIDGET.done}`);
  // a tap while Android has the app closed
  await phone.close();
  const spot = await atWidget();
  await phone.tap(spot.x, spot.y);
  const search = await atWortkiste();
  check(/src=widget/.test(search), `the app opened with «${search}»`);
  await onTheGlass();
  await phone.shot("60-widget-tapped");
  // and while the app is open somewhere else
  await atHome({ fresh: false });
  await atWidget();
  await phone.tap(spot.x, spot.y);
  await atWortkiste();
  const wide = await pullWider(WIDGET.done).catch((error) => { phone.errors.push(`the launcher didn't make the widget wider: ${error.message}`); return null; });
  if (wide) await widgetShots("63-widget-wide");
  await phone.open();
  await atHome({ fresh: false });
  await logOut();
  await atWidget();
  await says(WIDGET.out);
  await widgetShots("61-widget-out");
  await alarms("no alarm for a widget of nobody", "");
  return `${spot.right - spot.left} x ${spot.bottom - spot.top} pixels${wide ? `, pulled wider ${wide.right - wide.left}, with words` : ", NOT pulled wider"}; after midnight (UTC) «not yet» within ${after} s, without internet and with the app closed`;
});

step("sheets", "The widget in every state and size, light and dark", async () => {
  const all = phone.sdk === 34 ? ["ru", "uz", "de", "en"] : [SPOKEN];
  for (const lang of all) for (const font of phone.sdk === 34 ? ["1.0", "1.3"] : ["1.0"]) {
    const file = `/data/data/${APP}/files/sheet-${lang}-${font}.png`;
    await phone.shell(`am start -n ${APP}/.TodaySheet --es lang ${lang} --ef font ${font}`);
    await until("the picture", async () => /^\d{4,}$/.test(await phone.shell(`stat -c %s ${file}.done`, { quiet: true })), { timeout: 20000 });
    fs.writeFileSync(path.join(args.shots, `${args.name}-70-widget-${lang}${font === "1.0" ? "" : "-130"}.png`), await phone.run(["exec-out", `cat ${file}.done`]));
  }
  return `${all.join(", ")}${phone.sdk === 34 ? ", also with the phone's text at 130 %" : ""}`;
});

// ------------------------------------------------------------------ the run
/** A phone that has just started is busy with itself; a student's isn't. */
async function calm(limit) {
  const times = async () => { const n = (await phone.shell("head -1 /proc/stat")).split(/\s+/).slice(1).map(Number); return [n[3] + n[4], n.reduce((sum, one) => sum + one, 0)]; };
  for (const end = Date.now() + limit; Date.now() < end;) {
    const [idle, all] = await times();
    await sleep(2000);
    const [idle2, all2] = await times();
    if ((idle2 - idle) / (all2 - all) > 0.5) return;
  }
}
async function install() {
  await phone.adb("install", "-r", "-g", args.apk).catch(() => phone.adb("install", "-r", args.apk));
  await phone.shell(`pm revoke ${APP} android.permission.RECORD_AUDIO`, { quiet: true });
  await phone.fence();
  await telegram(true);
}

const only = args.only.split(",").filter(Boolean);
const results = [];
let failed = 0;
const root = await phone.root();
phone.sdk = Number(await phone.prop("ro.build.version.sdk"));
const about = { name: args.name, android: await phone.prop("ro.build.version.release"), sdk: phone.sdk, webview: "", language: "" };
await phone.shell(`settings put global http_proxy 10.0.2.2:${world.proxyPort}`);
await phone.adb("install", "-r", args.apk);
await phone.fence();
const provider = await phone.shell("dumpsys webviewupdate | grep -E 'Current WebView package'", { quiet: true });
about.webview = (/\(([^()]*\d[^()]*)\)\s*$/.exec(provider.trim()) || [])[1] || (await phone.shell("dumpsys package com.google.android.webview com.android.webview com.android.chrome | grep -m1 versionName", { quiet: true })).trim();
// the version of the WebView decides: below 73 the app itself can't run, there is one page that says so
const chrome = Number((/(\d+)\.\d+\.\d+\.\d+/.exec(about.webview) || [])[1]) || 999, tooOld = chrome < 73;
about.language = await phone.shell("getprop persist.sys.locale; getprop ro.product.locale", { quiet: true }).then((text) => text.split("\n").filter(Boolean)[0] || "");
console.log(`Android ${about.android} (API ${about.sdk}), WebView ${about.webview}, ${about.language}${root ? "" : ", no root"}; the app can reach ${phone.fenced ? "only this computer" : "the internet through this computer's proxy only"}`);

await calm(60000);
if (args.part !== "app") await telegram(true);   // every part logs in by itself
for (const { id, title, run, part } of steps) {
  if (only.length ? !only.includes(id) : part !== args.part || (tooOld ? !["old", "no-webview"].includes(id) : id === "old")) continue;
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
    result.log = await phone.log("capacitor|chromium: |AndroidRuntime: (FATAL|Process|java|\\sat)|MainActivity|ActivityManager.*deusschool|cr_|AudioRecord|AppOps", 1500)
      .then((text) => text.split("\n").filter((line) => !/callback: |DisplayContent|WindowManager: |BufferQueue|InsetsController|ImeTracker|CoreBackPreview/.test(line)).slice(-30)).catch(() => []);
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
console.log(`${results.length - failed} of ${results.length} steps fine; asked in vain: ${about.unknown.join(", ") || "nothing"}; put away: ${[...phone.inTheWay].join(", ") || "nothing"}; the code sent again after a broken line: ${about.again || 0}; hosts turned away: ${about.refused.join(", ") || "none"}`);
if (page) page.close();
world.close();
process.exit(failed ? 1 : 0);
