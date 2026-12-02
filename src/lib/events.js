// Turns the date rules in src/data/events.json into real calendar dates.
// Most events repeat on the same day every year ("fixed"). A few move,
// like Balagbag's fiesta, so they get a named rule computed below.

// Easter Sunday for a given year (the standard Gregorian calculation).
function easterSunday(year) {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31); // 3 = March, 4 = April
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(year, month - 1, day);
}

function addDays(date, days) {
  const copy = new Date(date);
  copy.setDate(copy.getDate() + days);
  return copy;
}

// Every supported rule. To add a new kind of movable date, add it here.
const rules = {
  fixed: (year, { month, day }) => new Date(year, month - 1, day),
  // Corpus Christi is the Thursday 60 days after Easter; the Friday after is 61.
  // If Gloria counts from the Sunday observance instead, change 61 to 64.
  "friday-after-corpus-christi": (year) => addDays(easterSunday(year), 61),
};

export function dateInYear(event, year) {
  const rule = rules[event.date.rule];
  if (!rule) throw new Error(`Unknown date rule "${event.date.rule}" on event "${event.id}"`);
  return rule(year, event.date);
}

function startOfDay(date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

// The next `count` events on or after `from` (today by default), soonest first.
export function getUpcomingEvents(events, { from = new Date(), count = 3 } = {}) {
  const today = startOfDay(from);
  return events
    .map((event) => {
      let date = dateInYear(event, today.getFullYear());
      if (date < today) date = dateInYear(event, today.getFullYear() + 1);
      return { ...event, when: date };
    })
    .sort((a, b) => a.when - b.when)
    .slice(0, count);
}

// "2026-12-08", the machine-readable format for <time dateTime="...">.
export function isoDate(date) {
  const pad = (n) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}
