// Builds the site's town and barangay JSON files from the data workbook.
//
//   data/source/bettergloria-data.xlsx   (the source of truth)
//        |  this script reads it, checks it, and writes
//        v
//   src/data/gloria.json
//   src/data/barangays/index.json
//   src/data/barangays/<slug>.json       (one per barangay)
//
// Run it with `npm run data:build`. `npm run build` runs it first, so the site
// always uses the workbook as it stands.
//
// How it is organized:
//   1. Small helpers that read cells and tables out of the workbook.
//   2. One section per tab that turns rows into plain objects.
//   3. Checks. If ANY check fails, the script prints every problem and writes
//      nothing, so a bad workbook can never produce half-updated site data.
//   4. Writing the files and printing a summary.
//
// The output has no timestamps, so running it twice gives identical files and
// git only shows real changes.

import ExcelJS from "exceljs";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
// Optional first argument: a different workbook to read (used to test the checks).
const XLSX_PATH = process.argv[2] ? path.resolve(process.argv[2]) : path.join(ROOT, "data/source/bettergloria-data.xlsx");
const OUT_DIR = path.join(ROOT, "src/data");
const BARANGAY_DIR = path.join(OUT_DIR, "barangays");
const GEO_PATH = path.join(OUT_DIR, "geo/gloria-barangays.json");

const EXPECTED_BARANGAYS = 27;
const EXPECTED_POPULATION_2024 = 52296;
const TOWN_PSGC = "1705206000";

// Problems that stop the build, and things worth knowing that do not.
const errors = [];
const warnings = [];
const fail = (message) => errors.push(message);
const warn = (message) => warnings.push(message);

// ---------------------------------------------------------------------------
// 1. Reading the workbook
// ---------------------------------------------------------------------------

// Turns one cell into a plain value:
//   formula        -> its calculated result
//   date           -> "YYYY-MM-DD" (read in UTC, so the day never shifts)
//   hyperlink      -> { text, url }
//   empty or blank -> null (never "")
function cellValue(cell) {
  let v = cell.value;
  if (v === null || v === undefined) return null;
  if (typeof v === "object" && !(v instanceof Date)) {
    if ("result" in v) {
      v = v.result;
      if (v && typeof v === "object" && !(v instanceof Date)) return null; // formula error
    } else if ("hyperlink" in v) {
      const text =
        typeof v.text === "object" && v.text?.richText
          ? v.text.richText.map((t) => t.text).join("")
          : v.text;
      return { text: String(text ?? "").trim() || null, url: v.hyperlink };
    } else if (v.richText) {
      v = v.richText.map((t) => t.text).join("");
    } else {
      return null;
    }
  }
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  if (typeof v === "string") {
    v = v.trim();
    return v === "" ? null : v;
  }
  return v ?? null;
}

// The text of a value, whether it is a plain string or a hyperlink object.
const textOf = (v) => (v && typeof v === "object" ? v.text : v) ?? null;

// Finds a table by its header names (not by position, so inserting a column or
// moving a table does not silently shift the data) and returns its rows. The
// table ends at the first completely blank row.
function readTable(ws, headers) {
  let headerRow = null;
  for (let r = 1; r <= ws.rowCount && !headerRow; r++) {
    const names = [];
    ws.getRow(r).eachCell((cell) => names.push(textOf(cellValue(cell))));
    if (headers.every((h) => names.includes(h))) headerRow = r;
  }
  if (!headerRow) {
    fail(`Tab "${ws.name}": no header row containing: ${headers.join(" | ")}`);
    return Object.assign([], { endRow: ws.rowCount });
  }

  const columns = new Map();
  ws.getRow(headerRow).eachCell((cell, col) => {
    const name = textOf(cellValue(cell));
    if (name === null) return;
    if (columns.has(name)) fail(`Tab "${ws.name}": the header "${name}" appears twice in one row.`);
    columns.set(name, col);
  });

  const rows = [];
  let r = headerRow + 1;
  for (; r <= ws.rowCount; r++) {
    const row = ws.getRow(r);
    let blank = true;
    row.eachCell((cell) => {
      if (cellValue(cell) !== null) blank = false;
    });
    if (blank) break;
    rows.push({
      rowNumber: r,
      get(header) {
        if (!columns.has(header)) throw new Error(`Script asked for unknown column "${header}" in "${ws.name}"`);
        return cellValue(row.getCell(columns.get(header)));
      },
    });
  }
  return Object.assign(rows, { endRow: r - 1 });
}

// The first cell in column A, below `afterRow`, whose text starts with `prefix`.
// Notes and sources sit under each table, so this finds them without row numbers.
function noteBelow(ws, afterRow, prefix) {
  for (let r = afterRow + 1; r <= ws.rowCount; r++) {
    const v = cellValue(ws.getRow(r).getCell(1));
    const text = textOf(v);
    if (typeof text === "string" && prefix.test(text)) {
      return {
        text: text.replace(prefix, "").trim(),
        url: v && typeof v === "object" ? v.url : null,
        raw: text,
      };
    }
  }
  return null;
}

// Rows at the top of a tab that are "label in A, value in B" with no header row.
function keyValue(ws, labelPrefix) {
  for (let r = 1; r <= ws.rowCount; r++) {
    const label = textOf(cellValue(ws.getRow(r).getCell(1)));
    if (typeof label === "string" && label.startsWith(labelPrefix)) {
      return cellValue(ws.getRow(r).getCell(2));
    }
  }
  fail(`Tab "${ws.name}": no row labeled "${labelPrefix}…"`);
  return null;
}

const MONTHS = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };

// Pulls the date out of a note like "Fetched Dec 7, 2026", "Assessed Dec 7 to 8,
// 2026" or "Last checked Dec 8, 2026". For a range it returns the LAST day.
// Returns null (and records an error) if the note has no such date: the dates
// are never invented, only read from the sheet's own words.
function dateFromNote(note, where) {
  const m = note?.raw?.match(
    /(?:Fetched|Assessed|Last checked)\s+([A-Za-z]{3})[a-z]*\.?\s+(\d{1,2})(?:\s+to\s+(\d{1,2}))?,\s+(\d{4})/,
  );
  if (!m || !MONTHS[m[1].toLowerCase()]) {
    fail(`${where}: could not find a "Fetched / Assessed / Last checked <date>" in its note.`);
    return null;
  }
  const day = String(m[3] ?? m[2]).padStart(2, "0");
  return `${m[4]}-${String(MONTHS[m[1].toLowerCase()]).padStart(2, "0")}-${day}`;
}

// ---------------------------------------------------------------------------
// Small parsers and formatters
// ---------------------------------------------------------------------------

// Names are normalized the same way everywhere: "Santa", never "Sta."; Maligaya
// never carries "(Poblacion)".
function cleanName(name) {
  if (typeof name !== "string") return name;
  return name
    .replace(/\s*\(Poblacion\)/i, "")
    .replace(/\bSta\.?\s+/g, "Santa ")
    .replace(/\s+/g, " ")
    .trim();
}

