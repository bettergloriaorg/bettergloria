// "Today in Gloria": a weather card, a sea-conditions card and a Municipal
// Hall card, then a three-day forecast strip.
//
// Weather and waves are live from Open-Meteo (see src/lib/weather.js). The
// hall status is worked out from local data (src/lib/hallStatus.js). The gale
// warning is typed in by hand (src/data/gale-warning.json) because PAGASA has
// no feed a browser can read. If a live request fails, the card says so
// instead of showing an empty box or an old number.

import { LocalLink as Link } from "../ui/LocalLink.jsx";
import { T, useT, useLang, useRich } from "../../lib/I18n.jsx";
import { loadWeather, loadSea, describeCode, waveLevel } from "../../lib/weather.js";
import { useLive } from "../../lib/useLive.js";
import { getHallStatus, getUpcomingClosures } from "../../lib/hallStatus.js";
import gale from "../../data/gale-warning.json";
import hall from "../../data/municipal-hall.json";
import ExternalLink from "../ui/ExternalLink.jsx";
import Icon from "../ui/Icon.jsx";

// The "Office hours and contacts" link appears once that page exists.
const OFFICES_PAGE_READY = false;

// A gale warning typed in more than this long ago is not trusted.
const GALE_MAX_AGE_HOURS = 24;

const MANILA = "Asia/Manila";

function locale(lang) {
  return lang === "tl" ? "fil-PH" : "en-PH";
}

// "2026-12-04T23:00" (Manila time) -> "11:00 PM"
function formatClock(isoLocal, lang) {
  return new Date(isoLocal + "Z").toLocaleTimeString(locale(lang), {
    timeZone: "UTC",
    hour: "numeric",
    minute: "2-digit",
  })
    .toUpperCase()
    .replace(/\s/g, " ");
}

// "08:00" -> "8:00 AM"
function formatHHMM(hhmm, lang) {
  return formatClock(`2000-01-01T${hhmm}`, lang);
}

// Tagalog weekdays and months are always written in full ("Lunes", "Disyembre").
function formatDay(isoDate, lang, options) {
  const opts =
    lang === "tl"
      ? {
          ...options,
          ...(options.weekday === "short" && { weekday: "long" }),
          ...(options.month === "short" && { month: "long" }),
        }
      : options;
  return new Date(isoDate + "T00:00:00Z").toLocaleDateString(locale(lang), {
    timeZone: "UTC",
    ...opts,
  });
}

function CardHead({ icon, children }) {
  return (
    <div className="today-card__head">
      <span className="today-card__tile" aria-hidden="true">
        <Icon name={icon} size={18} />
      </span>
      <h3 className="today-card__title">{children}</h3>
    </div>
  );
}

function Weather({ state }) {
  const t = useT();
  const { rich, tx } = useRich();
  const lang = useLang();

  if (state.status !== "ready") {
    return (
      <p className="today-card__message">
        <T
          id={
            state.status === "loading"
              ? "home.today.loading"
              : "home.today.weather.unavailable"
          }
        />
      </p>
    );
  }

  const w = state.data;
  const now = describeCode(w.code);
  return (
    <>
      <div className="today-weather__now">
        <Icon name={now.icon} size={64} />
        <div>
          <p className="today-weather__temp">{w.temp}°C</p>
          <p className="today-weather__cond">
            {rich("home.today.weather.nowLine", {
              condition: tx(`home.today.weather.code.${now.id}`),
              temp: w.feelsLike,
            })}
          </p>
        </div>
      </div>

      <dl className="today-stats">
        {w.rain !== null && (
          <div>
            <dt>
              <Icon name="umbrella" size={14} />
              <T id="home.today.weather.rain" />
            </dt>
            <dd>{w.rain}%</dd>
          </div>
        )}
        <div>
          <dt>
            <Icon name="droplets" size={14} />
            <T id="home.today.weather.humidity" />
          </dt>
          <dd>{w.humidity}%</dd>
        </div>
        <div>
          <dt>
            <Icon name="wind" size={14} />
            <T id="home.today.weather.wind" />
          </dt>
          <dd>{w.wind} km/h</dd>
        </div>
      </dl>

      {w.hours.length > 0 && (
        <div className="hours">
          <h4 className="hours__title">
            <T id="home.today.weather.hours" />
          </h4>
          <ul className="hours__list">
            {w.hours.map((h) => {
              const c = describeCode(h.code);
              return (
                <li key={h.time}>
                  <p className="hours__time">{formatHHMM(h.time, lang)}</p>
                  <Icon name={c.icon} size={22} />
                  <p className="hours__temp">{h.temp}°</p>
                  <p
                    className="hours__rain"
                    aria-label={`${t("home.today.weather.rain")} ${h.rain}%`}
                  >
                    {h.rain}%
                  </p>
                </li>
              );
            })}
          </ul>
          <p className="hours__sun">
            <span>
              <Icon name="sunrise" size={16} />
              <T id="home.today.weather.sunrise" /> {formatHHMM(w.sunrise, lang)}
              <span className="sr-only">.</span>
            </span>
            <span>
              <Icon name="sunset" size={16} />
              <T id="home.today.weather.sunset" /> {formatHHMM(w.sunset, lang)}
            </span>
          </p>
        </div>
      )}

      {/* Phones show the forecast inside this card; wider screens show it as
          the strip under the cards. */}
      <Forecast days={w.days} lang={lang} className="forecast--in-card" compact />

      <p className="source-note today-card__source">
        {rich("home.today.weather.source", {
          time: formatClock(w.updated, lang),
        })}
      </p>
    </>
  );
}

