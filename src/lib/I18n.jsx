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

// Barangay, sitio and purok are Tagalog words used inside English sentences.
// So that a screen reader says them with the right pronunciation, wrap them in
// lang="tl" (the same idea as lang="en" for English on a Tagalog page).
// Only text that is in English is marked; Tagalog text needs no mark.
const TAGALOG_TERMS = /\b(barangays?|sitios?|puroks?)\b/gi;

export function markTerms(text) {
  if (typeof text !== "string" || !TAGALOG_TERMS.test(text)) return text;
  TAGALOG_TERMS.lastIndex = 0;
  // One wrapper element, so text inside a flex container (a button with an icon,
  // a breadcrumb item) stays a single item instead of one per piece.
  return (
    <span>
      {text.split(TAGALOG_TERMS).map((piece, i) =>
        i % 2 === 1 ? (
          <span lang="tl" key={i}>
            {piece}
          </span>
        ) : (
          <Fragment key={i}>{piece}</Fragment>
        )
      )}
    </span>
  );
}

// For text put together in a component (not through <T>): marks the terms when
// the page is in English. Use it on strings such as "Showing 3 of 27 barangays".
export function useMark() {
  const lang = useLang();
  return (text) => (lang === "en" ? markTerms(text) : text);
}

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
  const { text, lang: textLang, fallback } = lookup(lang, id);
  const mark = textLang === "en" ? markTerms : undefined;
  return fallback ? <span lang="en">{withDots(text, mark)}</span> : withDots(text, mark);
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
    const { text, lang: textLang, fallback } = lookup(lang, id);
    const out0 = transform ? transform(text) : text;
    const out = textLang === "en" ? markTerms(out0) : out0;
    return fallback ? <span lang="en">{out}</span> : out;
  };

  const rich = (id, values = {}) => {
    const { text, lang: textLang, fallback } = lookup(lang, id);
    const mark = textLang === "en" ? markTerms : undefined;
    const parts = text.split(/(\{\w+\})/g).map((segment, i) => {
      const m = segment.match(/^\{(\w+)\}$/);
      if (m && m[1] in values) return <Fragment key={i}>{values[m[1]]}</Fragment>;
      return <Fragment key={i}>{withDots(segment, mark)}</Fragment>;
    });
    return fallback ? <span lang="en">{parts}</span> : <>{parts}</>;
  };

  return { rich, tx };
}
