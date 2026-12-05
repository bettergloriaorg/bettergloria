// Two small status pills under the hero search: the weather right now and
// whether the Municipal Hall is open. They use the same data as the Today in
// Gloria cards. The weather pill appears only once the live data has loaded,
// so it never shows a blank or stale value.

import { useT, useLang } from "../../lib/I18n.jsx";
import { fill } from "../../lib/i18n.js";
import { useLive } from "../../lib/useLive.js";
import { loadWeather, describeCode } from "../../lib/weather.js";
import { getHallStatus } from "../../lib/hallStatus.js";
import Icon from "../ui/Icon.jsx";
import { withDots } from "../ui/Dot.jsx";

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
  const t = useT();
  const lang = useLang();
  const locale = lang === "tl" ? "fil-PH" : "en-PH";
  const weather = useLive(loadWeather);
  const hall = getHallStatus();

  let hallText;
  if (hall.open) {
    hallText = fill(t("home.hero.chip.hallOpen"), {
      time: shortTime(hall.closesAt, locale),
    });
  } else {
    const today = new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Manila" });
    const time = shortTime(hall.next.opens, locale);
    hallText =
      hall.next.date === today
        ? fill(t("home.hero.chip.hallOpensToday"), { time })
        : fill(t("home.hero.chip.hallClosed"), {
            day: new Date(hall.next.date + "T00:00:00Z").toLocaleDateString(locale, {
              timeZone: "UTC",
              weekday: "short",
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
            {fill(t("home.hero.chip.weather"), {
              temp: weather.data.temp,
              condition: t(`home.today.weather.code.${now.id}`).toLocaleLowerCase(locale),
            })}
          </span>
        </li>
      )}
      <li className="chip">
        <Icon name="landmark" size={16} />
        <span>{withDots(hallText)}</span>
      </li>
    </ul>
  );
}
