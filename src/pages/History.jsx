// "History of Gloria", at /about-gloria/history, built from the "History —
// Desktop" frame in bettergloria.pen.
//
// Dates, the barrio list and source links are in src/data/history.json. Every
// sentence is in src/data/en/history.json (Tagalog beside it in
// src/data/tl/history.json). The renamed barrios come from the barangay data,
// the same as on the About Gloria page.
//
// The page is not marked as translated (<Seo translated={false} />) until the
// Tagalog text is reviewed. Until then a Tagalog visitor sees English, marked
// lang="en", and the page's search address stays the English one.

import { useEffect, useState } from "react";
import Seo from "../components/layout/Seo.jsx";
import NodeBand from "../components/home/NodeBand.jsx";
import Hotlines from "../components/home/Hotlines.jsx";
import UnofficialNote from "../components/home/UnofficialNote.jsx";
import { LocalLink as Link } from "../components/ui/LocalLink.jsx";
import ExternalLink from "../components/ui/ExternalLink.jsx";
import Icon from "../components/ui/Icon.jsx";
import { T, useT, useRich, useLang } from "../lib/I18n.jsx";
import { formatCheckDate } from "../lib/hotlines.js";
import { PAGE_PATHS } from "../routes.js";
import history from "../data/history.json";
import barangayIndex from "../data/barangays/index.json";

// A link or box appears only when what it leads to exists, the same rule as the
// other pages.
// Names in the renamed table become links by themselves once barangay pages are added to src/routes.js.
const BARANGAY_PAGES_READY = PAGE_PATHS.some((p) => p.startsWith("/government/barangays/"));
const CORRECTION_FORM_READY = false; // the "Send a correction" box

const renamed = barangayIndex.barangays
  .filter((b) => b.formerName)
  .sort((a, b) => a.formerName.localeCompare(b.formerName));

// The sections of the article: [id used in the address, text id of the heading].
// The ids stay in English so a shared link works in either language.
const sections = [
  ["key-dates", "history.keydates.heading"],
  ["from-tambong-to-maligaya", "history.settlement.heading"],
  ["becoming-a-town", "history.town.heading"],
  ["the-name", "history.name.heading"],
  ["the-early-years", "history.early.heading"],
  ["new-names", "history.renamed.heading"],
  ["sources", "history.sources.heading"],
];

