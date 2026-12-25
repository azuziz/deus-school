/* The phone in the emulator test: what a finger and a pair of eyes can do, over adb.

   phone.*  the phone itself: tap, back, home, screenshots, dark mode, font size, internet on and off, system dialogs
   page.*   the page inside the app, over the WebView's developer port (only a debug build opens it): read, wait, tap
   Taps are real ones on the screen, at the place where the page says the button is. */
import { execFile } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";

export const APP = "com.deusschool.lernen";
export const ACTIVITY = `${APP}/.MainActivity`;
export const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** Asks until the answer is something; an error while asking counts as «not yet». */
export async function until(what, ask, { timeout = 20000, every = 300 } = {}) {
  const end = Date.now() + timeout;
  let last = null;
  for (;;) {
    try { const answer = await ask(); if (answer) return answer; last = null; } catch (error) { last = error; }
    if (Date.now() > end) throw new Error(`waited ${Math.round(timeout / 1000)} s for: ${what}${last ? ` (${last.message})` : ""}`);
    await sleep(every);
  }
}

/** The page in the app, over the Chrome DevTools protocol. */
class Page {
  constructor(socket, phone) {
    this.phone = phone;
    this.socket = socket;
    this.next = 0;
    this.waiting = new Map();
    this.closed = false;
    socket.addEventListener("message", (event) => {
      const message = JSON.parse(event.data);
      if (message.id) {
        const wait = this.waiting.get(message.id);
        this.waiting.delete(message.id);
        if (wait) (message.error ? wait.reject(new Error(message.error.message)) : wait.resolve(message.result));
        return;
      }
      const p = message.params || {};
      if (message.method === "Runtime.exceptionThrown") {
        const e = p.exceptionDetails || {};
        phone.errors.push(`JS error: ${(e.exception && e.exception.description) || e.text}`.split("\n").slice(0, 2).join(" "));
      } else if (message.method === "Runtime.consoleAPICalled" && p.type === "error") {
        phone.errors.push(`console: ${(p.args || []).map((arg) => arg.value || arg.description || "").join(" ").slice(0, 200)}`);
      } else if (message.method === "Page.javascriptDialogOpening") {
        this.dialog = p;
      } else if (message.method === "Page.javascriptDialogClosed") {
        this.dialog = null;
      }
    });
    socket.addEventListener("close", () => {
      this.closed = true;
      for (const wait of this.waiting.values()) wait.reject(new Error("the page is gone"));
      this.waiting.clear();
    });
  }

