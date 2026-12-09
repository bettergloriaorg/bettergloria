// Population at each census, 1970 to 2024. Bars are plain HTML sized with a
// CSS variable (--v, from 0 to 1) so the numbers stay real text at any zoom.
// Wide screens draw columns; narrow screens draw rows (see .bars in app.css).

import ChartFigure from "./ChartFigure.jsx";
import { useT } from "../../lib/I18n.jsx";
import { fill } from "../../lib/i18n.js";
import { census } from "../../data/gloria.json";

const rows = census.rows;
const max = Math.max(...rows.map((r) => r.population));
const full = new Intl.NumberFormat("en-US");
// 20147 -> "20.1k". Only used on the bars; the table has the full number.
const short = (n) => `${(n / 1000).toFixed(1)}k`;

export default function PopulationChart() {
  const t = useT();
  const first = rows[0];
  const last = rows[rows.length - 1];

  const chart = (
    <div className="bars">
      {rows.map((r) => (
        <div className="bars__item" key={r.year} style={{ "--v": r.population / max }}>
          <span className="bars__value">{short(r.population)}</span>
          <span className="bars__bar" />
          <span className="bars__year">{r.year}</span>
        </div>
      ))}
    </div>
  );

  const table = (
    <table>
      <caption className="sr-only">{t("about.people.chart.title")}</caption>
      <thead>
        <tr>
          <th scope="col">{t("about.people.table.year")}</th>
          <th scope="col" className="num">
            {t("about.people.table.population")}
          </th>
        </tr>
      </thead>
      <tbody>
        {rows.map((r) => (
          <tr key={r.year}>
            <th scope="row">{r.year}</th>
            <td className="num">{full.format(r.population)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );

  return (
    <ChartFigure
      title={t("about.people.chart.title")}
      summary={fill(t("about.people.chart.summary"), {
        first: full.format(first.population),
        firstYear: first.year,
        last: full.format(last.population),
        lastYear: last.year,
      })}
      chart={chart}
      table={table}
      caption={t("about.people.chart.source")}
    />
  );
}
