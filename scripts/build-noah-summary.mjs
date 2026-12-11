// Works out, for each barangay that has an interactive hazard map, what share
// of its area is at each hazard level, and writes src/data/noah-summary.json.
// The page shows this as a table under the map, so the information in the
// colors is also available as plain numbers.
//
//   npm run noah-summary:build
//
// How it works (offline; it only reads files already in the repo):
//   1. Read the barangay's outline (public/maps/gloria-boundaries.geojson) and
//      its NOAH tile slice (listed in src/data/noah-maps.json).
//   2. Lay a grid of points 20 meters apart over the barangay and keep the
//      points inside the outline.
//   3. For each hazard layer, look at each point's detail-level tile (zoom 14)
//      and find the highest level among the shapes that contain the point.
//   4. Count: share of points at each level, and the share with no mapped
//      hazard at all.
//
// This is a sample, so the shares are approximate (about a point per 400 m²),
// and the tiles themselves are simplified by their makers: tiny shapes can be
// merged or dropped. The page says "about".

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { PMTiles } from "pmtiles";
import { VectorTile } from "@mapbox/vector-tile";
import Pbf from "pbf";
import { ALL_LAYERS, LEVEL_ORDER, fieldOf, levelName, levelsOf } from "../src/lib/noah.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const MAPS = JSON.parse(fs.readFileSync(path.join(ROOT, "src/data/noah-maps.json"), "utf8"));
const BOUNDARIES = JSON.parse(fs.readFileSync(path.join(ROOT, "public/maps/gloria-boundaries.geojson"), "utf8"));
const OUT = path.join(ROOT, "src/data/noah-summary.json");

const SPACING_M = 20;
const ZOOM = 14;
const M_PER_DEG = 111320;

// PMTiles reads a file through a "source": a way to get some bytes at an offset.
function fileSource(file) {
  const fd = fs.openSync(file, "r");
  return {
    getKey: () => file,
    getBytes: async (offset, length) => {
      const buffer = Buffer.alloc(length);
      fs.readSync(fd, buffer, 0, length, offset);
      return { data: buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + length) };
    },
  };
}

// Is the point inside the rings? "Even-odd": a ray from the point crosses the
// edges; an odd count means inside. Holes work because their edges count too.
function inside(lng, lat, rings) {
  let isIn = false;
  for (const ring of rings) {
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [xi, yi] = ring[i];
      const [xj, yj] = ring[j];
      if (yi > lat !== yj > lat && lng < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) isIn = !isIn;
    }
  }
  return isIn;
}
const ringsOf = (geometry) => (geometry.type === "Polygon" ? [geometry.coordinates] : geometry.coordinates).flat();

const tileOf = (lng, lat) => {
  const n = 2 ** ZOOM;
  const x = Math.floor(((lng + 180) / 360) * n);
  const y = Math.floor(((1 - Math.log(Math.tan((lat * Math.PI) / 180) + 1 / Math.cos((lat * Math.PI) / 180)) / Math.PI) / 2) * n);
  return [x, y];
};

const summary = {};
for (const [slug, config] of Object.entries(MAPS.maps)) {
  const feature = BOUNDARIES.features.find((f) => f.properties.slug === slug);
  if (!feature) throw new Error(`No outline for ${slug}`);
  const slice = new PMTiles(fileSource(path.join(ROOT, "public", config.file)));
  const barangayRings = ringsOf(feature.geometry);

  // The tiles, decoded once each: for every layer, its shapes with their level.
  const tiles = new Map();
  async function shapesAt(x, y) {
    const key = `${x}/${y}`;
    if (tiles.has(key)) return tiles.get(key);
    const tile = await slice.getZxy(ZOOM, x, y);
    const layers = {};
    if (tile) {
      const decoded = new VectorTile(new Pbf(new Uint8Array(tile.data)));
      for (const id of ALL_LAYERS) {
        const layer = decoded.layers[id];
        layers[id] = [];
        if (!layer) continue;
        for (let i = 0; i < layer.length; i++) {
          const f = layer.feature(i);
          const level = levelName(id, f.properties[fieldOf(id)]);
          if (!level) continue;
          const geometry = f.toGeoJSON(x, y, ZOOM).geometry;
          const rings = ringsOf(geometry);
          let w = Infinity, s = Infinity, e = -Infinity, n = -Infinity;
          for (const ring of rings) for (const [px, py] of ring) { w = Math.min(w, px); e = Math.max(e, px); s = Math.min(s, py); n = Math.max(n, py); }
          layers[id].push({ level, rings, box: [w, s, e, n] });
        }
      }
    }
    tiles.set(key, layers);
    return layers;
  }

  // The grid, in degrees, from the barangay's bounding box.
  const lats = barangayRings.flat().map((p) => p[1]);
  const lngs = barangayRings.flat().map((p) => p[0]);
  const south = Math.min(...lats), north = Math.max(...lats), west = Math.min(...lngs), east = Math.max(...lngs);
  const dLat = SPACING_M / M_PER_DEG;
  const dLng = SPACING_M / (M_PER_DEG * Math.cos((((south + north) / 2) * Math.PI) / 180));

  const counts = Object.fromEntries(ALL_LAYERS.map((id) => [id, Object.fromEntries([...levelsOf(id).map((l) => [l.name, 0]), ["none", 0]])]));
  let samples = 0;
  for (let lat = south + dLat / 2; lat < north; lat += dLat) {
    for (let lng = west + dLng / 2; lng < east; lng += dLng) {
      if (!inside(lng, lat, barangayRings)) continue;
      samples++;
      const [tx, ty] = tileOf(lng, lat);
      const layers = await shapesAt(tx, ty);
      for (const id of ALL_LAYERS) {
        let best = null;
        for (const shape of layers[id] ?? []) {
          const [w, s, e, n] = shape.box;
          if (lng < w || lng > e || lat < s || lat > n) continue;
          if ((best && LEVEL_ORDER[shape.level] <= LEVEL_ORDER[best]) || !inside(lng, lat, shape.rings)) continue;
          best = shape.level;
        }
        counts[id][best ?? "none"]++;
      }
    }
  }

  const percent = Object.fromEntries(
    Object.entries(counts).map(([id, c]) => [id, Object.fromEntries(Object.entries(c).map(([level, count]) => [level, Math.round((count / samples) * 1000) / 10]))])
  );
  summary[slug] = { samples, layers: percent };
  console.log(`${slug}: ${samples} sample points`);
  for (const [id, p] of Object.entries(percent)) console.log(`  ${id.padEnd(18)}`, JSON.stringify(p));
}

fs.writeFileSync(
  OUT,
  JSON.stringify(
    {
      description:
        "Share of each barangay's area at each Project NOAH hazard level, in percent, from a sample of points 20 meters apart. Approximate. Generated by npm run noah-summary:build; do not edit by hand.",
      source: "Project NOAH (DOST), with PAGASA and UP NIGS, via BetterGov open data (dataset 22), ODbL",
      sampleSpacingMeters: SPACING_M,
      tileZoom: ZOOM,
      maps: summary,
    },
    null,
    1
  ) + "\n"
);
console.log(`wrote ${path.relative(ROOT, OUT)}`);
