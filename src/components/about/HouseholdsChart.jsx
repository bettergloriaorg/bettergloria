// Households at each census since 1990, as a line chart with a table view.
//
// Only the line itself is SVG (stretched to fit, with a non-scaling stroke).
// The points, value labels and years are HTML, so their text stays 13px at
// any width instead of shrinking with the drawing. Points are spaced evenly,
// one per census, like the population bars: the censuses are not evenly spread
// in time, so the spacing does not show time.

import ChartFigure from "./ChartFigure.jsx";
import { useT } from "../../lib/I18n.jsx";
import { fill } from "../../lib/i18n.js";
import { census } from "../../data/gloria.json";

const rows = census.rows.filter((r) => r.households);
const max = Math.max(...rows.map((r) => r.households));
const full = new Intl.NumberFormat("en-US");
// Printed in thousands ("13.5"), with the unit named once above the chart, so
// the labels stay short enough not to touch on a phone.
const short = (n) => (n / 1000).toFixed(1);
const x = (i) => ((i + 0.5) / rows.length) * 100;
const y = (r) => (r.households / max) * 100;
// On a phone there is room for only some of the years; the others stay hidden
// (the points and values are all still there). See .line__year--minor.
const MAJOR = new Set([0, 2, 4, rows.length - 1]);

export default function HouseholdsChart() {
  const t = useT();
  const first = rows[0];
  const last = rows[rows.length - 1];

  const chart = (
    <div className="line">
      <p className="line__unit">{t("about.people.households.unit")}</p>
      <div className="line__plot">
        <svg className="line__svg" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          <polyline points={rows.map((r, i) => `${x(i)},${100 - y(r)}`).join(" ")} />
        </svg>
        {rows.map((r, i) => (
          <span className="line__point" key={r.year} style={{ left: `${x(i)}%`, bottom: `${y(r)}%` }}>
            <span className="line__value">{short(r.households)}</span>
          </span>
        ))}
      </div>
      <div className="line__years">
        {rows.map((r, i) => (
          <span key={r.year} className={MAJOR.has(i) ? "" : "line__year--minor"}>
            {r.year}
          </span>
        ))}
      </div>
    </div>
  );

  const table = (
    <table>
      <caption className="sr-only">{t("about.people.households.title")}</caption>
      <thead>
        <tr>
          <th scope="col">{t("about.people.households.year")}</th>
          <th scope="col" className="num">{t("about.people.households.count")}</th>
          <th scope="col" className="num">{t("about.people.households.size")}</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((r) => (
          <tr key={r.year}>
            <th scope="row">{r.year}</th>
            <td className="num">{full.format(r.households)}</td>
            <td className="num">{r.averageHouseholdSize.toFixed(2)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );

  return (
    <ChartFigure
      title={t("about.people.households.title")}
      summary={fill(t("about.people.households.chart.summary"), {
        first: full.format(first.households),
        firstYear: first.year,
        last: full.format(last.households),
        lastYear: last.year,
      })}
      chart={chart}
      table={table}
      caption={t("about.people.households.note")}
    />
  );
}