  send(method, params = {}, timeout = 15000) {
    if (this.closed) return Promise.reject(new Error("the page is gone"));
    const id = ++this.next;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => { this.waiting.delete(id); reject(new Error(`no answer to ${method}`)); }, timeout);
      this.waiting.set(id, { resolve: (v) => { clearTimeout(timer); resolve(v); }, reject: (e) => { clearTimeout(timer); reject(e); } });
      this.socket.send(JSON.stringify({ id, method, params }));
    });
  }

  async eval(expression, timeout) {
    const answer = await this.send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true }, timeout);
    if (answer.exceptionDetails) throw new Error(((answer.exceptionDetails.exception || {}).description || answer.exceptionDetails.text).split("\n")[0]);
    return answer.result.value;
  }

  /** Waits until an element is on the page (its text, or true without any). */
  waitFor(selector, options) {
    return until(`${selector} on the page`, () => this.eval(`(() => { const el = document.querySelector(${JSON.stringify(selector)}); return el && el.getClientRects().length ? (el.innerText || true) : null; })()`), options);
  }

  async text(selector = "body") {
    return (await this.eval(`(() => { const el = document.querySelector(${JSON.stringify(selector)}); return el ? el.innerText : null; })()`)) || "";
  }

  title() { return this.text("#title"); }

  /** A finger on this element: scrolls it into sight, then taps the screen where it is. */
  async tap(selector, { text = null, timeout } = {}) {
    const spot = await until(`${selector}${text ? ` «${text}»` : ""} to tap`, () => this.eval(`(() => {
      const list = [...document.querySelectorAll(${JSON.stringify(selector)})].filter((el) => el.getClientRects().length && !el.disabled${text ? ` && el.textContent.includes(${JSON.stringify(text)})` : ""});
      const el = list[0];
      if (!el) return null;
      const seen = el.getBoundingClientRect();
      if (seen.top < 60 || seen.bottom > innerHeight - 70) el.scrollIntoView({ block: "center", behavior: "instant" });
      const r = el.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
      const hit = document.elementFromPoint(x, y);
      return hit && (el === hit || el.contains(hit) || hit.contains(el)) ? { x, y, w: innerWidth } : null;
    })()`), { timeout });
    const frame = await this.phone.frame();
    const scale = (frame.right - frame.left) / spot.w;
    await this.phone.tap(frame.left + spot.x * scale, frame.top + spot.y * scale);
    return spot;
  }

  /** Does anything stick out of the screen sideways, or out of its own card? The widest offenders, or an empty list. */
  sticksOut() {
    return this.eval(`(() => {
      // until Chrome 128 a zoomed element (fitWords in app.js) gives its place in its own, zoomed pixels
      const before128 = (Number((/Chrome\\/(\\d+)/.exec(navigator.userAgent) || [])[1]) || 999) < 128;
      const place = (el) => { const r = el.getBoundingClientRect(); let z = 1; if (before128) for (let p = el; p; p = p.parentElement) z *= parseFloat(p.style.zoom) || 1; return { left: r.left * z, right: r.right * z, width: r.width, height: r.height }; };
      const boxed = (el) => { const s = getComputedStyle(el); return s.overflowX === "visible" && (s.backgroundColor !== "rgba(0, 0, 0, 0)" || parseFloat(s.borderLeftWidth) > 0); };
      const spills = [...document.body.querySelectorAll("#view *, #tabs *")].filter((el) => el.clientWidth && el.scrollWidth > el.clientWidth + 2 && el.getClientRects().length && boxed(el))
        .slice(0, 3).map((el) => "out of its card (" + el.scrollWidth + " > " + el.clientWidth + "): " + (el.textContent || "").trim().replace(/\\s+/g, " ").slice(0, 40));
      const width = document.documentElement.clientWidth;
      const scrolls = (el) => { for (let p = el.parentElement; p; p = p.parentElement) { const o = getComputedStyle(p).overflowX; if (o !== "visible" && p !== document.body && p !== document.documentElement) return true; } return false; };
      return spills.concat([...document.body.querySelectorAll("*")].filter((el) => { const r = place(el); return r.width && r.height && (r.right > width + 1 || r.left < -1) && !scrolls(el) && getComputedStyle(el).visibility !== "hidden"; })
        .slice(0, 3).map((el) => el.tagName.toLowerCase() + (el.className && el.className.baseVal === undefined ? "." + String(el.className).trim().split(/\\s+/).join(".") : "") + " " + (el.textContent || "").trim().replace(/\\s+/g, " ").slice(0, 30)));
    })()`);
  }

  close() { try { this.socket.close(); } catch (error) { /* gone already */ } }
}

