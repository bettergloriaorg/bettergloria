// This barangay's population at each census as a line chart with a table view.
// Built like the households chart on the About page: only the line is SVG; the
// points, values and years are HTML so the text stays readable at any width.
// Points are spaced evenly (one per census), not by time.

import ChartFigure from "../about/ChartFigure.jsx";
import { useT } from "../../lib/I18n.jsx";
import { fill } from "../../lib/i18n.js";

const full = new Intl.NumberFormat("en-US");
// Printed in thousands ("3.3") with the unit named above the chart, so labels
// stay short on a phone. The table has the full numbers.
const short = (n) => (n / 1000).toFixed(1);

export default function PopulationLine({ name, rows, caption }) {
  const t = useT();
  const max = Math.max(...rows.map((r) => r.count));
  const x = (i) => ((i + 0.5) / rows.length) * 100;
  const y = (r) => (r.count / max) * 100;
  // On a phone only some years fit under the line; the points stay.
  const major = new Set([0, 2, 4, rows.length - 1]);
  const first = rows[0];
  const last = rows[rows.length - 1];

  const chart = (
    <div className="line">
      <p className="line__unit">{t("barangay.people.unit")}</p>
      <div className="line__plot">
        <svg className="line__svg" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          <polyline points={rows.map((r, i) => `${x(i)},${100 - y(r)}`).join(" ")} />
        </svg>
        {rows.map((r, i) => (
          <span className="line__point" key={r.year} style={{ left: `${x(i)}%`, bottom: `${y(r)}%` }}>
            <span className="line__value">{short(r.count)}</span>
          </span>
        ))}
      </div>
      <div className="line__years">
        {rows.map((r, i) => (
          <span key={r.year} className={major.has(i) ? "" : "line__year--minor"}>
            {r.year}
          </span>
        ))}
      </div>
    </div>
  );

  const table = (
    <table>
      <caption className="sr-only">{fill(t("barangay.people.chart.title"), { first: first.year, last: last.year })}</caption>
      <thead>
        <tr>
          <th scope="col">{t("barangay.people.table.year")}</th>
          <th scope="col" className="num">
            {t("barangay.people.table.population")}
          </th>
        </tr>
      </thead>
      <tbody>
        {rows.map((r) => (
          <tr key={r.year}>
            <th scope="row">{r.year}</th>
            <td className="num">{full.format(r.count)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );

  return (
    <ChartFigure
      title={fill(t("barangay.people.chart.title"), { first: first.year, last: last.year })}
      summary={fill(t("barangay.people.chart.summary"), {
        name,
        first: full.format(first.count),
        firstYear: first.year,
        last: full.format(last.count),
        lastYear: last.year,
      })}
      chart={chart}
      table={table}
      caption={caption}
    />
  );
}
