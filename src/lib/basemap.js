// A quiet street map drawn from our own copy of OpenStreetMap data in the
// Protomaps tile format (public/maps/basemap/gloria.pmtiles, whole town, 0.9 MiB).
// Place names are drawn by the map itself (barangay names) and by `basemapLabels`
// (street names, using font files we host in public/fonts). The land is kept pale so the hazard colors stand out.
//
// The map draws "under" layers first, then the hazard layers, then the "over"
// layers (roads and buildings' edges), so roads stay visible on top of a hazard
// color and a person can tell where they are.

export const BASEMAP_SOURCE = "basemap";

const polygons = ["==", ["geometry-type"], "Polygon"];
const lines = ["==", ["geometry-type"], "LineString"];
const roadKinds = ["highway", "major_road", "medium_road", "minor_road"];

export const basemapUnder = () => [
  {
    id: "base-landuse",
    type: "fill",
    source: BASEMAP_SOURCE,
    "source-layer": "landuse",
    filter: ["in", ["get", "kind"], ["literal", ["park", "forest", "nature_reserve", "wood", "grass", "farmland", "cemetery", "golf_course"]]],
    paint: { "fill-color": "#cfe0c8", "fill-opacity": 0.55 },
  },
  {
    id: "base-water",
    type: "fill",
    source: BASEMAP_SOURCE,
    "source-layer": "water",
    filter: polygons,
    paint: { "fill-color": "#b7d3e4" },
  },
  {
    id: "base-river-lines",
    type: "line",
    source: BASEMAP_SOURCE,
    "source-layer": "water",
    filter: lines,
    paint: { "line-color": "#8fb9d3", "line-width": ["interpolate", ["linear"], ["zoom"], 11, 0.8, 15, 2.5] },
  },
];

export const basemapOver = () => [
  {
    id: "base-buildings",
    type: "fill",
    source: BASEMAP_SOURCE,
    "source-layer": "buildings",
    minzoom: 14,
    paint: { "fill-color": "#ffffff", "fill-opacity": 0.5, "fill-outline-color": "#3f4d46" },
  },
  // A white edge under a dark line, so a road shows on every hazard color.
  {
    id: "base-roads-casing",
    type: "line",
    source: BASEMAP_SOURCE,
    "source-layer": "roads",
    minzoom: 11,
    filter: ["all", lines, ["in", ["get", "kind"], ["literal", roadKinds]], ["!=", ["get", "is_tunnel"], true]],
    layout: { "line-cap": "round", "line-join": "round" },
    paint: {
      "line-color": "#ffffff",
      "line-width": [
        "interpolate", ["linear"], ["zoom"],
        11, ["match", ["get", "kind"], "highway", 3, "major_road", 3, 0],
        14, ["match", ["get", "kind"], "highway", 7, "major_road", 6, "medium_road", 4.5, 3.5],
        16, ["match", ["get", "kind"], "highway", 11, "major_road", 9, "medium_road", 7, 5],
      ],
    },
  },
  {
    id: "base-roads",
    type: "line",
    source: BASEMAP_SOURCE,
    "source-layer": "roads",
    minzoom: 11,
    filter: ["all", lines, ["in", ["get", "kind"], ["literal", roadKinds]], ["!=", ["get", "is_tunnel"], true]],
    layout: { "line-cap": "round", "line-join": "round" },
    paint: {
      "line-color": ["match", ["get", "kind"], "highway", "#1f2a26", "major_road", "#1f2a26", "medium_road", "#3f4d46", "#59675f"],
      "line-width": [
        "interpolate", ["linear"], ["zoom"],
        11, ["match", ["get", "kind"], "highway", 1.2, "major_road", 1.2, 0],
        14, ["match", ["get", "kind"], "highway", 3.5, "major_road", 3, "medium_road", 2, 1.2],
        16, ["match", ["get", "kind"], "highway", 6, "major_road", 5, "medium_road", 3.5, 2.2],
      ],
    },
  },
];

// Street names, along the road. Needs the `glyphs` and font settings of the
// map style (see mapkit.js). Only roads that have a name in OpenStreetMap get one.
export const basemapLabels = (font) => [
  {
    id: "base-road-names",
    type: "symbol",
    source: BASEMAP_SOURCE,
    "source-layer": "roads",
    minzoom: 13,
    filter: ["all", lines, ["in", ["get", "kind"], ["literal", roadKinds]], ["has", "name"]],
    layout: {
      "symbol-placement": "line",
      "text-field": ["get", "name"],
      "text-font": font,
      "text-size": ["interpolate", ["linear"], ["zoom"], 13, 11, 16, 14],
      "text-letter-spacing": 0.02,
    },
    paint: { "text-color": "#10201a", "text-halo-color": "#ffffff", "text-halo-width": 2 },
  },
];
