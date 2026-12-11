// "Barangays of Gloria", at /government/barangays, built from the frames
// "Barangays — Desktop (index)" and "Barangays — Table view (state)" in
// bettergloria.pen.
//
// Data: src/data/barangays/index.json (generated from the workbook by
// `npm run data:build`) and the boundary shapes in src/data/geo.
// Everything shown here is read from those files, never typed.
//
// The page has a search box and two views of the same 27 barangays: a list with
// a map, and a sortable table. Both views stay in the page; the one not shown
// is `hidden`. useState is React's way to remember a value between renders.

import { useEffect, useMemo, useRef, useState } from "react";
import Seo from "../components/layout/Seo.jsx";
import NodeBand from "../components/home/NodeBand.jsx";
import Hotlines from "../components/home/Hotlines.jsx";
import UnofficialNote from "../components/home/UnofficialNote.jsx";
import BarangayMap from "../components/barangays/BarangayMap.jsx";
import { LocalLink as Link } from "../components/ui/LocalLink.jsx";
import Icon from "../components/ui/Icon.jsx";
import { T, useT, useRich, useLang, useMark } from "../lib/I18n.jsx";
import { fill } from "../lib/i18n.js";
import { formatCheckDate } from "../lib/hotlines.js";
import { PAGE_PATHS } from "../routes.js";
import index from "../data/barangays/index.json";

// A link appears only when its page exists. These two switch on by themselves
// the day the pages are added to src/routes.js: the Government landing page
// ("/government") and the barangay pages ("/government/barangays/<slug>").
const GOVERNMENT_PAGE_READY = PAGE_PATHS.includes("/government");
const BARANGAY_PAGES_READY = PAGE_PATHS.some((p) => p.startsWith("/government/barangays/"));
const barangayPath = (b) => `/government/barangays/${b.slug}`;

const barangays = index.barangays;
const VIEW_KEY = "barangays-view";

// "Malusak", "malusak" and "Málusak" should all find the same barangay.
const normalize = (s) =>
  s.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase().trim();

// What each barangay can be found by: its name, former name, and any sitios
// and puroks (with their other spellings).
const searchable = barangays.map((b) => ({
  slug: b.slug,
  names: [b.name, b.formerName].filter(Boolean).map(normalize),
  places: (b.sitiosPuroks ?? []).map((p) => ({
    type: p.type,
    name: p.name,
    keys: [p.name, ...(p.otherSpellings ?? [])].map(normalize),
  })),
}));

function findMatches(query) {
  const q = normalize(query);
  const out = new Map(); // slug -> the sitio or purok that matched, if any
  for (const s of searchable) {
    if (!q || s.names.some((n) => n.includes(q))) out.set(s.slug, null);
    else {
      const place = s.places.find((p) => p.keys.some((k) => k.includes(q)));
      if (place) out.set(s.slug, place);
    }
  }
  return out;
}

const columns = [
  { key: "name", label: "barangays.table.name", kind: "text", first: "asc" },
  { key: "psgc", label: "barangays.table.psgc", kind: "number", first: "asc" },
  { key: "population2024", label: "barangays.table.population", kind: "number", first: "desc" },
  { key: "formerName", label: "barangays.table.former", kind: "text", first: "asc" },
  { key: "urbanRural", label: "barangays.table.urbanRural", kind: "text", first: "asc" },
];

const compare = (a, b, key) => {
  const x = a[key];
  const y = b[key];
  if (x === null && y === null) return 0;
  if (x === null) return 1; // empty values always last
  if (y === null) return -1;
  return typeof x === "number" ? x - y : String(x).localeCompare(String(y));
};

