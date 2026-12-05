// The middot (·) that separates short pieces of text, such as "Balete River ·
// Photo by ...". Some screen readers read it aloud as "middle dot". Here the
// visible dot is hidden from them (aria-hidden) and a visually hidden comma
// takes its place, so they pause instead.

import { Fragment } from "react";

export default function Dot() {
  return (
    <>
      <span aria-hidden="true">·</span>
      <span className="visually-hidden">, </span>
    </>
  );
}

// Turns a string such as "Updated 9:45 AM · Source: Open-Meteo" into pieces
// with a <Dot /> wherever " · " appears. Strings without one come back as is.
export function withDots(text) {
  if (typeof text !== "string" || !text.includes(" · ")) return text;
  const parts = text.split(" · ");
  return parts.map((part, i) => (
    <Fragment key={i}>
      {i > 0 && (
        <>
          {" "}
          <Dot />{" "}
        </>
      )}
      {part}
    </Fragment>
  ));
}
