// The history timeline: an ordered list, because the order matters. Each item
// has a <time> and an <h3>. The dots and the line are decoration (aria-hidden).
// An event with a tag ("Founding day", "Legally a town") gets a filled dot AND
// a visible text tag, so it is never marked by color alone.

import history from "../../data/history.json";

export default function Timeline({ label }) {
  return (
    <ol className="timeline" aria-label={label}>
      {history.events.map((e, i) => (
        <li className="timeline__item" key={e.id}>
          {/* "Before 1900" is not a valid machine-readable date, so it gets a plain span. */}
          {e.dateTime ? (
            <time className="timeline__date" dateTime={e.dateTime}>
              {e.date}
            </time>
          ) : (
            <span className="timeline__date">{e.date}</span>
          )}
          <span className="timeline__marker" aria-hidden="true">
            <span className={e.tag ? "timeline__dot timeline__dot--filled" : "timeline__dot"} />
            {i < history.events.length - 1 && <span className="timeline__line" />}
          </span>
          <div className="timeline__content">
            <div className="timeline__title-row">
              <h3 className="timeline__title">{e.title}</h3>
              {e.tag && <span className="tag">{e.tag}</span>}
            </div>
            <p>{e.body}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}
