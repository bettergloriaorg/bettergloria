// Builds the boundary files for Gloria's barangays from the OCHA/NAMRIA data.
//
//   npm run geo:build
//
// It writes two files:
//   src/data/geo/gloria-barangays.json    one SVG path per barangay (and one for
//                                         the forest land), for the flat maps in
//                                         the pages
//   public/maps/gloria-boundaries.geojson the same shapes as GeoJSON, for the
//                                         interactive hazard map, which loads it
//                                         only when someone opens that map
//
// This is separate from `npm run data:build` on purpose, and it never uses the
// network: the source files are saved in the repo (data/source/geo/), so
// `npm run build` works offline. Run `npm run data:build` first, because this
// script checks the boundary file against the barangay list that script writes
// (src/data/barangays/index.json).
//
// Source: the official NAMRIA / PSA administrative boundaries (2023), as
// published by OCHA Philippines on the Humanitarian Data Exchange. They are the
// original, unsimplified shapes (CC BY-IGO). Two small extracts for Gloria are
// saved in data/source/geo/:
//   ocha-namria-gloria-adm4.geojson   the 27 barangays, plus one more feature
//   ocha-namria-gloria-adm3.geojson   the whole-town outline
//
// That one more feature (code 1705206901) is "Forest Land under Jurisdiction of
// Gloria". It is not a barangay: it is the upland area the government keeps
// under forest administration, about 90 km². The 27 barangays add up to about
// 166 km², and with the forest land they match the whole town. So this script
// treats it as its own thing ("forest land"), never as a barangay.
//
// Steps:
//   1. Read the two saved files.
//   2. Check them: 27 barangays whose codes match the workbook, exactly one
//      forest-land feature, and areas that add up to the town's area.
//   3. Round every coordinate to 5 decimals (about 1 meter), so neighbors that
//      share an edge keep identical points.
//   4. Project onto a flat 480 x 300 drawing, fitted to the whole town.
//   5. Write the paths and the GeoJSON.

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const RAW_DIR = path.join(ROOT, "data/source/geo");
const ADM4_PATH = path.join(RAW_DIR, "ocha-namria-gloria-adm4.geojson");
const ADM3_PATH = path.join(RAW_DIR, "ocha-namria-gloria-adm3.geojson");
const OUT_PATH = path.join(ROOT, "src/data/geo/gloria-barangays.json");
const OUT_GEOJSON = path.join(ROOT, "public/maps/gloria-boundaries.geojson");
const INDEX_PATH = path.join(ROOT, "src/data/barangays/index.json");

const TOWN_PSGC = "1705206000";
const TOWN_SRCID = "PH1705206";
const FOREST_LAND_PSGC = "1705206901"; // not a barangay; see the note above
const EXPECTED_BARANGAYS = 27;
const AREA_TOLERANCE = 0.01; // the parts may differ from the whole by 1%
const WIDTH = 480;
const HEIGHT = 300;
const PADDING = 8; // blank border inside the drawing, in drawing units

const errors = [];
const fail = (m) => errors.push(m);

for (const file of [ADM4_PATH, ADM3_PATH]) {
  if (!fs.existsSync(file)) {
    console.error(`Missing ${path.relative(ROOT, file)}. It is a saved source file; restore it from git.`);
    process.exit(1);
  }
}

// Treat the files as data only: they are parsed, never run.
const adm4 = JSON.parse(fs.readFileSync(ADM4_PATH, "utf8"));
const adm3 = JSON.parse(fs.readFileSync(ADM3_PATH, "utf8"));

// "PH1705206001" -> "1705206001": the source prefixes the code with "PH".
const psgcOf = (props) => String(props?.adm4_srcid ?? "").replace(/^PH/, "");
const nameOf = (f) => f.properties?.adm4_name ?? "(no name)";
// 5 decimals of a degree is about 1 meter, far finer than these shapes need.
const round5 = (n) => Math.round(n * 1e5) / 1e5;
const polygonsOf = (f) => (f.geometry.type === "Polygon" ? [f.geometry.coordinates] : f.geometry.coordinates);

