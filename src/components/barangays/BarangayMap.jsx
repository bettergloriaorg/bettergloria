// The map beside the list. It is a mouse-and-touch extra: the list and table
// carry every fact, so the drawing is hidden from screen readers (aria-hidden)
// and adds no tab stops. The caption under it is real text.
//
// Hovering (or tapping) a shape marks the same barangay in the list, and
// pointing at a list item marks its shape. "active" is the slug of the marked
// barangay; the page owns it so the two stay in step. A shape is also a link
// once barangay pages exist (the `linkTo` prop), with tabindex -1 so keyboard
// users reach it through the list instead.

import { useRef, useState } from "react";
import geo from "../../data/geo/gloria-barangays.json";
import { LocalLink as Link } from "../ui/LocalLink.jsx";

export default function BarangayMap({ barangays, matching, active, onActive, linkTo, forestLabel }) {
  const boxRef = useRef(null);
  const [pointer, setPointer] = useState(null); // where the name label sits
  const [overForest, setOverForest] = useState(false); // pointing at the forest land
  const bySlug = new Map(barangays.map((b) => [b.psgc, b]));
  const filtering = matching.size < barangays.length;
  const activeBarangay = barangays.find((b) => b.slug === active);

  const track = (e) => {
    const box = boxRef.current.getBoundingClientRect();
    setPointer({ x: e.clientX - box.left, y: e.clientY - box.top });
  };

  return (
    <div className="brgy-map" ref={boxRef}>
      <svg
        viewBox={geo.viewBox}
        aria-hidden="true"
        focusable="false"
        className="brgy-map__svg"
        onMouseLeave={() => {
          onActive(null);
          setPointer(null);
          setOverForest(false);
        }}
      >
        {/* The forest land is not a barangay: it has its own look and is never a link. */}
        <path
          d={geo.forest.path}
          fillRule={geo.fillRule}
          className="brgy-map__forest"
          onMouseEnter={() => {
            onActive(null);
            setOverForest(true);
          }}
          onMouseMove={track}
          onMouseLeave={() => setOverForest(false)}
        />
        {Object.entries(geo.paths).map(([psgc, d]) => {
          const b = bySlug.get(psgc);
          if (!b) return null;
          const shape = (
            <path
              d={d}
              fillRule={geo.fillRule}
              className={
                "brgy-map__shape" +
                (filtering && !matching.has(b.slug) ? " is-dim" : "")
              }
              onMouseEnter={() => {
                onActive(b.slug);
                setOverForest(false);
              }}
              onMouseMove={track}
              onClick={() => onActive(b.slug)}
            />
          );
          return linkTo ? (
            <Link key={psgc} to={linkTo(b)} tabIndex={-1}>
              {shape}
            </Link>
          ) : (
            <g key={psgc}>{shape}</g>
          );
        })}
        {/* The marked shape drawn again on top, so its thick outline is not
            covered by the neighbors. It ignores the pointer. */}
        {activeBarangay && (
          <path
            d={geo.paths[activeBarangay.psgc]}
            fillRule={geo.fillRule}
            className="brgy-map__shape is-active"
            pointerEvents="none"
          />
        )}
      </svg>
      {overForest && pointer && (
        <span className="brgy-map__label brgy-map__label--forest" style={{ left: pointer.x, top: pointer.y }}>
          {forestLabel}
        </span>
      )}
      {activeBarangay && pointer && (
        <span className="brgy-map__label" style={{ left: pointer.x, top: pointer.y }}>
          {activeBarangay.name}
        </span>
      )}
    </div>
  );
}
