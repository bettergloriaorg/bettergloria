// The interactive hazard map for one barangay: terrain, Project NOAH hazard
// layers, and the barangay's outline. Built with MapLibre GL (draws the map)
// and PMTiles (lets it read a single tile file with range requests, so no
// tile server is needed).
//
// It is loaded only when the Hazards section scrolls into view (see
// HazardMaps.jsx), because MapLibre is large. If the map cannot start (no
// WebGL) or the hazard file fails to load, it calls onFail and the page shows
// the static picture instead. The table of levels below the map is always the
// real content: this map is a supporting picture.
//
// Accessibility choices:
//   - the hazard and scenario choices are ordinary buttons (aria-pressed);
//   - the map moves with the arrow keys and zooms with + and -, plus two
//     visible zoom buttons;
//   - scrolling the page never zooms the map by accident (Ctrl or two
//     fingers are needed: MapLibre's "cooperative gestures");
//   - choosing a spot writes its level in words in a live region, so the
//     colors are never the only way to read the map;
//   - under prefers-reduced-motion the view changes without animation.

import { useEffect, useRef, useState } from "react";
import * as maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { useT, useRich, useMark } from "../../lib/I18n.jsx";
import { fill } from "../../lib/i18n.js";
import { formatCheckDate } from "../../lib/hotlines.js";
import { useLang } from "../../lib/I18n.jsx";
import ExternalLink from "../ui/ExternalLink.jsx";
import noahMaps from "../../data/noah-maps.json";
import noahSummary from "../../data/noah-summary.json";
import { ALL_LAYERS, COLORS, KINDS, KIND_LAYERS as LAYERS, PATTERNS, fieldOf, levelName, levelsOf, patternSvg } from "../../lib/noah.js";
import { BASEMAP_SOURCE, basemapOver, basemapUnder } from "../../lib/basemap.js";
import { TERRAIN, boundsOf, reducedMotion, registerProtocol } from "../../lib/mapkit.js";
import index from "../../data/barangays/index.json";

const SCENARIO_LABELS = {
  flood: ["5", "25", "100"],
  surge: ["ssa1", "ssa2", "ssa3", "ssa4"],
};

// A legend swatch: the level's color with its pattern on top, the same two
// signals as on the map. Drawn as one 16 x 16 tile scaled to 20 x 20.
function Swatch({ level, patterned }) {
  const { ink, shapes } = PATTERNS[level];
  return (
    <svg className="nmap__swatch" width="20" height="20" viewBox="0 0 16 16" aria-hidden="true" focusable="false">
      <rect width="16" height="16" fill={COLORS[level]} />
      {patterned && shapes.map(([tag, attrs], i) =>
        tag === "circle" ? (
          <circle key={i} cx={attrs.cx} cy={attrs.cy} r={attrs.r} fill={ink} />
        ) : (
          <path key={i} d={attrs.d} stroke={ink} strokeWidth={attrs["stroke-width"]} fill="none" strokeLinecap="square" />
        )
      )}
    </svg>
  );
}