function slugify(name) {
  return name
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

// "A, B (C), D" -> ["A", "B (C)", "D"]; commas inside parentheses are kept.
function splitList(text) {
  if (text === null || text === undefined) return [];
  const parts = [];
  let depth = 0;
  let current = "";
  for (const ch of String(text)) {
    if (ch === "(") depth++;
    if (ch === ")") depth--;
    if (ch === "," && depth === 0) {
      parts.push(current.trim());
      current = "";
    } else {
      current += ch;
    }
  }
  if (current.trim()) parts.push(current.trim());
  return parts;
}

function asNumber(v, where) {
  if (typeof v === "number" && Number.isFinite(v)) return v;
  fail(`${where}: expected a number, got ${JSON.stringify(v)}`);
  return null;
}

function asPsgc(v, where) {
  const s = v === null ? "" : String(v).trim();
  if (!/^\d{10}$/.test(s)) {
    fail(`${where}: PSGC code is missing or not 10 digits (${JSON.stringify(v)}).`);
    return null;
  }
  return s;
}

function asUrl(v, where) {
  const url = v && typeof v === "object" ? v.url : null;
  if (typeof url !== "string" || !/^https:\/\//.test(url)) {
    fail(`${where}: expected a link starting with https://, got ${JSON.stringify(v)}`);
    return null;
  }
  return { label: v.text, url };
}

// "150 to 1,500" or a plain number -> { min, max }
function parseRange(v, where) {
  if (v === null) return null;
  if (typeof v === "number") return { min: v, max: v };
  const m = /^([\d,.]+)\s+to\s+([\d,.]+)$/.exec(String(v));
  if (!m) {
    fail(`${where}: cannot read the range ${JSON.stringify(v)}`);
    return null;
  }
  return { min: Number(m[1].replace(/,/g, "")), max: Number(m[2].replace(/,/g, "")) };
}

// "Agsalin Es (1.4 km)" or "M. Sadiwa Mes (for. Guimbonan Es) (467 m)".
// The name can hold its own parentheses, so the LAST parenthetical is the distance.
function parseFacility(v, where) {
  const m = /^(.*\S)\s*\(([\d.,]+)\s*(km|m)\)$/.exec(v ?? "");
  if (!m) {
    fail(`${where}: cannot read name and distance from ${JSON.stringify(v)}`);
    return null;
  }
  const value = Number(m[2].replace(/,/g, ""));
  return {
    name: m[1],
    distanceM: Math.round(m[3] === "km" ? value * 1000 : value),
    distanceText: `${m[2]} ${m[3]}`,
  };
}

// "Prone; Intensity VIII" -> level "Prone", detail "Intensity VIII".
// "Not reported" means the tool showed no row, NOT that the hazard is absent,
// so it stays its own level and `reported` is false.
const NOT_ASSESSED = ["Not reported", "Data being updated", "Temporarily unavailable"];
function parseHazard(key, label, raw, where) {
  if (raw === null) {
    fail(`${where}: ${label} is empty.`);
    return null;
  }
  const [first, ...rest] = String(raw).split(";");
  let level = first.trim();
  if (/^data (are )?being updated$/i.test(level)) level = "Data being updated"; // sheet uses both wordings
  return { key, label, level, detail: rest.join(";").trim() || null, reported: !NOT_ASSESSED.includes(level) };
}

const HAZARD_COLUMNS = [
  ["groundShaking", "Ground shaking"],
  ["liquefaction", "Liquefaction"],
  ["tsunami", "Tsunami"],
  ["rainInducedLandslide", "Rain-induced landslide"],
  ["flood", "Flood"],
  ["stormSurge", "Storm surge"],
  ["groundRupture", "Ground rupture"],
  ["ashfall", "Ashfall"],
];

// ---------------------------------------------------------------------------
// 2. Read every tab
// ---------------------------------------------------------------------------

if (!fs.existsSync(XLSX_PATH)) {
  console.error(`Cannot find ${path.relative(ROOT, XLSX_PATH)}. Put the exported workbook there and run again.`);
  process.exit(1);
}
const wb = new ExcelJS.Workbook();
await wb.xlsx.readFile(XLSX_PATH);
// Some spreadsheet programs keep only the part of a link before "#" when they
// save, which would send everyone to the Wayback map's start page. The page
// wanted is the one centered on the barangay point, so restore that part.
function withMapCenter(link, lat, lng) {
  if (!link || !/^https:\/\/livingatlas\.arcgis\.com\/wayback\/?$/.test(link.url)) return link;
  return { ...link, url: `${link.url.replace(/\/?$/, "/")}#mapCenter=${lng}%2C${lat}%2C16` };
}

// A formula cell with no saved result means the file was last saved by a tool
// that does not calculate (some scripts and converters do this). Every number
// that comes from a formula would read as empty, and the errors that follow
// are confusing, so say it plainly first.
{
  let uncalculated = 0;
  wb.eachSheet((ws) => ws.eachRow((row) => row.eachCell((cell) => {
    const v = cell.value;
    if (v && typeof v === "object" && (v.formula !== undefined || v.sharedFormula !== undefined) && v.result === undefined) uncalculated++;
  })));
  if (uncalculated) {
    console.error(`\nThe workbook has ${uncalculated} formula cells with no saved value (it was last saved by a tool that does not calculate).`);
    console.error("Open data/source/bettergloria-data.xlsx in Excel or Google Sheets, let it calculate, save it again, and run npm run data:build.\n");
    process.exit(1);
  }
}
const sheet = (name) => {
  const ws = wb.getWorksheet(name);
  if (!ws) throw new Error(`The workbook has no tab named "${name}".`);
  return ws;
};

// --- Population 2024: the master list. Every other tab must agree with it. ---
const wsPop = sheet("Population 2024");
const popRows = readTable(wsPop, [
  "Barangay",
  "10-digit PSGC code",
  "Urban or rural",
  "Population (2024 POPCEN)",
  "Commonly called",
  "Former name",
]);

const master = new Map(); // psgc -> barangay record (filled in below)
const nameToPsgc = new Map();
const slugs = new Set();

for (const row of popRows) {
  const rawName = row.get("Barangay");
  if (typeof rawName === "string" && rawName.startsWith("Gloria")) continue; // the totals row
  const where = `Population 2024, row ${row.rowNumber} (${rawName})`;
  const name = cleanName(rawName);
  const psgc = asPsgc(row.get("10-digit PSGC code"), where);
  if (!name || !psgc) {
    if (!name) fail(`${where}: barangay name is empty.`);
    continue;
  }
  if (master.has(psgc)) fail(`${where}: PSGC ${psgc} appears more than once.`);
  if (nameToPsgc.has(name)) fail(`${where}: the name "${name}" appears more than once.`);

  const slug = slugify(name);
  if (slugs.has(slug)) fail(`${where}: the slug "${slug}" is already used by another barangay.`);
  slugs.add(slug);

  const urbanRural = String(row.get("Urban or rural") ?? "").toLowerCase();
  if (!["urban", "rural"].includes(urbanRural)) {
    fail(`${where}: "Urban or rural" must be Urban or Rural, got ${JSON.stringify(row.get("Urban or rural"))}.`);
  }

  // "Commonly called" sometimes holds a style note rather than a short name,
  // for example "Lucio Laurel (always the full name)". If, once the bracketed
  // note is removed, it is just the full name again, there is no short name.
  let shortName = row.get("Commonly called");
  if (typeof shortName === "string") {
    const base = cleanName(shortName.replace(/\s*\(.*\)\s*$/, ""));
    if (base === name) {
      warn(`${name}: "Commonly called" holds a note ("${shortName}"), so it was treated as no short name.`);
      shortName = null;
    } else {
      shortName = cleanName(shortName);
    }
  }

  master.set(psgc, {
    name,
    slug,
    shortName: shortName ?? null,
    formerName: row.get("Former name") ?? null,
    psgc,
    urbanRural,
    population2024: asNumber(row.get("Population (2024 POPCEN)"), where),
  });
  nameToPsgc.set(name, psgc);
}

const popNote = noteBelow(wsPop, popRows.endRow, /^Former names:\s*/);
const popTotalRow = (() => {
  for (let r = 1; r <= wsPop.rowCount; r++) {
    if (textOf(cellValue(wsPop.getRow(r).getCell(1))) === "PSA town total (OpenStat)") {
      return cellValue(wsPop.getRow(r).getCell(5));
    }
  }
  return null;
})();

// --- Population history ---
const wsHist = sheet("Population history");
const CENSUS_YEARS = [1990, 1995, 2000, 2007, 2010, 2015, 2020, 2024];
const histRows = readTable(wsHist, ["Barangay", ...CENSUS_YEARS.map(String), "Yearly growth, 2020 to 2024", "PSGC code"]);
const historyByPsgc = new Map();
const historySums = Object.fromEntries(CENSUS_YEARS.map((y) => [y, 0]));
for (const row of histRows) {
  const rawName = row.get("Barangay");
  if (typeof rawName === "string" && rawName.startsWith("Gloria")) continue;
  const where = `Population history, row ${row.rowNumber} (${rawName})`;
  const psgc = asPsgc(row.get("PSGC code"), where);
  if (!psgc) continue;
  if (historyByPsgc.has(psgc)) fail(`${where}: PSGC ${psgc} appears more than once.`);
  const counts = CENSUS_YEARS.map((year) => {
    const count = asNumber(row.get(String(year)), `${where}, ${year}`);
    historySums[year] += count ?? 0;
    return { year, count };
  });
  historyByPsgc.set(psgc, {
    name: cleanName(rawName),
    counts,
    growth: asNumber(row.get("Yearly growth, 2020 to 2024"), `${where}, yearly growth`),
  });
}
// The sheet's own "Town total as published" row: our sums must match it.
{
  let published = null;
  for (let r = 1; r <= wsHist.rowCount; r++) {
    if (textOf(cellValue(wsHist.getRow(r).getCell(1))) === "Town total as published") {
      published = CENSUS_YEARS.map((_, i) => cellValue(wsHist.getRow(r).getCell(2 + i)));
    }
  }
  if (!published) fail(`Population history: no "Town total as published" row to check against.`);
  else {
    CENSUS_YEARS.forEach((year, i) => {
      if (historySums[year] !== published[i]) {
        fail(`Population history: barangays add up to ${historySums[year]} in ${year}, but the published town total is ${published[i]}.`);
      }
    });
  }
}
const histSource = noteBelow(wsHist, histRows.endRow, /^Sources?:\s*/);
const histCensusDates = noteBelow(wsHist, histRows.endRow, /^Census dates:\s*/);
const histEarlier = noteBelow(wsHist, histRows.endRow, /^Earlier town totals[^:]*:\s*/);
const populationChecked = dateFromNote(histSource, "Population history");

// --- Geography ---
const wsGeo = sheet("Geography");
const geoRows = readTable(wsGeo, [
  "Barangay",
  "Latitude",
  "Longitude",
  "Elevation (m, est.)",
  "Area (km², boundary file)",
  "Share of 2024 population",
  "Bordered by, in Gloria (PhilAtlas)",
  "Bordered by, other towns (PhilAtlas)",
  "Bordered by, in Gloria (boundary file)",
  "Lists agree?",
  "PSGC code",
  "Historical imagery",
]);
const geoByPsgc = new Map();
for (const row of geoRows) {
  const rawName = row.get("Barangay");
  if (typeof rawName === "string" && rawName.startsWith("Gloria")) continue;
  const where = `Geography, row ${row.rowNumber} (${rawName})`;
  const psgc = asPsgc(row.get("PSGC code"), where);
  if (!psgc) continue;
  if (geoByPsgc.has(psgc)) fail(`${where}: PSGC ${psgc} appears more than once.`);
  geoByPsgc.set(psgc, { row, where, name: cleanName(rawName) });
}
const geoNote = noteBelow(wsGeo, geoRows.endRow, /^Notes?:\s*/);
const geoSource = noteBelow(wsGeo, geoRows.endRow, /^Sources?:\s*/);
const locationChecked = dateFromNote(geoNote, "Geography");

// --- Hazards ---
const wsHaz = sheet("Hazards");
const hazRows = readTable(wsHaz, [
  "Barangay",
  ...HAZARD_COLUMNS.map(([, label]) => label),
  "Nearest active fault",
  "Nearest public elementary school",
  "Nearest public high school",
  "Nearest government health facility",
  "Point assessed (lat, long)",
  "PSGC code",
]);
const hazByPsgc = new Map();
for (const row of hazRows) {
  const where = `Hazards, row ${row.rowNumber} (${row.get("Barangay")})`;
  const psgc = asPsgc(row.get("PSGC code"), where);
  if (!psgc) continue;
  if (hazByPsgc.has(psgc)) fail(`${where}: PSGC ${psgc} appears more than once.`);
  hazByPsgc.set(psgc, { row, where, name: cleanName(row.get("Barangay")) });
}
const hazNote = noteBelow(wsHaz, hazRows.endRow, /^Notes?:\s*/);
const hazSource = noteBelow(wsHaz, hazRows.endRow, /^Sources?:\s*/);
const hazardsChecked = dateFromNote(hazNote, "Hazards");

// --- Reference links: town-level block, then one row per barangay ---
const wsRef = sheet("Reference links");
const townSources = [];
for (let r = 2; r <= wsRef.rowCount; r++) {
  const label = cellValue(wsRef.getRow(r).getCell(1));
  const link = cellValue(wsRef.getRow(r).getCell(2));
  if (label === null) break; // first blank row ends the block
  const where = `Reference links, row ${r} (${label})`;
  const asLink = asUrl(link, where);
  if (asLink) townSources.push({ label, title: asLink.label, url: asLink.url });
}
const refRows = readTable(wsRef, ["Barangay", "Profile and population history", "Hazard report", "PSGC code"]);
const refByPsgc = new Map();
for (const row of refRows) {
  const where = `Reference links, row ${row.rowNumber} (${row.get("Barangay")})`;
  const psgc = asPsgc(row.get("PSGC code"), where);
  if (!psgc) continue;
  if (refByPsgc.has(psgc)) fail(`${where}: PSGC ${psgc} appears more than once.`);
  refByPsgc.set(psgc, { row, where, name: cleanName(row.get("Barangay")) });
}

// --- Officials (the tab has no PSGC column, so barangay officials are joined by name) ---
const wsOff = sheet("Officials");
const municipalRows = readTable(wsOff, ["Position", "Name", "Notes"]);
const municipalOfficials = municipalRows.map((row) => ({
  position: row.get("Position"),
  name: row.get("Name"),
  notes: row.get("Notes") ?? null,
}));
municipalOfficials.forEach((o, i) => {
  if (!o.position || !o.name) fail(`Officials (municipal), row ${municipalRows[i].rowNumber}: position or name is empty.`);
});
const offRows = readTable(wsOff, ["Barangay", "Position", "Name", "Notes"]);
const officialsByPsgc = new Map();
for (const row of offRows) {
  const rawName = row.get("Barangay");
  const name = cleanName(rawName);
  const psgc = nameToPsgc.get(name);
  const where = `Officials, row ${row.rowNumber} (${rawName})`;
  if (!psgc) {
    fail(`${where}: no barangay by this name in the Population 2024 tab. (Officials has no PSGC column, so names must match exactly.)`);
    continue;
  }
  if (!row.get("Position") || !row.get("Name")) fail(`${where}: position or name is empty.`);
  if (!officialsByPsgc.has(psgc)) officialsByPsgc.set(psgc, []);
  officialsByPsgc.get(psgc).push({ position: row.get("Position"), name: row.get("Name"), notes: row.get("Notes") ?? null });
}
const offSource = noteBelow(wsOff, offRows.endRow, /^Sources?:\s*/);
const offNote = noteBelow(wsOff, offRows.endRow, /^Notes?:\s*/);
const officialsChecked = dateFromNote(offSource, "Officials");

// --- Sitios ---
// The site uses "sitio" only. (The tab used to be called "Sitios and puroks".)
const TODAY = new Date().toISOString().slice(0, 10);
const wsSit = wb.getWorksheet("Sitios") ?? sheet("Sitios and puroks");
const sitRows = readTable(wsSit, ["Barangay", "PSGC code", "Type", "Name", "Other spellings", "Source", "Added", "Status"]);
const sitiosByPsgc = new Map();
let sitiosAdded = null;
const futureSitioDates = new Set();
for (const row of sitRows) {
  const where = `Sitios, row ${row.rowNumber} (${row.get("Name")})`;
  const psgc = asPsgc(row.get("PSGC code"), where);
  if (!psgc) continue;
  if (row.get("Type") !== "Sitio") fail(`${where}: Type must be Sitio, got ${JSON.stringify(row.get("Type"))}. The site does not use "purok".`);
  if (!row.get("Name")) fail(`${where}: Name is empty.`);
  const added = row.get("Added");
  // A date in the future cannot be a date someone added a row, so it is not
  // trusted as the "last checked" date (and the build says so).
  if (added && added > TODAY) futureSitioDates.add(added);
  else if (added && (!sitiosAdded || added > sitiosAdded)) sitiosAdded = added;
  const status = row.get("Status");
  if (!sitiosByPsgc.has(psgc)) sitiosByPsgc.set(psgc, []);
  sitiosByPsgc.get(psgc).push({
    name: row.get("Name"),
    otherSpellings: splitList(row.get("Other spellings")),
    status,
    confirmed: status === "Confirmed",
    source: typeof row.get("Source") === "object" ? row.get("Source") : { text: row.get("Source"), url: null },
    added,
  });
}

// --- Barangay-run data: census, health team and schedule, services, contacts ---
// All four tabs are keyed by PSGC code. "Collected" is a full date (2026-12-12)
// or, when only the month is known, a month and year ("December 2026"). We keep
// exactly what was given: a day is never invented.
const MONTH_NAMES = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];
function monthOf(value, where) {
  const text = String(value ?? "").trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(text) && !Number.isNaN(Date.parse(text))) {
    if (text > TODAY) warn(`${where}: "Collected" (${text}) is after today.`);
    return text;
  }
  const m = /^([A-Za-z]+)\s+(\d{4})$/.exec(text);
  const month = m ? MONTH_NAMES.indexOf(m[1].toLowerCase()) + 1 : 0;
  if (!month) {
    fail(`${where}: "Collected" must be a date like 2026-12-12 or a month and year like "December 2026", got ${JSON.stringify(value)}.`);
    return null;
  }
  return `${m[2]}-${String(month).padStart(2, "0")}`;
}
// What every barangay-reported row carries: who said it and when.
const reported = (row, where) => ({
  source: row.get("Source"),
  collected: monthOf(row.get("Collected"), where),
  status: row.get("Status"),
});
const byPsgc = (map, psgc, value) => {
  if (!map.has(psgc)) map.set(psgc, []);
  map.get(psgc).push(value);
};

