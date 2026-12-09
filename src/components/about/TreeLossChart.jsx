// Tree cover lost each year, 2001 to 2025, as a small bar strip. The peak year
// has its own color (--secondary-text) and is also named in text, so the
// meaning never depends on color alone.

import ChartFigure from "./ChartFigure.jsx";
import { useT } from "../../lib/I18n.jsx";
import { fill } from "../../lib/i18n.js";
import { environment } from "../../data/gloria.json";

const rows = environment.treeCoverLossByYear;
export const peak = rows.reduce((a, b) => (b.lostHa > a.lostHa ? b : a));
const full = new Intl.NumberFormat("en-US");

export default function TreeLossChart() {
  const t = useT();

  const chart = (
    <>
      <div className="spark">
        {rows.map((r) => (
          <span
            key={r.year}
            className={r.year === peak.year ? "spark__bar spark__bar--peak" : "spark__bar"}
            style={{ "--v": r.lostHa / peak.lostHa }}
          />
        ))}
      </div>
      <div className="spark__ends">
        <span>{rows[0].year}</span>
        <span className="spark__peak">
          {fill(t("about.land.tree.peak"), { peakYear: peak.year, peak: full.format(peak.lostHa) })}
        </span>
        <span>{rows[rows.length - 1].year}</span>
      </div>
    </>
  );

  const table = (
    <table>
      <caption className="sr-only">{t("about.land.tree.chart.title")}</caption>
      <thead>
        <tr>
          <th scope="col">{t("about.land.tree.table.year")}</th>
          <th scope="col" className="num">{t("about.land.tree.table.lost")}</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((r) => (
          <tr key={r.year}>
            <th scope="row">{r.year}</th>
            <td className="num">{full.format(r.lostHa)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );

  return (
    <ChartFigure
      Title="p"
      title={t("about.land.tree.chart.title")}
      summary={fill(t("about.land.tree.chart.summary"), {
        peak: full.format(peak.lostHa),
        peakYear: peak.year,
      })}
      chart={chart}
      table={table}
      caption={t("about.land.tree.source")}
    />
  );
}
