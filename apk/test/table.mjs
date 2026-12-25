/* The result table of an emulator run, from the <name>.json files of walk.mjs: node apk/test/table.mjs <folder> > README.md */
import fs from "node:fs";
import path from "node:path";

const folder = process.argv[2] || "shots";
const runs = fs.readdirSync(folder).filter((file) => file.endsWith(".json")).sort().map((file) => JSON.parse(fs.readFileSync(path.join(folder, file), "utf8")))
  .reduce((all, run) => {   // both parts of the walk (walk.mjs --part) in one column
    const same = all.find((one) => one.about.sdk === run.about.sdk);
    if (!same) return [...all, run];
    same.results.push(...run.results);
    same.about.unknown = [...new Set([...same.about.unknown, ...run.about.unknown])];
    return all;
  }, []).sort((a, b) => a.about.sdk - b.about.sdk);
const env = process.env;
const pictures = fs.readdirSync(folder).filter((file) => file.endsWith(".png")).sort((a, b) => a.localeCompare(b, "en", { numeric: true }));
const cell = (text) => String(text).replace(/\|/g, "/").replace(/\s+/g, " ").trim();

const out = [`# Android test of ${env.GITHUB_REF_NAME || "here"} ${(env.GITHUB_SHA || "").slice(0, 7)}`, ""];
if (env.GITHUB_RUN_ID) out.push(`${env.GITHUB_SERVER_URL}/${env.GITHUB_REPOSITORY}/actions/runs/${env.GITHUB_RUN_ID}`, "");
out.push("An emulator, not a real phone; the bot and its data are made up (apk/test/).", "");
if (!runs.length) out.push("No results: the emulator or the build failed, see the run.");
else {
  const ids = [...new Set(runs.flatMap((run) => run.results.map((result) => result.id)))];
  out.push(`| | ${runs.map(({ about }) => `Android ${about.android}<br>WebView ${cell(about.webview).replace(/^com\.\S+, /, "").replace(/versionName=/, "")}`).join(" | ")} |`, `|---|${runs.map(() => "---").join("|")}|`);
  for (const id of ids) {
    const found = runs.map((run) => run.results.find((result) => result.id === id));
    out.push(`| ${cell(found.find(Boolean).title)} | ${found.map((result) => (!result ? "–" : `${result.ok ? "✅" : "❌"} ${cell(result.detail)}`)).join(" | ")} |`);
  }
  for (const run of runs) {
    const errors = run.results.flatMap((result) => result.errors.map((error) => `- ${result.id}: ${cell(error)}`));
    if (errors.length) out.push("", `Errors in the page, Android ${run.about.android}:`, ...errors.slice(0, 20));
    if (run.about.unknown.length) out.push("", `The stand-in for the bot had no answer to: ${run.about.unknown.join(", ")}`);
  }
}
out.push("", "Pictures:", "", ...pictures.map((file) => `- [${file}](${file})`));
console.log(out.join("\n"));