function Forecast({ days, lang, className, compact }) {
  const { rich, tx } = useRich();
  return (
    <ul className={`forecast ${className}`}>
      {days.map((d) => {
        const c = describeCode(d.code);
        const label = tx(`home.today.weather.code.${c.id}`);
        return (
          <li key={d.date}>
            <p className="forecast__day">
              {compact
                ? formatDay(d.date, lang, { weekday: "short" })
                : formatDay(d.date, lang, {
                    weekday: "short",
                    day: "numeric",
                    month: "short",
                  })}
            </p>
            <Icon name={c.icon} size={compact ? 22 : 36} />
            <p className="forecast__temps">
              {compact ? `${d.max}°/${d.min}°` : `${d.max}° / ${d.min}°`}
            </p>
            {!compact && (
              <p className="forecast__detail">
                {rich("home.today.weather.dayLine", {
                  rain: d.rain,
                  condition: label,
                })}
              </p>
            )}
          </li>
        );
      })}
    </ul>
  );
}

// "none", "active" or "unknown". The warning only counts as known when it was
// updated recently; otherwise the card says it could not confirm.
function galeState(now = Date.now()) {
  if (!gale.updatedAt) return "unknown";
  const ageHours = (now - new Date(gale.updatedAt).getTime()) / 36e5;
  if (Number.isNaN(ageHours) || ageHours > GALE_MAX_AGE_HOURS) return "unknown";
  return gale.active ? "active" : "none";
}

function Sea({ state }) {
  const { rich, tx } = useRich();
  const gstate = galeState();

  return (
    <>
      {state.status !== "ready" ? (
        <p className="today-card__message">
          <T
            id={
              state.status === "loading"
                ? "home.today.loading"
                : "home.today.sea.unavailable"
            }
          />
        </p>
      ) : (
        <>
          <div>
            <p className="today-big">
              {state.data.waveHeight.toFixed(1)} m
            </p>
            <p className="today-card__sub">
              {rich("home.today.sea.waveLine", {
                level: tx(
                  `home.today.sea.level.${waveLevel(state.data.waveHeight)}`
                ),
              })}
            </p>
          </div>
          <dl className="today-stats">
            <div>
              <dt>
                <T id="home.today.sea.wind" />
              </dt>
              <dd>
                {state.data.wind} km/h {state.data.windFrom}
              </dd>
            </div>
            {state.data.wavePeriod !== null && (
              <div>
                <dt>
                  <T id="home.today.sea.period" />
                </dt>
                <dd>
                  {rich("home.today.sea.seconds", {
                    n: state.data.wavePeriod,
                  })}
                </dd>
              </div>
            )}
          </dl>
        </>
      )}

      {/* The gale warning is shown even when the wave data fails: it is the
          safety-critical part of this card. */}
      <p className={`gale gale--${gstate}`}>
        <Icon name={gstate === "none" ? "sailboat" : "triangle-alert"} size={18} />
        <span>
          <T
            id={
              gstate === "none"
                ? "home.today.sea.galeNone"
                : gstate === "active"
                ? "home.today.sea.galeActive"
                : "home.today.sea.galeUnknown"
            }
          />{" "}
          {gstate !== "none" && (
            <ExternalLink href={gale.source}>
              <T id="home.today.sea.galeLink" />
            </ExternalLink>
          )}
        </span>
      </p>

      <p className="source-note today-card__source">
        <T id="home.today.sea.source" />
      </p>
    </>
  );
}

