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
| `barangays/<slug>.json` | One file per barangay (27), for example `lucio-laurel.json`. Name, slug, short name ("commonly called"), former name, urban or rural, population 1990 to 2024, coordinates, elevation, "bordered by", hazards (each level in words), nearest school and health facility with distances, officials, sitios, zonal values, reference links, the barangay's own data (see "Barangay-reported data" below) and a `lastChecked` date per section. |
| `barangays/index.json` | The list for the barangays index page: name, slug, 2024 population, former name, urban or rural, PSGC code, plus the sitio names so the "Find my barangay" search can match them. |
| `geo/gloria-barangays.json` | One SVG path per barangay in a 480 by 300 viewBox, keyed by PSGC code. Also stores the projection numbers, the license and the source. |

Conventions: PSGC codes are strings. They are identifiers, not quantities, and
other regions' codes start with a zero that a number would drop. Slugs are lowercase with hyphens.
"Santa", never "Sta."; Maligaya has no "(Poblacion)". An empty optional value is
`null`, never `""`. `null` for a list such as `sitios` means "nothing
recorded yet", not "has none".

Fields the workbook does not have yet (`hall`, `setting`) exist in every
barangay file as `null`, so the page template can show its empty state. When
they are collected they get a place in the workbook and the script.

### "Bordered by"

`location.borderedBy.inGloria` is the list the pages use. It comes from the
boundary file (Geography tab, "Bordered by, in Gloria (boundary file)"). The
PhilAtlas list is kept under `borderedBy.philatlas` for comparison only; its
`otherTowns` is still the only source for neighbors in other towns.

### Sitios

The site says "sitio" only; "purok" is not used. The workbook tab is "Sitios"
(the build also accepts the old name "Sitios and puroks"). Every row's Type
must be "Sitio". An "Added" date in the future is ignored for the last-checked
date, and the build warns about it.

### Barangay-reported data

Counts, health team, clinic schedule, services, fees and official pages that a
barangay gave us itself. Every row carries its `source`, a `collected` month
(a full date such as `"2026-12-12"`, or `"2026-12"` when only the month is known; never a made-up day) and a `status`. PSA is
still the only source for the town total, growth rates and comparisons between
barangays.

| Field in `barangays/<slug>.json` | From workbook tab | Notes |
|---|---|---|
| `barangayCounts` | Barangay census | `year`, `total`, `female`, `male` (female plus male must equal the total). Shown as a plain note under the PSA chart, never on the chart, never added to a total, never called growth. The tab's PSA 2024 and Difference columns are formulas and are not read. |
| `health.team` | Barangay health, first table | `role` is one of `nurse`, `midwife`, `bhwPresident`, `bhw`, `nutritionScholar`. Names appear in their public role only. No personal phone numbers. |
| `health.schedule` | Barangay health, second table | `when`, `vaccines`, `vaccinesText`, `otherServices`, `where`. The page shows it only when the status does not start with "To confirm". |
| `services` | Barangay services, first table | `feePhp` of 0 means free (shown as "Free"). A "Free" fee note beside a fee of 0 is dropped as a duplicate. Requirements are kept in the data but not shown until there is data. |
| `contacts` | Barangay services, second table | Only `https://` web addresses are published; anything else (a phone number, an email) is skipped with a warning. The page shows a page only once its status is "Confirmed". |

A barangay with nothing reported has an empty list (or `null` for the schedule).

### Workbook saved without calculated values

If the workbook was last saved by a script or converter that does not
calculate, every formula cell has no stored value and `npm run data:build`
stops with a message saying so. Open the file in Excel or Google Sheets, save
it again, and rerun.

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

`geo/gloria-barangays.json` (flat SVG paths for the pages) and
`public/maps/gloria-boundaries.geojson` (the same shapes for the interactive hazard
map) come from a separate script, because the boundaries almost never change:

```
npm run data:build   # first: the map is checked against the barangay list
npm run geo:build
```

The script works offline. It reads two small files saved in `data/source/geo/`,
extracted from the official NAMRIA and PSA administrative boundaries (2023) as
published by OCHA Philippines on the Humanitarian Data Exchange
([data.humdata.org/dataset/cod-ab-phl](https://data.humdata.org/dataset/cod-ab-phl)):
`ocha-namria-gloria-adm4.geojson` (the barangays) and
`ocha-namria-gloria-adm3.geojson` (the whole-town outline). **License: CC BY-IGO**,
which requires crediting the source ("NAMRIA and PSA, published by OCHA Philippines
on HDX") wherever the shapes are shown. These are the original, unsimplified
shapes; the script only rounds coordinates to 5 decimals (about 1 m).

**Forest land.** The file has 28 features: the 27 barangays plus
`1705206901`, "Forest Land under Jurisdiction of Gloria" (about 89.8 km²). It is
not a barangay. It is the upland the government administers as forest. The
barangays (166.4 km²) plus the forest land add up to the town outline (256.2 km²),
and the script fails if they do not. The paths file keeps the forest under its own
`forest` key (never in `paths`, which holds only the 27 barangays), and the maps
draw it as a separate, dashed, tinted area labeled "Forest land (not part of a
barangay)".

The upland barangays (Manguyang, Buong Lupa, Mirayan) have only 12 to 25 points in
the source itself, so their outlines are rough, and every map says so. Do not show a
per-barangay area (km²) unless it has been checked: the area columns in the
workbook's Geography tab, and its "bordered by (boundary file)" lists, came from the
older faeldon/philippines-json-maps file and have not been recomputed from these
shapes. The old files in `data/source/geo/` (`bgysubmuns-*`, `gloria-town-*`, MIT
license) are no longer used.

## Hazard maps

Two kinds, side by side:

**Static pictures (all 27 barangays).** `npm run hazard-maps:build` downloads one
flood and one rain-induced landslide image per barangay from the GeoRiskPH MGB
services into `public/maps/hazards/` and writes `hazard-maps.json` (where each image
sits in the boundary drawing, and the fetch date). The images are committed;
ordinary builds do not need the network. Run it again after `geo:build` changes the
shapes (`-- --force` refetches everything).

**Interactive map (Narra so far).** `noah-maps.json` lists the barangays that get the
MapLibre map built from Project NOAH data, and the tile file for each. A tile file is
a slice of BetterGov's NOAH archive (dataset 22, ODbL, one 5 GB PMTiles file on
Hugging Face), cut with the `pmtiles` command-line tool (`brew install pmtiles`).
The whole-town slice (12.6 MiB, zoom 11 to 14, shared by all 27 barangays; each barangay's bounds are in `noah-maps.json`):

```
pmtiles extract https://huggingface.co/datasets/bettergovph/project-noah-hazard-maps/resolve/main/PMTiles/noah_hazard_maps.pmtiles \
  public/maps/noah/gloria.pmtiles --bbox=121.23,12.86,121.51,13.00 --minzoom=11 --maxzoom=14
```

Sizes measured Dec 11, 2026 (all nine layers): the whole town at zoom 11 to 14 is
12.6 MiB; at zoom 10 or lower the files grow past 25 MiB, which Cloudflare Pages
rejects. Any slice published here must be shared under the ODbL, and the page
links to it.

## Basemap and hazard summary

- Street map slice: `pmtiles extract https://build.protomaps.com/20261210.pmtiles public/maps/basemap/gloria.pmtiles --bbox=121.23,12.86,121.51,13.00 --maxzoom=15` (OpenStreetMap, ODbL).
- Percent of each barangay at each hazard level: `npm run noah-summary:build` writes `src/data/noah-summary.json`.
