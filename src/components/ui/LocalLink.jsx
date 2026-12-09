// Links that stay in the current language. English pages live at "/" and
// Tagalog pages at "/tl/", so on a Tagalog page a link to "/hotlines" has to
// point at "/tl/hotlines". Use these in place of react-router's Link and NavLink
// for every link to a page on this site.

import { Link, NavLink } from "react-router-dom";
import { useLang } from "../../lib/I18n.jsx";

export function localizePath(to, lang) {
  if (lang !== "tl" || typeof to !== "string" || !to.startsWith("/")) return to;
  return to === "/" ? "/tl" : "/tl" + to;
}

// The same page in another language: "/tl/hotlines" -> "/hotlines" and back.
export function switchLangPath(pathname, targetLang) {
  const base = pathname.replace(/^\/tl(?=\/|$)/, "") || "/";
  return targetLang === "tl" ? localizePath(base, "tl") : base;
}

export function LocalLink({ to, ...rest }) {
  const lang = useLang();
  return <Link to={localizePath(to, lang)} {...rest} />;
}

export function LocalNavLink({ to, ...rest }) {
  const lang = useLang();
  return <NavLink to={localizePath(to, lang)} {...rest} />;
}
