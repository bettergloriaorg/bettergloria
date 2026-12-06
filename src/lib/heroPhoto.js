// Chooses which photo the home page hero shows: one photo per day, changing at
// 12am Philippine time. Every visitor sees the same photo all day, so the
// browser can cache it instead of downloading a different one on each visit.
//
// Only photos with permission confirmed are used.

import data from "../data/photos.json";

const photos = data.photos.filter((p) => p.permission === true);

// Days since a fixed date, counted in Philippine time (UTC+8, no daylight
// saving), so the photo changes at midnight in Gloria for every visitor.
function dailyIndex(count) {
  const PH_OFFSET_MS = 8 * 60 * 60 * 1000;
  const day = Math.floor((Date.now() + PH_OFFSET_MS) / 86400000);
  return day % count;
}

export function pickHeroPhoto() {
  if (photos.length === 0) return null;
  return photos[dailyIndex(photos.length)];
}

export { dailyIndex };