export default function Barangays() {
  const t = useT();
  const lang = useLang();
  const { rich, tx } = useRich();
  const mark = useMark();
  const number = (n) => n.toLocaleString("en-US");

  const [query, setQuery] = useState("");
  const [view, setView] = useState(() => {
    try {
      return sessionStorage.getItem(VIEW_KEY) === "table" ? "table" : "list";
    } catch {
      return "list";
    }
  });
  const [active, setActive] = useState(null);
  const [sort, setSort] = useState({ key: "name", dir: "asc" });
  const [announcement, setAnnouncement] = useState("");

  const matches = useMemo(() => findMatches(query), [query]);
  const matching = useMemo(() => new Set(matches.keys()), [matches]);
  const shown = barangays.filter((b) => matching.has(b.slug));
  const filtering = query.trim() !== "";
  const total = barangays.length;

  const rows = useMemo(() => {
    const col = columns.find((c) => c.key === sort.key);
    const sign = sort.dir === "asc" ? 1 : -1;
    return [...shown].sort((a, b) => {
      // Empty values stay last in either direction, so test them first.
      if (a[sort.key] === null || b[sort.key] === null) return compare(a, b, sort.key);
      const byKey = sign * compare(a, b, sort.key);
      return byKey || a.name.localeCompare(b.name);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [matches, sort]);

  // Say how many barangays match, but only once typing pauses, so a screen
  // reader does not announce every keystroke.
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    const id = setTimeout(() => {
      if (!filtering) return setAnnouncement("");
      const n = matches.size;
      setAnnouncement(
        n === 0
          ? t("barangays.match.none")
          : n === 1
            ? t("barangays.match.one")
            : fill(t("barangays.match.other"), { n })
      );
    }, 600);
    return () => clearTimeout(id);
  }, [matches, filtering]); // eslint-disable-line react-hooks/exhaustive-deps

  const chooseView = (v) => {
    setView(v);
    try {
      sessionStorage.setItem(VIEW_KEY, v);
    } catch {
      /* private mode: the choice just is not remembered */
    }
  };

  const sortBy = (col) => {
    setSort((s) =>
      s.key === col.key ? { key: col.key, dir: s.dir === "asc" ? "desc" : "asc" } : { key: col.key, dir: col.first }
    );
  };

  const orderWord = (col, dir) =>
    col.kind === "number"
      ? t(dir === "asc" ? "barangays.sort.low" : "barangays.sort.high")
      : t(dir === "asc" ? "barangays.sort.az" : "barangays.sort.za");

  const year = index.populationYear;
  const sortCol = columns.find((c) => c.key === sort.key);
  const columnName = (c) => fill(t(c.label), { year });
  const sortStatus = fill(t("barangays.sort.status"), {
    column: columnName(sortCol).replace(/\s*\(\d+\)$/, "").toLowerCase(),
    order: orderWord(sortCol, sort.dir),
  });

  const name = (b) =>
    BARANGAY_PAGES_READY ? <Link to={barangayPath(b)}>{b.name}</Link> : b.name;

  const sum = shown.reduce((n, b) => n + b.population2024, 0);

  return (
    <>
      <Seo page="barangays" />
      <div>
        {/* ---------------- Page intro ---------------- */}
        <section className="brgy-intro" aria-labelledby="brgy-title">
          <div className="container">
            <nav className="breadcrumb" aria-label={t("shared.breadcrumb.label")}>
              <ol>
                <li>
                  <Link to="/">
                    <T id="shared.nav.home" />
                  </Link>
                  <Icon name="chevron-right" size={14} />
                </li>
                <li>
                  {GOVERNMENT_PAGE_READY ? (
                    <Link to="/government">
                      <T id="barangays.crumb.government" />
                    </Link>
                  ) : (
                    <T id="barangays.crumb.government" />
                  )}
                  <Icon name="chevron-right" size={14} />
                </li>
                <li aria-current="page">
                  <T id="barangays.title" />
                </li>
              </ol>
            </nav>
            <div className="brgy-intro__row">
              <div className="brgy-intro__title">
                <h1 id="brgy-title" className="about-h1">
                  <T id="barangays.title" />
                </h1>
                <p className="about-lede">
                  <T id="barangays.intro" />
                </p>
                <p className="brgy-intro__summary">
                  {rich("barangays.summary", {
                    count: index.count,
                    population: number(index.totalPopulation),
                    year,
                  })}
                </p>
              </div>
              {/* A search form. Pressing Enter does nothing more than filter,
                  because the page filters as you type. */}
              <form className="brgy-search" role="search" onSubmit={(e) => e.preventDefault()}>
                <label htmlFor="brgy-search-input" className="brgy-search__label">
                  <T id="barangays.search.label" />
                </label>
                <p id="brgy-search-hint" className="brgy-search__hint">
                  <T id="barangays.search.hint" />
                </p>
                <div className="brgy-search__box">
                  <Icon name="search" size={20} />
                  <input
                    id="brgy-search-input"
                    type="search"
                    autoComplete="off"
                    spellCheck="false"
                    aria-describedby="brgy-search-hint"
                    placeholder={t("barangays.search.placeholder")}
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                  />
                </div>
              </form>
            </div>
          </div>
        </section>

        {/* ---------------- Directory ---------------- */}
        <section className="brgy-directory" aria-labelledby="brgy-directory-title">
          <div className="container">
            <h2 id="brgy-directory-title" className="sr-only">
              <T id="barangays.directory.heading" />
            </h2>
            <div className="brgy-viewbar">
              <p className="brgy-viewbar__count">
                {mark(
                  filtering
                    ? fill(t("barangays.count.some"), { n: shown.length, total })
                    : fill(t("barangays.count.all"), { total })
                )}
              </p>
              <div className="view-toggle" role="group" aria-label={t("barangays.view.label")}>
                {[
                  ["list", "map", "barangays.view.list"],
                  ["table", "table", "barangays.view.table"],
                ].map(([v, icon, label]) => (
                  <button key={v} type="button" aria-pressed={view === v} onClick={() => chooseView(v)}>
                    <Icon name={icon} size={16} />
                    {t(label)}
                  </button>
                ))}
              </div>
            </div>
            {/* The count for screen readers: separate from the visible one so
                it can wait for typing to pause. */}
            <div className="sr-only" role="status">
              {announcement}
            </div>

            {/* ----- List and map ----- */}
            <div className="brgy-listmap" hidden={view !== "list"}>
              {shown.length === 0 ? (
                <p className="brgy-empty">
                  <T id="barangays.match.none" />
                </p>
              ) : (
                <ul className="brgy-list" aria-label={t("barangays.list.label")}>
                  {shown.map((b) => {
                    const place = matches.get(b.slug);
                    return (
                      <li
                        key={b.slug}
                        className={"brgy-list__item" + (active === b.slug ? " is-active" : "")}
                        onMouseEnter={() => setActive(b.slug)}
                        onMouseLeave={() => setActive(null)}
                        onFocus={() => setActive(b.slug)}
                        onBlur={() => setActive(null)}
                      >
                        <span className="brgy-list__name">{name(b)}</span>
                        <span className="brgy-list__meta">
                          {fill(t("barangays.list.people"), { count: number(b.population2024) })}
                        </span>
                        {b.formerName && (
                          <span className="brgy-list__meta">
                            {fill(t("barangays.list.formerly"), { name: b.formerName })}
                          </span>
                        )}
                        {place && (
                          <span className="brgy-list__meta brgy-list__match">
                            {rich("barangays.search.sitio", {
                              type: tx(`barangays.type.${place.type}`),
                              name: place.name,
                            })}
                          </span>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
              <figure className="brgy-mapfig">
                <BarangayMap
                  barangays={barangays}
                  matching={matching}
                  active={active}
                  onActive={setActive}
                  linkTo={BARANGAY_PAGES_READY ? barangayPath : null}
                  forestLabel={t("barangays.map.forest")}
                />
                <figcaption>
                  <T id="barangays.map.caption" /> <T id="barangays.map.forestNote" />
                </figcaption>
              </figure>
            </div>

            {/* ----- Table ----- */}
            <div hidden={view !== "table"}>
              <div
                className="table-scroll brgy-table"
                role="region"
                aria-label={t("barangays.table.region")}
                tabIndex={0}
              >
                <table>
                  <caption>{mark(fill(t("barangays.table.caption"), { year }))}</caption>
                  <thead>
                    <tr>
                      {columns.map((c) => (
                        <th
                          key={c.key}
                          scope="col"
                          className={c.key === "population2024" ? "num" : undefined}
                          aria-sort={
                            sort.key === c.key ? (sort.dir === "asc" ? "ascending" : "descending") : undefined
                          }
                        >
                          <button type="button" onClick={() => sortBy(c)}>
                            {mark(columnName(c))}
                            <Icon
                              name={
                                sort.key === c.key ? (sort.dir === "asc" ? "arrow-up" : "arrow-down") : "arrow-up-down"
                              }
                              size={15}
                            />
                          </button>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((b) => (
                      <tr key={b.slug}>
                        <th scope="row">{name(b)}</th>
                        <td className="brgy-table__code">{b.psgc}</td>
                        <td className="num">{number(b.population2024)}</td>
                        <td>
                          {b.formerName ?? (
                            <>
                              <span aria-hidden="true">—</span>
                              <span className="sr-only">
                                <T id="barangays.table.none" />
                              </span>
                            </>
                          )}
                        </td>
                        <td>
                          <T id={`barangays.table.${b.urbanRural}`} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr>
                      <th scope="row">
                        <T id={filtering ? "barangays.table.totalSome" : "barangays.table.totalAll"} />
                      </th>
                      <td />
                      <td className="num">{number(filtering ? sum : index.totalPopulation)}</td>
                      <td />
                      <td />
                    </tr>
                  </tfoot>
                </table>
              </div>
              <p className="brgy-sortnote">
                <span role="status">{mark(sortStatus)}</span> <T id="barangays.sort.hint" />
              </p>
            </div>

            <p className="brgy-sources">
              <T id="barangays.sources" />
              {index.lastChecked && (
                <>
                  {" "}
                  {rich("barangays.sources.checked", {
                    date: <time dateTime={index.lastChecked}>{formatCheckDate(index.lastChecked, lang)}</time>,
                  })}
                </>
              )}
            </p>
          </div>
        </section>
      </div>

      <NodeBand />
      <Hotlines />
      <UnofficialNote />
    </>
  );
}
