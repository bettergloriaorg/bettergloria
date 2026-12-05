// Looks up a piece of text for a language, with these fallback rules:
//   - a Tagalog value is used only if it is filled in AND its fingerprint
//     matches the current English (otherwise it is "stale");
//   - in every other case the English text is returned with fallback: true,
//     so the page can mark it lang="en" and show the English-only label.
//
// Text ids look like "shared.nav.home": the first part is the file
// (src/data/<lang>/shared.json), the rest is the key inside it.

import { fingerprint } from "./hash.js";

// Vite bundles every JSON file in src/data/en and src/data/tl at build time.
const files = import.meta.glob("../data/{en,tl}/*.json", {
  eager: true,
  import: "default",
});

const dict = { en: {}, tl: {} };
for (const [path, data] of Object.entries(files)) {
  const m = path.match(/\/(en|tl)\/([a-z0-9-]+)\.json$/);
  if (m) dict[m[1]][m[2]] = data;
}

export function lookup(lang, id) {
  const dot = id.indexOf(".");
  const ns = id.slice(0, dot);
  const key = id.slice(dot + 1);

  const en = dict.en[ns]?.[key];
  if (typeof en !== "string") {
    if (import.meta.env.DEV) console.warn(`Missing English text: ${id}`);
    return { text: id, lang: "en", fallback: false };
  }
  if (lang === "en") return { text: en, lang: "en", fallback: false };

  const entry = dict[lang]?.[ns]?.[key];
  if (entry && entry.text && entry.source === fingerprint(en)) {
    return { text: entry.text, lang, fallback: false };
  }
  return { text: en, lang: "en", fallback: true };
}

// Puts values into a text that has {name} placeholders, for example
// fill("Opens {day}, {time}", { day: "Tuesday", time: "8:00 AM" }). Placeholders
// let each language order the words its own way.
export function fill(text, values) {
  return text.replace(/\{(\w+)\}/g, (match, name) =>
    name in values ? values[name] : match
  );
}
