// "About Gloria": the town's facts, history, population, poverty, land and
// finances, built from the "About Gloria — Desktop" frame in bettergloria.pen.
//
// Every number comes from src/data/gloria.json (generated from the data sheet;
// see src/data/README.md) or from src/data/history.json, never typed in here,
// so a refreshed sheet updates the page. Sentences are templates in
// src/data/en/about.json with {placeholders} that fill() replaces.
//
// The page is translated (<Seo translated />). Strings still pending a Tagalog
// translation fall back to English and are marked lang="en" by the I18n helpers.
// The timeline and the history sources take their text from
// src/data/en/history.json; the dates and links stay in src/data/history.json.

import Seo from "../components/layout/Seo.jsx";
import NodeBand from "../components/home/NodeBand.jsx";
import Hotlines from "../components/home/Hotlines.jsx";
import UnofficialNote from "../components/home/UnofficialNote.jsx";
import { LocalLink as Link } from "../components/ui/LocalLink.jsx";
import ExternalLink from "../components/ui/ExternalLink.jsx";
import Icon from "../components/ui/Icon.jsx";
import Timeline from "../components/about/Timeline.jsx";
import PopulationChart from "../components/about/PopulationChart.jsx";
import HouseholdsChart from "../components/about/HouseholdsChart.jsx";
import PovertyChart from "../components/about/PovertyChart.jsx";
import TreeLossChart, { peak } from "../components/about/TreeLossChart.jsx";
import { useT } from "../lib/I18n.jsx";
import { fill } from "../lib/i18n.js";
import { formatCheckDate } from "../lib/hotlines.js";
import gloria from "../data/gloria.json";
import { PAGE_PATHS } from "../routes.js";
import barangayIndex from "../data/barangays/index.json";
import history from "../data/history.json";

// A link or button to another page appears only when that page exists, the
// same rule as the home page. Flip a flag when its page is built. The
// addresses below are guesses to confirm against the sitemap at that time.
const HISTORY_PAGE_READY = true; // "Read the full history of Gloria" (/about-gloria/history)
// Barangay names become links by themselves once barangay pages are added to src/routes.js.
const BARANGAY_PAGES_READY = PAGE_PATHS.some((p) => p.startsWith("/government/barangays/"));
const BARANGAY_INDEX_READY = PAGE_PATHS.includes("/government/barangays"); // "Compare all barangays"
const HAZARDS_PAGE_READY = false; // "Hazards by barangay"
const INCOME_PAGE_READY = false; // "See income since 2009"

const full = new Intl.NumberFormat("en-US");
const pct0 = (x) => `${Math.round(x * 100)}%`;
const pct2 = (x) => `${(x * 100).toFixed(2)}%`;
const join = (names) => names.join(" and ");
const round100 = (n) => full.format(Math.round(n / 100) * 100);

const { town, census, income, poverty, environment, summary, sources, lastChecked } = gloria;
const censusRows = census.rows;
const firstCensus = censusRows[0];
const lastCensus = censusRows[censusRows.length - 1];
const hh1990 = censusRows.find((r) => r.year === 1990);
const census2020Index = censusRows.findIndex((r) => r.year === 2020);
const census2020 = censusRows[census2020Index];
const census2015 = censusRows[census2020Index - 1];
const formerNames = barangayIndex.barangays
  .filter((b) => b.formerName)
  .sort((a, b) => a.formerName.localeCompare(b.formerName));
const barangayNames = barangayIndex.barangays.map((b) => b.name);
const lastPovertyRow = poverty.rows[poverty.rows.length - 1];
const firstPovertyRow = poverty.rows[0];
// Latest full year of income (2025 is marked preliminary).
const incomeYear = income.rows.filter((r) => !r.preliminary).at(-1);
const incomeTotal = incomeYear.annualRegularIncome;

// The sources that come from the sheet and the two data sets that carry their
// own link. The history sources are added inside the page, where their text can
// be translated.
const dataSources = [
  ...sources.map((s) => ({ title: s.title, label: s.label, url: s.url })),
  { title: "Bureau of Local Government Finance", label: "Annual regular income, 2009–2025", url: income.sourceUrl },
  { title: "Philippine Statistics Authority", label: "City and municipal poverty estimates, 2018–2023", url: poverty.sourceUrl },
];

// Sections for the "On this page" list: [id, text id].
const sections = [
  ["history", "about.history.heading"],
  ["people", "about.people.heading"],
  ["poverty", "about.poverty.heading"],
  ["land", "about.land.heading"],
  ["barangays", "about.barangays.heading"],
  ["finance", "about.finance.heading"],
  ["sources", "about.sources.heading"],
];

