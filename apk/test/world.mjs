/* The world around the app in the emulator test: deus-school.com and the bot, played by this computer.

   The app is tested with its real addresses (https://deus-school.com/app-next/, the bot's API). The emulator's
   internet goes through the proxy below: it leads those hosts to the small server here, lets the few outside
   files of the page through (fonts, the Telegram script, the mp3 encoder) and refuses everything else, so a test
   never reaches the real bot or the site's visitor statistics.
   The certificate comes from apk/test/certs.sh; only the test build of the app trusts it (src/debug).

   Everything the bot says is made up (bot.mjs). Nothing here knows about Android. */
import fs from "node:fs";
import http from "node:http";
import https from "node:https";
import net from "node:net";
import path from "node:path";
import { makeBot } from "./bot.mjs";

const TYPES = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8", ".webmanifest": "application/manifest+json", ".svg": "image/svg+xml",
  ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp", ".mp3": "audio/mpeg", ".mp4": "video/mp4",
  ".woff2": "font/woff2", ".txt": "text/plain; charset=utf-8", ".apk": "application/vnd.android.package-archive",
};

/** Outside hosts the page may really load from. */
const LET_THROUGH = ["fonts.googleapis.com", "fonts.gstatic.com", "cdn.jsdelivr.net", "telegram.org"];

/** `local`: outside files served from here instead, "host/path" -> file (for a try-out without that host). */
export async function makeWorld({ root, certs, proxyPort = 8888, bot = makeBot(), local = {} }) {
  const config = fs.readFileSync(path.join(root, "app/config.js"), "utf8");
  const address = (key) => new URL(new RegExp(`${key}: "(https://[^"]+)"`).exec(config)[1]);
  const SITE = "deus-school.com", API = address("api"), FILES = address("files");

  const world = {
    bot,
    requests: [],            // everything the app asked for: { at, host, method, path, status }
    refused: new Set(),      // hosts the proxy turned away
    /** "ok"; "silent": connections open but nothing ever answers; "broken": the servers answer 503. */
    mode: "ok",
    /** Site files the test wants to look different: path -> text or null (404), e.g. "/app-next/shell.json". */
    files: new Map(),
    sockets: new Set(),
  };

  const send = (response, status, type, body, more = {}) => {
    response.writeHead(status, { "Content-Type": type, "Content-Length": Buffer.byteLength(body), "Cache-Control": "max-age=600", ...more });
    response.end(body);
  };

  /** The site as GitHub Pages serves it; /app/ and /app-next/ are both this branch's app/. */
  function site(request, response, url) {
    let name = decodeURIComponent(url.pathname);
    if (world.files.has(name)) {
      const text = world.files.get(name);
      return text == null ? send(response, 404, "text/plain", "not found") : send(response, 200, TYPES[path.extname(name)] || "text/plain", text);
    }
    if (name.endsWith("/")) name += "index.html";
    const file = path.join(root, name.replace(/^\/app-next\//, "/app/"));
    if (!file.startsWith(root + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) return send(response, 404, "text/html", "<h1>404</h1>");
    return send(response, 200, TYPES[path.extname(file)] || "application/octet-stream", fs.readFileSync(file));
  }

  const server = https.createServer({ key: fs.readFileSync(path.join(certs, "server.key")), cert: fs.readFileSync(path.join(certs, "server.crt")) }, (request, response) => {
    const host = String(request.headers.host || "").split(":")[0];
    const url = new URL(request.url, `https://${host}`);
    const seen = { at: Date.now(), host, method: request.method, path: url.pathname + url.search, status: 0 };
    world.requests.push(seen);
    response.on("finish", () => { seen.status = response.statusCode; });
    if (world.mode === "silent") return;                      // no answer, ever
    if (world.mode === "broken") return send(response, 503, "text/plain", "broken");
    const cors = { "Access-Control-Allow-Origin": "*", "Cache-Control": "no-store", Date: new Date(Date.now() + bot.ahead * 1000).toUTCString() };
    if (host === SITE) return site(request, response, url);
    if (local[host + url.pathname]) return send(response, 200, TYPES[path.extname(url.pathname)] || "text/plain", fs.readFileSync(local[host + url.pathname]));
    if (host === FILES.hostname) return send(response, 200, "image/png", bot.picture(), cors);
    if (host === API.hostname && request.method === "POST") {
      const parts = [];
      request.on("data", (part) => parts.push(part));
      request.on("end", async () => {
        let body = {};
        try { body = JSON.parse(Buffer.concat(parts).toString("utf8") || "{}"); } catch (error) { /* not ours */ }
        const action = url.pathname.slice(API.pathname.length);
        const [status, answer] = await bot.answer(action, body);
        if (status === 0) { request.socket.destroy(); return; }   // the bot took it, the answer got lost on the way
        send(response, status, "application/json", JSON.stringify(answer), cors);
      });
      return;
    }
    send(response, 404, "text/plain", "not found");
  });
  server.on("connection", (socket) => { world.sockets.add(socket); socket.on("close", () => world.sockets.delete(socket)); });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));

  const ours = new Set([SITE, API.hostname, FILES.hostname, ...Object.keys(local).map((address) => address.split("/")[0])]);
  const proxy = http.createServer((request, response) => {      // plain http: only Android asking «is there internet?»
    if (/generate_204|gen_204/.test(request.url)) { response.writeHead(204); response.end(); return; }
    response.writeHead(502); response.end();
  });
  proxy.on("connect", (request, client, head) => {
    const [host, port] = request.url.split(":");
    client.on("error", () => {});
    const [toHost, toPort] = ours.has(host) ? ["127.0.0.1", server.address().port]
      : LET_THROUGH.includes(host) ? [host, Number(port) || 443] : [null, 0];
    if (!toHost) { world.refused.add(host); client.end("HTTP/1.1 502 Not here\r\n\r\n"); return; }
    const upstream = net.connect(toPort, toHost, () => {
      client.write("HTTP/1.1 200 OK\r\n\r\n");
      if (head.length) upstream.write(head);
      upstream.pipe(client);
      client.pipe(upstream);
    });
    upstream.on("error", () => client.destroy());
    client.on("close", () => upstream.destroy());
  });
  await new Promise((resolve) => proxy.listen(proxyPort, "0.0.0.0", resolve));

  world.proxyPort = proxyPort;
  /** Requests since a moment, e.g. world.since(t, "/Prod/app/start"). */
  world.since = (at, part = "") => world.requests.filter((item) => item.at >= at && (item.host + item.path).includes(part));
  world.close = () => { proxy.close(); server.close(); for (const socket of world.sockets) socket.destroy(); };
  return world;
}