const wsCen = sheet("Barangay census");
const cenRows = readTable(wsCen, ["Barangay", "PSGC code", "Year counted", "Total", "Female", "Male", "Source", "Collected", "Status"]);
const countsByPsgc = new Map();
for (const row of cenRows) {
  const where = `Barangay census, row ${row.rowNumber} (${row.get("Barangay")})`;
  const psgc = asPsgc(row.get("PSGC code"), where);
  if (!psgc) continue;
  const [year, total, female, male] = ["Year counted", "Total", "Female", "Male"].map((h) => asNumber(row.get(h), `${where}, ${h}`));
  if (total !== null && female !== null && male !== null && female + male !== total) {
    fail(`${where}: female (${female}) plus male (${male}) is not the total (${total}).`);
  }
  byPsgc(countsByPsgc, psgc, { year, total, female, male, ...reported(row, where) });
}
// (The tab's "PSA 2024" and "Difference" columns are formulas; they are not read.
// The page never shows a difference: these counts follow different rules.)

const wsHealth = sheet("Barangay health");
const HEALTH_ROLES = {
  "Nurse (DOH)": "nurse",
  "Midwife (RHU)": "midwife",
  "Barangay health worker (president)": "bhwPresident",
  "Barangay health worker": "bhw",
  "Barangay nutrition scholar": "nutritionScholar",
};
const teamRows = readTable(wsHealth, ["Barangay", "PSGC code", "Role", "Name", "Employed by", "Note", "Source", "Collected", "Status"]);
const teamByPsgc = new Map();
for (const row of teamRows) {
  const where = `Barangay health (team), row ${row.rowNumber} (${row.get("Name")})`;
  const psgc = asPsgc(row.get("PSGC code"), where);
  if (!psgc) continue;
  const role = HEALTH_ROLES[row.get("Role")];
  if (!role) fail(`${where}: unknown role ${JSON.stringify(row.get("Role"))}. Known roles: ${Object.keys(HEALTH_ROLES).join("; ")}.`);
  if (!row.get("Name")) fail(`${where}: Name is empty.`);
  byPsgc(teamByPsgc, psgc, {
    role,
    name: row.get("Name"),
    employedBy: row.get("Employed by") ?? null,
    note: row.get("Note") ?? null,
    ...reported(row, where),
  });
}
const clinicRows = readTable(wsHealth, ["Barangay", "PSGC code", "When", "Vaccines", "Other services", "Where", "Source", "Collected", "Status"]);
const clinicByPsgc = new Map();
for (const row of clinicRows) {
  const where = `Barangay health (schedule), row ${row.rowNumber} (${row.get("Barangay")})`;
  const psgc = asPsgc(row.get("PSGC code"), where);
  if (!psgc) continue;
  if (clinicByPsgc.has(psgc)) fail(`${where}: more than one schedule for this barangay.`);
  clinicByPsgc.set(psgc, {
    when: row.get("When"),
    vaccines: splitList(row.get("Vaccines")),
    vaccinesText: row.get("Vaccines"),
    otherServices: row.get("Other services") ?? null,
    where: row.get("Where") ?? null,
    ...reported(row, where),
  });
}

