// The hotlines page: every verified emergency number for Gloria, each a real
// tel: link with a large tap target, plus the source and the date it was last
// checked. Data comes from src/lib/hotlines.js, which only returns entries
// marked verified, so an unconfirmed number can never appear here.

import Seo from "../components/layout/Seo.jsx";
import ExternalLink from "../components/ui/ExternalLink.jsx";
import Icon from "../components/ui/Icon.jsx";
import { T, useT, useLang } from "../lib/I18n.jsx";
import { hotlines, oldestCheck, formatCheckDate } from "../lib/hotlines.js";

export default function HotlinesPage() {
  const t = useT();
  const lang = useLang();

  return (
    <>
      <Seo page="hotlines" />
      <div className="container section">
        <h1 className="type-h1">
          <T id="hotlines.heading" />
        </h1>
        <p className="type-body-l">
          <T id="hotlines.intro" />
        </p>
        <p className="hotline-urgent">
          <Icon name="siren" size={20} />
          <span>
            <T id="hotlines.urgent" />
          </span>
        </p>

        <ul className="hotline-list">
          {hotlines.map((h) => {
            const label = t(`home.hotlines.service.${h.service}`);
            return (
              <li className="hotline" key={h.id}>
                <h2 className="type-h3">{label}</h2>
                <p className="hotline__for">
                  <T id={`hotlines.for.${h.service}`} />
                </p>
                <ul className="hotline__numbers">
                  {h.numbers.map((n) => (
                    <li key={n}>
                      <a
                        href={`tel:${n}`}
                        aria-label={`${t("home.hotlines.call")} ${label}, ${n}`}
                      >
                        <Icon name="phone" size={20} />
                        <span>{n}</span>
                      </a>
                    </li>
                  ))}
                </ul>
              </li>
            );
          })}
        </ul>

        <h2 className="type-h3 hotline-more">
          <T id="hotlines.more.heading" />
        </h2>
        <p>
          <T id="hotlines.more.body" />
        </p>

        <p className="source-note">
          <T id="home.hotlines.source" />:{" "}
          <ExternalLink href={hotlines[0].source}>gloria.gov.ph</ExternalLink>.{" "}
          <T id="home.hotlines.lastChecked" />:{" "}
          <time dateTime={oldestCheck}>{formatCheckDate(oldestCheck, lang)}</time>.
        </p>
      </div>
    </>
  );
}
