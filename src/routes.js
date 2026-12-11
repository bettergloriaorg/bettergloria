// The real pages of the site, in English. Used by the build to create one
// real file per page (see scripts/make-route-files.mjs), so the host can answer
// "404 Not Found" for every other address. When you add a <Route> in App.jsx,
// add its path here too. Each page is also built under /tl/.
import barangayIndex from "./data/barangays/index.json" with { type: "json" };

export const PAGE_PATHS = [
  "/",
  "/about-gloria",
  "/about-gloria/history",
  "/hotlines",
  "/government/barangays",
  // One page per barangay, from the generated list (npm run data:build).
  ...barangayIndex.barangays.map((b) => `/government/barangays/${b.slug}`),
];