const wsServ = sheet("Barangay services");
const servRows = readTable(wsServ, ["Barangay", "PSGC code", "Service", "Fee (₱)", "Fee notes", "Requirements", "Processing time", "Source", "Collected", "Status"]);
const servicesByPsgc = new Map();
for (const row of servRows) {
  const where = `Barangay services, row ${row.rowNumber} (${row.get("Service")})`;
  const psgc = asPsgc(row.get("PSGC code"), where);
  if (!psgc) continue;
  const fee = asNumber(row.get("Fee (₱)"), `${where}, fee`);
  if (fee !== null && fee < 0) fail(`${where}: the fee cannot be negative.`);
  let feeNote = row.get("Fee notes") ?? null;
  // "Free" beside a fee of 0 only repeats what the page already says.
  if (fee === 0 && typeof feeNote === "string" && /^free\.?$/i.test(feeNote)) feeNote = null;
  byPsgc(servicesByPsgc, psgc, {
    service: row.get("Service"),
    feePhp: fee,
    feeNote,
    requirements: row.get("Requirements") ?? null,
    processingTime: row.get("Processing time") ?? null,
    ...reported(row, where),
  });
}
const contactRows = readTable(wsServ, ["Barangay", "PSGC code", "Type", "Value", "Note", "Source", "Collected", "Status"]);
const contactsByPsgc = new Map();
const skippedContacts = [];
for (const row of contactRows) {
  const where = `Barangay services (contacts), row ${row.rowNumber} (${row.get("Type")})`;
  const psgc = asPsgc(row.get("PSGC code"), where);
  if (!psgc) continue;
  const raw = row.get("Value");
  const value = typeof raw === "string" ? raw.trim() : (raw && typeof raw === "object" ? raw.url ?? raw.text : null);
  // Only web addresses are published. A phone number or email could be
  // personal, so those are left out until someone decides to publish them.
  if (typeof value !== "string" || !/^https:\/\/[^\s]+$/.test(value)) {
    skippedContacts.push(`${row.get("Barangay")}: ${row.get("Type")}`);
    continue;
  }
  byPsgc(contactsByPsgc, psgc, {
    type: row.get("Type"),
    url: value,
    note: row.get("Note") ?? null,
    ...reported(row, where),
  });
}

// --- Zonal values ---
const wsZon = sheet("Zonal values");
const zonRows = readTable(wsZon, [
  "Barangay",
  "PSGC code",
  "Residential, median (₱)",
  "Residential, range (₱)",
  "Commercial, median (₱)",
  "Commercial, range (₱)",
  "Agricultural, median (₱)",
  "Agricultural, range (₱)",
  "Note",
]);
function zonalKind(row, kind, where) {
  const median = row.get(`${kind}, median (₱)`);
  const range = parseRange(row.get(`${kind}, range (₱)`), `${where}, ${kind.toLowerCase()} range`);
  if (median === null && range === null) return null;
  if (median === null || range === null) {
    fail(`${where}: ${kind.toLowerCase()} has a median or a range but not both.`);
    return null;
  }
  asNumber(median, `${where}, ${kind.toLowerCase()} median`);
  return { median, min: range.min, max: range.max };
}
const zonByPsgc = new Map();
let townZonal = null;
for (const row of zonRows) {
  const where = `Zonal values, row ${row.rowNumber} (${row.get("Barangay")})`;
  const psgc = asPsgc(row.get("PSGC code"), where);
  if (!psgc) continue;
  const values = {
    residential: zonalKind(row, "Residential", where),
    commercial: zonalKind(row, "Commercial", where),
    agricultural: zonalKind(row, "Agricultural", where),
    note: row.get("Note") ?? null,
  };
  if (psgc === TOWN_PSGC) townZonal = values;
  else {
    if (zonByPsgc.has(psgc)) fail(`${where}: PSGC ${psgc} appears more than once.`);
    zonByPsgc.set(psgc, { values, name: cleanName(row.get("Barangay")) });
  }
}
if (!townZonal) fail(`Zonal values: no whole-town row (PSGC ${TOWN_PSGC}).`);
const zonNote = noteBelow(wsZon, zonRows.endRow, /^Notes?:\s*/);
const zonSource = noteBelow(wsZon, zonRows.endRow, /^Sources?:\s*/);
const zonalChecked = dateFromNote(zonNote, "Zonal values");

