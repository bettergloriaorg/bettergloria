// The "Upcoming fiestas and events" section on the home page.
// It reads src/data/events.json and shows the next three events from today,
// so it never needs editing when the year rolls over.

import data from "../../data/events.json";
import { getUpcomingEvents, isoDate } from "../../lib/events.js";

const monthFormat = new Intl.DateTimeFormat("en-PH", { month: "short" });
const fullFormat = new Intl.DateTimeFormat("en-PH", {
  weekday: "long",
  month: "long",
  day: "numeric",
  year: "numeric",
});

const categoryLabel = {
  town: "Town event",
  "barangay-fiesta": "Barangay fiesta",
};

export default function UpcomingEvents() {
  const upcoming = getUpcomingEvents(data.events, { count: 3 });

  return (
    <section className="container section" aria-labelledby="events-heading">
      <h2 id="events-heading" className="type-h2">
        Upcoming fiestas and events
      </h2>

      <ul className="event-list">
        {upcoming.map((event) => (
          <li key={event.id} className="event">
            {/* The date block is visual; the full date is in the <time> below
                so screen readers hear one complete date, not "Dec 8". */}
            <div className="event__date" aria-hidden="true">
              <span className="event__month">{monthFormat.format(event.when)}</span>
              <span className="event__day">{event.when.getDate()}</span>
            </div>
            <div className="event__text">
              <p className="type-overline event__category">
                {categoryLabel[event.category]}
              </p>
              <h3 className="type-h3">{event.title}</h3>
              <p className="event__meta">
                <time dateTime={isoDate(event.when)}>{fullFormat.format(event.when)}</time>
                {event.patron && <> · Feast of {event.patron}</>}
              </p>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
