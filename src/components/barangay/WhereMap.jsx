// The "Where it is" map: a street map of Gloria with the barangay outlined,
// street names, and two views (Streets, Terrain). It is built from our own
// copy of OpenStreetMap data (public/maps/basemap/gloria.pmtiles), so it works
// for every barangay.
//
// MapLibre is large, so this file loads only when the section scrolls near
// (see WhereMap's wrapper in WhereIt.jsx). If the map cannot start, the wrapper
// shows the small drawn map instead. The caption and the "Bordered by"
// sentence on the page carry the same information in words.
//
// Accessibility: the views are ordinary buttons (aria-pressed); the map moves
// with the arrow keys and zooms with + and -, plus visible zoom buttons;
// scrolling the page never zooms the map by accident (cooperative gestures);
// map labels are hidden from screen readers because the page text says the same.

import { useEffect, useRef, useState } from "react";
import * as maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { useT, useMark } from "../../lib/I18n.jsx";
import { fill } from "../../lib/i18n.js";
import { BASEMAP_SOURCE, basemapLabels, basemapOver, basemapUnder } from "../../lib/basemap.js";
import { FONT, GLYPHS, TERRAIN, boundsOf, reducedMotion, registerProtocol } from "../../lib/mapkit.js";
import index from "../../data/barangays/index.json";

const TOWN = [121.23, 12.86, 121.51, 13.0]; // west, south, east, north
const VIEWS = ["streets", "terrain"];

export default function WhereMap({ barangay, onFail }) {
  const t = useT();
  const mark = useMark();
  const box = useRef(null);
  const mapRef = useRef(null);
  const fitRef = useRef(null);
  const [view, setView] = useState("streets");
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let map;
    let cancelled = false;
    try {
      registerProtocol();
      map = new maplibregl.Map({
        container: box.current,
        style: {
          version: 8,
          glyphs: GLYPHS,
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
            ...basemapOver(),
            ...basemapLabels(FONT),
          ],
        },
        bounds: TOWN,
        fitBoundsOptions: { animate: false },
        minZoom: 10,
        maxZoom: 17,
        maxBounds: [[TOWN[0] - 0.02, TOWN[1] - 0.02], [TOWN[2] + 0.02, TOWN[3] + 0.02]],
        attributionControl: false, // the credits are real text under the map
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
    map.getCanvas().setAttribute("aria-label", mark(fill(t("barangay.where.map.label"), { name: barangay.name })));
    map.touchZoomRotate.disableRotation();
    map.keyboard.disableRotation();
    map.on("error", (event) => {
      if (event.sourceId === BASEMAP_SOURCE && !cancelled) onFail();
    });

    const boundaries = fetch("/maps/gloria-boundaries.geojson").then((r) => r.json());
    fitRef.current = async (animate) => {
      const feature = (await boundaries).features.find((f) => f.properties.slug === barangay.slug);
      if (!cancelled && feature) map.fitBounds(boundsOf(feature), { padding: 40, maxZoom: 15, animate });
    };

    map.on("load", async () => {
      if (cancelled) return;
      map.addSource("boundaries", { type: "geojson", data: "/maps/gloria-boundaries.geojson" });
      map.addLayer({ id: "forest-fill", type: "fill", source: "boundaries", filter: ["==", ["get", "kind"], "forest"], paint: { "fill-color": "#4f8a3c", "fill-opacity": 0.22 } }, "base-buildings");
      map.addLayer({ id: "forest-line", type: "line", source: "boundaries", filter: ["==", ["get", "kind"], "forest"], paint: { "line-color": "#5b6b63", "line-width": 1.5, "line-dasharray": [3, 2] } });
      map.addLayer({ id: "barangay-lines", type: "line", source: "boundaries", filter: ["==", ["get", "kind"], "barangay"], paint: { "line-color": "#3f4d46", "line-width": 1 } });
      map.addLayer({ id: "outline-halo", type: "line", source: "boundaries", filter: ["==", ["get", "slug"], barangay.slug], layout: { "line-join": "round" }, paint: { "line-color": "#ffffff", "line-width": 7 } });
      map.addLayer({ id: "outline", type: "line", source: "boundaries", filter: ["==", ["get", "slug"], barangay.slug], layout: { "line-join": "round" }, paint: { "line-color": "#0f7a52", "line-width": 3.5 } });

      const label = (text, className, lngLat) =>
        new maplibregl.Marker({ element: Object.assign(document.createElement("span"), { textContent: text, className, ariaHidden: "true" }) })
          .setLngLat(lngLat)
          .addTo(map);
      for (const other of index.barangays) {
        const here = other.slug === barangay.slug;
        label(other.name, here ? "nmap__label" : "nmap__label nmap__label--neighbor", [other.coordinates.lng, other.coordinates.lat]);
      }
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

  // Terrain view: stronger relief, no buildings. Streets view: the default.
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    map.setPaintProperty("relief", "hillshade-exaggeration", view === "terrain" ? 1 : 0.5);
    map.setLayoutProperty("base-buildings", "visibility", view === "terrain" ? "none" : "visible");
  }, [view, ready]);

  const move = (delta) => mapRef.current?.easeTo({ zoom: mapRef.current.getZoom() + delta, duration: reducedMotion() ? 0 : 300 });
  const reset = () => fitRef.current?.(!reducedMotion());

  return (
    <div className="nmap wmap">
      <div className="nmap__controls">
        <div className="nmap__group">
          <span className="nmap__group-label" id="wmap-view">{t("barangay.where.view")}</span>
          <div className="view-toggle" role="group" aria-labelledby="wmap-view">
            {VIEWS.map((v) => (
              <button key={v} type="button" aria-pressed={view === v} onClick={() => setView(v)}>
                {t(`barangay.where.view.${v}`)}
              </button>
            ))}
          </div>
        </div>
      </div>
      <div className="nmap__stage">
        <div
          ref={box}
          className="nmap__canvas"
          role="group"
          aria-label={mark(fill(t("barangay.where.map.label"), { name: barangay.name }))}
        />
        <div className="nmap__zoom">
          <button type="button" onClick={() => move(1)} aria-label={t("barangay.noah.zoomIn")}>+</button>
          <button type="button" onClick={() => move(-1)} aria-label={t("barangay.noah.zoomOut")}>−</button>
          <button type="button" onClick={reset} aria-label={mark(fill(t("barangay.noah.reset"), { name: barangay.name }))}>⌖</button>
        </div>
        {!ready && <p className="nmap__loading" role="status">{t("barangay.noah.loading")}</p>}
      </div>
      <p className="hmap__note">{t("barangay.where.credits")}</p>
    </div>
  );
}