// --- Gloria history: censuses, BLGF income, poverty ---
const wsGH = sheet("Gloria history");
const censusRows = readTable(wsGH, ["Census date", "Population", "Household population", "Households", "Average household size", "Yearly growth since previous census"]);
const census = censusRows.map((row) => {
  const where = `Gloria history (census), row ${row.rowNumber}`;
  const date = row.get("Census date");
  return {
    date,
    year: Number(String(date).slice(0, 4)),
    population: asNumber(row.get("Population"), where),
    householdPopulation: row.get("Household population"),
    households: row.get("Households"),
    averageHouseholdSize: row.get("Average household size"),
    yearlyGrowthSincePrevious: row.get("Yearly growth since previous census"),
  };
});

const incomeRows = readTable(wsGH, [
  "Fiscal year",
  "Locally sourced revenue (₱)",
  "Interest income (₱)",
  "IRA / NTA (₱)",
  "Other shares from national taxes (₱)",
  "Annual regular income (₱)",
  "Change from previous year",
  "Share from IRA / NTA",
]);
const income = incomeRows.map((row) => {
  const label = String(row.get("Fiscal year"));
  const m = /^(\d{4})(?:\s*\((preliminary)\))?$/i.exec(label);
  const where = `Gloria history (income), row ${row.rowNumber} (${label})`;
  if (!m) fail(`${where}: cannot read the fiscal year.`);
  const entry = {
    year: m ? Number(m[1]) : null,
    preliminary: Boolean(m?.[2]),
    locallySourcedRevenue: asNumber(row.get("Locally sourced revenue (₱)"), where),
    interestIncome: asNumber(row.get("Interest income (₱)"), where),
    iraNta: asNumber(row.get("IRA / NTA (₱)"), where),
    otherNationalTaxShares: asNumber(row.get("Other shares from national taxes (₱)"), where),
    annualRegularIncome: asNumber(row.get("Annual regular income (₱)"), where),
    changeFromPreviousYear: row.get("Change from previous year"),
    shareFromIraNta: asNumber(row.get("Share from IRA / NTA"), where),
  };
  // The sheet says each row adds up; hold it to that.
  const sum = entry.locallySourcedRevenue + entry.interestIncome + entry.iraNta + entry.otherNationalTaxShares;
  if (Math.abs(sum - entry.annualRegularIncome) > 0.05) {
    fail(`${where}: the four income parts add up to ${sum.toFixed(2)}, but the total says ${entry.annualRegularIncome}.`);
  }
  return entry;
});
const incomeNote = noteBelow(wsGH, incomeRows.endRow, /^Notes?:\s*/);
const incomeSource = noteBelow(wsGH, incomeRows.endRow, /^Sources?:\s*/);

const povertyRows = readTable(wsGH, [
  "Year",
  "Poverty incidence",
  "90% confidence interval, low",
  "90% confidence interval, high",
  "Coefficient of variation",
  "Standard error (points)",
]);
const poverty = povertyRows.map((row) => {
  const where = `Gloria history (poverty), row ${row.rowNumber}`;
  const entry = {
    year: asNumber(row.get("Year"), where),
    incidence: asNumber(row.get("Poverty incidence"), where),
    confidenceLow: asNumber(row.get("90% confidence interval, low"), where),
    confidenceHigh: asNumber(row.get("90% confidence interval, high"), where),
    coefficientOfVariation: asNumber(row.get("Coefficient of variation"), where),
    standardErrorPoints: asNumber(row.get("Standard error (points)"), where),
  };
  if (!(entry.confidenceLow <= entry.incidence && entry.incidence <= entry.confidenceHigh)) {
    fail(`${where}: the poverty figure is outside its own confidence range.`);
  }
  return entry;
});
const povertyNote = noteBelow(wsGH, povertyRows.endRow, /^Notes?:\s*/);
const povertySource = noteBelow(wsGH, povertyRows.endRow, /^Sources?:\s*/);

// --- Environment ---
const wsEnv = sheet("Environment");
const lossRows = readTable(wsEnv, ["Year", "Tree cover lost (ha)", "Lost to permanent agriculture (ha)", "Lost to shifting cultivation (ha)"]);
const treeCoverLoss = lossRows.map((row) => {
  const where = `Environment (tree cover loss), row ${row.rowNumber}`;
  return {
    year: asNumber(row.get("Year"), where),
    lostHa: asNumber(row.get("Tree cover lost (ha)"), where),
    permanentAgricultureHa: asNumber(row.get("Lost to permanent agriculture (ha)"), where),
    shiftingCultivationHa: asNumber(row.get("Lost to shifting cultivation (ha)"), where),
  };
});
const lostTotal = keyValue(wsEnv, "Tree cover lost, 2001 to 2025");
if (treeCoverLoss.reduce((s, r) => s + r.lostHa, 0) !== lostTotal) {
  fail(`Environment: yearly tree cover loss adds up to ${treeCoverLoss.reduce((s, r) => s + r.lostHa, 0)} ha, but the 2001 to 2025 total says ${lostTotal}.`);
}
const carbonText = keyValue(wsEnv, "Forest carbon");
const carbonMatch = /\(([\d,]+) removed, ([\d,]+) emitted\)/.exec(carbonText ?? "");
const approxNet = /about ([\d,]+) t CO₂e a year/.exec(carbonText ?? "");
if (!carbonMatch || !approxNet || !/^Net sink/.test(carbonText)) fail(`Environment: cannot read the forest carbon line: ${JSON.stringify(carbonText)}`);
const skyText = keyValue(wsEnv, "Night sky");
const skyMatch = /Bortle ([\d.]+) \((\w+)\), SQM ([\d.]+) mag\/arcsec²; Milky Way (\w+); (.+?) estimate/.exec(skyText ?? "");
if (!skyMatch) fail(`Environment: cannot read the night sky line: ${JSON.stringify(skyText)}`);
const toInt = (s) => Number(String(s).replace(/,/g, ""));
const envNote = noteBelow(wsEnv, lossRows.endRow, /^Notes?:\s*/);
const envSource = noteBelow(wsEnv, lossRows.endRow, /^Sources?:\s*/);

// --- Town facts (top of the Geography tab) ---
const coordText = keyValue(wsGeo, "Coordinates");
const coordMatch = /^(-?[\d.]+),\s*(-?[\d.]+)$/.exec(coordText ?? "");
if (!coordMatch) fail(`Geography: cannot read the town coordinates ${JSON.stringify(coordText)}.`);
const elevationText = keyValue(wsGeo, "Elevation above sea level");
const elevationMatch = /^([\d.]+)\s*m/.exec(elevationText ?? "");
if (!elevationMatch) fail(`Geography: cannot read the town elevation ${JSON.stringify(elevationText)}.`);
const areaText = keyValue(wsGeo, "Land area");
const areaMatch = /^([\d.,]+)\s*km²\s*\((\d{4})\)/.exec(areaText ?? "");
if (!areaMatch) fail(`Geography: cannot read the town land area ${JSON.stringify(areaText)}.`);
const coastText = keyValue(wsGeo, "Coast");

// ---------------------------------------------------------------------------
// 3. Checks across tabs
// ---------------------------------------------------------------------------

if (master.size !== EXPECTED_BARANGAYS) {
  fail(`Expected exactly ${EXPECTED_BARANGAYS} barangays in "Population 2024", found ${master.size}.`);
}
const populationTotal = [...master.values()].reduce((s, b) => s + (b.population2024 ?? 0), 0);
if (populationTotal !== EXPECTED_POPULATION_2024) {
  fail(`2024 populations add up to ${populationTotal}, expected ${EXPECTED_POPULATION_2024}.`);
}
if (popTotalRow !== EXPECTED_POPULATION_2024) {
  fail(`The "PSA town total (OpenStat)" cell says ${popTotalRow}, expected ${EXPECTED_POPULATION_2024}.`);
}

