// Pieces shared by the interactive maps (the hazard map and the "Where it is"
// map): reading PMTiles files, the terrain source, and two small helpers.

import * as maplibregl from "maplibre-gl";
import { Protocol } from "pmtiles";
// MapLibre does its heavy work in a background "worker" file. `?worker&url`
// asks Vite to bundle that file and give us its address.
import workerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url";

// Teach MapLibre to read "pmtiles://..." addresses. Done once for the page.
let protocolReady = false;
export function registerProtocol() {
  if (protocolReady) return;
  maplibregl.setWorkerUrl(workerUrl);
  maplibregl.addProtocol("pmtiles", new Protocol().tile);
  protocolReady = true;
}

// Terrain: free elevation tiles on AWS Open Data, drawn as shaded relief.
export const TERRAIN = {
  type: "raster-dem",
  tiles: ["https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png"],
  encoding: "terrarium",
  tileSize: 256,
  maxzoom: 12,
};

// Letter shapes for map text come from files we host ourselves (public/fonts).
export const GLYPHS = "/fonts/{fontstack}/{range}.pbf";
export const FONT = ["Noto Sans Regular"];

export const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// The corners of all of a feature's points, as [west, south, east, north].
export function boundsOf(feature) {
  let w = Infinity, s = Infinity, e = -Infinity, n = -Infinity;
  const polygons = feature.geometry.type === "Polygon" ? [feature.geometry.coordinates] : feature.geometry.coordinates;
  for (const polygon of polygons) for (const ring of polygon) for (const [x, y] of ring) {
    w = Math.min(w, x); e = Math.max(e, x); s = Math.min(s, y); n = Math.max(n, y);
  }
  return [w, s, e, n];
}
