// The middot (·) that separates short pieces of text, such as "Balete River ·
// Photo by ...". Some screen readers read it aloud as "middle dot". Here the
// visible dot is hidden from them (aria-hidden) and a visually hidden comma
// takes its place, so they pause instead.

import { Fragment } from "react";

export default function Dot() {
  return (
    <>
      <span aria-hidden="true">·</span>
      <span className="sr-only">, </span>
    </>
  );
}

// Turns a string such as "Updated 9:45 AM · Source: Open-Meteo" into pieces
// with a <Dot /> wherever " · " appears. Strings without one come back as is.
// `mark` (optional) is applied to each piece of text, for example to wrap
// words in a lang attribute.
export function withDots(text, mark = (piece) => piece) {
  if (typeof text !== "string") return text;
  if (!text.includes(" · ")) return mark(text);
  const parts = text.split(" · ");
  return parts.map((part, i) => (
    <Fragment key={i}>
      {i > 0 && (
        <>
          {" "}
          <Dot />{" "}
        </>
      )}
      {mark(part)}
    </Fragment>
  ));
}
