// The history timeline: an ordered list, because the order matters. Each item
// has a <time> and an <h3>. The dots and the line are decoration (aria-hidden).
// An event with a tag ("Founding day", "Legally a town") gets a filled dot AND
// a visible text tag, so it is never marked by color alone.
//
// The dates and flags are in src/data/history.json; every word shown comes from
// src/data/en/history.json (and the Tagalog file beside it), so the timeline
// translates like the rest of the site.

import history from "../../data/history.json";
import { T } from "../../lib/I18n.jsx";

export default function Timeline({ label }) {
  return (
    <ol className="timeline" aria-label={label}>
      {history.events.map((e, i) => (
        <li className="timeline__item" key={e.id}>
          {/* "Before 1900" is not a valid machine-readable date, so it gets a plain span. */}
          {e.dateTime ? (
            <time className="timeline__date" dateTime={e.dateTime}>
              <T id={`history.event.${e.id}.date`} />
            </time>
          ) : (
            <span className="timeline__date">
              <T id={`history.event.${e.id}.date`} />
            </span>
          )}
          <span className="timeline__marker" aria-hidden="true">
            <span className={e.tag ? "timeline__dot timeline__dot--filled" : "timeline__dot"} />
            {i < history.events.length - 1 && <span className="timeline__line" />}
          </span>
          <div className="timeline__content">
            <div className="timeline__title-row">
              <h3 className="timeline__title">
                <T id={`history.event.${e.id}.title`} />
              </h3>
              {e.tag && (
                <span className="tag">
                  <T id={`history.event.${e.id}.tag`} />
                </span>
              )}
            </div>
            <p>
              <T id={`history.event.${e.id}.body`} />
            </p>
          </div>
        </li>
      ))}
    </ol>
  );
}
