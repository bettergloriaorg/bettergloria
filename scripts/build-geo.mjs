// Builds src/data/geo/gloria-barangays.json: one SVG path per barangay, ready
// to draw as an inline map.
//
//   npm run geo:build
//
// This is separate from `npm run data:build` on purpose. The boundary file
// almost never changes, so it is downloaded once, saved in data/source/geo/,
// and every later run reads that saved copy. `npm run build` therefore never
// needs the network. To fetch it again, delete the saved copy and re-run.
//
// Run `npm run data:build` first: this script checks the boundary file against
// the barangay list that script writes (src/data/barangays/index.json).
//
// Steps:
//   1. Get the GeoJSON boundary file (download, or the saved copy).
//   2. Check it: 27 barangays, Gloria's code, the same PSGC codes as the workbook.
//   3. Project longitude/latitude onto a flat 480 x 300 drawing.
//   4. Write one path per barangay, keyed by PSGC code.

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const RAW_DIR = path.join(ROOT, "data/source/geo");
const OUT_PATH = path.join(ROOT, "src/data/geo/gloria-barangays.json");
const INDEX_PATH = path.join(ROOT, "src/data/barangays/index.json");

// Pinned to one exact commit (the repo's "2023-4q" release), so the file can
// never change underneath us. The shapes for Gloria are byte-identical in the
// repo's newer "latest" folder (PSGC 3Q 2026).
const REPO = "faeldon/philippines-json-maps";
const COMMIT = "209763ab80e8a3def8446fad878a726749128942";
const FILE_PATH = "2023/geojson/municities/medres/bgysubmuns-municity-1705206000.0.01.json";
const GEO_URL = `https://raw.githubusercontent.com/${REPO}/${COMMIT}/${FILE_PATH}`;
const LICENSE_URL = `https://raw.githubusercontent.com/${REPO}/${COMMIT}/LICENSE`;
const RAW_GEO = path.join(RAW_DIR, path.basename(FILE_PATH));
const RAW_LICENSE = path.join(RAW_DIR, "LICENSE-philippines-json-maps.txt");

const TOWN_PSGC = 1705206000;
const EXPECTED_BARANGAYS = 27;
const WIDTH = 480;
const HEIGHT = 300;
const PADDING = 8; // blank border inside the drawing, in drawing units
const MAX_DOWNLOAD_BYTES = 2 * 1024 * 1024; // the real file is about 16 KB

const errors = [];
const fail = (m) => errors.push(m);

// Downloads a text file from the one host we trust, with a size and time limit.
async function download(url, destination) {
  const response = await fetch(url, { signal: AbortSignal.timeout(30_000) });
  if (!response.ok) throw new Error(`Download failed (${response.status}) for ${url}`);
  const text = await response.text();
  if (text.length > MAX_DOWNLOAD_BYTES) throw new Error(`Download is larger than expected (${text.length} bytes): ${url}`);
  fs.mkdirSync(path.dirname(destination), { recursive: true });
  fs.writeFileSync(destination, text);
}

if (!fs.existsSync(RAW_GEO)) {
  console.log(`Downloading ${FILE_PATH} from ${REPO} (commit ${COMMIT.slice(0, 7)})…`);
  await download(GEO_URL, RAW_GEO);
}
if (!fs.existsSync(RAW_LICENSE)) await download(LICENSE_URL, RAW_LICENSE);

// Treat the downloaded file as data only: it is parsed, never run.
const geo = JSON.parse(fs.readFileSync(RAW_GEO, "utf8"));

// --- Check the file ---------------------------------------------------------
if (geo.type !== "FeatureCollection" || !Array.isArray(geo.features)) {
  fail("The boundary file is not a GeoJSON FeatureCollection.");
}
const features = geo.features ?? [];
if (features.length !== EXPECTED_BARANGAYS) fail(`Expected ${EXPECTED_BARANGAYS} barangays in the boundary file, found ${features.length}.`);

const byPsgc = new Map();
for (const f of features) {
  const psgc = String(f.properties?.adm4_psgc ?? "");
  if (!/^\d{10}$/.test(psgc)) fail(`A boundary feature has no valid adm4_psgc (${JSON.stringify(f.properties?.adm4_psgc)}).`);
  if (f.properties?.adm3_psgc !== TOWN_PSGC) fail(`${f.properties?.adm4_en}: adm3_psgc is ${f.properties?.adm3_psgc}, expected ${TOWN_PSGC} (Gloria).`);
  if (!["Polygon", "MultiPolygon"].includes(f.geometry?.type)) fail(`${f.properties?.adm4_en}: geometry is ${f.geometry?.type}, expected Polygon or MultiPolygon.`);
  if (byPsgc.has(psgc)) fail(`PSGC ${psgc} appears twice in the boundary file.`);
  byPsgc.set(psgc, f);
}

if (!fs.existsSync(INDEX_PATH)) {
  fail("src/data/barangays/index.json is missing. Run npm run data:build first.");
} else {
  const index = JSON.parse(fs.readFileSync(INDEX_PATH, "utf8"));
  const expected = new Set(index.barangays.map((b) => b.psgc));
  for (const code of expected) if (!byPsgc.has(code)) fail(`No boundary for ${index.barangays.find((b) => b.psgc === code).name} (${code}).`);
  for (const code of byPsgc.keys()) if (!expected.has(code)) fail(`The boundary file has PSGC ${code}, which is not in the barangay list.`);
}

