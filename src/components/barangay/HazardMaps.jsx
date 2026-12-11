// Flood and rain-induced landslide susceptibility maps for one barangay.
//
// Each image is a transparent PNG of the MGB hazard colors, saved by
// `npm run hazard-maps:build` (see scripts/build-hazard-maps.mjs). The barangay
// borders are drawn over it as SVG using the area numbers in
// src/data/hazard-maps.json, so the outline and the colors line up.
//
// The map is a supporting picture: it is one image with a text alternative, and
// the table of levels in words sits right below it.

import { Suspense, lazy, useEffect, useId, useRef, useState } from "react";
import geo from "../../data/geo/gloria-barangays.json";
import hazardMaps from "../../data/hazard-maps.json";
import noahMaps from "../../data/noah-maps.json";
import { useT, useMark } from "../../lib/I18n.jsx";
import { fill } from "../../lib/i18n.js";
import { toDrawing } from "../../lib/barangay.js";
import { formatCheckDate } from "../../lib/hotlines.js";
import { useLang } from "../../lib/I18n.jsx";

// The colors MGB uses, read from the service's legend on Dec 11, 2026.
const LEGENDS = {
  flood: [
    ["low", "#e3d1ff"],
    ["moderate", "#b045ff"],
    ["high", "#5900ff"],
    ["veryHigh", "#002673"],
  ],
  landslide: [
    ["low", "#ffff00"],
    ["moderate", "#008000"],
    ["high", "#ff0000"],
    ["veryHigh", "#902400"],
    ["debris", "#808080"],
  ],
};
const LAYERS = ["flood", "landslide"];

// The interactive map (MapLibre, about 200 KB gzipped) is a separate chunk that
// downloads only when someone scrolls to this section.
const NoahMap = lazy(() => import("./NoahMap.jsx"));

// Picks the interactive map for barangays listed in src/data/noah-maps.json,
// and the static pictures for the rest, or when the interactive map fails.
export default function HazardMaps({ barangay, others }) {
  const t = useT();
  const [failed, setFailed] = useState(false);
  const [near, setNear] = useState(false);
  const holder = useRef(null);
  const interactive = Boolean(noahMaps.maps[barangay.slug]) && !failed;

  useEffect(() => {
    if (!interactive || near) return;
    if (!("IntersectionObserver" in window)) return setNear(true);
    const watcher = new IntersectionObserver(
      ([entry]) => entry.isIntersecting && setNear(true),
      { rootMargin: "400px" } // start a little before it comes into view
    );
    watcher.observe(holder.current);
    return () => watcher.disconnect();
  }, [interactive, near]);

  if (!interactive) {
    return (
      <>
        {failed && <p className="bp-callout">{t("barangay.noah.failed")}</p>}
        <StaticMaps barangay={barangay} others={others} />
      </>
    );
  }
  return (
    <div ref={holder} className="nmap__holder">
      {near && (
        <Suspense fallback={<p className="nmap__loading" role="status">{t("barangay.noah.loading")}</p>}>
          <NoahMap barangay={barangay} onFail={() => setFailed(true)} />
        </Suspense>
      )}
    </div>
  );
}

function StaticMaps({ barangay, others }) {
  const t = useT();
  const lang = useLang();
  const mark = useMark();
  const titleId = useId();
  const [layer, setLayer] = useState("flood");
  const entry = hazardMaps.maps[barangay.slug];
  if (!entry) return null;

  const [vx, vy, vw, vh] = entry.viewBox.split(" ").map(Number);
  const at = toDrawing(barangay.location.coordinates);
  const label = { left: `${((at.x - vx) / vw) * 100}%`, top: `${((at.y - vy) / vh) * 100}%` };
  const layerName = (l) => t(`barangay.hazards.map.${l}`);

  return (
    <div className="hmap">
      <div className="hmap__head">
        <h3 id={titleId} className="hmap__title">
          {mark(fill(t("barangay.hazards.map.title"), { name: barangay.name }))}
        </h3>
        <div className="view-toggle" role="group" aria-label={t("barangay.hazards.map.switch")}>
          {LAYERS.map((l) => (
            <button key={l} type="button" aria-pressed={layer === l} onClick={() => setLayer(l)}>
              {layerName(l)}
            </button>
          ))}
        </div>
      </div>

      <div className="hmap__frame">
        {LAYERS.map((l) => (
          <div
            key={l}
            className="hmap__stage"
            hidden={layer !== l}
            role="img"
            aria-label={mark(fill(t("barangay.hazards.map.alt"), { layer: layerName(l), name: barangay.name }))}
          >
            <img src={entry[l]} width={hazardMaps.width} height={hazardMaps.height} alt="" loading="lazy" decoding="async" />
            <svg viewBox={entry.viewBox} preserveAspectRatio="none" aria-hidden="true" focusable="false">
              <path d={geo.forest.path} fillRule={geo.fillRule} className="hmap__border hmap__border--forest" />
              {others.map((code) => (
                <path key={code} d={geo.paths[code]} fillRule={geo.fillRule} className="hmap__border" />
              ))}
              {/* The barangay's own outline: a light halo under a dark line, so it shows on every color. */}
              <path d={geo.paths[barangay.psgc]} fillRule={geo.fillRule} className="hmap__halo" />
              <path d={geo.paths[barangay.psgc]} fillRule={geo.fillRule} className="hmap__outline" />
            </svg>
            <span className="hmap__label" style={label} aria-hidden="true">
              {barangay.name}
            </span>
          </div>
        ))}
      </div>

      <div className="hmap__legend">
        <span className="hmap__legend-title">{t(`barangay.hazards.map.legend.${layer}`)}:</span>
        <ul>
          {LEGENDS[layer].map(([key, color]) => (
            <li key={key}>
              <span className="hmap__swatch" style={{ background: color }} aria-hidden="true" />
              {t(`barangay.hazards.map.${key}`)}
            </li>
          ))}
        </ul>
      </div>

      <p className="hmap__note">
        {mark(
          fill(t("barangay.hazards.map.note"), { date: formatCheckDate(hazardMaps.fetchedAt, lang) })
        )}
      </p>
    </div>
  );
}
