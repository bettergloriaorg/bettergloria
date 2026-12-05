// Works out whether the Municipal Hall is open, using the weekly hours in
// municipal-hall.json and the holiday list in holidays.json. Everything is
// calculated in Philippine time, whatever time zone the visitor's device uses.

import hall from "../data/municipal-hall.json";
import holidayData from "../data/holidays.json";

const DAYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
const holidays = new Map(holidayData.holidays.map((h) => [h.date, h.name]));

// The current date (YYYY-MM-DD), weekday key and minutes since midnight in
// Manila. The "sv-SE" locale prints dates as YYYY-MM-DD.
function manilaNow(now) {
  const date = now.toLocaleDateString("sv-SE", { timeZone: hall.timezone });
  const time = now.toLocaleTimeString("en-GB", {
    timeZone: hall.timezone,
    hour12: false,
    hour: "2-digit",
    minute: "2-digit",
  });
  const [h, m] = time.split(":").map(Number);
  return { date, minutes: (h % 24) * 60 + m };
}

function weekdayOf(isoDate) {
  return DAYS[new Date(isoDate + "T00:00:00Z").getUTCDay()];
}

function addDays(isoDate, n) {
  const d = new Date(isoDate + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

function toMinutes(hhmm) {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
}

// The hours that apply on a date, or null when closed that whole day.
function hoursFor(isoDate) {
  if (holidays.has(isoDate)) return null;
  return hall.hours[weekdayOf(isoDate)];
}

// Returns:
//   open        true while the hall is open right now
//   closesAt    "17:00" when open
//   next        { date, opens: "08:00" } the next opening, when closed
//   holiday     name of today's holiday when that is why it is closed
//   skipped     the first holiday that closed a weekday between now and
//               the next opening, as { date, name }, to explain the gap
export function getHallStatus(now = new Date()) {
  const { date, minutes } = manilaNow(now);
  const today = hoursFor(date);

  if (today && minutes >= toMinutes(today[0]) && minutes < toMinutes(today[1])) {
    return { open: true, closesAt: today[1] };
  }

  // Closed now. Find the next day the hall opens, today included if it has
  // not opened yet.
  let next = null;
  let skipped = null;
  for (let i = 0; i < 400 && !next; i++) {
    const d = addDays(date, i);
    const hours = hoursFor(d);
    if (hours && !(i === 0 && minutes >= toMinutes(hours[0]))) {
      next = { date: d, opens: hours[0] };
    } else if (!hours && holidays.has(d) && hall.hours[weekdayOf(d)] && !skipped) {
      skipped = { date: d, name: holidays.get(d) };
    }
  }
  return { open: false, next, skipped };
}

// The next few days the hall is closed because of a holiday, starting today.
// Holidays that fall on a weekend are skipped: the hall is closed then anyway.
// Returns [{ date: "YYYY-MM-DD", name }].
export function getUpcomingClosures(count = 4, now = new Date()) {
  const { date: today } = manilaNow(now);
  return holidayData.holidays
    .filter((h) => h.date >= today && hall.hours[weekdayOf(h.date)])
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(0, count)
    .map((h) => ({ date: h.date, name: h.name }));
}
