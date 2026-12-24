// The Mac's hand on the simulator: what a UI test can't do from inside the phone. Shots/Look.swift asks by address.
//   node tools/ios/hand.mjs PHONE-ID FOLDER --cert FILE --key FILE [--port 8444]
//   /look?dark   /look?light        the phone's appearance
//   /text?large                     its text size (large is normal; extra-small ... accessibility-extra-extra-extra-large)
//   /paste?123456                   puts it on the phone's clipboard, as if copied in Telegram
//   /shot?name                      a picture of the screen from outside, FOLDER/name.png
//   /burst?name                     one after the other for twelve seconds, FOLDER/name-01.png ...; answers at once
import { spawn } from "node:child_process";
import { readFileSync } from "node:fs";
import https from "node:https";

const [id, folder, ...rest] = process.argv.slice(2);
const option = (name, fallback) => { const at = rest.indexOf(`--${name}`); return at >= 0 ? rest[at + 1] : fallback; };
const ORDERS = {
  look: (value) => [["ui", id, "appearance", value === "dark" ? "dark" : "light"]],
  text: (value) => [["ui", id, "content_size", /^[a-z-]+$/.test(value) ? value : "large"]],
  paste: (value) => [["pbcopy", id], value],
  shot: (value) => [["io", id, "screenshot", `${folder}/${value.replace(/[^\w-]/g, "")}.png`]],
};

async function burst(name) {
  const start = Date.now();
  for (let n = 1; n <= 30 && Date.now() - start < 12000; n += 1) {
    const at = Date.now() - start;
    await new Promise((done) => spawn("xcrun", ["simctl", ...ORDERS.shot(`${name}-${String(n).padStart(2, "0")}`)[0]], { stdio: "ignore", timeout: 5000 }).on("close", done).on("error", done));
    console.log(`${name}-${String(n).padStart(2, "0")} taken between ${at} and ${Date.now() - start} ms`);
  }
}

https.createServer({ cert: readFileSync(option("cert")), key: readFileSync(option("key")) }, (request, response) => {
  const url = new URL(request.url, "https://localhost"), order = ORDERS[url.pathname.slice(1)];
  if (url.pathname === "/burst") { burst(url.search.slice(1)); response.writeHead(200); response.end("started"); return; }
  if (!order) { response.writeHead(404); response.end("unknown"); return; }
  const [command, input] = order(decodeURIComponent(url.search.slice(1))), start = Date.now();
  const child = spawn("xcrun", ["simctl", ...command], { stdio: ["pipe", "inherit", "inherit"], timeout: 12000 });   // a busy Mac can hang here
  let answered = false;
  const answer = (code, text) => {
    if (answered) return;
    answered = true;
    console.log(new Date().toTimeString().slice(0, 8), url.pathname + url.search, text, `${Date.now() - start} ms`);
    response.writeHead(code); response.end(text);
  };
  child.on("error", (error) => answer(500, String(error)));
  child.on("close", (code) => answer(code === 0 ? 200 : 500, code === 0 ? "done" : `simctl ${code ?? "took too long"}`));
  child.stdin.on("error", () => {});
  child.stdin.end(input || "");
}).listen(Number(option("port", 8444)), "::");
