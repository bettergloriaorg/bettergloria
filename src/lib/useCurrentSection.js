import { useEffect, useState } from "react";

// Tells which section the reader is in, for an "On this page" list. A section
// counts as current while it overlaps the top third of the window; the last
// section counts once the reader reaches the bottom of the page. `ids` is the
// list of section element ids, in page order.
export function useCurrentSection(ids) {
  const [current, setCurrent] = useState(ids[0]);
  const key = ids.join("|");

  useEffect(() => {
    const list = key.split("|");
    const update = () => {
      const bottom = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4;
      if (bottom) return setCurrent(list[list.length - 1]);
      const line = window.innerHeight / 3;
      let found = list[0];
      for (const id of list) {
        const el = document.getElementById(id);
        if (el && el.getBoundingClientRect().top <= line) found = id;
      }
      setCurrent(found);
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, [key]);

  return current;
}