// "How much of this barangay is at each level", as numbers: the same
// information as the colors, for anyone who cannot or would rather not read a map.
function AreaTable({ name, slug }) {
  const t = useT();
  const mark = useMark();
  const summary = noahSummary.maps[slug];
  if (!summary) return null;
  const share = (n) => (n === 0 ? "0%" : n < 1 ? "<1%" : `${Math.round(n)}%`);
  const rows = [
    ...LAYERS.flood.map((id, i) => ({ id, label: `${t("barangay.noah.kind.flood")} (${t(`barangay.noah.scenario.${["5", "25", "100"][i]}`)})` })),
    { id: "landslide", label: t("barangay.noah.kind.landslide") },
    { id: "debris_flow", label: t("barangay.noah.kind.debris") },
    ...LAYERS.surge.map((id, i) => ({ id, label: `${t("barangay.noah.kind.surge")} (${t(`barangay.noah.surge.${["ssa1", "ssa2", "ssa3", "ssa4"][i]}`)})` })),
  ];
  const columns = ["low", "medium", "high", "zone"];
  const caption = mark(fill(t("barangay.noah.area.caption"), { name }));
  return (
    <details className="nmap__areas">
      <summary>{mark(fill(t("barangay.noah.area.summary"), { name }))}</summary>
      <div className="table-scroll" role="region" aria-label={caption} tabIndex={0}>
        <table>
          <caption className="sr-only">{caption}</caption>
          <thead>
            <tr>
              <th scope="col">{t("barangay.noah.area.hazard")}</th>
              {["low", "medium", "high", "zone"].map((c) => (
                <th key={c} scope="col" className="num">{t(`barangay.noah.area.${c}`)}</th>
              ))}
              <th scope="col" className="num">{t("barangay.noah.area.none")}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(({ id, label }) => (
              <tr key={id}>
                <th scope="row">{label}</th>
                {columns.map((c) => (
                  <td key={c} className="num">
                    {c in summary.layers[id] ? share(summary.layers[id][c]) : <span aria-hidden="true">—</span>}
                    {!(c in summary.layers[id]) && <span className="sr-only">{t("barangay.noah.area.na")}</span>}
                  </td>
                ))}
                <td className="num">{share(summary.layers[id].none)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="hmap__note">{mark(fill(t("barangay.noah.area.note"), { spacing: noahSummary.sampleSpacingMeters }))}</p>
    </details>
  );
}

export default function NoahMap({ barangay, onFail }) {
  const t = useT();
  const lang = useLang();
  const mark = useMark();
  const { rich } = useRich();
  const config = noahMaps.maps[barangay.slug];

  const box = useRef(null);
  const mapRef = useRef(null);
  const fitRef = useRef(null); // moves the view to the barangay; set once the map exists
  const live = useRef({ kind: "flood", scenario: 2 }); // read by the click handler
  const [kind, setKind] = useState("flood");
  const [scenario, setScenario] = useState({ flood: 2, surge: 0 }); // the 100-year flood is the default
  const [ready, setReady] = useState(false);
  const [patterns, setPatterns] = useState(false); // hatching on top of the colors, off until chosen
  const [pick, setPick] = useState(null); // what the last click found

  const layerId = LAYERS[kind][kind === "flood" || kind === "surge" ? scenario[kind] : 0];
  live.current = { kind, scenario: scenario[kind], layerId };

  // ---- Create the map once ----
  useEffect(() => {
    let map;
    let cancelled = false;
    try {
      registerProtocol();
      map = new maplibregl.Map({
        container: box.current,
        style: {
          version: 8,
          sources: {
            terrain: TERRAIN,
            [BASEMAP_SOURCE]: { type: "vector", url: "pmtiles:///maps/basemap/gloria.pmtiles" },
          },
          layers: [
            { id: "background", type: "background", paint: { "background-color": "#e9eeea" } },
            {
              id: "relief",
              type: "hillshade",
              source: "terrain",
              paint: {
                "hillshade-exaggeration": 0.5,
                "hillshade-shadow-color": "#2d5a4a",
                "hillshade-highlight-color": "#fff8e6",
                "hillshade-accent-color": "#4a7a68",
              },
            },
            ...basemapUnder(),
          ],
        },
        bounds: config.bounds,
        fitBoundsOptions: { animate: false },
        minZoom: 11,
        maxZoom: 16,
        maxBounds: [
          [config.bounds[0] - 0.01, config.bounds[1] - 0.01],
          [config.bounds[2] + 0.01, config.bounds[3] + 0.01],
        ],
        attributionControl: false, // the credits are real text under the map, always visible
        cooperativeGestures: true,
        dragRotate: false,
        pitchWithRotate: false,
        locale: {
          "CooperativeGesturesHandler.WindowsHelpText": t("barangay.noah.gesture.windows"),
          "CooperativeGesturesHandler.MacHelpText": t("barangay.noah.gesture.mac"),
          "CooperativeGesturesHandler.MobileHelpText": t("barangay.noah.gesture.mobile"),
        },
      });
    } catch {
      onFail();
      return;
    }
    mapRef.current = map;
    // MapLibre names every map's canvas "Map"; give each one its own name.
    map.getCanvas().setAttribute("aria-label", mark(fill(t("barangay.noah.map.label"), { name: barangay.name })));
    map.touchZoomRotate.disableRotation();
    map.keyboard.disableRotation();

    // If the hazard file cannot be read, fall back to the static picture.
    map.on("error", (event) => {
      if (event.sourceId === "noah" && !cancelled) onFail();
    });

    // The boundary shapes are fetched once and reused for the outline, the
    // forest label and the starting view.
    const boundaries = fetch("/maps/gloria-boundaries.geojson").then((r) => r.json());
    const shapeOf = async () => (await boundaries).features.find((f) => f.properties.slug === barangay.slug);
    fitRef.current = async (animate) => {
      const feature = await shapeOf();
      if (!cancelled && feature) map.fitBounds(boundsOf(feature), { padding: 40, maxZoom: 14, animate });
    };

    map.on("load", async () => {
      if (cancelled) return;
      map.addSource("noah", { type: "vector", url: `pmtiles://${config.file}` });

      // The patterns, one per level, as small pictures MapLibre can repeat.
      await Promise.all(
        Object.keys(PATTERNS).map(async (level) => {
          const image = new Image(16, 16);
          image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(patternSvg(level))}`;
          await image.decode();
          map.addImage(`pattern-${level}`, image, { pixelRatio: 2 });
        })
      );

      // Each hazard: a color layer, then one pattern layer per level on top.
      // The colors and patterns say the same thing twice, so neither is
      // needed alone to read the map.
      for (const id of ALL_LAYERS) {
        const field = fieldOf(id);
        const colorMatch = ["match", ["get", field]];
        for (const level of levelsOf(id)) colorMatch.push(level.values, COLORS[level.name]);
        colorMatch.push("#000000");
        map.addLayer({
          id,
          type: "fill",
          source: "noah",
          "source-layer": id,
          layout: { visibility: "none" },
          paint: { "fill-color": colorMatch, "fill-opacity": 0.9 },
        });
        for (const level of levelsOf(id)) {
          map.addLayer({
            id: `${id}--${level.name}`,
            type: "fill",
            source: "noah",
            "source-layer": id,
            filter: ["in", ["get", field], ["literal", level.values]],
            layout: { visibility: "none" },
            paint: { "fill-pattern": `pattern-${level.name}`, "fill-opacity": 0.9 },
          });
        }
      }

      // Streets and buildings on top of the hazard colors.
      for (const layer of basemapOver()) map.addLayer(layer);

      // Boundaries: the barangay's own outline stands out; neighbors are thin;
      // the forest land is its own dashed, tinted area.
      map.addSource("boundaries", { type: "geojson", data: "/maps/gloria-boundaries.geojson" });
      map.addLayer({ id: "forest-fill", type: "fill", source: "boundaries", filter: ["==", ["get", "kind"], "forest"], paint: { "fill-color": "#4f8a3c", "fill-opacity": 0.22 } }, ALL_LAYERS[0]);
      map.addLayer({ id: "forest-line", type: "line", source: "boundaries", filter: ["==", ["get", "kind"], "forest"], paint: { "line-color": "#5b6b63", "line-width": 1.5, "line-dasharray": [3, 2] } });
      map.addLayer({ id: "barangay-lines", type: "line", source: "boundaries", filter: ["==", ["get", "kind"], "barangay"], paint: { "line-color": "#3f4d46", "line-width": 1 } });
      map.addLayer({ id: "outline-halo", type: "line", source: "boundaries", filter: ["==", ["get", "slug"], barangay.slug], layout: { "line-join": "round" }, paint: { "line-color": "#ffffff", "line-width": 7 } });
      map.addLayer({ id: "outline", type: "line", source: "boundaries", filter: ["==", ["get", "slug"], barangay.slug], layout: { "line-join": "round" }, paint: { "line-color": "#0f7a52", "line-width": 3.5 } });

      // The spot the visitor last chose.
      map.addSource("pick", { type: "geojson", data: { type: "FeatureCollection", features: [] } });
      map.addLayer({ id: "pick-dot", type: "circle", source: "pick", paint: { "circle-radius": 7, "circle-color": "#ffffff", "circle-stroke-color": "#10201a", "circle-stroke-width": 3 } });

      // Names are HTML labels (a map font server is not needed), hidden from
      // screen readers: the page text carries the same information.
      const label = (text, className, lngLat) =>
        new maplibregl.Marker({ element: Object.assign(document.createElement("span"), { textContent: text, className, ariaHidden: "true" }) })
          .setLngLat(lngLat)
          .addTo(map);
      label(barangay.name, "nmap__label", [barangay.location.coordinates.lng, barangay.location.coordinates.lat]);
      for (const other of index.barangays) {
        if (other.slug !== barangay.slug) label(other.name, "nmap__label nmap__label--neighbor", [other.coordinates.lng, other.coordinates.lat]);
      }
      try {
        const data = await boundaries;
        const forest = data.features.find((f) => f.properties.kind === "forest");
        const [w, s, e, n] = boundsOf(forest);
        label(t("barangays.map.forest"), "nmap__label nmap__label--forest", [(w + e) / 2, (s + n) / 2]);
      } catch {
        /* the dashed area is still drawn without its name */
      }

      map.on("click", (event) => {
        const { kind: k, scenario: sc, layerId: layer } = live.current;
        const found = map.queryRenderedFeatures(event.point, { layers: [layer] });
        const value = found.reduce((max, f) => Math.max(max, Number(f.properties[fieldOf(layer)])), 0);
        map.getSource("pick").setData({ type: "Feature", geometry: { type: "Point", coordinates: [event.lngLat.lng, event.lngLat.lat] } });
        setPick({ kind: k, scenario: sc, level: found.length ? levelName(layer, value) : null });
      });
      map.getCanvas().style.cursor = "crosshair";

      // Narrow the view to the barangay itself, with a little room around it.
      await fitRef.current?.(false);
      if (!cancelled) setReady(true);
    });

    return () => {
      cancelled = true;
      map.remove();
      mapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [barangay.slug]);

  // ---- Show only the chosen layer; forget the last click when it changes ----
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    for (const id of ALL_LAYERS) {
      const shown = id === layerId ? "visible" : "none";
      map.setLayoutProperty(id, "visibility", shown);
      const patternShown = shown === "visible" && patterns ? "visible" : "none";
      for (const level of levelsOf(id)) map.setLayoutProperty(`${id}--${level.name}`, "visibility", patternShown);
    }
  }, [layerId, ready, patterns]);

  // Forget the last click when the layer changes.
  useEffect(() => {
    mapRef.current?.getSource("pick")?.setData({ type: "FeatureCollection", features: [] });
    setPick(null);
  }, [layerId, ready]);

  const move = (delta) => mapRef.current?.easeTo({ zoom: mapRef.current.getZoom() + delta, duration: reducedMotion() ? 0 : 300 });
  const reset = () => fitRef.current?.(!reducedMotion());

  // ---- Words for the current choice ----
  const kindName = (k) => t(`barangay.noah.kind.${k}`);
  const scenarioName = (k, i) => t(`barangay.noah.${k === "flood" ? "scenario" : "surge"}.${SCENARIO_LABELS[k][i]}`);
  const legendLevels = levelsOf(layerId).map((l) => l.name);
  const hazardWord = kindName(kind).toLowerCase();
  const scenarioText = kind === "flood" || kind === "surge" ? ` (${scenarioName(kind, scenario[kind])})` : "";

  let pickText = t("barangay.noah.pick.hint");
  if (pick) {
    pickText = pick.level
      ? fill(t("barangay.noah.pick.level"), { hazard: hazardWord + scenarioText, level: t(`barangay.noah.level.${pick.level}`) })
      : fill(t("barangay.noah.pick.none"), { hazard: hazardWord + scenarioText });
  }

  const set = (k) => () => setKind(k);
  const dated = formatCheckDate(noahMaps.sliceFetched, lang);

  return (
    <div className="hmap nmap">
      <div className="hmap__head">
        <h3 className="hmap__title">{mark(fill(t("barangay.hazards.map.title"), { name: barangay.name }))}</h3>
      </div>

      <div className="nmap__controls">
        <div className="nmap__group">
          <span className="nmap__group-label" id="nmap-kind">{t("barangay.noah.kinds")}</span>
          <div className="view-toggle" role="group" aria-labelledby="nmap-kind">
            {KINDS.map((k) => (
              <button key={k} type="button" aria-pressed={kind === k} onClick={set(k)}>
                {kindName(k)}
              </button>
            ))}
          </div>
        </div>
        {(kind === "flood" || kind === "surge") && (
          <div className="nmap__group">
            <span className="nmap__group-label" id="nmap-scenario">{t(`barangay.noah.${kind}.label`)}</span>
            <div className="view-toggle" role="group" aria-labelledby="nmap-scenario">
              {SCENARIO_LABELS[kind].map((_, i) => (
                <button key={i} type="button" aria-pressed={scenario[kind] === i} onClick={() => setScenario((s) => ({ ...s, [kind]: i }))}>
                  {scenarioName(kind, i)}
                </button>
              ))}
            </div>
          </div>
        )}
        <label className="nmap__check">
          <input type="checkbox" checked={patterns} onChange={(e) => setPatterns(e.target.checked)} />
          {t("barangay.noah.patterns")}
        </label>
      </div>

      <div className="nmap__stage">
        <div
          ref={box}
          className="nmap__canvas"
          role="group"
          aria-label={mark(fill(t("barangay.noah.map.label"), { name: barangay.name }))}
        />
        <div className="nmap__zoom">
          <button type="button" onClick={() => move(1)} aria-label={t("barangay.noah.zoomIn")}>+</button>
          <button type="button" onClick={() => move(-1)} aria-label={t("barangay.noah.zoomOut")}>−</button>
          <button type="button" onClick={reset} aria-label={mark(fill(t("barangay.noah.reset"), { name: barangay.name }))}>⌖</button>
        </div>
        {!ready && <p className="nmap__loading" role="status">{t("barangay.noah.loading")}</p>}
      </div>

      <p className="nmap__pick" role="status" aria-live="polite">{mark(pickText)}</p>

      <div className="hmap__legend">
        <span className="hmap__legend-title">{t(`barangay.noah.legend.${kind}`)}:</span>
        <ul>
          {legendLevels.map((level) => (
            <li key={level}>
              <Swatch level={level} patterned={patterns} />
              {t(`barangay.noah.level.${level}`)}
            </li>
          ))}
          <li>
            <span className="hmap__swatch nmap__swatch--forest" aria-hidden="true" />
            {t("barangays.map.forest")}
          </li>
        </ul>
      </div>
      <p className="hmap__note">{t(`barangay.noah.explain.${kind}`)}</p>
      {kind === "debris" && <p className="hmap__note">{t("barangay.noah.explain.debris")}</p>}

      <AreaTable name={barangay.name} slug={barangay.slug} />

      <p className="hmap__note">{mark(fill(t("barangay.noah.note"), { date: dated }))}</p>
      <p className="hmap__note">
        {rich("barangay.noah.credits", {
          noah: <ExternalLink href="https://noah.up.edu.ph/">Project NOAH</ExternalLink>,
          dataset: <ExternalLink href="https://data.bettergov.ph/datasets/22">BetterGov</ExternalLink>,
          odbl: <ExternalLink href="https://opendatacommons.org/licenses/odbl/1-0/">ODbL</ExternalLink>,
          terrain: <ExternalLink href="https://registry.opendata.aws/terrain-tiles/">Mapzen / AWS Open Data</ExternalLink>,
          osm: <ExternalLink href="https://www.openstreetmap.org/copyright">OpenStreetMap</ExternalLink>,
          protomaps: <ExternalLink href="https://protomaps.com/">Protomaps</ExternalLink>,
          hdx: <ExternalLink href="https://data.humdata.org/dataset/cod-ab-phl">HDX</ExternalLink>,
          ccby: <ExternalLink href="https://creativecommons.org/licenses/by/3.0/igo/">CC BY-IGO</ExternalLink>,
          maplibre: <ExternalLink href="https://maplibre.org/">MapLibre</ExternalLink>,
        })}{" "}
        {rich("barangay.noah.slice", {
          file: <a href={config.file} download>{fill(t("barangay.noah.sliceLink"), { size: config.sizeMiB })}</a>,
          streets: <a href="/maps/basemap/gloria.pmtiles" download>{fill(t("barangay.noah.streetsLink"), { size: "0.9" })}</a>,
        })}
      </p>
    </div>
  );
}