// Every other tab must list exactly the same barangays, under the same names.
function checkSameBarangays(tab, map) {
  for (const psgc of master.keys()) {
    if (!map.has(psgc)) fail(`${tab}: no row for ${master.get(psgc).name} (${psgc}).`);
  }
  for (const [psgc, entry] of map) {
    if (!master.has(psgc)) {
      fail(`${tab}: PSGC ${psgc} (${entry.name}) is not in "Population 2024".`);
    } else if (entry.name !== master.get(psgc).name) {
      fail(`${tab}: PSGC ${psgc} is named "${entry.name}" but "Population 2024" calls it "${master.get(psgc).name}".`);
    }
  }
}
checkSameBarangays("Population history", historyByPsgc);
checkSameBarangays("Geography", geoByPsgc);
checkSameBarangays("Hazards", hazByPsgc);
checkSameBarangays("Reference links", refByPsgc);
checkSameBarangays("Zonal values", new Map([...zonByPsgc].map(([k, v]) => [k, v])));
for (const [tab, map] of [["Barangay census", countsByPsgc], ["Barangay health (team)", teamByPsgc], ["Barangay health (schedule)", clinicByPsgc], ["Barangay services", servicesByPsgc], ["Barangay services (contacts)", contactsByPsgc]]) {
  for (const psgc of map.keys()) if (!master.has(psgc)) fail(`${tab}: PSGC ${psgc} is not in "Population 2024".`);
}
for (const [psgc, entries] of sitiosByPsgc) {
  if (!master.has(psgc)) fail(`Sitios: PSGC ${psgc} is not in "Population 2024" (${entries[0].name}).`);
}
for (const psgc of master.keys()) {
  if (!officialsByPsgc.has(psgc)) fail(`Officials: no officials listed for ${master.get(psgc).name}.`);
}

// 2024 in the history table must be the same count as the master list.
for (const [psgc, h] of historyByPsgc) {
  const b = master.get(psgc);
  const in2024 = h.counts.find((c) => c.year === 2024)?.count;
  if (b && in2024 !== b.population2024) fail(`${b.name}: 2024 population is ${b.population2024} in one tab and ${in2024} in the history tab.`);
}

if (census.length === 0 || census.at(-1).population !== EXPECTED_POPULATION_2024) {
  fail(`Gloria history: the latest census should be ${EXPECTED_POPULATION_2024}.`);
}
if (income.length !== 17 || income[0]?.year !== 2009 || income.at(-1)?.year !== 2025) {
  fail(`Gloria history: expected annual regular income for 2009 to 2025 (17 rows), found ${income.length} rows (${income[0]?.year} to ${income.at(-1)?.year}).`);
}
if (poverty.map((p) => p.year).join() !== "2018,2021,2023") {
  fail(`Gloria history: expected poverty for 2018, 2021 and 2023, found ${poverty.map((p) => p.year).join(", ")}.`);
}
if (treeCoverLoss.map((r) => r.year).join() !== Array.from({ length: 25 }, (_, i) => 2001 + i).join()) {
  fail(`Environment: tree cover loss should run every year from 2001 to 2025.`);
}

// ---------------------------------------------------------------------------
// 4. Build the output objects
// ---------------------------------------------------------------------------

const slugOf = (name, where) => {
  const psgc = nameToPsgc.get(cleanName(name));
  if (!psgc) {
    fail(`${where}: "Bordered by" names a barangay that is not in Gloria's list: "${name}".`);
    return null;
  }
  return master.get(psgc).slug;
};

// Neighbors from another town look like "Pag-asa (Bansud)".
function parseOtherTown(text, where) {
  const m = /^(.*\S)\s*\((.+)\)$/.exec(text);
  if (!m) {
    fail(`${where}: cannot read the neighboring barangay from another town: "${text}"`);
    return null;
  }
  return { barangay: m[1], town: m[2] };
}

const SOURCE_NOTE = {
  population: histSource?.text ?? null,
  location: geoSource?.text ?? null,
  hazards: hazSource?.text ?? null,
  officials: offSource?.text ?? null,
  zonalValues: zonSource?.text ?? null,
};

const barangays = [];
for (const [psgc, b] of master) {
  const geo = geoByPsgc.get(psgc);
  const haz = hazByPsgc.get(psgc);
  const ref = refByPsgc.get(psgc);
  const hist = historyByPsgc.get(psgc);
  const zon = zonByPsgc.get(psgc);
  if (!geo || !haz || !ref || !hist || !zon) continue; // already reported above

  const g = (h) => geo.row.get(h);
  const lat = asNumber(g("Latitude"), `${geo.where}, latitude`);
  const lng = asNumber(g("Longitude"), `${geo.where}, longitude`);
  if (lat !== null && !(lat > 12.8 && lat < 13.1)) fail(`${geo.where}: latitude ${lat} is not near Gloria.`);
  if (lng !== null && !(lng > 121.2 && lng < 121.6)) fail(`${geo.where}: longitude ${lng} is not near Gloria.`);

  // The hazard tab assessed one point; it should be the same point as Geography.
  const pointMatch = /^(-?[\d.]+),\s*(-?[\d.]+)$/.exec(haz.row.get("Point assessed (lat, long)") ?? "");
  if (!pointMatch) fail(`${haz.where}: cannot read the point assessed.`);
  else if (Math.abs(Number(pointMatch[1]) - lat) > 1e-4 || Math.abs(Number(pointMatch[2]) - lng) > 1e-4) {
    fail(`${haz.where}: the assessed point (${pointMatch[0]}) differs from the Geography coordinates (${lat}, ${lng}).`);
  }

  const inGlr = splitList(g("Bordered by, in Gloria (PhilAtlas)")).map((n) => slugOf(n, `${geo.where} (PhilAtlas)`));
  const fromBoundary = splitList(g("Bordered by, in Gloria (boundary file)")).map((n) => slugOf(n, `${geo.where} (boundary file)`));
  const otherTowns = splitList(g("Bordered by, other towns (PhilAtlas)")).map((n) => parseOtherTown(n, geo.where));
  const listsAgree = g("Lists agree?") === "Yes";
  if (inGlr.length === 0 && fromBoundary.length === 0) fail(`${geo.where}: no neighbors listed.`);
  // Cross-check the sheet's own "Lists agree?" flag.
  if (listsAgree !== (JSON.stringify([...inGlr].sort()) === JSON.stringify([...fromBoundary].sort()))) {
    fail(`${geo.where}: the "Lists agree?" column does not match the two lists.`);
  }

  const imagery = g("Historical imagery");
  const hazardItems = HAZARD_COLUMNS.map(([key, label]) => parseHazard(key, label, haz.row.get(label), haz.where));
  const philatlas = asUrl(ref.row.get("Profile and population history"), `${ref.where}, profile link`);
  const hazardReport = asUrl(ref.row.get("Hazard report"), `${ref.where}, hazard report link`);

  const officials = officialsByPsgc.get(psgc) ?? [];
  if (officials.filter((o) => o.position === "Punong barangay").length !== 1) {
    fail(`${b.name}: officials must include exactly one Punong barangay.`);
  }

  const sitios = sitiosByPsgc.get(psgc) ?? null; // null = nothing recorded yet, NOT "has none"
  // Barangay-run data: null or an empty list means nothing reported yet.
  const ownCounts = (countsByPsgc.get(psgc) ?? []).sort((x, y) => y.year - x.year);
  const team = teamByPsgc.get(psgc) ?? [];
  const clinic = clinicByPsgc.get(psgc) ?? null;
  const reportedServices = servicesByPsgc.get(psgc) ?? [];
  const reportedContacts = contactsByPsgc.get(psgc) ?? [];
  const z = zon.values;

  barangays.push({
    name: b.name,
    slug: b.slug,
    shortName: b.shortName,
    formerName: b.formerName,
    psgc,
    urbanRural: b.urbanRural,
    setting: null, // highway / coastal / interior: to be confirmed locally
    population: {
      year: 2024,
      count: b.population2024,
      shareOfTown: asNumber(g("Share of 2024 population"), `${geo.where}, population share`),
      yearlyGrowth2020to2024: hist.growth,
      history: hist.counts,
      source: SOURCE_NOTE.population,
    },
    location: {
      coordinates: { lat, lng },
      elevationM: asNumber(g("Elevation (m, est.)"), `${geo.where}, elevation`),
      areaKm2: asNumber(g("Area (km², boundary file)"), `${geo.where}, area`),
      // The pages list the neighbors from the boundary file (inGloria). The
      // PhilAtlas list is kept for comparison; its neighbors in other towns are
      // still the only source for those.
      borderedBy: {
        inGloria: fromBoundary,
        philatlas: { inGloria: inGlr, otherTowns },
        listsAgree,
      },
      note: geoNote?.text ?? null,
      source: SOURCE_NOTE.location,
    },
    hazards: {
      assessedPoint: pointMatch ? { lat: Number(pointMatch[1]), lng: Number(pointMatch[2]) } : null,
      items: hazardItems,
      nearestActiveFault: haz.row.get("Nearest active fault"),
      fullReport: hazardReport,
      // One point was assessed, not the whole barangay; "Not reported" is not "safe".
      note: hazNote?.text ?? null,
      source: SOURCE_NOTE.hazards,
    },
    nearby: {
      measuredFrom: "the barangay center point (PhilAtlas coordinates)",
      elementarySchool: parseFacility(haz.row.get("Nearest public elementary school"), `${haz.where}, elementary school`),
      highSchool: parseFacility(haz.row.get("Nearest public high school"), `${haz.where}, high school`),
      healthFacility: parseFacility(haz.row.get("Nearest government health facility"), `${haz.where}, health facility`),
      source: SOURCE_NOTE.hazards,
    },
    officials,
    sitios,
    // Counts the barangay made itself. Shown beside the PSA census, never in it.
    barangayCounts: ownCounts,
    health: { team, schedule: clinic },
    zonalValues: {
      matched: Boolean(z.residential || z.commercial || z.agricultural),
      residential: z.residential,
      commercial: z.commercial,
      agricultural: z.agricultural,
      note: z.note,
      source: SOURCE_NOTE.zonalValues,
    },
    referenceLinks: {
      philatlas,
      hazardReport,
      historicalImagery: imagery && typeof imagery === "object" ? withMapCenter(asUrl(imagery, `${geo.where}, historical imagery`), lat, lng) : null,
    },
    // Not in the workbook yet. These stay null until someone verifies them locally.
    hall: { directions: null, hours: null, contacts: null, facebookUrl: null },
    // Services and fees the barangay reported, and its official pages.
    services: reportedServices,
    contacts: reportedContacts,
    lastChecked: {
      profile: null, // PSGC code, urban/rural, 2024 count: the workbook gives no check date
      population: populationChecked,
      location: locationChecked,
      hazards: hazardsChecked,
      nearby: hazardsChecked,
      officials: officialsChecked,
      sitios: sitios ? sitiosAdded : null,
      zonalValues: zonalChecked,
    },
  });
}
// Keep a fixed order (by PSGC) so the output never reshuffles.
barangays.sort((a, b) => a.psgc.localeCompare(b.psgc));

