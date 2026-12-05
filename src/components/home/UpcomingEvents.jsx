// The "Upcoming fiestas and events" section on the home page.
// It reads src/data/events.json and shows the next three events from today,
// so it never needs editing when the year rolls over.

import { LocalLink as Link } from "../ui/LocalLink.jsx";
import data from "../../data/events.json";
import { getUpcomingEvents, isoDate } from "../../lib/events.js";
import { T, useLang, useRich } from "../../lib/I18n.jsx";
import Icon from "../ui/Icon.jsx";
import Dot from "../ui/Dot.jsx";

// The "Full calendar" link appears once that page exists.
const CALENDAR_PAGE_READY = false;

export default function UpcomingEvents() {
  const { rich } = useRich();
  const lang = useLang();
  const locale = lang === "tl" ? "fil-PH" : "en-PH";
  // The small date badge always shows the English month ("Dec"), even on
  // Tagalog pages, because a full Tagalog month does not fit in it. The full
  // date next to it stays in the page language.
  const monthFormat = new Intl.DateTimeFormat("en-PH", { month: "short" });
  const fullFormat = new Intl.DateTimeFormat(locale, {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  });
  const upcoming = getUpcomingEvents(data.events, { count: 3 });

  return (
    <section className="section" aria-labelledby="events-heading">
      <div className="container">
        <div className="section-head">
          <h2 id="events-heading" className="section-title">
            <T id="home.events.heading" />
          </h2>
          {CALENDAR_PAGE_READY && (
            <Link to="/calendar" className="section-link">
              <T id="home.events.calendar" />
              <Icon name="arrow-right" size={18} />
            </Link>
          )}
        </div>

        <ul className="event-list">
          {upcoming.map((event) => (
            <li key={event.id} className="event">
              {/* The date block is visual; the full date is in the <time>
                  below so screen readers hear one complete date. */}
              <div className="event__date" aria-hidden="true">
                <span className="event__month">{monthFormat.format(event.when)}</span>
                <span className="event__day">{event.when.getDate()}</span>
              </div>
              <div className="event__text">
                <p className="type-overline event__category">
                  <T
                    id={
                      event.category === "town"
                        ? "home.events.categoryTown"
                        : "home.events.categoryBarangay"
                    }
                  />
                </p>
                <h3 className="type-h3">{event.title}</h3>
                <p className="event__meta">
                  <time dateTime={isoDate(event.when)}>{fullFormat.format(event.when)}</time>
                  {event.patron && (
                    <>
                      {" "}
                      <Dot />{" "}
                      {rich("home.events.feast", { patron: event.patron })}
                    </>
                  )}
                </p>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