// --- Check the files ----------------------------------------------------------
for (const [label, fc] of [["adm4", adm4], ["adm3", adm3]]) {
  if (fc.type !== "FeatureCollection" || !Array.isArray(fc.features)) fail(`The ${label} file is not a GeoJSON FeatureCollection.`);
}
if (adm3.features?.length !== 1) fail(`The town outline file should have 1 feature, it has ${adm3.features?.length}.`);
const town = adm3.features?.[0];
if (town && town.properties?.adm3_srcid !== TOWN_SRCID) fail(`The town outline is ${town.properties?.adm3_srcid}, expected ${TOWN_SRCID} (Gloria).`);

const byPsgc = new Map(); // the 27 barangays
let forest = null; // the forest land
for (const f of adm4.features ?? []) {
  const code = psgcOf(f.properties);
  if (f.properties?.adm3_srcid !== TOWN_SRCID) fail(`${nameOf(f)}: belongs to ${f.properties?.adm3_srcid}, expected ${TOWN_SRCID} (Gloria).`);
  if (!["Polygon", "MultiPolygon"].includes(f.geometry?.type)) fail(`${nameOf(f)}: geometry is ${f.geometry?.type}, expected Polygon or MultiPolygon.`);
  if (code === FOREST_LAND_PSGC) {
    if (forest) fail("The forest land appears twice in the boundary file.");
    forest = f;
    continue;
  }
  if (!/^\d{10}$/.test(code)) fail(`${nameOf(f)}: no valid code (${JSON.stringify(f.properties?.adm4_srcid)}).`);
  if (byPsgc.has(code)) fail(`PSGC ${code} appears twice in the boundary file.`);
  byPsgc.set(code, f);
}
if (!forest) fail(`The forest land (${FOREST_LAND_PSGC}) is missing from the boundary file.`);
if (byPsgc.size !== EXPECTED_BARANGAYS) fail(`Expected ${EXPECTED_BARANGAYS} barangays in the boundary file, found ${byPsgc.size}.`);

let index = null;
if (!fs.existsSync(INDEX_PATH)) {
  fail("src/data/barangays/index.json is missing. Run npm run data:build first.");
} else {
  index = JSON.parse(fs.readFileSync(INDEX_PATH, "utf8"));
  const expected = new Set(index.barangays.map((b) => b.psgc));
  for (const code of expected) if (!byPsgc.has(code)) fail(`No boundary for ${index.barangays.find((b) => b.psgc === code).name} (${code}).`);
  for (const code of byPsgc.keys()) if (!expected.has(code)) fail(`The boundary file has ${code}, which is not in the barangay list.`);
}

// The areas in the file are the government's own. The barangays plus the forest
// land should add up to the town, which proves nothing is missing.
const areaOf = (f) => Number(f.properties?.area_sqkm);
const barangayArea = [...byPsgc.values()].reduce((sum, f) => sum + areaOf(f), 0);
const forestArea = forest ? areaOf(forest) : 0;
const townArea = town ? areaOf(town) : 0;
if (!(townArea > 0)) fail("The town outline has no area.");
else if (Math.abs(barangayArea + forestArea - townArea) / townArea > AREA_TOLERANCE) {
  fail(`The barangays (${barangayArea.toFixed(1)} km²) plus forest land (${forestArea.toFixed(1)} km²) do not match the town (${townArea.toFixed(1)} km²).`);
}

if (errors.length) {
  console.error(`\nGEO BUILD FAILED: ${errors.length} problem${errors.length === 1 ? "" : "s"}. Nothing was written.\n`);
  errors.forEach((e, i) => console.error(`  ${i + 1}. ${e}`));
  process.exit(1);
}

// Round once, up front, so the paths and the GeoJSON share exactly the same points.
const rounded = (f) => ({
  type: f.geometry.type,
  coordinates: polygonsOf(f).map((polygon) => polygon.map((ring) => ring.map(([lng, lat]) => [round5(lng), round5(lat)]))),
});
const shapeOf = new Map();
for (const [code, f] of byPsgc) shapeOf.set(code, rounded(f));
const forestShape = rounded(forest);
const polygonsOfShape = (shape) => shape.coordinates;

