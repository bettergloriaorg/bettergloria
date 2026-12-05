// React side of the translation setup.
//
//   <I18nProvider lang="en">   tells the whole app which language to show
//   <T id="shared.nav.home" /> renders the text; if it falls back to English
//                              on a Tagalog page, it wraps it in lang="en"
//   useT()                     returns t(id) -> plain string, for attributes
//                              such as aria-label

import { createContext, useContext, Fragment } from "react";
import { lookup } from "./i18n.js";
import { withDots } from "../components/ui/Dot.jsx";

const LangContext = createContext("en");

export function I18nProvider({ lang, children }) {
  return <LangContext.Provider value={lang}>{children}</LangContext.Provider>;
}

export function useLang() {
  return useContext(LangContext);
}

export function useT() {
  const lang = useLang();
  return (id) => lookup(lang, id).text;
}

export function T({ id }) {
  const lang = useLang();
  const { text, fallback } = lookup(lang, id);
  return fallback ? <span lang="en">{withDots(text)}</span> : withDots(text);
}

// Text made of a template plus values, such as "Opens {day}, {time}". Returns
// React nodes (not a plain string) so any English that shows up on a Tagalog
// page can be marked lang="en".
//
//   const { rich, tx } = useRich();
//   rich("home.today.hall.opensDay", { day, time })
//   tx("home.today.weather.code.rain")        // one string, as a node
//
// If the template itself falls back to English, the whole result is wrapped in
// lang="en". A value from tx() that falls back is wrapped on its own, so a
// Tagalog sentence with one English word inside is marked correctly.
export function useRich() {
  const lang = useLang();

  const tx = (id, transform) => {
    const { text, fallback } = lookup(lang, id);
    const out = transform ? transform(text) : text;
    return fallback ? <span lang="en">{out}</span> : out;
  };

  const rich = (id, values = {}) => {
    const { text, fallback } = lookup(lang, id);
    const parts = text.split(/(\{\w+\})/g).map((segment, i) => {
      const m = segment.match(/^\{(\w+)\}$/);
      if (m && m[1] in values) return <Fragment key={i}>{values[m[1]]}</Fragment>;
      return <Fragment key={i}>{withDots(segment)}</Fragment>;
    });
    return fallback ? <span lang="en">{parts}</span> : <>{parts}</>;
  };

  return { rich, tx };
}