export function makePhone({ adb, shots, name }) {
  fs.mkdirSync(shots, { recursive: true });
  const run = (args, { timeout = 60000, quiet = false } = {}) => new Promise((resolve, reject) => {
    execFile(adb, args, { encoding: "buffer", maxBuffer: 256 * 1024 * 1024, timeout }, (error, out, err) => {
      if (error && !quiet) reject(new Error(`adb ${args.join(" ").slice(0, 140)}: ${String(err).trim().slice(0, 300) || String(out).trim().slice(-300) || error.message}`));
      else resolve(out);
    });
  });
  const phone = { name, run, errors: [], inTheWay: new Set(), sdk: 0 };
  let frame = null, port = 0;

  phone.shell = async (command, options) => (await run(["shell", command], options)).toString("utf8").replace(/\r/g, "").trim();
  phone.adb = async (...args) => (await run(args, { timeout: 180000 })).toString("utf8").replace(/\r/g, "").trim();
  /** As the system itself: switching on the stand-in for Telegram, and the like. */
  phone.root = async () => { await run(["root"], { quiet: true }); await sleep(1500); await run(["wait-for-device"], { quiet: true }); return /uid=0/.test(await phone.shell("id")); };
  phone.prop = (key) => phone.shell(`getprop ${key}`);

  // ---- the app
  /** As a tap on its icon does (or on the app in the recent list): no new start when it is still there. */
  phone.open = async () => {
    const start = () => phone.shell(`am start -W -a android.intent.action.MAIN -c android.intent.category.LAUNCHER -n ${ACTIVITY}`, { timeout: 25000, quiet: true });   // «-W» sometimes waits for a start that isn't one
    const said = await start();
    for (let i = 0; i < 3; i++) {   // on a slow computer the old app keeps the front for a while, and the next key would go there
      if (await until("the app in front", async () => (await phone.front()).window === APP, { timeout: 6000 }).then(() => true, () => false)) break;
      await phone.clear();
      await start();
    }
    return said;
  };
  /** A window of Android over everything («Pixel Launcher isn't responding») is put away; one about our app is an error. */
  phone.clear = async () => {
    const [, what, whose] = /(Application Not Responding|Application Error): ([\w.]+)/.exec(await phone.shell("dumpsys window | grep mCurrentFocus", { quiet: true })) || [];
    if (!whose) return;
    if (whose === APP) throw new Error(`Android says: ${what}: ${whose}`);
    const way = (await phone.ui()).find((node) => /:id\/aerr_(wait|close)$/.test(node.id));
    if (way) await phone.shell(`input tap ${Math.round(way.x)} ${Math.round(way.y)}`);
    phone.inTheWay.add(`${what}: ${whose}`);
    await sleep(700);
  };
  /** The app may talk to the test computer and to nobody else: not even a wrong setting can lead it to the real bot. */
  phone.fence = async () => {
    const uid = (/uid:(\d+)/.exec(await phone.shell(`pm list packages -U ${APP}`, { quiet: true })) || /\b(?:userId|appId|uid)=(\d+)/.exec(await phone.shell(`dumpsys package ${APP}`)) || [])[1];
    if (!uid) throw new Error("the app isn't installed");
    await phone.shell(`iptables -w -I OUTPUT -m owner --uid-owner ${uid} ! -o lo ! -d 10.0.2.2 -j REJECT; ip6tables -w -I OUTPUT -m owner --uid-owner ${uid} ! -o lo -j REJECT`, { quiet: true });
    const rules = await phone.shell(`iptables -w -S OUTPUT; ip6tables -w -S OUTPUT`, { quiet: true });
    phone.fenced = rules.split("\n").filter((line) => line.includes(`--uid-owner ${uid}`) && line.includes("REJECT")).length >= 2;
    // an Android without these commands: then at least its proxy must be this computer
    const proxy = await phone.shell("settings get global http_proxy");
    if (!phone.fenced && !proxy.startsWith("10.0.2.2:")) throw new Error(`nothing keeps the app away from the internet: ${rules.slice(0, 200)} / ${proxy}`);
  };
  /** Is the on-screen keyboard there? (hw.keyboard=yes hides it until the setting below) */
  phone.keyboard = async () => /mInputShown=true|mDecorViewVisible=true/.test(await phone.shell("dumpsys input_method | grep -E 'mInputShown|mDecorViewVisible'", { quiet: true }));
  phone.kill = async () => { await phone.shell(`am force-stop ${APP}`); frame = null; };
  /** As Android does it when it needs the memory: closed in the background. Its alarms stay («force-stop» would delete them too). */
  phone.close = async () => {
    await phone.home();
    await sleep(1500);
    await until("the app to be closed", async () => { const pid = await phone.pid(); if (pid) await phone.shell(`kill -9 ${pid}`, { quiet: true }); return !pid; }, { timeout: 15000 });
    frame = null;
  };
  phone.pid = async () => (await phone.shell(`pidof ${APP}`, { quiet: true })).split(" ")[0] || "";
  /** The app's page. `where`: a part of its address, when another one may still be leaving. */
  phone.page = (where = "", options) => until("the app's page", async () => {
    const pid = await phone.pid();
    if (!pid) return null;
    const sockets = await phone.shell("cat /proc/net/unix", { quiet: true });
    if (!sockets.includes(`webview_devtools_remote_${pid}`)) return null;
    if (port) await run(["forward", "--remove", `tcp:${port}`], { quiet: true });
    port = Number(await phone.adb("forward", "tcp:0", `localabstract:webview_devtools_remote_${pid}`));
    const list = await (await fetch(`http://127.0.0.1:${port}/json/list`, { signal: AbortSignal.timeout(5000) })).json();
    const target = list.find((item) => item.type === "page" && item.url.includes(where) && item.url !== "about:blank");
    if (!target) return null;
    const socket = new WebSocket(target.webSocketDebuggerUrl);
    await new Promise((resolve, reject) => {
      socket.addEventListener("open", resolve, { once: true });
      socket.addEventListener("error", () => reject(new Error("no way into the page")), { once: true });
    });
    const page = new Page(socket, phone);
    await page.send("Runtime.enable");
    await page.send("Page.enable");
    return page;
  }, { timeout: 30000, every: 500, ...options });

  // ---- the finger
  phone.tap = async (x, y) => { await phone.clear(); return phone.shell(`input tap ${Math.round(x)} ${Math.round(y)}`); };
  phone.swipe = (x1, y1, x2, y2, ms = 200) => phone.shell(`input swipe ${x1} ${y1} ${x2} ${y2} ${ms}`);
  phone.press = (x, y, ms = 900) => phone.shell(`input swipe ${Math.round(x)} ${Math.round(y)} ${Math.round(x)} ${Math.round(y)} ${ms}`);
  phone.type = (text) => phone.shell(`input text ${text}`);
  phone.key = (code) => phone.shell(`input keyevent ${code}`);
  phone.back = () => phone.key(4);
  phone.home = () => phone.key(3);
  /** Where the page is on the screen, in pixels (status bar and navigation bar may or may not lie over it). */
  phone.frame = async () => {
    if (!frame) {
      const node = (await phone.ui()).find((item) => item.cls === "android.webkit.WebView" && item.pkg === APP);
      frame = node ? { left: node.left, top: node.top, right: node.right, bottom: node.bottom } : null;
      if (!frame) { const [w, h] = await phone.size(); return { left: 0, top: 0, right: w, bottom: h }; }
    }
    return frame;
  };
  phone.moved = () => { frame = null; };   // the phone was turned, or its window changed

  // ---- the eyes
  phone.size = async () => { const text = await phone.shell("wm size"); const [, w, h] = /(\d+)x(\d+)\s*$/.exec(text); return [Number(w), Number(h)]; };
  phone.shot = async (label) => {
    const file = path.join(shots, `${name}-${label}.png`), image = await run(["exec-out", "screencap", "-p"]);
    if (image.length < 1000) return "";   // a protected screen up to Android 10: no picture at all
    fs.writeFileSync(file, image);
    return file;
  };
  /** The screen as pixels: { width, height, at(x, y) -> [r, g, b] }. */
  const exec = run;
  const picture = (raw) => {
    const width = raw.readUInt32LE(0), height = raw.readUInt32LE(4), from = raw.length - width * height * 4;
    return { width, height, at: (x, y) => { const i = from + (Math.round(y) * width + Math.round(x)) * 4; return [raw[i], raw[i + 1], raw[i + 2]]; } };
  };
  phone.pixels = async () => picture(await run(["exec-out", "screencap"]));
  /** Which part of the middle of the screen is black (1 = all of it); a protected screen comes out black. */
  phone.blackness = async () => {
    const raw = await run(["exec-out", "screencap"], { quiet: true });
    if (raw.length < 1000) return 1;   // Android 10 and older: no picture at all of a protected screen
    const image = picture(raw);
    let black = 0, all = 0;
    for (let y = image.height * 0.12; y < image.height * 0.88; y += 7) for (let x = 4; x < image.width - 4; x += 7) {
      all += 1;
      if (Math.max(...image.at(Math.floor(x), Math.floor(y))) < 6) black += 1;
    }
    return black / all;
  };
  /** The screen while `run` happens, picture after picture taken by the phone itself (through adb each takes too long). */
  phone.film = async (run, count = 16) => {
    const folder = "/data/local/tmp/deus-film";
    const camera = phone.shell(`rm -rf ${folder}; mkdir -p ${folder}; i=10; while [ $i -lt ${10 + count} ]; do screencap ${folder}/$i.raw; i=$((i+1)); done`, { timeout: 90000 });
    await sleep(400);
    await run();
    await camera;
    const frames = [];
    for (let i = 10; i < 10 + count; i++) {
      const raw = await exec(["exec-out", `cat ${folder}/${i}.raw`]);
      if (raw.length > 1000) frames.push(picture(raw));
    }
    await phone.shell(`rm -rf ${folder}`);
    return frames;
  };
  /** Small copies of them side by side in one file, to look at. */
  phone.strip = (label, frames, scale = 6) => {
    const w = Math.floor(frames[0].width / scale), h = Math.floor(frames[0].height / scale), wide = frames.length * (w + 4);
    const rows = Buffer.alloc((wide * 3 + 1) * h, 128);
    for (let y = 0; y < h; y++) {
      rows[y * (wide * 3 + 1)] = 0;
      frames.forEach((frame, n) => { for (let x = 0; x < w; x++) { const [r, g, b] = frame.at(x * scale, y * scale), i = y * (wide * 3 + 1) + 1 + (n * (w + 4) + x) * 3; rows[i] = r; rows[i + 1] = g; rows[i + 2] = b; } });
    }
    const chunk = (type, data) => { const body = Buffer.concat([Buffer.from(type), data]), size = Buffer.alloc(4), sum = Buffer.alloc(4); size.writeUInt32BE(data.length); sum.writeUInt32BE(zlib.crc32(body)); return Buffer.concat([size, body, sum]); };
    const head = Buffer.alloc(13); head.writeUInt32BE(wide, 0); head.writeUInt32BE(h, 4); head.set([8, 2, 0, 0, 0], 8);
    fs.writeFileSync(path.join(shots, `${name}-${label}.png`), Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", head), chunk("IDAT", zlib.deflateSync(rows)), chunk("IEND", Buffer.alloc(0))]));
  };
  /** What is on the screen as Android sees it: system dialogs, buttons, other apps. */
  phone.ui = () => until("the screen's description", async () => {
    const said = await phone.shell("uiautomator dump /sdcard/deus-ui.xml", { quiet: true, timeout: 30000 });
    if (/ERROR|could not/.test(said)) return null;
    const xml = await phone.shell("cat /sdcard/deus-ui.xml");
    const plain = (text) => text.replace(/&#(\d+);/g, (all, code) => String.fromCodePoint(Number(code))).replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
    const nodes = [...xml.matchAll(/<node [^>]*>/g)].map(([node]) => {
      const get = (key) => plain((new RegExp(` ${key}="([^"]*)"`).exec(node) || [])[1] || "");
      const [, left, top, right, bottom] = (/\[(-?\d+),(-?\d+)\]\[(-?\d+),(-?\d+)\]/.exec(get("bounds")) || [0, 0, 0, 0, 0]).map(Number);
      return { text: get("text"), id: get("resource-id"), cls: get("class"), pkg: get("package"), desc: get("content-desc"), left, top, right, bottom, x: (left + right) / 2, y: (top + bottom) / 2 };
    });
    return nodes.length ? nodes : null;
  }, { timeout: 40000, every: 800 });
  /** The app in front («com.android.launcher3»). */
  /** The switches of the app's own window («KEEP_SCREEN_ON», «SECURE» ...). */
  phone.flags = async () => {
    const windows = (await phone.shell("dumpsys window windows")).split(/^\s*Window #\d+ /m).filter((text) => /^Window\{\S+ \S+ com\.deusschool\.lernen\/\S*MainActivity\}/.test(text));
    return ((/mAttrs=\{[\s\S]*?\bfl=([^\n]*)/.exec(windows[0] || "") || [])[1] || "").trim();
  };
  phone.front = async () => {
    const text = await phone.shell("dumpsys activity activities | grep -E 'ResumedActivity|mFocusedActivity' ; dumpsys window | grep -E 'mCurrentFocus'", { quiet: true });
    const focus = /mCurrentFocus=Window\{\S+ \S+ ([^/\s}]+)/.exec(text), resumed = /ResumedActivity[^{]*\{\S+ \S+ ([^/\s]+)\/(\S+)/.exec(text);
    return { app: (resumed && resumed[1]) || (focus && focus[1]) || "", window: (focus && focus[1]) || "", activity: (resumed && resumed[2]) || "" };
  };

  // ---- its settings
  phone.dark = (on) => phone.shell(`cmd uimode night ${on ? "yes" : "no"}`, { quiet: true });
  phone.fontScale = (scale) => phone.shell(`settings put system font_scale ${scale}`);
  phone.turn = async (landscape) => {
    await phone.shell(`settings put system accelerometer_rotation 0; settings put system user_rotation ${landscape ? 1 : 0}`);
    phone.moved();
    await sleep(1500);
  };
  phone.internet = async (on) => {
    await phone.shell(`svc wifi ${on ? "enable" : "disable"}; svc data ${on ? "enable" : "disable"}`);
    await until(on ? "internet" : "no internet", async () => {
      const text = await phone.shell("dumpsys connectivity | grep -E 'Active default network'", { quiet: true });
      return /none/i.test(text) !== on;
    }, { timeout: 45000, every: 700 });
    if (on) await sleep(1500);   // the first connections after switching on often fail
  };

  // ---- the evening reminder and the widget
  /** What the app shows in the phone's list of notifications: [{ text, title, channel }]. */
  phone.notes = async () => {
    const dump = await phone.shell("dumpsys notification --noredact", { quiet: true });
    const list = (/Notification List:\n([\s\S]*?)\n  \S/.exec(dump) || [])[1] || "";
    const channel = (/mId='today', mName=([^,]+),/.exec(dump) || [])[1] || "";
    return list.split(/(?=NotificationRecord\()/).filter((one) => /^NotificationRecord\([^)]*pkg=com\.deusschool\.lernen /.test(one))
      .map((one) => ({ text: (/android\.text=\w+ \((.*)\)$/m.exec(one) || [])[1] || "", title: (/android\.title=\w+ \((.*)\)$/m.exec(one) || [])[1] || "", channel }));
  };
  /** The alarms Android keeps for the app: «REMIND» and «REMIND_ASLEEP» (the reminder), «LOOK» (the widget). */
  phone.alarms = async () => [...new Set([...(await phone.shell("dumpsys alarm")).matchAll(/Alarm\{[^\n]*com\.deusschool\.lernen\}[^\n]*\n\s*tag=\*w?alarm\*:com\.deusschool\.lernen\.([A-Z_]+)/g)].map(([, name]) => name))].sort().join(" ");
  /** An alarm goes off, now. Comes back when the app is done with it. */
  phone.ring = (name = "REMIND") => phone.shell(`am broadcast -a ${APP}.${name} -n ${APP}/.TodayReminder`, { timeout: 30000 });
  /** The phone's clock, so many seconds before this computer's. */
  phone.clock = async (ahead) => { await phone.shell(`settings put global auto_time 0; date @${Math.floor(Date.now() / 1000) + ahead}`); await sleep(1000); };
  /** Android starts anew (not the whole phone): what it only had in its memory is gone, like the alarms. */
  phone.restart = async () => {
    await phone.shell("stop; setprop sys.boot_completed 0; start");
    await until("Android after its restart", async () => (await phone.prop("sys.boot_completed")) === "1" && /package:/.test(await phone.shell("pm path android", { quiet: true })), { timeout: 180000, every: 1500 });
    await phone.key(82);
    frame = null;
  };
  phone.log = async (filter = "", lines = 400) => (await phone.shell(`logcat -d -t ${lines}`, { quiet: true })).split("\n").filter((line) => !filter || new RegExp(filter, "i").test(line)).join("\n");
  return phone;
}
