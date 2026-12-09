// One chart with its data table, as the accessibility notes ask:
//   - a <figure> with a <figcaption> (the source line),
//   - a "Chart | Table" switch made of two buttons with aria-pressed,
//   - the chart itself is one image (role="img") with a text summary, because
//     its bars and labels are not meant to be read one by one,
//   - the table holds every number in full, inside a labeled, focusable region
//     so a keyboard user can scroll it.
// Both views stay in the page and the one not shown is `hidden`. useState is
// React's way to remember a value (here, which view is showing) between renders.

import { useId, useState } from "react";
import { useT } from "../../lib/I18n.jsx";
import { fill } from "../../lib/i18n.js";

export default function ChartFigure({
  title,
  Title = "h3",
  summary,
  chart,
  table,
  caption,
  extra,
}) {
  const t = useT();
  const titleId = useId();
  const [view, setView] = useState("chart");
  const tableLabel = fill(t("about.chart.tableLabel"), { title });

  return (
    <div className="chart-fig">
      <div className="chart-fig__head">
        <Title id={titleId} className="chart-fig__title">
          {title}
        </Title>
        <div className="view-toggle" role="group" aria-label={t("about.chart.view")}>
          {["chart", "table"].map((v) => (
            <button
              key={v}
              type="button"
              aria-pressed={view === v}
              onClick={() => setView(v)}
            >
              {t(`about.chart.${v}`)}
            </button>
          ))}
        </div>
      </div>
      <figure aria-labelledby={titleId}>
        <div role="img" aria-label={summary} hidden={view !== "chart"}>
          {chart}
        </div>
        <div
          className="table-scroll"
          role="region"
          aria-label={tableLabel}
          tabIndex={0}
          hidden={view !== "table"}
        >
          {table}
        </div>
        <figcaption>{caption}</figcaption>
      </figure>
      {extra}
    </div>
  );
}
