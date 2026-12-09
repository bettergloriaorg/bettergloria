// Poverty estimates with PSA's 90% confidence range. Each row is a track from
// 0% to 30%: a bar for the range and a dot for the estimate. The range is the
// point of the chart (the 2021 and 2023 ranges overlap), so it is drawn and
// printed, not just the dot.

import ChartFigure from "./ChartFigure.jsx";
import { useT } from "../../lib/I18n.jsx";
import { fill } from "../../lib/i18n.js";
import { poverty } from "../../data/gloria.json";

const SCALE_MAX = 0.3;
const ticks = [0, 0.1, 0.2, 0.3];
const pct = (x) => `${(x * 100).toFixed(1)}%`;
const num = (x) => (x * 100).toFixed(1);
const at = (x) => `${(x / SCALE_MAX) * 100}%`;

export default function PovertyChart() {
  const t = useT();

  const chart = (
    <div className="range">
      {poverty.rows.map((r) => (
        <div className="range__row" key={r.year}>
          <span className="range__year">{r.year}</span>
          <span className="range__track">
            <span className="range__base" />
            <span
              className="range__bar"
              style={{ left: at(r.confidenceLow), width: at(r.confidenceHigh - r.confidenceLow) }}
            />
            <span className="range__dot" style={{ left: at(r.incidence) }} />
          </span>
          <span className="range__value">
            {fill(t("about.poverty.chart.value"), {
              estimate: pct(r.incidence),
              low: num(r.confidenceLow),
              high: num(r.confidenceHigh),
            })}
          </span>
        </div>
      ))}
      <div className="range__row range__row--scale">
        <span className="range__track">
          {ticks.map((tick) => (
            <span className="range__tick" key={tick} style={{ left: at(tick) }}>
              {Math.round(tick * 100)}%
            </span>
          ))}
        </span>
      </div>
    </div>
  );

  const table = (
    <table>
      <caption className="sr-only">{t("about.poverty.chart.title")}</caption>
      <thead>
        <tr>
          <th scope="col">{t("about.poverty.table.year")}</th>
          <th scope="col" className="num">{t("about.poverty.table.estimate")}</th>
          <th scope="col" className="num">{t("about.poverty.table.low")}</th>
          <th scope="col" className="num">{t("about.poverty.table.high")}</th>
        </tr>
      </thead>
      <tbody>
        {poverty.rows.map((r) => (
          <tr key={r.year}>
            <th scope="row">{r.year}</th>
            <td className="num">{pct(r.incidence)}</td>
            <td className="num">{pct(r.confidenceLow)}</td>
            <td className="num">{pct(r.confidenceHigh)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );

  const rowsText = poverty.rows
    .map((r) =>
      fill(t("about.poverty.chart.row"), {
        year: r.year,
        estimate: pct(r.incidence),
        low: pct(r.confidenceLow),
        high: pct(r.confidenceHigh),
      })
    )
    .join("; ");

  return (
    <ChartFigure
      title={t("about.poverty.chart.title")}
      summary={fill(t("about.poverty.chart.summary"), { rows: rowsText })}
      chart={chart}
      table={table}
      caption={t("about.poverty.chart.source")}
    />
  );
}
