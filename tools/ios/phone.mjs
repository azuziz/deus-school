// Picks an iPhone for the run and creates it fresh (nothing left from an earlier run). Prints its id.
//   node tools/ios/phone.mjs small|large|old [language]
// small: the narrowest current iPhone (SE, 375 points, with a home button), large: the newest Pro Max, both with the newest
// iOS on this Mac. old: an XR or 11 with the oldest iOS there is; Safari's buttons were in other places before iOS 26.
import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";

const [size = "small", lang = "ru"] = process.argv.slice(2);
const simctl = (...args) => execFileSync("xcrun", ["simctl", ...args], { encoding: "utf8", maxBuffer: 1 << 26 });
const number = (text) => Number((/(\d+)/.exec(text) || [0, 0])[1]);

const runtimes = JSON.parse(simctl("list", "runtimes", "-j")).runtimes
  .filter((r) => r.isAvailable && /iOS/.test(r.name))
  .sort((a, b) => a.version.localeCompare(b.version, "en", { numeric: true }));
const runtime = size === "old" ? runtimes[0] : runtimes.pop();
if (!runtime) throw new Error("no iOS simulator on this Mac");
const types = (runtime.supportedDeviceTypes || []).filter((d) => /^iPhone/.test(d.name));
const has = (test) => types.filter((d) => test.test(d.name)).sort((a, b) => number(b.name) - number(a.name));
const type = (size === "old" ? [...has(/^iPhone (XR|XS|11)$/), ...has(/SE \(2nd/)] : size === "large" ? [...has(/Pro Max/), ...has(/Plus/)] : [...has(/SE \(3rd/), ...has(/mini/), ...has(/^iPhone \d+e?$/)])[0] || types[0];

const id = simctl("create", `DEUS ${size}`, type.identifier, runtime.identifier).trim();
// The phone's language, before it starts for the first time. Apple has no Uzbek menus: such a phone runs in Russian behind it.
const region = { ru: "RU", uz: "UZ", de: "DE", en: "US" }[lang] || "US";
const languages = lang === "uz" ? ["uz-UZ", "ru-UZ"] : [`${lang}-${region}`];
const folder = `${homedir()}/Library/Developer/CoreSimulator/Devices/${id}/data/Library/Preferences`;
mkdirSync(folder, { recursive: true });
writeFileSync(`${folder}/.GlobalPreferences.plist`, `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
<key>AppleLanguages</key><array>${languages.map((code) => `<string>${code}</string>`).join("")}</array>
<key>AppleLocale</key><string>${lang}_${region}</string>
</dict></plist>
`);
// ... and the keyboard already knows how to slide: its lesson would cover the page at the first text field
writeFileSync(`${folder}/com.apple.keyboard.preferences.plist`, `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict><key>DidShowContinuousPathIntroduction</key><true/></dict></plist>
`);
console.error(`${type.name}, iOS ${runtime.version} (${runtime.buildversion}), ${lang}`);
console.log(id);