// --- Project to a flat drawing ----------------------------------------------
// Longitude/latitude are angles, not flat distances: a degree of longitude is
// shorter than a degree of latitude by cos(latitude). Scaling x by that factor
// keeps shapes from looking stretched. Then one scale factor fits the whole
// town (barangays and forest land) inside 480 x 300 with a small margin, centered.
const allShapes = [...shapeOf.values(), forestShape];
let minLng = Infinity, maxLng = -Infinity, minLat = Infinity, maxLat = -Infinity;
for (const shape of allShapes) {
  for (const polygon of polygonsOfShape(shape)) {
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

// Neighboring areas share edges. Every shared corner is projected from the
// same numbers, so rounding gives both sides the identical point and no gap opens.
function pathFor(shape) {
  const parts = [];
  for (const polygon of polygonsOfShape(shape)) {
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
for (const psgc of [...shapeOf.keys()].sort()) {
  const d = pathFor(shapeOf.get(psgc));
  if (!d) fail(`${nameOf(byPsgc.get(psgc))}: the shape collapsed to nothing.`);
  paths[psgc] = d;
}
const forestPath = pathFor(forestShape);
if (!forestPath) fail("The forest land collapsed to nothing.");
if (errors.length) {
  errors.forEach((e) => console.error(`  ${e}`));
  process.exit(1);
}

const output = {
  meta: {
    description: "Boundaries for Gloria, Oriental Mindoro, as one SVG path per barangay keyed by 10-digit PSGC code, plus the forest land (not a barangay) under its own key.",
    source: "NAMRIA and PSA administrative boundaries (2023), published by OCHA Philippines on the Humanitarian Data Exchange",
    sourceUrl: "https://data.humdata.org/dataset/cod-ab-phl",
    sourceFiles: ["data/source/geo/ocha-namria-gloria-adm4.geojson", "data/source/geo/ocha-namria-gloria-adm3.geojson"],
    ownProcessing: "Coordinates rounded to 5 decimals (about 1 m), projected to a flat drawing and rounded to 0.1 units. No vertices were removed.",
    license: "CC BY-IGO",
    licenseUrl: "https://creativecommons.org/licenses/by/3.0/igo/",
    credit: "NAMRIA and PSA, published by OCHA Philippines on HDX (CC BY-IGO)",
    areasSqKm: {
      town: Number(townArea.toFixed(1)),
      barangays: Number(barangayArea.toFixed(1)),
      forestLand: Number(forestArea.toFixed(1)),
    },
    caution: "Approximate, not for legal or survey use. Some upland barangay outlines (such as Manguyang, Buong Lupa and Mirayan) have only 12 to 25 points in the source itself, so they are rough.",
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
  forest: {
    psgc: FOREST_LAND_PSGC,
    name: "Forest land under the jurisdiction of Gloria",
    areaSqKm: Number(forestArea.toFixed(1)),
    path: forestPath,
  },
};

// The same shapes for the interactive map. "kind" tells a barangay from the
// forest land, so the map can style them differently.
const slugByPsgc = new Map(index.barangays.map((b) => [b.psgc, b]));
const geojson = {
  type: "FeatureCollection",
  features: [
    ...[...shapeOf.keys()].sort().map((psgc) => ({
      type: "Feature",
      properties: { kind: "barangay", psgc, slug: slugByPsgc.get(psgc).slug, name: slugByPsgc.get(psgc).name },
      geometry: shapeOf.get(psgc),
    })),
    {
      type: "Feature",
      properties: { kind: "forest", psgc: FOREST_LAND_PSGC, slug: null, name: output.forest.name },
      geometry: forestShape,
    },
  ],
};

fs.mkdirSync(path.dirname(OUT_PATH), { recursive: true });
fs.mkdirSync(path.dirname(OUT_GEOJSON), { recursive: true });
fs.writeFileSync(OUT_PATH, JSON.stringify(output, null, 2) + "\n");
fs.writeFileSync(OUT_GEOJSON, JSON.stringify(geojson));
const bytes = Object.values(paths).reduce((s, d) => s + d.length, 0) + forestPath.length;
console.log(`\nGeo build complete.\n  ${Object.keys(paths).length} barangay paths and the forest land (${(bytes / 1024).toFixed(1)} KB of path data)`);
console.log(`  areas: barangays ${barangayArea.toFixed(1)} km² + forest land ${forestArea.toFixed(1)} km² = town ${townArea.toFixed(1)} km²`);
console.log(`  wrote ${path.relative(ROOT, OUT_PATH)} (${(fs.statSync(OUT_PATH).size / 1024).toFixed(1)} KB)`);
console.log(`  wrote ${path.relative(ROOT, OUT_GEOJSON)} (${(fs.statSync(OUT_GEOJSON).size / 1024).toFixed(1)} KB)\n`);
