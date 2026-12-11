// Downloads one flood map and one rain-induced landslide map per barangay, and
// writes src/data/hazard-maps.json, which tells the page where each image sits.
//
//   npm run hazard-maps:build           fetch only the images that are missing
//   npm run hazard-maps:build -- --force   fetch every image again
//
// Like geo:build, this is separate from `npm run build` on purpose: the maps are
// pictures of a government data set that rarely changes, so they are saved in
// public/maps/hazards/ and committed. Ordinary builds never need the network.
//
// Source: the MGB (Mines and Geosciences Bureau) 1:10,000 flood and
// rain-induced landslide susceptibility layers, published by GeoRiskPH (DOST-PHIVOLCS)
// at ulap-hazards.georisk.gov.ph. We ask the ArcGIS "export" operation for a
// transparent PNG of just the hazard colors, for a box around each barangay.
//
// How the picture lines up with the page's boundary drawing: both use plain
// longitude/latitude (EPSG:4326), with x stretched by cos(latitude), the same
// projection as scripts/build-geo.mjs. The page draws the boundaries over the
// image using the numbers in hazard-maps.json, so nothing is re-projected.
//
// Safety: the only host contacted is the one named below, every response is
// checked to be a PNG under a size limit, and file names come from the slugs
// in our own data, never from the response.

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const GEO_PATH = path.join(ROOT, "src/data/geo/gloria-barangays.json");
const RAW_GEO = path.join(ROOT, "data/source/geo/ocha-namria-gloria-adm4.geojson");
const INDEX_PATH = path.join(ROOT, "src/data/barangays/index.json");
const OUT_DIR = path.join(ROOT, "public/maps/hazards");
const OUT_JSON = path.join(ROOT, "src/data/hazard-maps.json");

const HOST = "https://ulap-hazards.georisk.gov.ph/arcgis/rest/services/MGBPublic";
const LAYERS = {
  flood: { service: "Flood", file: "flood" },
  landslide: { service: "RainInducedLandslide", file: "landslide" },
};
const WIDTH = 640;
const HEIGHT = 400; // every map has the same 8:5 shape, so the layout never jumps
const PAD = 1.5; // the box is 1.5 times the barangay's size, so neighbors show
const MIN_SPAN_KM = 4; // very small barangays still get a readable surrounding area
const MAX_BYTES = 2 * 1024 * 1024;
const PNG_MAGIC = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const force = process.argv.includes("--force");

for (const p of [GEO_PATH, RAW_GEO, INDEX_PATH]) {
  if (!fs.existsSync(p)) {
    console.error(`Missing ${path.relative(ROOT, p)}. Run npm run data:build and npm run geo:build first.`);
    process.exit(1);
  }
}

const proj = JSON.parse(fs.readFileSync(GEO_PATH, "utf8")).projection;
const raw = JSON.parse(fs.readFileSync(RAW_GEO, "utf8"));
const index = JSON.parse(fs.readFileSync(INDEX_PATH, "utf8"));
const slugByPsgc = new Map(index.barangays.map((b) => [b.psgc, b.slug]));
const { cosLat } = proj;
const KM_PER_DEG = 111.32;

const coordsOf = (f) =>
  (f.geometry.type === "Polygon" ? [f.geometry.coordinates] : f.geometry.coordinates).flat(2);

async function fetchPng(url) {
  const response = await fetch(url, { signal: AbortSignal.timeout(45_000) });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const bytes = Buffer.from(await response.arrayBuffer());
  if (bytes.length > MAX_BYTES) throw new Error(`image is ${bytes.length} bytes, over the limit`);
  if (!bytes.subarray(0, 8).equals(PNG_MAGIC)) throw new Error("the response is not a PNG");
  return bytes;
}

fs.mkdirSync(OUT_DIR, { recursive: true });
const maps = {};
const fetchedAt = new Date().toISOString().slice(0, 10);
let downloaded = 0;
const failures = [];

