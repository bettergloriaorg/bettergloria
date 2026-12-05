// The emergency strip, right under the hero. Plain text and real tel: links,
// so it works on a weak connection and can be called in one tap.
//
// Data comes from src/data/hotlines.json: one entry per department, each with
// a list of numbers. An entry that is not marked verified is never shown, so
// an unconfirmed number cannot reach the page.

import { LocalLink as Link } from "../ui/LocalLink.jsx";
import data from "../../data/hotlines.json";
import { T, useT, useLang } from "../../lib/I18n.jsx";
import Icon from "../ui/Icon.jsx";

// The "All hotlines and offices" link appears once that page exists.
const ALL_HOTLINES_PAGE_READY = false;

const hotlines = data.hotlines.filter((h) => h.verified === true);

// The oldest check date among the shown entries, so the page never claims
// a fresher check than the oldest number it shows.
const oldestCheck = hotlines.map((h) => h.lastChecked).sort()[0];

function formatDate(isoDate, lang) {
  return new Date(isoDate + "T00:00:00Z").toLocaleDateString(
    lang === "tl" ? "fil-PH" : "en-PH",
    { dateStyle: "long", timeZone: "UTC" }
  );
}

export default function Hotlines() {
  const t = useT();
  const lang = useLang();

  if (hotlines.length === 0) return null;

  return (
    <section className="hotlines" aria-labelledby="hotlines-heading">
      <div className="container">
        <div className="hotlines__head">
          <div className="hotlines__title">
            <span className="hotlines__badge" aria-hidden="true">
              <Icon name="phone-call" size={20} />
            </span>
            <h2 id="hotlines-heading" className="type-h2 hotlines__heading">
              <T id="home.hotlines.heading" />
            </h2>
          </div>
          {ALL_HOTLINES_PAGE_READY && (
            <Link to="/hotlines" className="hotlines__all">
              <T id="home.hotlines.all" />
              <Icon name="arrow-right" size={18} />
            </Link>
          )}
        </div>

        <ul className="hotlines__grid">
          {hotlines.map((h) => {
            const label = t(`home.hotlines.service.${h.service}`);
            return (
              <li className="hotlines__box" key={h.id}>
                <p className="hotlines__service">
                  <T id={`home.hotlines.service.${h.service}`} />
                </p>
                <ul className="hotlines__numbers">
                  {h.numbers.map((n) => (
                    <li key={n}>
                      {/* The visible text is the number. The accessible name
                          says who it calls. */}
                      <a
                        href={`tel:${n}`}
                        aria-label={`${t("home.hotlines.call")} ${label}, ${n}`}
                      >
                        <Icon name="phone" size={18} />
                        <span>{n}</span>
                        <span className="hotlines__call" aria-hidden="true">
                          <Icon name="phone" size={18} />
                        </span>
                      </a>
                    </li>
                  ))}
                </ul>
              </li>
            );
          })}
        </ul>

        <p className="source-note">
          <T id="home.hotlines.source" />:{" "}
          <a href={hotlines[0].source}>gloria.gov.ph</a>.{" "}
          <T id="home.hotlines.lastChecked" />:{" "}
          <time dateTime={oldestCheck}>{formatDate(oldestCheck, lang)}</time>.
        </p>
      </div>
    </section>
  );
}
