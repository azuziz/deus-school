// The Mac's hand on the simulator: what a UI test can't do from inside the phone. Shots/Look.swift asks by address.
//   node tools/ios/hand.mjs PHONE-ID FOLDER --cert FILE --key FILE [--port 8444]
//   /look?dark   /look?light        the phone's appearance
//   /text?large                     its text size (large is normal; extra-small ... accessibility-extra-extra-extra-large)
//   /paste?123456                   puts it on the phone's clipboard, as if copied in Telegram
//   /shot?name                      a picture of the screen from outside, FOLDER/name.png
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

https.createServer({ cert: readFileSync(option("cert")), key: readFileSync(option("key")) }, (request, response) => {
  const url = new URL(request.url, "https://localhost"), order = ORDERS[url.pathname.slice(1)];
  if (!order) { response.writeHead(404); response.end("unknown"); return; }
  const [command, input] = order(decodeURIComponent(url.search.slice(1)));
  const child = spawn("xcrun", ["simctl", ...command], { stdio: ["pipe", "inherit", "inherit"] });
  child.on("error", (error) => { response.writeHead(500); response.end(String(error)); });
  child.on("close", (code) => { response.writeHead(code ? 500 : 200); response.end(code ? `simctl ${code}` : "done"); });
  child.stdin.end(input || "");
}).listen(Number(option("port", 8444)), "::");
