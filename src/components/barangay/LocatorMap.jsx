// A small map of the whole town with one barangay highlighted. Like the map on
// the Barangays page it is a picture only: hidden from screen readers (the
// caption and the "Bordered by" sentence carry the same information) and with
// no tab stops.

import geo from "../../data/geo/gloria-barangays.json";

export default function LocatorMap({ psgc, others }) {
  return (
    <div className="brgy-map">
      <svg viewBox={geo.viewBox} aria-hidden="true" focusable="false" className="brgy-map__svg">
        <path d={geo.forest.path} fillRule={geo.fillRule} className="brgy-map__forest" />
        {others.map((code) => (
          <path key={code} d={geo.paths[code]} fillRule={geo.fillRule} className="brgy-map__shape" />
        ))}
        {/* Drawn last so its thick outline is not covered by its neighbors. */}
        <path d={geo.paths[psgc]} fillRule={geo.fillRule} className="brgy-map__shape is-active" />
      </svg>
    </div>
  );
}
