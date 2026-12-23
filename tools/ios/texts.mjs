// The app's texts in one language as {key: text}, for the UI tests:  node tools/ios/texts.mjs ru > texts.json
import { readFileSync } from "node:fs";
const at = ["en", "de", "ru", "uz"].indexOf(process.argv[2] || "ru");
const window = {};
new Function("window", readFileSync(new URL("../../app/i18n.js", import.meta.url), "utf8"))(window);
const all = window.DEUS_I18N;
console.log(JSON.stringify(Object.fromEntries(Object.entries(all).map(([key, texts]) => [key, Array.isArray(texts) ? texts[at] : String(texts)]))));
