// Small helpers for the single-barangay page. Plain functions, no React.

import geo from "../data/geo/gloria-barangays.json";

// --- Distance and direction -------------------------------------------------

const KM_PER_DEG = 111.32;

// Straight-line distance in km between two { lat, lng } points. At Gloria's
// size, treating the map as flat (with longitude shortened by cos(latitude))
// is accurate to well under 1%.
export function distanceKm(a, b) {
  const cos = Math.cos((((a.lat + b.lat) / 2) * Math.PI) / 180);
  const dx = (b.lng - a.lng) * cos * KM_PER_DEG;
  const dy = (b.lat - a.lat) * KM_PER_DEG;
  return Math.hypot(dx, dy);
}

const DIRECTIONS = ["east", "northeast", "north", "northwest", "west", "southwest", "south", "southeast"];

// Which of the eight compass directions "to" lies in, as seen from "from".
export function directionOf(from, to) {
  const cos = Math.cos((((from.lat + to.lat) / 2) * Math.PI) / 180);
  const angle = Math.atan2(to.lat - from.lat, (to.lng - from.lng) * cos); // 0 = east, counter-clockwise
  const step = Math.round(angle / (Math.PI / 4));
  return DIRECTIONS[((step % 8) + 8) % 8];
}

// A point on the earth as a position in the boundary drawing (the same flat
// projection as src/data/geo, see scripts/build-geo.mjs).
export function toDrawing({ lat, lng }) {
  const p = geo.projection;
  return {
    x: (lng - p.minLng) * p.cosLat * p.scale + p.offsetX,
    y: (p.maxLat - lat) * p.scale + p.offsetY,
  };
}

// --- Names ------------------------------------------------------------------

// The data lists schools the way DepEd abbreviates them ("Malusak Es"). Spell
// out the abbreviations we are sure of; anything else is left as it is.
const SCHOOL_WORDS = [
  [/\bMnhs\b/, "Memorial National High School"],
  [/\bNhs\b/, "National High School"],
  [/\bMes\b/, "Memorial Elementary School"],
  [/\bEs\b/, "Elementary School"],
  [/\bPs\b/, "Primary School"],
  [/\bCs\b/, "Central School"],
];
export function schoolName(name) {
  let out = name;
  for (const [pattern, full] of SCHOOL_WORDS) out = out.replace(pattern, full);
  return out;
}

// "Alma Villa", "Balete" and "Kawit" -> a list of names for a sentence is built
// in the page, because the word "and" is translated.

// --- Hazards ------------------------------------------------------------------

// How worrying a HazardHunterPH level is, for the dot beside it. The words
// always come with the dot; the dot is only an extra.
export function hazardTone(level) {
  const l = level.toLowerCase();
  if (/^(prone|highly susceptible|high|very high)/.test(l)) return "high";
  if (/^moderate/.test(l)) return "moderate";
  if (/^(low|least|safe)/.test(l)) return "low";
  return "unknown"; // "Not reported", "Data being updated"
}

// "Highly Susceptible" -> "Highly susceptible": the data capitalizes every word.
export const sentenceCase = (s) => s.charAt(0).toUpperCase() + s.slice(1).toLowerCase();

// --- Land values -----------------------------------------------------------------
export const peso = (n) => `₱${n.toLocaleString("en-US")}`;

// The previous and next barangay in A to Z order, wrapping around.
export function neighbors(list, slug) {
  const sorted = [...list].sort((a, b) => a.name.localeCompare(b.name));
  const i = sorted.findIndex((b) => b.slug === slug);
  return {
    prev: sorted[(i - 1 + sorted.length) % sorted.length],
    next: sorted[(i + 1) % sorted.length],
  };
}
