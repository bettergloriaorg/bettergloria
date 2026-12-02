// React side of the translation setup.
//
//   <I18nProvider lang="en">   tells the whole app which language to show
//   <T id="shared.nav.home" /> renders the text; if it falls back to English
//                              on a Filipino page, it wraps it in lang="en"
//   useT()                     returns t(id) -> plain string, for attributes
//                              such as aria-label

import { createContext, useContext } from "react";
import { lookup } from "./i18n.js";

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
  return fallback ? <span lang="en">{text}</span> : text;
}
