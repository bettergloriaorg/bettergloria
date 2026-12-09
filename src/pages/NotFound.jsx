// Shown for any address that is not a real page. This component only draws the
// page; the real "404 Not Found" status comes from the host (see
// scripts/make-route-files.mjs), because a React page cannot set an HTTP status.
//
// On load, focus moves to the heading so screen reader and keyboard users land
// on the explanation instead of at the top of the header navigation.

import { useEffect, useRef, useState } from "react";
import Seo from "../components/layout/Seo.jsx";
import NodeBand from "../components/home/NodeBand.jsx";
import Hotlines from "../components/home/Hotlines.jsx";
import UnofficialNote from "../components/home/UnofficialNote.jsx";
import { LocalLink as Link } from "../components/ui/LocalLink.jsx";
import Icon from "../components/ui/Icon.jsx";
import { T, useT } from "../lib/I18n.jsx";
import { fill } from "../lib/i18n.js";

const ISSUES_URL = "https://github.com/bettergloriaorg/bettergloria/issues/new";

// A shortcut becomes a link only when its page exists (ready: true), so this
// page never sends someone to another dead end.
const shortcuts = [
  { id: "shared.nav.home", to: "/", ready: true },
  { id: "home.browse.services.label", to: "/services", ready: false },
  { id: "home.browse.hotlines.label", to: "/hotlines", ready: true },
  { id: "home.browse.barangays.label", to: "/government/barangays", ready: true },
  { id: "home.browse.about.label", to: "/about-gloria", ready: true },
].filter((s) => s.ready);

export default function NotFound() {
  const t = useT();
  const headingRef = useRef(null);

  // The long example does not fit in the narrow search box on a phone, so the
  // phone gets the short one, as in the design.
  const [narrow, setNarrow] = useState(
    () => window.matchMedia("(max-width: 39.99em)").matches
  );
  useEffect(() => {
    const query = window.matchMedia("(max-width: 39.99em)");
    const update = (e) => setNarrow(e.matches);
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    headingRef.current?.focus();
  }, []);

  // The bad address and where the visitor came from, so they do not have to
  // type anything. Read when the link is used, and not stored anywhere.
  const reportHref = () => {
    const values = {
      path: window.location.pathname,
      url: window.location.href,
      referrer: document.referrer || "-",
    };
    const params = new URLSearchParams({
      title: fill(t("notfound.issue.title"), values),
      body: fill(t("notfound.issue.body"), values),
    });
    return `${ISSUES_URL}?${params}`;
  };

  return (
    <>
      <Seo page="notFound" noindex />
      <section className="notfound">
        <div className="container">
          <div className="notfound__inner">
            <span className="notfound__badge" aria-hidden="true">
              <Icon name="compass" size={34} />
            </span>

            <div className="notfound__heading">
              <h1 className="type-h1" tabIndex={-1} ref={headingRef}>
                <T id="notfound.heading" />
              </h1>
              <p className="type-body-l">
                <T id="notfound.body" />
              </p>
            </div>

            {/* Placeholder, like the search on the home page: it does nothing
                yet and must be wired up or removed before launch. */}
            <form
              className="notfound__search"
              role="search"
              onSubmit={(e) => e.preventDefault()}
            >
              <label htmlFor="notfound-search">
                <T id="home.hero.search.label" />
              </label>
              <div className="notfound__search-box">
                <Icon name="search" size={20} />
                <input
                  id="notfound-search"
                  type="search"
                  name="q"
                  placeholder={t(narrow ? "notfound.placeholderShort" : "home.hero.search.placeholder")}
                  autoComplete="off"
                />
                <button type="submit">
                  <T id="home.hero.search.button" />
                </button>
              </div>
            </form>

            <nav className="notfound__shortcuts" aria-labelledby="notfound-shortcuts">
              <p id="notfound-shortcuts">
                <T id="notfound.quick" />
              </p>
              <ul>
                {shortcuts.map((s) => (
                  <li key={s.to}>
                    <Link to={s.to}>
                      <T id={s.id} />
                      <Icon name="chevron-right" size={18} />
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>

            <div className="notfound__report">
              <span className="notfound__flag" aria-hidden="true">
                <Icon name="flag" size={18} />
              </span>
              <div className="notfound__report-text">
                <p className="notfound__report-title">
                  <T id="notfound.reportTitle" />
                </p>
                <p>
                  <T id="notfound.reportSub" />
                </p>
              </div>
              {/* The address is filled in when the link is used. */}
              <a
                className="notfound__report-button"
                href={ISSUES_URL}
                target="_blank"
                rel="noopener noreferrer"
                onClick={(e) => {
                  e.currentTarget.href = reportHref();
                }}
                onFocus={(e) => {
                  e.currentTarget.href = reportHref();
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.href = reportHref();
                }}
              >
                <T id="notfound.report" />
              </a>
            </div>
          </div>
        </div>
      </section>
      <NodeBand />
      <Hotlines />
      <UnofficialNote />
    </>
  );
}
