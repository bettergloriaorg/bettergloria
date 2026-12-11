// What the Project NOAH layers mean and how they are drawn. Shared by the map
// (NoahMap.jsx) and by the script that works out the share of a barangay at each
// level (scripts/build-noah-summary.mjs), so the two can never disagree.
// Plain JavaScript with no imports, so Node can read it too.

// The NOAH tile file has one layer per hazard. Flood and storm surge have
// several (rain scenarios, surge heights); the others have one.
export const KIND_LAYERS = {
  flood: ["flood_5yr", "flood_25yr", "flood_100yr"],
  landslide: ["landslide"],
  debris: ["debris_flow"],
  surge: ["storm_surge_ssa1", "storm_surge_ssa2", "storm_surge_ssa3", "storm_surge_ssa4"],
};
export const KINDS = Object.keys(KIND_LAYERS);
export const ALL_LAYERS = Object.values(KIND_LAYERS).flat();

// Flood layers store their level in "Var", the others in "HAZ".
export const fieldOf = (layerId) => (layerId.startsWith("flood") ? "Var" : "HAZ");

// The levels of a layer, lowest first, with the stored numbers each one covers.
// Landslide uses 1 to 4; its 3 and 4 are both drawn as "high". Debris flow has
// one level: "zone" (an area a debris flow could reach).
export function levelsOf(layerId) {
  if (layerId === "debris_flow") return [{ name: "zone", values: [3, 4] }];
  return [
    { name: "low", values: [1] },
    { name: "medium", values: [2] },
    { name: "high", values: [3, 4] },
  ];
}
export function levelName(layerId, value) {
  return levelsOf(layerId).find((l) => l.values.includes(Number(value)))?.name ?? null;
}
export const LEVEL_ORDER = { low: 1, medium: 2, high: 3, zone: 1 };

// Colors: blue (low), orange (medium), dark purple (high). Blue and orange are
// the pair color-blind viewers tell apart best, and every color is at least
// 3:1 against the pale map in normal vision and under protanopia, deuteranopia
// and tritanopia (checked Dec 12, 2026). Blue and orange are close in lightness,
// so the order low, medium, high does not read in gray: the patterns and the
// names carry it. Debris flow is raspberry. Color is never the only signal:
// every level also has a pattern (below) and a name.
export const COLORS = { low: "#2a6fb0", medium: "#cc5a00", high: "#3b0a45", zone: "#d6336c" };

// One pattern per level, drawn on top of the color: dots (low), diagonal
// lines (medium), a dense crosshatch (high), vertical lines (debris flow zone).
// Each is a 16 x 16 tile; the white "ink" shows on all four colors.
const line = (d) => ["path", { d, "stroke-width": 2, fill: "none" }];
export const PATTERNS = {
  low: { ink: "#ffffff", shapes: [["circle", { cx: 4, cy: 4, r: 1.9 }], ["circle", { cx: 12, cy: 12, r: 1.9 }]] },
  medium: { ink: "#ffffff", shapes: [line("M0 16L16 0"), line("M-8 8L8 -8"), line("M8 24L24 8")] },
  high: {
    ink: "#ffffff",
    shapes: [line("M0 16L16 0"), line("M-8 8L8 -8"), line("M8 24L24 8"), line("M0 0L16 16"), line("M-8 8L8 24"), line("M8 -8L24 8")],
  },
  zone: { ink: "#ffffff", shapes: [line("M4 0V16"), line("M12 0V16")] },
};

// The same tile as an SVG picture, for MapLibre (which takes it as an image).
// It has a transparent background: the color layer underneath shows through.
export function patternSvg(level) {
  const { ink, shapes } = PATTERNS[level];
  const body = shapes
    .map(([tag, attrs]) => {
      const a = Object.entries(attrs).map(([k, v]) => `${k}="${v}"`).join(" ");
      return tag === "circle" ? `<circle ${a} fill="${ink}"/>` : `<path ${a} stroke="${ink}" stroke-linecap="square"/>`;
    })
    .join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 16 16">${body}</svg>`;
}
