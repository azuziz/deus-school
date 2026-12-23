// The app's texts in one language as {key: text}, for the UI tests:  node tools/ios/texts.mjs ru [app/i18n.js] > texts.json
import { readFileSync } from "node:fs";
const [lang = "ru", file] = process.argv.slice(2);
const at = ["en", "de", "ru", "uz"].indexOf(lang);
const window = {};
new Function("window", readFileSync(file || new URL("../../app/i18n.js", import.meta.url), "utf8"))(window);
const all = window.DEUS_I18N;
console.log(JSON.stringify(Object.fromEntries(Object.entries(all).map(([key, texts]) => [key, Array.isArray(texts) ? texts[at] : String(texts)]))));
