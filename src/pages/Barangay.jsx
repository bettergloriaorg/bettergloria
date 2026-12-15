// One barangay's page, at /government/barangays/<slug>, built from the frame
// "Barangay — Desktop (template)" in bettergloria.pen.
//
// Data: src/data/barangays/<slug>.json (generated from the workbook by
// `npm run data:build`), the town figures in gloria.json, and the hazard map
// images from `npm run hazard-maps:build`. Every fact shown here is read from
// those files. Sentences are templates in src/data/en/barangay.json.
//
// Empty values: a barangay that has no such record, or whose record our sources
// do not list, shows an em dash (—) with a hidden "None" or "Not listed" for
// screen readers. Words such as "Not yet verified" are used only where we are
// still waiting for a person to confirm something.
//
// A barangay's file is loaded when its page opens (import.meta.glob without
// `eager`), so the other 26 are not downloaded with the page.

import { Fragment, useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import Seo from "../components/layout/Seo.jsx";
import NodeBand from "../components/home/NodeBand.jsx";
import Hotlines from "../components/home/Hotlines.jsx";
import UnofficialNote from "../components/home/UnofficialNote.jsx";
import WhereIt from "../components/barangay/WhereIt.jsx";
import HazardMaps from "../components/barangay/HazardMaps.jsx";
import ServiceAccordion from "../components/barangay/ServiceAccordion.jsx";
import PopulationLine from "../components/barangay/PopulationLine.jsx";
import NotFound from "./NotFound.jsx";
import { LocalLink as Link } from "../components/ui/LocalLink.jsx";
import ExternalLink from "../components/ui/ExternalLink.jsx";
import Icon from "../components/ui/Icon.jsx";
import Money, { PesoText } from "../components/ui/Money.jsx";
import { withDots } from "../components/ui/Dot.jsx";
import Dot from "../components/ui/Dot.jsx";
import { useT, useRich, useLang, useMark } from "../lib/I18n.jsx";
import { fill } from "../lib/i18n.js";
import { useCurrentSection } from "../lib/useCurrentSection.js";
import { formatCheckDate } from "../lib/hotlines.js";
import { directionOf, distanceKm, hazardTone, neighbors, schoolName } from "../lib/barangay.js";
import gloria from "../data/gloria.json";
import index from "../data/barangays/index.json";
import noahMaps from "../data/noah-maps.json";
import writeups from "../data/barangay-writeups.json";

const loaders = import.meta.glob(["../data/barangays/*.json", "!../data/barangays/index.json"], { import: "default" });

const full = new Intl.NumberFormat("en-US");
const pct1 = (x) => `${(Math.abs(x) * 100).toFixed(1)}%`;
const round100 = (n) => full.format(Math.round(n / 100) * 100);
const townGrowth = gloria.census.rows.at(-1).yearlyGrowthSincePrevious;
const maligaya = index.barangays.find((b) => b.slug === "maligaya");

// The order of the page and of the "On this page" list.
const SECTIONS = [
  "living",
  "where",
  "nearby",
  "history",
  "people",
  "hall",
  "officials",
  "services",
  "immunization",
  "land",
  "hazards",
  "projects",
  "glance",
  "sources",
];
// Flood and storm surge are not in this table: they come from Project NOAH in
// the Hazards map above, and HazardHunterPH has no data for them.
const HAZARD_ORDER = ["groundShaking", "liquefaction", "ashfall", "rainInducedLandslide", "groundRupture", "tsunami"];
const SERVICES = ["clearance", "indigency", "residency", "cedula", "business"];

export default function Barangay() {
  const { slug } = useParams();
  const known = index.barangays.some((b) => b.slug === slug);
  const [data, setData] = useState(null);

  useEffect(() => {
    setData(null);
    const load = loaders[`../data/barangays/${slug}.json`];
    if (!known || !load) return;
    let live = true;
    load().then((d) => live && setData(d));
    return () => {
      live = false;
    };
  }, [slug, known]);

  if (!known) return <NotFound />;
  if (!data || data.slug !== slug) return <div className="bp-loading container" aria-busy="true" />;
  return <BarangayPage b={data} />;
}

// An em dash for "nothing to show", with words for screen readers.
function Dash({ label }) {
  return (
    <>
      <span aria-hidden="true">—</span>
      <span className="sr-only">{label}</span>
    </>
  );
}

// Text that comes from the data sheet is English. On a Tagalog page it is
// marked as such, so a screen reader pronounces it correctly.
function Data({ children }) {
  const lang = useLang();
  // Pieces joined by " · " in the data get the accessible dot.
  const body = typeof children === "string" ? withDots(children) : children;
  return lang === "tl" ? <span lang="en">{body}</span> : body;
}

// Roles in the health team, in the order they are shown. The barangay health
// worker president is listed with the other workers, marked in words.
const HEALTH_ROLES = [["nurse", "nurse"], ["midwife", "midwife"], ["bhw", "bhw"], ["nutritionScholar", "nutritionScholar"]];

// Wording that repeats across barangays in the data files. Each is translated
// once, in src/data/<lang>/phrases.json; any other wording shows as written.
// The key here is the exact English text in the data.
const PHRASE_KEYS = {
  "Within the day": "withinTheDay",
};

const HAZARD_LEVEL_KEYS = {
  "Prone": "prone",
  "Safe": "safe",
  "Data being updated": "updating",
  "Not reported": "notReported",
  "Low Susceptibility": "low",
  "Moderately Susceptible": "moderate",
  "Moderate Susceptibility": "moderate",
  "Highly Susceptible": "high",
  "High Susceptibility": "high",
  "Least Susceptible": "least",
};
const HAZARD_DETAIL_KEYS = { "Intensity VIII": "intensityVIII" };
const HAZARD_DIRECTION_KEYS = { east: "east", northeast: "northeast" };

function BarangayPage({ b }) {
  const t = useT();
  const lang = useLang();
  const mark = useMark();
  const { rich } = useRich();
  const T = (id, values) => mark(fill(t(id), values));
  const name = b.name;
  const current = useCurrentSection(SECTIONS);

  const date = (iso) => <time dateTime={iso}>{formatCheckDate(iso, lang)}</time>;
  const checked = (iso) =>
    iso ? <p className="bp-checked">{rich("barangay.checked", { date: date(iso) })}</p> : null;

  const list = new Intl.ListFormat(lang === "tl" ? "fil" : "en", { style: "long", type: "conjunction" });
  // A sentence list whose items are links or other elements.
  const nodes = (items) =>
    list.formatToParts(items.map((_, i) => String(i))).map((part, i) =>
      part.type === "element" ? <Fragment key={i}>{items[Number(part.value)]}</Fragment> : <Fragment key={i}>{part.value}</Fragment>
    );

  const brgy = (slug) => index.barangays.find((x) => x.slug === slug);
  const { prev, next } = neighbors(index.barangays, b.slug);
  const others = index.barangays.filter((x) => x.slug !== b.slug).map((x) => x.psgc);

  // ---- Living in ----
  const isCenter = b.slug === "maligaya";
  const here = b.location.coordinates;
  const centerCoords = maligaya.coordinates;
  const livingKm = distanceKm(centerCoords, here).toFixed(1).replace(/\.0$/, "");
  const growth = b.population.yearlyGrowth2020to2024;
  const livingDates = [b.lastChecked.population, b.lastChecked.location].filter(Boolean).sort();
  // Hand-written notes for this barangay (src/data/barangay-writeups.json).
  const writeup = writeups.barangays[b.slug] ?? {};
  const notes = (section) => writeup[section]?.paragraphs ?? [];
  const noteBlock = (section) => {
    const { source, checked } = writeup[section] ?? {};
    return (
      <>
        {notes(section).map((text, i) => (
          <p key={i}>
            <Data>{mark(text)}</Data>
          </p>
        ))}
        {notes(section).length > 0 && source && (
          <p className="bp-source">
            <Data>{fill(t("barangay.notes.source"), { source })}</Data>
          </p>
        )}
        {notes(section).length > 0 && checked && <p className="bp-checked">{rich("barangay.checked", { date: date(checked) })}</p>}
      </>
    );
  };

  // ---- Where it is ----
  const borders = b.location.borderedBy;
  const borderLinks = borders.inGloria.map((s) => <Link key={s} to={`/government/barangays/${s}`}>{brgy(s).name}</Link>);
  const otherTowns = borders.philatlas.otherTowns.map((o) => `${o.barangay} (${o.town})`);
  const osm = `https://www.openstreetmap.org/?mlat=${here.lat}&mlon=${here.lng}#map=14/${here.lat}/${here.lng}`;

  // ---- Land values ----
  const zonal = b.zonalValues;
  const townZonal = gloria.zonalValues;
  const classes = ["residential", "commercial", "agricultural"];
  const landCell = (z) =>
    z && z.median != null ? (
      z.min === z.max ? (
        <Money amount={z.median} />
      ) : (
        rich("barangay.land.range", { median: <Money amount={z.median} />, min: <Money amount={z.min} />, max: <Money amount={z.max} /> })
      )
    ) : (
      <Dash label={t("barangay.notListed")} />
    );

  // ---- Population ----
  const history = b.population.history;
  const firstCensus = history[0];
  const lastCensus = history.at(-1);
  const prevCensus = history.at(-2);
  const delta = lastCensus.count - prevCensus.count;

  // ---- Officials ----
  const officials = (position) => b.officials.filter((o) => o.position === position);
  const official = (position) => {
    const people = officials(position);
    if (people.length === 0) return <Dash label={t("barangay.officials.missing")} />;
    return people.length === 1 ? (
      people[0].name
    ) : (
      <ul className="bp-plain">
        {people.map((o) => (
          <li key={o.name}>{o.name}</li>
        ))}
      </ul>
    );
  };

  // ---- Hazards ----
  const hazardRows = HAZARD_ORDER.map((key) => b.hazards.items.find((h) => h.key === key)).filter(Boolean);
  // A reported clinic schedule shows only once it is no longer "To confirm...".
  const schedule = b.health.schedule;
  const showSchedule = Boolean(schedule) && !/^to confirm/i.test(schedule.status);
  const anyNotReported = hazardRows.some((h) => h.level === "Not reported");
  // The data sheet gives these values in English. Each known value has a
  // translation key; an unknown value is shown as it was written.
  const levelText = (level) => (HAZARD_LEVEL_KEYS[level] ? t(`barangay.hazards.level.${HAZARD_LEVEL_KEYS[level]}`) : level);
  const detailText = (detail) => (HAZARD_DETAIL_KEYS[detail] ? t(`barangay.hazards.detail.${HAZARD_DETAIL_KEYS[detail]}`) : detail);
  const faultText = (text) => {
    const m = /^About ([\d.]+) km (\S+) of the Central Mindoro Fault$/.exec(text ?? "");
    if (!m || !HAZARD_DIRECTION_KEYS[m[2]]) return text;
    return fill(t("barangay.hazards.fault.sentence"), { km: m[1], direction: t(`barangay.hazards.direction.${HAZARD_DIRECTION_KEYS[m[2]]}`) });
  };

  const sitios = b.sitios ?? [];
  // Official website and social media pages. The data sheet may carry a list
  // (hall.links, each { label, url }) or the older single Facebook address.
  // Barangay-reported rows carry a source and a date ("2026-12-12") or, when
  // only the month is known, a month ("2026-12"). Show exactly that.
  const monthText = (ym) => {
    if (ym.length === 10) return formatCheckDate(ym, lang);
    const [y, m] = ym.split("-").map(Number);
    return new Intl.DateTimeFormat(lang === "tl" ? "fil-PH" : "en-PH", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(Date.UTC(y, m - 1, 1)));
  };
  const reportedLine = (rows) => {
    const seen = [...new Set(rows.map((r) => `${r.source}|${r.collected}`))];
    return seen.map((k) => {
      const [source, collected] = k.split("|");
      return fill(t("barangay.reported.source"), { source, month: monthText(collected) });
    }).join(" ");
  };
  // The barangay's own count, shown beside the PSA census and never added to it.
  const ownCount = b.barangayCounts?.[0] ?? null;
  // Official pages, only once the barangay has confirmed them. The label says
  // what the page is (for example "Agsalin Fish Sanctuary on Facebook").
  const contactLabel = (c) => {
    const named = /^Official page:\s*(.+)$/.exec(c.type);
    const onFacebook = /^https:\/\/(www\.)?facebook\.com\//.test(c.url);
    if (named) return onFacebook ? fill(t("barangay.contact.onFacebook"), { name: named[1] }) : named[1];
    return onFacebook ? fill(t("barangay.contact.onFacebook"), { name: fill(t("barangay.contact.barangayName"), { name }) }) : c.type;
  };
  const reportedLinks = (b.contacts ?? [])
    .filter((c) => c.status === "Confirmed")
    .map((c) => ({ label: contactLabel(c), url: c.url, note: c.note, source: c.source, collected: c.collected }));
  const hallLinks = [
    ...(b.hall.links ?? (b.hall.facebookUrl ? [{ label: "Facebook", url: b.hall.facebookUrl }] : [])),
    ...reportedLinks,
  ];
  // Each service as an accordion row. A service the barangay reported shows its
  // fee and time under its name; one it has not reported says so. Requirements
  // are left out of the rows until there is data.
  const notYet = t("barangay.notYetVerified");
  const phrase = (text) => (PHRASE_KEYS[text] ? t(`phrases.${PHRASE_KEYS[text]}`) : <Data>{text}</Data>);
  const serviceItems =
    b.services.length > 0
      ? b.services.map((v) => ({
          id: v.service,
          name: <Data>{v.service}</Data>,
          summary: (
            <>
              {v.feePhp === 0 ? t("barangay.services.free") : <Money amount={v.feePhp} />}
              {v.processingTime && (
                <>
                  {" "}
                  <Dot /> {phrase(v.processingTime)}
                </>
              )}
            </>
          ),
          details: [
            { label: t("barangay.services.table.fee"), value: v.feePhp === 0 ? t("barangay.services.free") : <Money amount={v.feePhp} /> },
            ...(v.feeNote ? [{ label: t("barangay.services.table.notes"), value: <Data><PesoText text={v.feeNote} /></Data> }] : []),
            { label: t("barangay.services.table.time"), value: v.processingTime ? phrase(v.processingTime) : notYet },
          ],
        }))
      : SERVICES.map((sv) => ({
          id: sv,
          name: t(`barangay.services.${sv}`),
          summary: t("barangay.services.pending"),
          details: [
            { label: t("barangay.services.table.fee"), value: notYet },
            { label: t("barangay.services.table.time"), value: notYet },
            { label: t("barangay.services.requirements"), value: notYet },
          ],
        }));
  const hallValue = (v) => (typeof v === "string" && v ? v : t("barangay.notYetVerified"));

  const heading = (id, text) => (
    <h2 id={`${id}-title`} className="bp-h2">
      {text}
    </h2>
  );

  return (
    <>
      <Seo page="barangay" values={{ name }} />
      <div>
        {/* ---------------- Page intro ---------------- */}
        <section className="bp-intro" aria-labelledby="bp-title">
          <div className="container">
            <nav className="breadcrumb" aria-label={t("shared.breadcrumb.label")}>
              <ol>
                <li>
                  <Link to="/">{t("shared.nav.home")}</Link>
                  <Icon name="chevron-right" size={14} />
                </li>
                <li>
                  <Link to="/government/barangays">{mark(t("barangay.crumb.barangays"))}</Link>
                  <Icon name="chevron-right" size={14} />
                </li>
                <li aria-current="page">{name}</li>
              </ol>
            </nav>
            <h1 id="bp-title" className="bp-h1">
              {T("barangay.title", { name })}
            </h1>
            <p className="bp-summary">
              {mark(
                fill(t("barangay.summary"), { population: full.format(b.population.count), year: b.population.year })
              )}
              {b.formerName && <> {fill(t("barangay.summary.former"), { name: b.formerName })}</>}
            </p>
          </div>
        </section>

        <div className="container bp-layout">
          {/* ---------------- Side rail ---------------- */}
          <aside className="bp-rail">
            <nav aria-labelledby="bp-toc-title">
              <h2 id="bp-toc-title" className="bp-rail__title">
                {t("barangay.toc.label")}
              </h2>
              <ol>
                {SECTIONS.map((id) => (
                  <li key={id}>
                    <a href={`#${id}`} aria-current={current === id ? "true" : undefined}>{mark(fill(t(`barangay.${id === "living" ? "living" : id}.heading`), { name }))}</a>
                  </li>
                ))}
              </ol>
            </nav>
            <Link to="/government/barangays" className="bp-rail__back">
              <Icon name="arrow-left" size={16} />
              {mark(t("barangay.back"))}
            </Link>
          </aside>

          <article className="bp-article">
            {/* ---------------- Living in ---------------- */}
            <section id="living" className="bp-living" aria-labelledby="living-title">
              {heading("living", T("barangay.living.heading", { name }))}
              <p>
                {isCenter
                  ? T("barangay.living.locationCenter", { name })
                  : T("barangay.living.location", {
                      name,
                      km: livingKm,
                      direction: t(`barangay.direction.${directionOf(centerCoords, here)}`),
                    })}
              </p>
              <p>
                {fill(t("barangay.living.people"), {
                  people: round100(b.population.count),
                  verb: t(growth < 0 ? "barangay.living.verb.fell" : "barangay.living.verb.grew"),
                  rate: pct1(growth),
                  town: pct1(townGrowth),
                })}
              </p>
              {noteBlock("living")}
              <p className="bp-checked">
                {t("barangay.living.note")}
                {livingDates.length > 0 && <> {rich("barangay.checked", { date: date(livingDates.at(-1)) })}</>}
              </p>
            </section>

            {/* ---------------- Where it is ---------------- */}
            <section id="where" aria-labelledby="where-title">
              {heading("where", t("barangay.where.heading"))}
              <figure className="brgy-mapfig">
                <WhereIt barangay={b} others={others} />
                <figcaption>{T("barangay.where.caption", { name })}</figcaption>
              </figure>
              <p>
                {rich("barangay.where.bordered", { list: nodes(borderLinks) })}
                {otherTowns.length > 0 && (
                  <>
                    {" "}
                    {fill(t("barangay.where.otherTowns"), { list: list.format(otherTowns) })}
                  </>
                )}
              </p>
              <p>
                <ExternalLink href={osm}>{t("barangay.where.map")}</ExternalLink>
              </p>
              {checked(b.lastChecked.location)}
            </section>

            {/* ---------------- Nearby ---------------- */}
            <section id="nearby" aria-labelledby="nearby-title">
              {heading("nearby", t("barangay.nearby.heading"))}
              <p>{t("barangay.nearby.intro")}</p>
              <dl className="bp-rows">
                {["elementarySchool", "highSchool", "healthFacility"].map((key) => (
                  <div key={key}>
                    <dt>{t(`barangay.nearby.${key}`)}</dt>
                    <dd>
                      <span>{schoolName(b.nearby[key].name)}</span>
                      <span className="bp-distance">{b.nearby[key].distanceText}</span>
                    </dd>
                  </div>
                ))}
              </dl>
              <p className="bp-source">{t("barangay.nearby.source")}</p>
              {checked(b.lastChecked.nearby)}
            </section>

            {/* ---------------- History and places ---------------- */}
            <section id="history" aria-labelledby="history-title">
              {heading("history", t("barangay.history.heading"))}
              {b.formerName && <p>{T("barangay.history.former", { name, former: b.formerName })}</p>}
              {noteBlock("history")}
              {sitios.length === 0 ? (
                <p>{T("barangay.history.noSitios", { name })}</p>
              ) : (
                <>
                  <h3 className="bp-h3">{mark(t("barangay.history.sitios"))}</h3>
                  <ul className="bp-plain">
                    {sitios.map((s) => (
                      <li key={s.name}>{s.name}</li>
                    ))}
                  </ul>
                  {sitios.some((s) => !s.confirmed) && <p className="bp-source">{mark(t("barangay.history.sitiosNote"))}</p>}
                </>
              )}
              {checked(b.lastChecked.sitios)}
            </section>

            {/* ---------------- Who lives here ---------------- */}
            <section id="people" aria-labelledby="people-title">
              {heading("people", t("barangay.people.heading"))}
              <PopulationLine name={name} rows={history} caption={t("barangay.people.source")} />
              <p>
                {fill(t("barangay.people.text"), {
                  name,
                  verb: t(lastCensus.count >= firstCensus.count ? "barangay.people.verb.grew" : "barangay.people.verb.fell"),
                  first: full.format(firstCensus.count),
                  firstYear: firstCensus.year,
                  last: full.format(lastCensus.count),
                  lastYear: lastCensus.year,
                  change: t(delta >= 0 ? "barangay.people.change.added" : "barangay.people.change.lost"),
                  amount: full.format(Math.abs(delta)),
                  sinceYear: prevCensus.year,
                  rate: pct1(growth),
                  townVerb: townGrowth >= 0 ? t("barangay.people.verb.grew") : t("barangay.people.verb.fell"),
                  town: pct1(townGrowth),
                })}
              </p>
              {checked(b.lastChecked.population)}
              {ownCount && (
                <p className="bp-source">
                  <Data>
                    {fill(t("barangay.people.own"), {
                      year: ownCount.year,
                      total: full.format(ownCount.total),
                      female: full.format(ownCount.female),
                      male: full.format(ownCount.male),
                    })}{" "}
                    {reportedLine([ownCount])}
                  </Data>
                </p>
              )}
            </section>

            {/* ---------------- Barangay hall ---------------- */}
            <section id="hall" aria-labelledby="hall-title">
              {heading("hall", t("barangay.hall.heading"))}
              <dl className="bp-rows bp-rows--stacked">
                <div>
                  <dt>{t("barangay.hall.address")}</dt>
                  <dd>{T("barangay.hall.addressValue", { name })}</dd>
                </div>
                <div>
                  <dt>{t("barangay.hall.hours")}</dt>
                  <dd>{typeof b.hall.hours === "string" && b.hall.hours ? b.hall.hours : t("barangay.hall.hoursTypical")}</dd>
                </div>
                <div>
                  <dt>{t("barangay.hall.phone")}</dt>
                  <dd>{hallValue(b.hall.contacts)}</dd>
                </div>
                <div>
                  <dt>{t("barangay.hall.links")}</dt>
                  <dd>
                    {hallLinks.length ? (
                      <ul className="bp-plain">
                        {hallLinks.map((l) => (
                          <li key={l.url}>
                            <ExternalLink href={l.url}>{l.label}</ExternalLink>
                            {l.note && (
                              <p className="bp-source">
                                <Data>{l.note}</Data>
                              </p>
                            )}
                            {l.source && <p className="bp-source"><Data>{reportedLine([l])}</Data></p>}
                          </li>
                        ))}
                      </ul>
                    ) : (
                      t("barangay.notYetVerified")
                    )}
                  </dd>
                </div>
              </dl>
              {!b.hall.contacts && <p className="bp-callout">{t("barangay.hall.missing")}</p>}
              <p className="bp-source">{t("barangay.hall.reported")}</p>
            </section>

            {/* ---------------- Officials ---------------- */}
            <section id="officials" aria-labelledby="officials-title">
              {heading("officials", t("barangay.officials.heading"))}
              <p>{mark(t("barangay.officials.intro"))}</p>
              <dl className="bp-rows bp-rows--stacked">
                {[
                  ["punong", "Punong barangay"],
                  ["kagawad", "Barangay kagawad"],
                  ["sk", "SK chairperson"],
                  ["secretary", "Barangay secretary"],
                  ["treasurer", "Barangay treasurer"],
                ].map(([key, position]) => (
                  <div key={key}>
                    <dt>{mark(t(`barangay.officials.${key}`))}</dt>
                    <dd>{official(position)}</dd>
                  </div>
                ))}
              </dl>
              <p className="bp-source">{t("barangay.dash.note")}</p>
              {checked(b.lastChecked.officials)}
            </section>

            {/* ---------------- Services and fees ---------------- */}
            <section id="services" aria-labelledby="services-title">
              {heading("services", t("barangay.services.heading"))}
              <p>{t("barangay.services.intro")}</p>
              <ServiceAccordion items={serviceItems} />
              {b.services.length > 0 && (
                <p className="bp-source">
                  <Data>
                    {b.services.map((v) => `${v.source}|${v.collected}`).filter((k, i, all) => all.indexOf(k) === i).map((k) => {
                      const [source, collected] = k.split("|");
                      return fill(t("barangay.services.reported"), { month: monthText(collected), source });
                    }).join(" ")}
                  </Data>
                </p>
              )}
              <ul className="bp-services">
                <li>
                  <strong>{t("barangay.services.van")}</strong>
                  <span>{t("barangay.services.van.note")}</span>
                  <span>
                    {rich("barangay.services.van.emergency", {
                      hotlines: <Link to="/hotlines">{t("barangay.services.van.hotlines")}</Link>,
                    })}
                  </span>
                </li>
              </ul>
            </section>

            {/* ---------------- Health team and immunization ---------------- */}
            <section id="immunization" aria-labelledby="immunization-title">
              {heading("immunization", t("barangay.immunization.heading"))}
              <p>{T("barangay.immunization.intro", { name })}</p>
              <dl className="bp-rows bp-rows--stacked">
                {HEALTH_ROLES.map(([role, key]) => {
                  const people = b.health.team.filter((m) => m.role === role || (key === "bhw" && m.role === "bhwPresident"));
                  return (
                    <div key={key}>
                      <dt>{t(`barangay.health.role.${key}`)}</dt>
                      <dd>
                        {people.length === 0 ? (
                          <span className="bp-muted">{t("barangay.health.notListed")}</span>
                        ) : (
                          <ul className="bp-plain">
                            {people.map((m) => (
                              <li key={m.name}>
                                {m.name}
                                {m.role === "bhwPresident" && ` ${t("barangay.health.president")}`}
                                {m.note && (
                                  <>
                                    {" "}
                                    <Data>({m.note})</Data>
                                  </>
                                )}
                              </li>
                            ))}
                          </ul>
                        )}
                      </dd>
                    </div>
                  );
                })}
              </dl>
              {b.health.team.length > 0 && (
                <p className="bp-source">
                  <Data>{reportedLine(b.health.team)}</Data>
                </p>
              )}
              <h3 className="bp-h3">{t("barangay.immunization.clinic")}</h3>
              {showSchedule ? (
                <>
                  <dl className="bp-rows bp-rows--stacked">
                    <div>
                      <dt>{t("barangay.immunization.where")}</dt>
                      <dd><Data>{schedule.where ?? schoolName(b.nearby.healthFacility.name)}</Data></dd>
                    </div>
                    <div>
                      <dt>{t("barangay.immunization.day")}</dt>
                      <dd><Data>{schedule.when}</Data></dd>
                    </div>
                    <div>
                      <dt>{t("barangay.immunization.vaccines")}</dt>
                      <dd><Data>{schedule.vaccinesText}</Data></dd>
                    </div>
                    {schedule.otherServices && (
                      <div>
                        <dt>{t("barangay.immunization.other")}</dt>
                        <dd><Data>{schedule.otherServices}</Data></dd>
                      </div>
                    )}
                  </dl>
                  <p className="bp-source">
                    <Data>{reportedLine([schedule])}</Data>
                  </p>
                </>
              ) : (
                <>
                  <dl className="bp-rows bp-rows--stacked">
                    <div>
                      <dt>{t("barangay.immunization.where")}</dt>
                      <dd>{schoolName(b.nearby.healthFacility.name)}</dd>
                    </div>
                    {["day", "vaccines", "bring", "confirmedBy"].map((k) => (
                      <div key={k}>
                        <dt>{t(`barangay.immunization.${k}`)}</dt>
                        <dd>{t("barangay.notYetConfirmed")}</dd>
                      </div>
                    ))}
                  </dl>
                  <p className="bp-callout">{t("barangay.immunization.note")}</p>
                  <p className="bp-checked">{t("barangay.immunization.checked")}</p>
                </>
              )}
            </section>

            {/* ---------------- Land and land values ---------------- */}
            <section id="land" aria-labelledby="land-title">
              {heading("land", t("barangay.land.heading"))}
              <p>{t("barangay.land.intro")}</p>
              {zonal.matched ? (
                <div className="table-scroll bp-table" role="region" aria-label={fill(t("barangay.land.table.caption"), { name })} tabIndex={0}>
                  <table>
                    <caption className="sr-only">{T("barangay.land.table.caption", { name })}</caption>
                    <thead>
                      <tr>
                        <th scope="col">{t("barangay.land.table.class")}</th>
                        <th scope="col" className="num">
                          {fill(t("barangay.land.table.here"), { name })}
                        </th>
                        <th scope="col" className="num">
                          {t("barangay.land.table.town")}
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {classes.map((c) => (
                        <tr key={c}>
                          <th scope="row">{t(`barangay.land.${c}`)}</th>
                          <td className="num">{landCell(zonal[c])}</td>
                          <td className="num"><Money amount={townZonal[c].median} /></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p>{fill(t("barangay.land.empty"), { name })}</p>
              )}
              {zonal.note && (
                <p className="bp-source">
                  <Data>{fill(t("barangay.land.note"), { note: zonal.note.replace(/^Not matched;\s*/i, "").replace(/\.$/, "") })}</Data>
                </p>
              )}
              <p className="bp-source">{t("barangay.land.source")}</p>
              {checked(b.lastChecked.zonalValues)}
            </section>

            {/* ---------------- Hazards ---------------- */}
            <section id="hazards" aria-labelledby="hazards-title">
              {heading("hazards", t("barangay.hazards.heading"))}
              <p>
                {rich("barangay.hazards.intro", {
                  date: b.lastChecked.hazards ? date(b.lastChecked.hazards) : t("barangay.notYetVerified"),
                })}
              </p>
              <HazardMaps barangay={b} others={others} />
              <div className="table-scroll bp-table" role="region" aria-label={fill(t("barangay.hazards.table.caption"), { name })} tabIndex={0}>
                <table>
                  <caption className="sr-only">{T("barangay.hazards.table.caption", { name })}</caption>
                  <thead>
                    <tr>
                      <th scope="col">{t("barangay.hazards.table.hazard")}</th>
                      <th scope="col">{t("barangay.hazards.table.level")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {hazardRows.map((h) => {
                      const tone = hazardTone(h.level);
                      return (
                        <tr key={h.key}>
                          <th scope="row">{t(`barangay.hazards.item.${h.key}`)}</th>
                          <td className={`bp-level bp-level--${tone}`}>
                            <span className="bp-dot" aria-hidden="true" />
                            <Data>
                              {levelText(h.level)}
                              {h.key === "groundShaking" && h.detail ? `, ${t("barangay.hazards.upTo")} ${detailText(h.detail)}` : ""}
                            </Data>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              {anyNotReported && <p className="bp-source">{t("barangay.hazards.notReported")}</p>}
              <p>
                {fill(t("barangay.hazards.fault"), { fault: faultText(b.hazards.nearestActiveFault) })}
              </p>
              <p>
                <ExternalLink href={b.hazards.fullReport.url}>{t("barangay.hazards.report")}</ExternalLink>
              </p>
              {checked(b.lastChecked.hazards)}
            </section>

            {/* ---------------- Projects ---------------- */}
            <section id="projects" aria-labelledby="projects-title">
              {heading("projects", mark(t("barangay.projects.heading")))}
              <p className="bp-callout">{t("barangay.projects.soon")}</p>
            </section>

            {/* ---------------- At a glance ---------------- */}
            <section id="glance" aria-labelledby="glance-title">
              {heading("glance", t("barangay.glance.heading"))}
              <dl className="bp-rows bp-rows--stacked">
                <div>
                  <dt>{fill(t("barangay.glance.population"), { year: b.population.year })}</dt>
                  <dd>{full.format(b.population.count)}</dd>
                </div>
                <div>
                  <dt>{t("barangay.glance.share")}</dt>
                  <dd>{pct1(b.population.shareOfTown)}</dd>
                </div>
                <div>
                  <dt>{t("barangay.glance.urbanRural")}</dt>
                  <dd>{t(`barangay.glance.${b.urbanRural}`)}</dd>
                </div>
                <div>
                  <dt>{t("barangay.glance.former")}</dt>
                  <dd>{b.formerName ?? <Dash label={t("barangay.none")} />}</dd>
                </div>
                <div>
                  <dt>{t("barangay.glance.psgc")}</dt>
                  <dd>{b.psgc}</dd>
                </div>
                <div>
                  <dt>{t("barangay.glance.elevation")}</dt>
                  <dd>{fill(t("barangay.glance.elevationValue"), { m: Math.round(b.location.elevationM) })}</dd>
                </div>
                <div>
                  <dt>{mark(t("barangay.glance.sitios"))}</dt>
                  <dd>
                    {sitios.length ? (
                      mark(fill(t("barangay.glance.sitiosCount"), { n: sitios.length }))
                    ) : (
                      <Dash label={t("barangay.glance.sitiosMissing")} />
                    )}
                  </dd>
                </div>
              </dl>
              {checked(b.lastChecked.profile)}
            </section>

            {/* ---------------- Sources ---------------- */}
            <section id="sources" aria-labelledby="sources-title">
              {heading("sources", t("barangay.sources.heading"))}
              <p>{t("barangay.sources.intro")}</p>
              <ul className="bp-sources">
                <li>{t("barangay.sources.population")}</li>
                <li>
                  {rich("barangay.sources.hazards", {
                    hazardhunter: <ExternalLink href="https://hazardhunter.georisk.gov.ph/">HazardHunterPH</ExternalLink>,
                  })}
                </li>
                {noahMaps.maps[b.slug] ? (
                  <li>
                    {rich("barangay.sources.noah", {
                      noah: <ExternalLink href="https://noah.up.edu.ph/">Project NOAH</ExternalLink>,
                      odbl: <ExternalLink href="https://opendatacommons.org/licenses/odbl/1-0/">ODbL</ExternalLink>,
                    })}
                  </li>
                ) : (
                  <li>
                    {rich("barangay.sources.mgb", {
                      georisk: <ExternalLink href="https://www.georisk.gov.ph/">GeoRiskPH</ExternalLink>,
                    })}
                  </li>
                )}
                {noahMaps.maps[b.slug] && (
                  <li>
                    {rich("barangay.sources.terrain", {
                      terrain: <ExternalLink href="https://registry.opendata.aws/terrain-tiles/">Mapzen / AWS Open Data</ExternalLink>,
                    })}
                  </li>
                )}
                <li>
                  {rich("barangay.sources.boundaries", {
                    hdx: <ExternalLink href="https://data.humdata.org/dataset/cod-ab-phl">HDX</ExternalLink>,
                    ccby: <ExternalLink href="https://creativecommons.org/licenses/by/3.0/igo/">CC BY-IGO</ExternalLink>,
                  })}
                </li>
                <li>
                  {rich("barangay.sources.land", {
                    placecheck: <ExternalLink href="https://placecheck.bettergov.ph/">PlaceCheck</ExternalLink>,
                  })}
                </li>
                <li>{t("barangay.sources.officials")}</li>
                <li>{t("barangay.sources.hall")}</li>
                {(notes("living").length > 0 || notes("history").length > 0) && <li>{t("barangay.sources.notes")}</li>}
              </ul>
            </section>

            {/* ---------------- Page foot ---------------- */}
            <nav className="bp-pager" aria-label={t("barangay.foot.label")}>
              <Link to={`/government/barangays/${prev.slug}`} rel="prev">
                <span className="bp-pager__label">
                  <Icon name="arrow-left" size={16} />
                  {mark(t("barangay.foot.prev"))}
                </span>
                <span className="bp-pager__name">{prev.name}</span>
              </Link>
              <Link to={`/government/barangays/${next.slug}`} rel="next" className="bp-pager__next">
                <span className="bp-pager__label">
                  {mark(t("barangay.foot.next"))}
                  <Icon name="arrow-right" size={16} />
                </span>
                <span className="bp-pager__name">{next.name}</span>
              </Link>
            </nav>
          </article>
        </div>
      </div>

      <NodeBand />
      <Hotlines />
      <UnofficialNote />
    </>
  );
}