const urbanCount = barangays.filter((b) => b.urbanRural === "urban").length;
const indexFile = {
  count: barangays.length,
  populationYear: 2024,
  totalPopulation: populationTotal,
  urbanCount,
  ruralCount: barangays.length - urbanCount,
  barangays: barangays
    .map((b) => ({
      name: b.name,
      slug: b.slug,
      psgc: b.psgc,
      population2024: b.population.count,
      formerName: b.formerName,
      urbanRural: b.urbanRural,
      // The center point, for distances (a barangay page's "km from the town center").
      coordinates: b.location.coordinates,
      // Names only, so the index page's search can match sitios too.
      sitios: b.sitios?.map(({ name, otherSpellings }) => ({ name, otherSpellings })) ?? null,
    }))
    .sort((a, b) => a.name.localeCompare(b.name)),
};

// Town-wide counts taken from the 27 barangay records, so a page that needs a
// sentence like "11 are highly susceptible to liquefaction" does not have to
// load every barangay file. Each hazard level is from ONE point per barangay
// (see the barangay hazards note), and "Not reported" is never counted as safe.
const hazardItem = (b, key) => b.hazards.items.find((i) => i.key === key);
const namesWhere = (key, level) => barangays.filter((b) => hazardItem(b, key)?.level === level).map((b) => b.name);
const townSummary = {
  barangaysBelow40m: barangays.filter((b) => b.location.elevationM < 40).length,
  hazards: {
    groundShakingProne: namesWhere("groundShaking", "Prone").length,
    groundShakingIntensity: hazardItem(barangays[0], "groundShaking")?.detail ?? null,
    ashfallProne: namesWhere("ashfall", "Prone").length,
    liquefactionHigh: namesWhere("liquefaction", "Highly Susceptible").length,
    landslideHigh: namesWhere("rainInducedLandslide", "High Susceptibility"),
    floodModerate: namesWhere("flood", "Moderate Susceptibility"),
    floodNotReported: namesWhere("flood", "Not reported").length,
    checked: barangays[0].lastChecked.hazards,
  },
};

const gloria = {
  town: {
    name: "Gloria",
    province: "Oriental Mindoro",
    psgc: TOWN_PSGC,
    barangayCount: barangays.length,
    population2024: populationTotal,
    coordinates: coordMatch ? { lat: Number(coordMatch[1]), lng: Number(coordMatch[2]) } : null,
    elevationM: elevationMatch ? Number(elevationMatch[1]) : null,
    landAreaKm2: areaMatch ? Number(areaMatch[1].replace(/,/g, "")) : null,
    landAreaYear: areaMatch ? Number(areaMatch[2]) : null,
    coast: coastText,
    formerNamesNote: popNote?.text ?? null,
  },
  census: {
    rows: census,
    censusDatesNote: histCensusDates?.text ?? null,
    earlierTotalsNote: histEarlier?.text ?? null,
    note: incomeNote?.text ?? null, // covers the household figures too
    source: histSource?.text ?? incomeSource?.text ?? null,
  },
  income: {
    currency: "PHP",
    description: "Annual regular income (BLGF)",
    rows: income,
    note: incomeNote?.text ?? null,
    source: incomeSource?.text ?? null,
    sourceUrl: incomeSource?.url ?? null,
  },
  poverty: {
    description: "Poverty incidence among the population (PSA small area estimates), with 90% confidence ranges",
    rows: poverty,
    note: povertyNote?.text ?? null,
    source: povertySource?.text ?? null,
    sourceUrl: povertySource?.url ?? null,
  },
  environment: {
    treeCover2000Ha: keyValue(wsEnv, "Tree cover in 2000"),
    treeCover2010Ha: keyValue(wsEnv, "Tree cover in 2010"),
    treeCoverLostHa2001to2025: lostTotal,
    shareOf2000TreeCoverLost: keyValue(wsEnv, "Share of 2000 tree cover lost"),
    treeCoverLossByYear: treeCoverLoss,
    carbon: {
      summary: carbonText,
      period: "2001 to 2025, yearly average",
      isNetSink: true,
      removedTCo2ePerYear: carbonMatch ? toInt(carbonMatch[1]) : null,
      emittedTCo2ePerYear: carbonMatch ? toInt(carbonMatch[2]) : null,
      netApproxTCo2ePerYear: approxNet ? toInt(approxNet[1]) : null,
    },
    nightSky: {
      summary: skyText,
      bortle: skyMatch ? Number(skyMatch[1]) : null,
      bortleLabel: skyMatch ? skyMatch[2] : null,
      sqmMagPerArcsec2: skyMatch ? Number(skyMatch[3]) : null,
      milkyWay: skyMatch ? skyMatch[4] : null,
      estimated: skyMatch ? skyMatch[5] : null,
    },
    areaCountedByGnw: keyValue(wsEnv, "Area GNW counts as Gloria"),
    note: envNote?.text ?? null,
    source: envSource?.text ?? null,
  },
  zonalValues: {
    description: "BIR zonal values per square meter (summary of the RDO 63 schedule). Tax values, not market prices.",
    unit: "PHP per square meter",
    ...townZonal,
    source: zonSource?.text ?? null,
    sourceUrl: zonSource?.url ?? null,
  },
  officials: {
    municipal: municipalOfficials,
    note: offNote?.text ?? null,
    source: offSource?.text ?? null,
    sourceUrl: offSource?.url ?? null,
  },
  summary: townSummary,
  sources: townSources,
  lastChecked: {
    town: locationChecked, // coordinates, elevation, land area: the Geography tab's fetch date
    census: null, // the workbook gives no check date for these four
    income: null,
    poverty: null,
    environment: null,
    zonalValues: zonalChecked,
    officials: officialsChecked,
  },
};

// ---------------------------------------------------------------------------
// 5. Final checks on the output, then write (or stop)
// ---------------------------------------------------------------------------