// Tells which section the reader is in, for the "On this page" list. A section
// counts as current while it overlaps the top third of the window; the last
// section counts once the reader reaches the bottom of the page.
function useCurrentSection() {
  const [current, setCurrent] = useState(sections[0][0]);

  useEffect(() => {
    const update = () => {
      const bottom = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4;
      if (bottom) return setCurrent(sections[sections.length - 1][0]);
      const line = window.innerHeight / 3;
      let found = sections[0][0];
      for (const [id] of sections) {
        const el = document.getElementById(id);
        if (el && el.getBoundingClientRect().top <= line) found = id;
      }
      setCurrent(found);
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, []);

  return current;
}

export default function History() {
  const t = useT();
  const lang = useLang();
  const { rich } = useRich();
  const current = useCurrentSection();

  return (
    <>
      <Seo page="history" translated={false} />
      <div>
        {/* ---------------- Page intro ---------------- */}
        <section className="history-page__intro" aria-labelledby="history-page-title">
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
                  <Link to="/about-gloria">
                    <T id="about.heading" />
                  </Link>
                  <Icon name="chevron-right" size={14} />
                </li>
                <li aria-current="page">
                  <T id="history.title" />
                </li>
              </ol>
            </nav>
            <div className="history-page__title-block">
              <h1 id="history-page-title" className="about-h1">
                <T id="history.title" />
              </h1>
              <p className="about-lede">
                <T id="history.lede" />
              </p>
              <p className="history-page__meta">
                {history.lastChecked && (
                  <>
                    {rich("history.checked", {
                      date: <time dateTime={history.lastChecked}>{formatCheckDate(history.lastChecked, lang)}</time>,
                    })}
                    {" · "}
                  </>
                )}
                <T id="history.basedOn" />
              </p>
            </div>
          </div>
        </section>

        {/* ---------------- Rail and article ---------------- */}
        <div className="container history-page__body">
          <aside className="history-page__rail">
            <nav className="history-page__toc" aria-label={t("history.onpage.label")}>
              <p className="history-page__toc-label" aria-hidden="true">
                <T id="history.onpage.label" />
              </p>
              <ul>
                {sections.map(([id, text]) => (
                  <li key={id}>
                    <a href={`#${id}`} aria-current={current === id ? "true" : undefined}>
                      <T id={text} />
                    </a>
                  </li>
                ))}
              </ul>
            </nav>
            <Link className="button button--outline" to="/about-gloria">
              <Icon name="arrow-left" size={16} />
              <T id="history.back" />
            </Link>
          </aside>

          <article className="history-page__article">
            <section id="key-dates" className="history-page__section" aria-labelledby="key-dates-title">
              <h2 id="key-dates-title" className="history-page__h2">
                <T id="history.keydates.heading" />
              </h2>
              <dl className="keydates">
                {history.events.map((e) => (
                  <div className="keydates__row" key={e.id}>
                    <dt>
                      {e.dateTime ? (
                        <time dateTime={e.dateTime}>
                          <T id={`history.event.${e.id}.date`} />
                        </time>
                      ) : (
                        <T id={`history.event.${e.id}.date`} />
                      )}
                    </dt>
                    <dd>
                      <T id={`history.keydates.${e.id}`} />
                    </dd>
                  </div>
                ))}
              </dl>
            </section>

            <section
              id="from-tambong-to-maligaya"
              className="history-page__section"
              aria-labelledby="settlement-title"
            >
              <h2 id="settlement-title" className="history-page__h2">
                <T id="history.settlement.heading" />
              </h2>
              <p>
                <T id="history.settlement.p1" />
              </p>
              <p>
                <T id="history.settlement.p2" />
              </p>
            </section>

            <section id="becoming-a-town" className="history-page__section" aria-labelledby="town-title">
              <h2 id="town-title" className="history-page__h2">
                <T id="history.town.heading" />
              </h2>
              <p>
                <T id="history.town.p1" />
              </p>
              <div className="barrio-box">
                <h3 id="barrio-list-title" className="barrio-box__title">
                  <T id="history.town.barrios.title" />
                </h3>
                <ul className="barrio-box__list" aria-labelledby="barrio-list-title">
                  {history.barrios.map((name) => (
                    <li key={name}>{name}</li>
                  ))}
                </ul>
              </div>
              <p>
                <T id="history.town.p2" />
              </p>
              <p>
                <T id="history.town.p3" />
              </p>
              <p>
                <T id="history.town.p4" />
              </p>
            </section>

            <section id="the-name" className="history-page__section" aria-labelledby="name-title">
              <h2 id="name-title" className="history-page__h2">
                <T id="history.name.heading" />
              </h2>
              <p>
                <T id="history.name.p1" />
              </p>
            </section>

            <section id="the-early-years" className="history-page__section" aria-labelledby="early-title">
              <h2 id="early-title" className="history-page__h2">
                <T id="history.early.heading" />
              </h2>
              <p>
                <T id="history.early.p1" />
              </p>
              <p>
                <T id="history.early.p2" />
              </p>
              <p>
                <T id="history.early.p3" />
              </p>
            </section>

            <section id="new-names" className="history-page__section" aria-labelledby="renamed-heading">
              <h2 id="renamed-heading" className="history-page__h2">
                <T id="history.renamed.heading" />
              </h2>
              <p>
                <T id="history.renamed.intro" />
              </p>
              <div className="table-scroll" role="region" aria-labelledby="renamed-heading" tabIndex={0}>
                <table className="renamed">
                  <thead>
                    <tr>
                      <th scope="col">
                        <T id="history.renamed.former" />
                      </th>
                      <th scope="col">
                        <T id="history.renamed.present" />
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {renamed.map((b) => (
                      <tr key={b.slug}>
                        <th scope="row">{b.formerName}</th>
                        <td>{BARANGAY_PAGES_READY ? <Link to={`/government/barangays/${b.slug}`}>{b.name}</Link> : b.name}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p>
                <T id="history.renamed.outro" />
              </p>
            </section>

            <section id="sources" className="history-page__section" aria-labelledby="sources-title">
              <h2 id="sources-title" className="history-page__h2">
                <T id="history.sources.heading" />
              </h2>
              <ul className="history-sources">
                {history.sources.map((s) => (
                  <li key={s.id}>
                    {s.url ? (
                      <ExternalLink href={s.url}>
                        <T id={`history.sources.${s.id}.title`} />
                      </ExternalLink>
                    ) : (
                      <span className="history-sources__name">
                        <T id={`history.sources.${s.id}.title`} />
                      </span>
                    )}
                    <span className="history-sources__note">
                      <T id={`history.sources.${s.id}.note`} />
                    </span>
                  </li>
                ))}
              </ul>
              {CORRECTION_FORM_READY && (
                <div className="report-box">
                  <p>
                    <T id="history.report.text" />
                  </p>
                  <Link className="button button--outline" to="/contact">
                    <T id="history.report.button" />
                  </Link>
                </div>
              )}
            </section>
          </article>
        </div>
      </div>

      <NodeBand />
      <Hotlines />
      <UnofficialNote />
    </>
  );
}