export default function About() {
  const t = useT();
  const T = (id, values) => fill(t(id), values);

  // Every source on the page: the history ones, then the data ones.
  const sourceList = [
    ...history.sources.map((s) => ({
      title: t(`history.sources.${s.id}.title`),
      label: t(`history.sources.${s.id}.note`),
      url: s.url,
    })),
    ...dataSources,
  ];

  const checkedDates = [
    ["about.sources.checked.town", lastChecked.town],
    ["about.sources.checked.hazards", summary.hazards.checked],
  ].filter(([, date]) => date);

  const hazards = summary.hazards;
  const growth = lastCensus.yearlyGrowthSincePrevious;

  return (
    <>
      <Seo page="aboutGloria" />
      <div>
        {/* ---------------- Intro ---------------- */}
        <section className="about-intro container" aria-labelledby="about-title">
          <nav className="breadcrumb" aria-label={t("shared.breadcrumb.label")}>
            <ol>
              <li>
                <Link to="/">{t("shared.nav.home")}</Link>
                <Icon name="chevron-right" size={14} />
              </li>
              <li aria-current="page">{t("about.heading")}</li>
            </ol>
          </nav>

          <div className="about-intro__top">
            <h1 id="about-title" className="about-h1">
              {t("about.heading")}
            </h1>
            <p className="about-lede">
              {T("about.lede", {
                barangays: town.barangayCount,
                population: full.format(town.population2024),
              })}
            </p>
          </div>

          <dl className="facts" aria-label={t("about.facts.label")}>
            <div className="fact">
              <dt>{t("about.fact.founding.label")}</dt>
              <dd className="fact__value">{t("about.fact.founding.value")}</dd>
              <dd className="fact__note">{t("about.fact.founding.note")}</dd>
            </div>
            <div className="fact">
              <dt>{t("about.fact.population.label")}</dt>
              <dd className="fact__value">{full.format(town.population2024)}</dd>
              <dd className="fact__note">{t("about.fact.population.note")}</dd>
            </div>
            <div className="fact">
              <dt>{t("about.fact.households.label")}</dt>
              <dd className="fact__value">{full.format(lastCensus.households)}</dd>
              <dd className="fact__note">
                {T("about.fact.households.note", { size: lastCensus.averageHouseholdSize.toFixed(2) })}
              </dd>
            </div>
            <div className="fact">
              <dt>{t("about.fact.barangays.label")}</dt>
              <dd className="fact__value">{town.barangayCount}</dd>
              <dd className="fact__note">{T("about.fact.barangays.note", { count: formerNames.length })}</dd>
            </div>
            <div className="fact">
              <dt>{t("about.fact.land.label")}</dt>
              <dd className="fact__value">{T("about.fact.land.value", { area: town.landAreaKm2 })}</dd>
              <dd className="fact__note">{town.coast}</dd>
            </div>
          </dl>

          <nav className="on-page" aria-label={t("about.onthispage.label")}>
            <p className="on-page__label" aria-hidden="true">
              {t("about.onthispage.label")}
            </p>
            <ul>
              {sections.map(([id, text]) => (
                <li key={id}>
                  <a href={`#${id}`}>{t(text)}</a>
                </li>
              ))}
            </ul>
          </nav>
        </section>

        {/* ---------------- History ---------------- */}
        <section id="history" className="about-band about-band--sunken" aria-labelledby="history-title">
          <div className="container about-stack">
            <h2 id="history-title" className="about-h2">
              {t("about.history.heading")}
            </h2>
            <div className="history">
              <Timeline label={t("about.history.timeline.label")} />
              <div className="history__aside">
                <div className="about-card">
                  <h3 className="about-card__title">{t("about.history.name.title")}</h3>
                  <p>{t("about.history.name.body")}</p>
                </div>
                <div className="about-card">
                  <h3 id="renamed-title" className="about-card__title">
                    {t("about.history.renamed.title")}
                  </h3>
                  <div className="table-scroll" role="region" aria-labelledby="renamed-title" tabIndex={0}>
                    <table className="renamed">
                      <thead>
                        <tr>
                          <th scope="col">{t("about.history.renamed.former")}</th>
                          <th scope="col">{t("about.history.renamed.present")}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {formerNames.map((b) => (
                          <tr key={b.slug}>
                            <th scope="row">{b.formerName}</th>
                            <td>{b.name}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            </div>
            {HISTORY_PAGE_READY && (
              <Link className="button button--outline" to="/about-gloria/history">
                {t("about.history.link")}
                <Icon name="arrow-right" size={18} />
              </Link>
            )}
          </div>
        </section>

        {/* ---------------- Population and households ---------------- */}
        <section id="people" className="about-band" aria-labelledby="people-title">
          <div className="container about-stack">
            <div className="about-heading">
              <h2 id="people-title" className="about-h2">
                {t("about.people.heading")}
              </h2>
              <p>
                {T("about.people.body", {
                  first: full.format(firstCensus.population),
                  firstYear: firstCensus.year,
                  last: full.format(lastCensus.population),
                  lastYear: lastCensus.year,
                  hhFirst: full.format(hh1990.households),
                  hhLast: full.format(lastCensus.households),
                })}
              </p>
            </div>
            <div className="people-grid">
              <PopulationChart />
              <div className="people-side">
                <div className="about-card about-card--sunken">
                  <HouseholdsChart />
                </div>
                {growth !== null && (
                  <div className="growth">
                    <p className="growth__label">
                      {T("about.people.growth.label", { from: census2020.year, to: lastCensus.year })}
                    </p>
                    <p className="growth__value">{pct2(growth)}</p>
                    <p className="growth__note">
                      {T("about.people.growth.note", {
                        previous: pct2(census2020.yearlyGrowthSincePrevious),
                        previousFrom: census2015.year,
                        from: census2020.year,
                      })}
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* ---------------- Poverty ---------------- */}
        <section id="poverty" className="about-band about-band--sunken" aria-labelledby="poverty-title">
          <div className="container poverty">
            <div className="about-heading">
              <h2 id="poverty-title" className="about-h2">
                {t("about.poverty.heading")}
              </h2>
              <p>
                {T("about.poverty.body", {
                  latest: `${(lastPovertyRow.incidence * 100).toFixed(1)}%`,
                  latestYear: lastPovertyRow.year,
                  first: `${(firstPovertyRow.incidence * 100).toFixed(1)}%`,
                  firstYear: firstPovertyRow.year,
                })}
              </p>
            </div>
            <div className="about-card about-card--chart">
              <PovertyChart />
            </div>
          </div>
        </section>

        {/* ---------------- Land and environment ---------------- */}
        <section id="land" className="about-band" aria-labelledby="land-title">
          <div className="container about-stack">
            <div className="about-heading">
              <h2 id="land-title" className="about-h2">
                {t("about.land.heading")}
              </h2>
              <p>
                {T("about.land.body", {
                  below: summary.barangaysBelow40m,
                  total: town.barangayCount,
                })}
              </p>
            </div>

            <div className="land-cards">
              <div className="about-card land-card">
                <h3 className="land-card__title">
                  <Icon name="tree-pine" size={20} />
                  {t("about.land.tree.title")}
                </h3>
                <p className="land-card__value">
                  <span>{full.format(environment.treeCoverLostHa2001to2025)}</span>
                  <span className="land-card__unit">{t("about.land.tree.unit")}</span>
                </p>
                <p>
                  {T("about.land.tree.body", {
                    share: pct0(environment.shareOf2000TreeCoverLost),
                    base: full.format(environment.treeCover2000Ha),
                    peak: full.format(peak.lostHa),
                    peakYear: peak.year,
                  })}
                </p>
                <TreeLossChart />
              </div>

              <div className="about-card land-card">
                <h3 className="land-card__title">
                  <Icon name="moon-star" size={20} />
                  {t("about.land.sky.title")}
                </h3>
                <p className="land-card__value">
                  <span>{environment.nightSky.bortle}</span>
                  <span className="land-card__unit">{t("about.land.sky.unit")}</span>
                </p>
                <p>
                  {T("about.land.sky.body", {
                    label: environment.nightSky.bortleLabel,
                    sqm: environment.nightSky.sqmMagPerArcsec2,
                  })}
                </p>
                <p>{T("about.land.sky.why", { milkyWay: environment.nightSky.milkyWay })}</p>
                <p className="source-note">
                  {T("about.land.sky.source", { estimated: environment.nightSky.estimated })}
                </p>
              </div>

              <div className="about-card land-card">
                <h3 className="land-card__title">
                  <Icon name="leaf" size={20} />
                  {t("about.land.carbon.title")}
                </h3>
                <p className="land-card__value">
                  <span>{full.format(environment.carbon.netApproxTCo2ePerYear)}</span>
                  <span className="land-card__unit">{t("about.land.carbon.unit")}</span>
                </p>
                <p>
                  {T("about.land.carbon.body", {
                    removed: round100(environment.carbon.removedTCo2ePerYear),
                    emitted: round100(environment.carbon.emittedTCo2ePerYear),
                  })}{" "}
                  {environment.carbon.isNetSink && t("about.land.carbon.sink")}
                </p>
                <p>{t("about.land.carbon.why")}</p>
                <p className="source-note">{t("about.land.carbon.source")}</p>
              </div>
            </div>

            <aside className="hazards" aria-labelledby="hazards-title">
              <span className="hazards__badge" aria-hidden="true">
                <Icon name="triangle-alert" size={24} />
              </span>
              <div className="hazards__text">
                <h3 id="hazards-title" className="about-card__title">
                  {t("about.land.hazards.title")}
                </h3>
                <p>
                  {T("about.land.hazards.body", {
                    total: town.barangayCount,
                    intensity: hazards.groundShakingIntensity,
                    liquefaction: hazards.liquefactionHigh,
                    landslide: join(hazards.landslideHigh),
                    flood: join(hazards.floodModerate),
                  })}
                </p>
                <p className="source-note">
                  {T("about.land.hazards.caveat", {
                    flood: join(hazards.floodModerate),
                    date: formatCheckDate(hazards.checked, "en"),
                  })}
                </p>
              </div>
              {HAZARDS_PAGE_READY && (
                <Link className="button button--outline" to="/government/barangays#hazards">
                  {t("about.land.hazards.button")}
                  <Icon name="arrow-right" size={16} />
                </Link>
              )}
            </aside>
          </div>
        </section>

        {/* ---------------- Barangays ---------------- */}
        <section id="barangays" className="about-band about-band--sunken" aria-labelledby="barangays-title">
          <div className="container about-stack">
            <div className="barangays-head">
              <div className="about-heading">
                <h2 id="barangays-title" className="about-h2">
                  {t("about.barangays.heading")}
                </h2>
                <p>
                  {BARANGAY_PAGES_READY
                    ? t("about.barangays.bodyPages")
                    : T("about.barangays.body", {
                        count: barangayIndex.count,
                        urban: barangayIndex.urbanCount,
                        rural: barangayIndex.ruralCount,
                      })}
                </p>
              </div>
              {BARANGAY_INDEX_READY && (
                <Link className="button button--primary" to="/government/barangays">
                  {t("about.barangays.button")}
                  <Icon name="arrow-right" size={18} />
                </Link>
              )}
            </div>
            <ul className="barangay-list" aria-label={t("about.barangays.list")}>
              {barangayIndex.barangays.map((b) => (
                <li key={b.slug}>
                  {BARANGAY_PAGES_READY ? <Link to={`/government/barangays/${b.slug}`}>{b.name}</Link> : b.name}
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* ---------------- Town finances ---------------- */}
        <section id="finance" className="about-band" aria-labelledby="finance-title">
          <div className="container">
            <div className="finance">
              <div className="finance__figure">
                <p className="finance__label">{T("about.finance.label", { year: incomeYear.year })}</p>
                {/* The short form is for the eye. A screen reader gets the same amount in words, with "pesos" after the number, since it announces the peso sign as "P". */}
                <p className="finance__value">
                  <span aria-hidden="true">₱{(incomeTotal / 1e6).toFixed(1)}M</span>
                  <span className="sr-only">
                    {T("about.finance.amount.spoken", { amount: (incomeTotal / 1e6).toFixed(1) })}
                  </span>
                </p>
              </div>
              <div className="finance__text">
                <h2 id="finance-title" className="about-h2 about-h2--small">
                  {t("about.finance.heading")}
                </h2>
                <p>
                  {T("about.finance.body", {
                    year: incomeYear.year,
                    nta: pct0(incomeYear.shareFromIraNta),
                    local: pct0(incomeYear.locallySourcedRevenue / incomeTotal),
                  })}
                </p>
              </div>
              {INCOME_PAGE_READY && (
                <Link className="button button--outline" to="/transparency/income">
                  {t("about.finance.button")}
                  <Icon name="arrow-right" size={18} />
                </Link>
              )}
            </div>
          </div>
        </section>

        {/* ---------------- Sources ---------------- */}
        <section id="sources" className="about-sources container" aria-labelledby="sources-title">
          <h2 id="sources-title" className="about-h2">
            {t("about.sources.heading")}
          </h2>
          <ul className="source-list">
            {sourceList.map((s) => (
              <li key={s.title}>
                {s.url ? <ExternalLink href={s.url}>{s.title}</ExternalLink> : <span className="source-list__name">{s.title}</span>}
                <span className="source-list__detail">{s.label}</span>
              </li>
            ))}
          </ul>
          <p className="source-note">
            {t("about.sources.checked")}{" "}
            {checkedDates.map(([label, date], i) => (
              <span key={label}>
                {i > 0 && "; "}
                {t(label)} <time dateTime={date}>{formatCheckDate(date, "en")}</time>
              </span>
            ))}
            . {t("about.sources.noDate")}
          </p>
        </section>
      </div>

      <NodeBand />
      <Hotlines />
      <UnofficialNote />
    </>
  );
}