if (errors.length) {
  console.error(`\nGEO BUILD FAILED: ${errors.length} problem${errors.length === 1 ? "" : "s"}. Nothing was written.\n`);
  errors.forEach((e, i) => console.error(`  ${i + 1}. ${e}`));
  process.exit(1);
}

// --- Project to a flat drawing ----------------------------------------------
// Longitude/latitude are angles, not flat distances: a degree of longitude is
// shorter than a degree of latitude by cos(latitude). Scaling x by that factor
// keeps shapes from looking stretched. Then one scale factor fits the whole
// town inside 480 x 300 with a small margin, centered.
const polygonsOf = (f) => (f.geometry.type === "Polygon" ? [f.geometry.coordinates] : f.geometry.coordinates);

let minLng = Infinity, maxLng = -Infinity, minLat = Infinity, maxLat = -Infinity;
for (const f of features) {
  for (const polygon of polygonsOf(f)) {
    for (const ring of polygon) {
      for (const [lng, lat] of ring) {
        minLng = Math.min(minLng, lng); maxLng = Math.max(maxLng, lng);
        minLat = Math.min(minLat, lat); maxLat = Math.max(maxLat, lat);
      }
    }
  }
}
const cosLat = Math.cos((((minLat + maxLat) / 2) * Math.PI) / 180);
const spanX = (maxLng - minLng) * cosLat;
const spanY = maxLat - minLat;
const scale = Math.min((WIDTH - 2 * PADDING) / spanX, (HEIGHT - 2 * PADDING) / spanY);
const offsetX = (WIDTH - spanX * scale) / 2;
const offsetY = (HEIGHT - spanY * scale) / 2;

const round1 = (n) => Math.round(n * 10) / 10;
// The same math is stored in the output so a page can drop a dot at any lat/lng.
const project = (lng, lat) => [round1(offsetX + (lng - minLng) * cosLat * scale), round1(offsetY + (maxLat - lat) * scale)];

// Neighboring barangays share edges. Every shared corner is projected from the
// same numbers, so rounding gives both sides the identical point and no gap opens.
function pathFor(feature) {
  const parts = [];
  for (const polygon of polygonsOf(feature)) {
    for (const ring of polygon) {
      const points = [];
      for (const [lng, lat] of ring.slice(0, -1)) { // GeoJSON repeats the first point at the end
        const p = project(lng, lat);
        const last = points.at(-1);
        if (!last || last[0] !== p[0] || last[1] !== p[1]) points.push(p); // drop points that rounded onto each other
      }
      if (points.length < 3) continue;
      parts.push(`M${points[0].join(" ")}L${points.slice(1).map((p) => p.join(" ")).join(" ")}Z`);
    }
  }
  return parts.join("");
}

const paths = {};
for (const psgc of [...byPsgc.keys()].sort()) {
  const d = pathFor(byPsgc.get(psgc));
  if (!d) fail(`${byPsgc.get(psgc).properties.adm4_en}: the shape collapsed to nothing.`);
  paths[psgc] = d;
}
if (errors.length) {
  errors.forEach((e) => console.error(`  ${e}`));
  process.exit(1);
}

const output = {
  meta: {
    description: "Simplified barangay boundaries for Gloria, Oriental Mindoro, as one SVG path per barangay, keyed by 10-digit PSGC code.",
    source: `https://github.com/${REPO}`,
    sourceFile: FILE_PATH,
    sourceCommit: COMMIT,
    psgcRelease: "2023-4q (PSGC 2023 fourth quarter). The file for Gloria is identical in the repo's PSGC 3Q 2026 folder.",
    resolution: "medres (the repo already reduced it to about 1% of the original vertices)",
    ownSimplification: "Longitude/latitude projected to a flat drawing and rounded to 0.1 units. No further vertices were removed.",
    license: "MIT",
    copyright: "Copyright (c) James Faeldon",
    licenseText: "data/source/geo/LICENSE-philippines-json-maps.txt",
    caution: "Approximate, not for legal or survey use. The shapes add up to about 166 km², against the town's official 245.52 km².",
  },
  viewBox: `0 0 ${WIDTH} ${HEIGHT}`,
  width: WIDTH,
  height: HEIGHT,
  // To place a point: x = offsetX + (lng - minLng) * cosLat * scale
  //                   y = offsetY + (maxLat - lat) * scale
  projection: {
    type: "equirectangular, x scaled by cos(latitude)",
    minLng,
    maxLat,
    cosLat: Number(cosLat.toFixed(8)),
    scale: Number(scale.toFixed(4)),
    offsetX: Number(offsetX.toFixed(4)),
    offsetY: Number(offsetY.toFixed(4)),
  },
  fillRule: "evenodd",
  paths,
};

fs.mkdirSync(path.dirname(OUT_PATH), { recursive: true });
fs.writeFileSync(OUT_PATH, JSON.stringify(output, null, 2) + "\n");
const bytes = Object.values(paths).reduce((s, d) => s + d.length, 0);
console.log(`\nGeo build complete.\n  ${Object.keys(paths).length} barangay paths (${(bytes / 1024).toFixed(1)} KB of path data, target under 30 KB)`);
console.log(`  viewBox ${output.viewBox}; license MIT, ${output.meta.copyright}`);
console.log(`  wrote ${path.relative(ROOT, OUT_PATH)} (${(fs.statSync(OUT_PATH).size / 1024).toFixed(1)} KB)\n`);
