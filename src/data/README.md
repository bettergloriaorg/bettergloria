# Data files

Plain JSON files the site reads at build time. Edit them on GitHub (pencil icon),
commit, and the site rebuilds with the change. No code needed.

## events.json

One entry per event. The home page shows the next three automatically, and they
roll over to next year on their own, so you only touch this file when something
actually changes.

```json
{
  "id": "fiesta-alma-villa",
  "title": "Alma Villa Fiesta",
  "category": "barangay-fiesta",
  "barangay": "Alma Villa",
  "patron": "Immaculate Conception",
  "date": { "rule": "fixed", "month": 12, "day": 8 }
}
```

- `id`: unique, lowercase, hyphens only. Never change it once published.
- `category`: `town` or `barangay-fiesta`. (Add new categories in
  `src/components/home/UpcomingEvents.jsx`.)
- `barangay`, `patron`: use `null` when they don't apply.
- `date.rule`:
  - `fixed`: same day every year. Give `month` (1 to 12) and `day`.
  - `friday-after-corpus-christi`: moves every year; the site works it out.
- `note` (optional): anything worth showing about the date.

Update `lastChecked` at the top whenever you review the list.

**Common mistakes:** a missing comma between entries, or a trailing comma after
the last one. If the build fails after an edit, check commas first.