for (const f of raw.features) {
  const code = String(f.properties.adm4_srcid).replace(/^PH/, "");
  if (code === "1705206901") continue; // forest land, not a barangay
  const slug = slugByPsgc.get(code);
  if (!slug) {
    failures.push(`${f.properties.adm4_name}: not in the barangay list`);
    continue;
  }
  const pts = coordsOf(f);
  const lngs = pts.map((p) => p[0]);
  const lats = pts.map((p) => p[1]);
  const cx = (Math.min(...lngs) + Math.max(...lngs)) / 2;
  const cy = (Math.min(...lats) + Math.max(...lats)) / 2;
  // Work in "flat degrees": x is longitude times cos(latitude).
  let w = (Math.max(...lngs) - Math.min(...lngs)) * cosLat * PAD;
  let h = (Math.max(...lats) - Math.min(...lats)) * PAD;
  w = Math.max(w, MIN_SPAN_KM / KM_PER_DEG);
  h = Math.max(h, (MIN_SPAN_KM / KM_PER_DEG) * (HEIGHT / WIDTH));
  if (w / h < WIDTH / HEIGHT) w = h * (WIDTH / HEIGHT);
  else h = w * (HEIGHT / WIDTH);
  const dLng = w / cosLat;
  const bbox = [cx - dLng / 2, cy - h / 2, cx + dLng / 2, cy + h / 2];

  // The same box in the page's drawing units (see build-geo.mjs).
  const toX = (lng) => (lng - proj.minLng) * cosLat * proj.scale + proj.offsetX;
  const toY = (lat) => (proj.maxLat - lat) * proj.scale + proj.offsetY;
  const round = (n) => Math.round(n * 10) / 10;
  const view = [round(toX(bbox[0])), round(toY(bbox[3])), round(toX(bbox[2]) - toX(bbox[0])), round(toY(bbox[1]) - toY(bbox[3]))];

  maps[slug] = { viewBox: view.join(" ") };
  for (const [key, layer] of Object.entries(LAYERS)) {
    const file = `${slug}-${layer.file}.png`;
    const target = path.join(OUT_DIR, file);
    maps[slug][key] = `/maps/hazards/${file}`;
    if (!force && fs.existsSync(target)) continue;
    const params = new URLSearchParams({
      bbox: bbox.map((n) => n.toFixed(6)).join(","),
      bboxSR: "4326",
      imageSR: "4326",
      size: `${WIDTH},${HEIGHT}`,
      format: "png8",
      transparent: "true",
      f: "image",
    });
    try {
      fs.writeFileSync(target, await fetchPng(`${HOST}/${layer.service}/MapServer/export?${params}`));
      downloaded++;
      console.log(`  ${file}`);
    } catch (e) {
      failures.push(`${file}: ${e.message}`);
    }
    await new Promise((r) => setTimeout(r, 300)); // be gentle with a public server
  }
}

if (failures.length) {
  console.error(`\nHAZARD MAPS FAILED for ${failures.length} item(s). hazard-maps.json was not written.\n`);
  failures.forEach((m, i) => console.error(`  ${i + 1}. ${m}`));
  process.exit(1);
}

const sorted = Object.fromEntries(Object.entries(maps).sort(([a], [b]) => a.localeCompare(b)));
const previousDate = fs.existsSync(OUT_JSON) ? JSON.parse(fs.readFileSync(OUT_JSON, "utf8")).fetchedAt : null;
fs.writeFileSync(
  OUT_JSON,
  JSON.stringify(
    {
      description:
        "Where each barangay's hazard images sit. viewBox is the image's area in the same drawing units as src/data/geo/gloria-barangays.json. Generated by npm run hazard-maps:build.",
      source: "MGB 1:10,000 flood and rain-induced landslide susceptibility, via GeoRiskPH (DOST-PHIVOLCS)",
      sourceUrl: "https://hazardhunter.georisk.gov.ph/",
      fetchedAt: previousDate && !downloaded ? previousDate : fetchedAt,
      width: WIDTH,
      height: HEIGHT,
      maps: sorted,
    },
    null,
    1
  ) + "\n"
);
console.log(`Done. ${downloaded} image(s) downloaded, ${Object.keys(sorted).length} barangays in hazard-maps.json.`);
