// Two small status pills under the hero search: the weather right now and
// whether the Municipal Hall is open. They use the same data as the Today in
// Gloria cards. The weather pill appears only once the live data has loaded,
// so it never shows a blank or stale value.

import { useLang, useRich } from "../../lib/I18n.jsx";
import { useLive } from "../../lib/useLive.js";
import { loadWeather, describeCode } from "../../lib/weather.js";
import { getHallStatus } from "../../lib/hallStatus.js";
import Icon from "../ui/Icon.jsx";

// "08:00" -> "8 AM", "08:30" -> "8:30 AM"
function shortTime(hhmm, locale) {
  const [h, m] = hhmm.split(":").map(Number);
  return new Date(Date.UTC(2000, 0, 1, h, m)).toLocaleTimeString(locale, {
    timeZone: "UTC",
    hour: "numeric",
    minute: m === 0 ? undefined : "2-digit",
  });
}

export default function HeroChips() {
  const { rich, tx } = useRich();
  const lang = useLang();
  const locale = lang === "tl" ? "fil-PH" : "en-PH";
  const weather = useLive(loadWeather);
  const hall = getHallStatus();

  let hallText;
  if (hall.open) {
    hallText = rich("home.hero.chip.hallOpen", {
      time: shortTime(hall.closesAt, locale),
    });
  } else {
    const today = new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Manila" });
    const time = shortTime(hall.next.opens, locale);
    hallText =
      hall.next.date === today
        ? rich("home.hero.chip.hallOpensToday", { time })
        : rich("home.hero.chip.hallClosed", {
            day: new Date(hall.next.date + "T00:00:00Z").toLocaleDateString(locale, {
              timeZone: "UTC",
              // Tagalog weekdays are written in full ("Lunes", not "Lun").
              weekday: lang === "tl" ? "long" : "short",
            }),
            time,
          });
  }

  const now = weather.status === "ready" ? describeCode(weather.data.code) : null;

  return (
    <ul className="hero__chips">
      {now && (
        <li className="chip">
          <Icon name={now.icon} size={16} />
          <span>
            {rich("home.hero.chip.weather", {
              temp: weather.data.temp,
              condition: tx(`home.today.weather.code.${now.id}`, (text) =>
                text.toLocaleLowerCase(locale)
              ),
            })}
          </span>
        </li>
      )}
      <li className="chip">
        <Icon name="landmark" size={16} />
        <span>{hallText}</span>
      </li>
    </ul>
  );
}
