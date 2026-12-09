# Data files

Plain JSON files the site reads at build time. Most of them you edit by hand on
GitHub (pencil icon): commit, and the site rebuilds with the change. No code needed.

**Exception: the town and barangay files are generated.** `gloria.json`,
`barangays/*.json` and `geo/gloria-barangays.json` are built from a spreadsheet
(see "Town and barangay data" below). Do not edit them by hand: the next
`npm run build` rewrites them from the spreadsheet and your change is lost.
Fix the spreadsheet instead.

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
- `barangay`: the barangay the fiesta belongs to, using the name in the
  barangay data (short names like `G. Antonino` are fine). `null` for town events.
- `sitio`: the sitio, zone or area when the fiesta is for part of a barangay
  (for example `Kawit Zona` in Kawit, `Layang Layang` in Malamig). `null` otherwise.
- `psgc`: the barangay's 10-digit PSGC code, as text. Links the fiesta to its
  barangay page. `null` when the barangay isn't known yet.
- `patron`: use `null` when it doesn't apply.
- `date.rule`:
  - `fixed`: same day every year. Give `month` (1 to 12) and `day`.
  - `friday-after-corpus-christi`: moves every year; the site works it out.
- `note` (optional): anything worth showing about the date.

Update `lastChecked` at the top whenever you review the list.

**Common mistakes:** a missing comma between entries, or a trailing comma after
the last one. If the build fails after an edit, check commas first.

---

# Town and barangay data (generated)

## Where it comes from

```
Google data sheet  ->  data/source/bettergloria-data.xlsx  ->  scripts/build-data.mjs  ->  JSON in src/data/
(where we edit)        (exported copy: the source of truth)    (reads, checks, writes)      (committed to git)
```

The `.xlsx` file in `data/source/` is the source of truth. The JSON files are a
copy of it in a shape the site can use directly. Both are committed to git, so the
hosted build needs nothing but the repo.

## The files

| File | What it is |
|---|---|
| `gloria.json` | Town facts (coordinates, elevation, land area), census and household table 1970 to 2024, BLGF annual regular income 2009 to 2025, poverty 2018, 2021 and 2023 with confidence ranges, environment (tree cover loss by year, carbon, night sky), town-level BIR zonal values, municipal officials, a `summary` of counts worked out from the 27 barangay files (barangays under 40 m, hazard counts and names), source links and last-checked dates. |
| `barangays/<slug>.json` | One file per barangay (27), for example `lucio-laurel.json`. Name, slug, short name ("commonly called"), former name, urban or rural, population 1990 to 2024, coordinates, elevation, "bordered by", hazards (each level in words), nearest school and health facility with distances, officials, sitios and puroks, zonal values, reference links and a `lastChecked` date per section. |
| `barangays/index.json` | The list for the barangays index page: name, slug, 2024 population, former name, urban or rural, PSGC code, plus the sitio and purok names so the "Find my barangay" search can match them. |
| `geo/gloria-barangays.json` | One SVG path per barangay in a 480 by 300 viewBox, keyed by PSGC code. Also stores the projection numbers, the license and the source. |

Conventions: PSGC codes are strings. They are identifiers, not quantities, and
other regions' codes start with a zero that a number would drop. Slugs are lowercase with hyphens.
"Santa", never "Sta."; Maligaya has no "(Poblacion)". An empty optional value is
`null`, never `""`. `null` for a list such as `sitiosPuroks` means "nothing
recorded yet", not "has none".

Fields the workbook does not have yet (`hall`, `services`, `immunization`,
`setting`) exist in every barangay file as `null`, so the page template can show
its empty state. When they are collected they get a place in the workbook and the
script.

## How to refresh

1. Update the Google data sheet and export it as `.xlsx`.
2. Replace `data/source/bettergloria-data.xlsx` with the new export.
3. Run `npm run data:build`. It reads the workbook, checks it, and rewrites the JSON.
4. Look at what changed (`git diff src/data`), then commit the workbook and the JSON together.

The script **stops and writes nothing** if a check fails, and lists every problem
at once. It checks that there are exactly 27 barangays, that the 2024
populations add up to 52,296, that no PSGC code is missing or repeated, that every
tab lists the same barangays under the same names, that required fields are
filled, and that no field is an empty string. Fix what it lists in the workbook and
run it again. `npm run build` runs `data:build` first.

The script finds columns by their header names, so you can add columns or move a
table. Renaming a header the script uses gives a clear error. The Officials tab has
no PSGC column, so its barangay names must match the other tabs exactly.

**Last-checked dates** are read from the workbook's own notes ("Fetched Dec 7,
2026", "Assessed Dec 7 to 8, 2026", "Last checked Dec 8, 2026"). The script never
invents one. Where the workbook has no date (the census, income, poverty and
environment sections, and each barangay's basic profile) the date is `null`. Keep
the note wording in that style when you refresh.

## Boundary map

`geo/gloria-barangays.json` comes from a separate script, because the boundaries
almost never change:

```
npm run data:build   # first: the map is checked against the barangay list
npm run geo:build
```

It downloads one file from
[faeldon/philippines-json-maps](https://github.com/faeldon/philippines-json-maps)
(2023-4q release, medres, `bgysubmuns-municity-1705206000`), pinned to one exact
commit, and saves it in `data/source/geo/` with the license. Later runs use the
saved copy. License: MIT, Copyright (c) James Faeldon.

The repo already reduced this file to about 1% of the original points, so the
shapes are rough polygons. The script projects them flat and rounds to 0.1 units; it
removes nothing more. The total is 1.9 KB. If the shapes look too crude, the same
release has a `hires` file (10% of the points); switch the file path in
`scripts/build-geo.mjs`. The Gloria file is identical in the repo's newer PSGC 3Q
2026 folder. The shapes add up to about 166 km², against the town's official
245.52 km², so they are approximate and must not be used for legal or survey purposes.

## Hazard maps

`public/maps/narra-flood.png` is a sample hazard map for the Narra page, to design
against. The finished build should fetch one map per barangay from the GeoRiskPH
MGB Flood MapServer export: a bounding box around each barangay, in EPSG:3857
(Web Mercator), saved as an image next to the sample. That fetch is not built yet.
Each map is also one point-in-time picture from a government source, so it carries
that source and its date like any other record.

