// The hotline entries that may be shown. An entry not marked verified is never
// returned, so an unconfirmed number cannot reach any page.

import data from "../data/hotlines.json";

export const hotlines = data.hotlines.filter((h) => h.verified === true);

// The oldest check date among the shown entries, so a page never claims a
// fresher check than the oldest number it shows.
export const oldestCheck = hotlines.map((h) => h.lastChecked).sort()[0];

export function formatCheckDate(isoDate, lang) {
  return new Date(isoDate + "T00:00:00Z").toLocaleDateString(
    lang === "tl" ? "fil-PH" : "en-PH",
    { dateStyle: "long", timeZone: "UTC" }
  );
}
