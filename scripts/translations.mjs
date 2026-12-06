// Translation helper. Run with:
//   npm run translations:sync    create/update the Tagalog files
//   npm run translations:check   report what still needs translating
//   npm run translations:approve confirm that stale Tagalog still matches the
//                                new English (see approve() below)
//
// English lives in src/data/en/<file>.json as { "key": "English text" }.
// Tagalog lives in src/data/tl/<file>.json as
//   { "key": { "text": "Tagalog text", "source": "<fingerprint of the English>" } }
// A new or empty key starts with "text" set to the English (an editable copy),
// and "source" empty. The check treats a value that still equals the English,
// or has no matching "source", as not translated yet. The site shows English
// for those, so an untouched copy never reaches the Tagalog page.
//
// This script only reads and writes JSON inside src/data/en and src/data/tl.

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { fingerprint } from "../src/lib/hash.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const EN_DIR = path.join(root, "src/data/en");
const TL_DIR = path.join(root, "src/data/tl");
const FILE_NAME = /^[a-z0-9-]+\.json$/;

// Emergency content must be translated before launch, so the check fails if it
// is untranslated or stale.
const isEmergency = (file, key) =>
  file === "emergency.json" || key.startsWith("emergency.");

const readJson = (p) => JSON.parse(fs.readFileSync(p, "utf8"));
const writeJson = (p, data) =>
  fs.writeFileSync(p, JSON.stringify(data, null, 2) + "\n");

const enFiles = fs.readdirSync(EN_DIR).filter((f) => FILE_NAME.test(f));
const mode = process.argv[2];

function loadEnglish(file) {
  const en = readJson(path.join(EN_DIR, file));
  for (const [k, v] of Object.entries(en)) {
    if (typeof v !== "string") {
      console.error(`${file}: "${k}" must be a plain string.`);
      process.exit(1);
    }
  }
  return en;
}

function sync() {
  fs.mkdirSync(TL_DIR, { recursive: true });
  for (const file of enFiles) {
    const en = loadEnglish(file);
    const tlPath = path.join(TL_DIR, file);
    const old = fs.existsSync(tlPath) ? readJson(tlPath) : {};
    const next = {};
    const added = [];
    const stamped = [];

    for (const key of Object.keys(en)) {
      const entry = old[key] ?? { text: "", source: "" };
      if (!old[key]) added.push(key);
      // Empty text starts as a copy of the English, ready to edit in place.
      if (!entry.text) entry.text = en[key];
      // A translator changed the text: record which English it matches.
      if (entry.text !== en[key] && !entry.source) {
        entry.source = fingerprint(en[key]);
        stamped.push(key);
      }
      next[key] = { text: entry.text, source: entry.source };
    }
    // Keep keys that no longer exist in English (never delete a translation).
    for (const key of Object.keys(old)) {
      if (!(key in en)) next[key] = old[key];
    }

    writeJson(tlPath, next);
    console.log(
      `${file}: ${added.length} added, ${stamped.length} stamped` +
        (added.length || stamped.length ? "" : " (up to date)")
    );
  }
}

// When the English changes, the Tagalog for it is "stale" and the site shows
// English until someone confirms the Tagalog still says the same thing. This
// command is that confirmation: it re-stamps every stale entry with the
// current English. Only run it after reading the stale entries (translations:check
// lists them) and updating any Tagalog that no longer matches. Optionally pass
// file names to limit it, for example: translations:approve hotlines seo
function approve() {
  const only = process.argv.slice(3).map((n) => n.replace(/\.json$/, "") + ".json");
  for (const file of enFiles) {
    if (only.length && !only.includes(file)) continue;
    const en = loadEnglish(file);
    const tlPath = path.join(TL_DIR, file);
    if (!fs.existsSync(tlPath)) continue;
    const tl = readJson(tlPath);
    const approved = [];
    for (const key of Object.keys(en)) {
      const entry = tl[key];
      if (!entry || !entry.text || entry.text === en[key]) continue;
      if (entry.source !== fingerprint(en[key])) {
        entry.source = fingerprint(en[key]);
        approved.push(key);
      }
    }
    if (approved.length) writeJson(tlPath, tl);
    console.log(`${file}: ${approved.length} approved` + approved.map((k) => `\n  ${k}`).join(""));
  }
}

function check() {
  let errors = 0;
  let pending = 0;
  let stale = 0;

  for (const file of enFiles) {
    const en = loadEnglish(file);
    const tlPath = path.join(TL_DIR, file);
    if (!fs.existsSync(tlPath)) {
      console.error(`ERROR ${file}: no Tagalog file. Run translations:sync.`);
      errors++;
      continue;
    }
    const tl = readJson(tlPath);

    for (const key of Object.keys(en)) {
      const entry = tl[key];
      const emergency = isEmergency(file, key);
      if (!entry) {
        console.error(`ERROR ${file}: "${key}" missing. Run translations:sync.`);
        errors++;
      } else if (!entry.text || entry.text === en[key]) {
        // Empty, or still an untouched copy of the English.
        pending++;
        if (emergency) {
          console.error(`ERROR ${file}: emergency "${key}" is not translated.`);
          errors++;
        } else console.log(`pending  ${file}: ${key}`);
      } else if (entry.source !== fingerprint(en[key])) {
        stale++;
        const why = entry.source
          ? "English changed; fix the Tagalog if needed, then run translations:approve"
          : "run translations:sync";
        if (emergency) {
          console.error(`ERROR ${file}: emergency "${key}" is stale (${why}).`);
          errors++;
        } else console.log(`stale    ${file}: ${key} (${why})`);
      }
    }
    for (const key of Object.keys(tl)) {
      if (!(key in en)) console.log(`orphan   ${file}: ${key} (not in English)`);
    }
  }

  console.log(`\n${pending} pending, ${stale} stale, ${errors} error(s).`);
  if (errors || (process.argv.includes("--strict") && (pending || stale))) {
    process.exit(1);
  }
}

if (mode === "sync") sync();
else if (mode === "check") check();
else if (mode === "approve") approve();
else {
  console.error("Usage: node scripts/translations.mjs <sync|check|approve> [--strict]");
  process.exit(1);
}