// Required fields on every barangay must be filled. Optional ones are allowed to be null.
const REQUIRED_PATHS = [
  "name",
  "slug",
  "psgc",
  "urbanRural",
  "population.count",
  "population.shareOfTown",
  "location.coordinates.lat",
  "location.coordinates.lng",
  "location.elevationM",
  "location.areaKm2",
  "hazards.assessedPoint",
  "hazards.nearestActiveFault",
  "hazards.fullReport",
  "nearby.elementarySchool",
  "nearby.highSchool",
  "nearby.healthFacility",
  "referenceLinks.philatlas",
  "referenceLinks.hazardReport",
  "lastChecked.population",
  "lastChecked.location",
  "lastChecked.hazards",
  "lastChecked.officials",
];
const getPath = (obj, p) => p.split(".").reduce((o, k) => (o === null || o === undefined ? o : o[k]), obj);
for (const b of barangays) {
  for (const p of REQUIRED_PATHS) {
    if (getPath(b, p) === null || getPath(b, p) === undefined) fail(`${b.name}: required field "${p}" is empty.`);
  }
  if (b.population.history.length !== CENSUS_YEARS.length) fail(`${b.name}: population history is incomplete.`);
  if (b.hazards.items.length !== HAZARD_COLUMNS.length || b.hazards.items.some((i) => !i?.level)) fail(`${b.name}: a hazard level is empty.`);
  if (b.officials.length === 0) fail(`${b.name}: no officials.`);
}

// No empty strings anywhere: an empty optional value must be null.
function findEmptyStrings(value, where, found = []) {
  if (value === "") found.push(where);
  else if (Array.isArray(value)) value.forEach((v, i) => findEmptyStrings(v, `${where}[${i}]`, found));
  else if (value && typeof value === "object") for (const [k, v] of Object.entries(value)) findEmptyStrings(v, `${where}.${k}`, found);
  return found;
}
for (const [label, obj] of [["gloria.json", gloria], ["index.json", indexFile], ...barangays.map((b) => [`${b.slug}.json`, b])]) {
  for (const where of findEmptyStrings(obj, label)) fail(`${where} is an empty string; use null for an empty optional value.`);
}

// If the boundary map has been built, it must cover the same 27 barangays.
if (fs.existsSync(GEO_PATH)) {
  const geoCodes = Object.keys(JSON.parse(fs.readFileSync(GEO_PATH, "utf8")).paths ?? {}).sort().join();
  if (geoCodes !== [...master.keys()].sort().join()) fail(`src/data/geo/gloria-barangays.json does not cover the same PSGC codes as the workbook. Run npm run geo:build.`);
} else {
  warn("src/data/geo/gloria-barangays.json not found yet (run npm run geo:build).");
}

// Things that are fine to ship but that a person should know about.
const missingZonal = barangays.filter((b) => !b.zonalValues.matched).map((b) => b.name);
if (missingZonal.length) warn(`${missingZonal.length} barangays have no zonal values: ${missingZonal.join(", ")}.`);
const unconfirmedSitios = barangays.filter((b) => b.sitios?.some((s) => !s.confirmed)).map((b) => b.name);
if (unconfirmedSitios.length) warn(`Sitios are recorded for ${unconfirmedSitios.length} of ${barangays.length} barangays (${unconfirmedSitios.join(", ")}), still unconfirmed.`);
if (futureSitioDates.size) warn(`Sitios: "Added" has dates after today (${[...futureSitioDates].sort().join(", ")}); they were ignored for the last-checked date. Check the Sitios tab for a fill-down mistake.`);
if (skippedContacts.length) warn(`Barangay services (contacts): only web addresses are published, so these were left out: ${skippedContacts.join("; ")}.`);
{
  // The Officials tab may carry a second block of officials the barangays
  // reported (with Source, Collected and Status). It is not merged yet.
  const hasReportedBlock = (() => {
    for (let r = offRows.endRow + 1; r <= wsOff.rowCount; r++) {
      const names = [];
      wsOff.getRow(r).eachCell((cell) => names.push(textOf(cellValue(cell))));
      if (names.includes("Position") && names.includes("Source")) return true;
    }
    return false;
  })();
  warn(hasReportedBlock
    ? "Officials: a block of barangay-reported officials was found, but the build does not merge it yet."
    : "Officials: no block of barangay-reported officials found below the DILG list, so officials are DILG only.");
}
const withOwnCount = barangays.filter((b) => b.barangayCounts.length).map((b) => b.name);
if (withOwnCount.length) warn(`Barangay-run counts exist for ${withOwnCount.join(", ")} only; every other barangay shows PSA figures alone.`);
const noDate = Object.entries(gloria.lastChecked).filter(([, d]) => d === null).map(([k]) => k);
if (noDate.length) warn(`No check date in the workbook for these town sections: ${noDate.join(", ")}. Their lastChecked is null.`);
warn(`Barangay "profile" (PSGC code, urban or rural, 2024 count) has no check date in the workbook, so lastChecked.profile is null.`);
const disagree = barangays.filter((b) => !b.location.borderedBy.listsAgree).length;
if (disagree) warn(`"Bordered by": the pages use the boundary-file list; the PhilAtlas list differs for ${disagree} of ${barangays.length} barangays and is kept only for comparison.`);
warn(`Hall address, hours, phone and setting are not in the workbook, so they are null for all ${barangays.length} barangays.`);

if (errors.length) {
  console.error(`\nDATA BUILD FAILED: ${errors.length} problem${errors.length === 1 ? "" : "s"} found. Nothing was written.\n`);
  errors.forEach((e, i) => console.error(`  ${i + 1}. ${e}`));
  console.error("\nFix the workbook (data/source/bettergloria-data.xlsx) and run npm run data:build again.\n");
  process.exit(1);
}

const write = (file, data) => {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(data, null, 2) + "\n");
  return fs.statSync(file).size;
};

// Remove barangay files from an earlier build first, so a renamed barangay
// cannot leave a stale file behind. Only .json files in this one folder.
if (fs.existsSync(BARANGAY_DIR)) {
  for (const f of fs.readdirSync(BARANGAY_DIR)) if (f.endsWith(".json")) fs.unlinkSync(path.join(BARANGAY_DIR, f));
}
const sizes = { "gloria.json": write(path.join(OUT_DIR, "gloria.json"), gloria), "barangays/index.json": write(path.join(BARANGAY_DIR, "index.json"), indexFile) };
for (const b of barangays) sizes[`barangays/${b.slug}.json`] = write(path.join(BARANGAY_DIR, `${b.slug}.json`), b);

// ---------------------------------------------------------------------------
// 6. Summary
// ---------------------------------------------------------------------------

const kb = (n) => `${(n / 1024).toFixed(1)} KB`;
const bTotal = Object.entries(sizes).filter(([f]) => f.startsWith("barangays/") && f !== "barangays/index.json").reduce((s, [, n]) => s + n, 0);
console.log("\nData build complete.\n");
console.log("Checks passed");
console.log(`  ${barangays.length} barangays, ${new Set(barangays.map((b) => b.psgc)).size} unique PSGC codes, ${new Set(barangays.map((b) => b.slug)).size} unique slugs`);
console.log(`  2024 population adds up to ${populationTotal.toLocaleString("en-US")} (matches PSA OpenStat total)`);
console.log(`  Population history: all ${CENSUS_YEARS.length} censuses (${CENSUS_YEARS[0]} to ${CENSUS_YEARS.at(-1)}) add up to the published town totals`);
console.log(`  All ${barangays.length} barangays found, with the same name and PSGC, in: Population history, Geography, Hazards, Reference links, Zonal values, Officials`);
console.log(`  Every "Bordered by" name resolves to a barangay; hazard points match the Geography coordinates`);
console.log(`  BLGF income ${income[0].year} to ${income.at(-1).year} (${income.length} years, each row adds up); poverty ${poverty.map((p) => p.year).join(", ")}; tree cover loss ${treeCoverLoss[0].year} to ${treeCoverLoss.at(-1).year}`);
console.log(`  No empty strings; every required field filled`);
console.log("\nWhat was written");
console.log(`  src/data/gloria.json  ${kb(sizes["gloria.json"])}`);
console.log(`  src/data/barangays/index.json  ${kb(sizes["barangays/index.json"])}  (${indexFile.urbanCount} urban, ${indexFile.ruralCount} rural)`);
console.log(`  src/data/barangays/<slug>.json  ${barangays.length} files, ${kb(bTotal)} in total (${kb(bTotal / barangays.length)} each)`);
console.log("\nLast-checked dates read from the workbook's notes");
const dates = Object.entries(barangays[0].lastChecked).map(([k, v]) => `${k} ${v ?? "none"}`);
console.log(`  ${dates.join(" · ")}`);
console.log(`\nWarnings (${warnings.length}): not failures, but worth knowing`);
warnings.forEach((w) => console.log(`  - ${w}`));
console.log("");
