// Sets the page's <title>, description, canonical link and language alternates
// for the current page and language. Each page renders one <Seo>. index.html
// holds the English defaults for the moment before this runs.
//
//   <Seo page="home" />                     translated page: lists both languages
//   <Seo page="aboutGloria" translated={false} /> English-only page: the Tagalog URL
//                                           points to the English one as canonical
//   <Seo page="barangay" values={{ name: "Narra" }} />
//                                           fills {placeholders} in the texts
//   <Seo page="notFound" noindex />         error page: title and description only,
//                                           no canonical or alternates, and a
//                                           robots "noindex" tag
//
// Text comes from src/data/<lang>/seo.json ("<page>.title", "<page>.description",
// "<page>.ogTitle" and "<page>.ogDescription" (used when the link is shared).

import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import { useLang } from "../../lib/I18n.jsx";
import { lookup, fill } from "../../lib/i18n.js";
import { switchLangPath } from "../ui/LocalLink.jsx";

export const SITE_URL = "https://bettergloria.org";

const abs = (path) => SITE_URL + (path === "/" ? "/" : path.replace(/\/$/, ""));

// Find or create a tag in <head> by selector, then set its attributes.
function setTag(tag, selector, attrs) {
  let el = document.head.querySelector(selector);
  if (!el) {
    el = document.createElement(tag);
    el.setAttribute("data-seo", "");
    document.head.appendChild(el);
  }
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
}

export default function Seo({ page, translated = true, noindex = false, values }) {
  const lang = useLang();
  const { pathname } = useLocation();

  useEffect(() => {
    // An English-only page keeps English metadata, even at its /tl/ address.
    const textLang = translated ? lang : "en";
    const t = (id) => {
      const text = lookup(textLang, id).text;
      return values ? fill(text, values) : text;
    };
    const title = t(`seo.${page}.title`);
    const description = t(`seo.${page}.description`);
    const ogTitle = t(`seo.${page}.ogTitle`);
    const ogDescription = t(`seo.${page}.ogDescription`);

    const enPath = switchLangPath(pathname, "en");
    const tlPath = switchLangPath(pathname, "tl");
    // An untranslated page has one canonical address: the English one.
    const canonical = abs(translated && lang === "tl" ? tlPath : enPath);

    document.title = title;
    setTag("meta", 'meta[name="description"]', { name: "description", content: description });

    if (noindex) {
      // An error page must never be indexed or treated as a real address.
      setTag("meta", 'meta[name="robots"]', { name: "robots", content: "noindex" });
      document.head
        .querySelectorAll(
          'link[rel="canonical"], link[rel="alternate"][data-seo], meta[property="og:url"]'
        )
        .forEach((n) => n.remove());
      return () => document.head.querySelector('meta[name="robots"][data-seo]')?.remove();
    }

    setTag("link", 'link[rel="canonical"]', { rel: "canonical", href: canonical });
    setTag("meta", 'meta[property="og:title"]', {
      property: "og:title",
      content: ogTitle,
    });
    setTag("meta", 'meta[property="og:description"]', {
      property: "og:description",
      content: ogDescription,
    });
    setTag("meta", 'meta[property="og:url"]', { property: "og:url", content: canonical });
    setTag("meta", 'meta[property="og:locale"]', {
      property: "og:locale",
      content: textLang === "tl" ? "tl_PH" : "en_PH",
    });

    // hreflang alternates: only for pages that exist in both languages.
    document.head.querySelectorAll('link[rel="alternate"][data-seo]').forEach((n) => n.remove());
    if (translated) {
      const alternates = [
        ["en", abs(enPath)],
        ["tl", abs(tlPath)],
        ["x-default", abs(enPath)],
      ];
      for (const [hreflang, href] of alternates) {
        const el = document.createElement("link");
        el.setAttribute("rel", "alternate");
        el.setAttribute("hreflang", hreflang);
        el.setAttribute("href", href);
        el.setAttribute("data-seo", "");
        document.head.appendChild(el);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lang, page, translated, noindex, pathname, values?.name]);

  return null;
}