function Hall() {
  const { rich } = useRich();
  const lang = useLang();
  const status = getHallStatus();

  let headline;
  let reason = null;
  if (status.open) {
    headline = rich("home.today.hall.closesAt", {
      time: formatHHMM(status.closesAt, lang),
    });
  } else {
    const todayIso = new Date().toLocaleDateString("sv-SE", { timeZone: MANILA });
    const time = formatHHMM(status.next.opens, lang);
    headline =
      status.next.date === todayIso
        ? rich("home.today.hall.opensToday", { time })
        : rich("home.today.hall.opensDay", {
            day: formatDay(status.next.date, lang, { weekday: "long" }),
            time,
          });
    if (status.skipped) {
      reason = rich("home.today.hall.holiday", {
        date: formatDay(status.skipped.date, lang, {
          weekday: "long",
          day: "numeric",
          month: "long",
        }),
        holiday: (
          <span lang={lang === "tl" ? "en" : undefined}>{status.skipped.name}</span>
        ),
      });
    }
  }

  return (
    <>
      <p className={`hall-pill hall-pill--${status.open ? "open" : "closed"}`}>
        <span className="hall-pill__dot" aria-hidden="true" />
        <T id={status.open ? "home.today.hall.open" : "home.today.hall.closed"} />
      </p>
      <div>
        <p className="today-big today-big--hall">{headline}</p>
        {reason && <p className="today-card__sub">{reason}</p>}
      </div>
      <dl className="hall-hours">
        <div>
          <dt>
            <T id="home.today.hall.weekdays" />
          </dt>
          <dd>
            {formatHHMM(hall.hours.mon[0], lang)} – {formatHHMM(hall.hours.mon[1], lang)}
          </dd>
        </div>
        <div>
          <dt>
            <T id="home.today.hall.weekends" />
          </dt>
          <dd>
            <T id="home.today.hall.closedWord" />
          </dd>
        </div>
      </dl>
      <div className="hall-closures">
        <h4 className="hall-closures__title">
          <T id="home.today.hall.closures" />
        </h4>
        <ul>
          {getUpcomingClosures(3).map((c) => (
            <li key={c.date}>
              <time dateTime={c.date}>
                {formatDay(c.date, lang, { weekday: "short", month: "short", day: "numeric" })}
              </time>
              <span lang={lang === "tl" ? "en" : undefined}>{c.name}</span>
            </li>
          ))}
        </ul>
      </div>
      <address className="hall-address">
        <Icon name="map-pin" size={16} />
        <span>
          <strong>{hall.address.name}</strong>
          <br />
          {hall.address.line}
          <br />
          <ExternalLink href={hall.address.mapUrl}>
            <T id="home.today.hall.map" />
          </ExternalLink>
        </span>
      </address>
      {OFFICES_PAGE_READY && (
        <Link to="/offices" className="today-card__link">
          <T id="home.today.hall.link" />
          <Icon name="arrow-right" size={16} />
        </Link>
      )}
    </>
  );
}

export default function TodayInGloria() {
  const lang = useLang();
  const weather = useLive(loadWeather);
  const sea = useLive(loadSea);

  const today = new Date().toLocaleDateString(locale(lang), {
    timeZone: MANILA,
    weekday: "long",
    day: "numeric",
    month: "long",
  });

  return (
    <section className="section today" aria-labelledby="today-heading">
      <div className="container">
        <h2 id="today-heading" className="today__heading">
          <T id="home.today.heading" />
        </h2>
        <p className="today__date">{today}</p>

        <div className="today__cards">
          <article className="today-card" aria-labelledby="today-weather">
            <div className="today-card__top">
              <div>
                <h3 id="today-weather" className="today-card__title today-card__title--plain">
                  <T id="home.today.weather.title" />
                </h3>
              </div>
              {weather.status === "ready" && (
                <span className="today-live">
                  <span className="today-live__dot" aria-hidden="true" />
                  <T id="home.today.weather.live" />
                </span>
              )}
            </div>
            <Weather state={weather} />
          </article>

          <article className="today-card" aria-labelledby="today-sea">
            <CardHead icon="waves">
              <span id="today-sea">
                <T id="home.today.sea.title" />
              </span>
            </CardHead>
            <Sea state={sea} />
          </article>

          <article className="today-card" aria-labelledby="today-hall">
            <CardHead icon="landmark">
              <span id="today-hall">
                <T id="home.today.hall.title" />
              </span>
            </CardHead>
            <Hall />
          </article>
        </div>

        {weather.status === "ready" && (
          <div className="forecast-strip">
            <div className="forecast-strip__head">
              <h3 className="forecast-strip__title">
                <T id="home.today.weather.next" />
              </h3>
              <p className="source-note forecast-strip__source">
                <T id="home.today.weather.forecastSource" />
              </p>
            </div>
            <Forecast days={weather.data.days} lang={lang} className="forecast--strip" />
          </div>
        )}
      </div>
    </section>
  );
}
