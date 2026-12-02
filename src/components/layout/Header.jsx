// The site header: the logo, the main navigation, and a light/dark toggle.
// The logo comes in four SVG files (full logo and wordmark, each for light and
// dark backgrounds). CSS picks the right one by screen width and theme, so this
// component only has to render the links, not switch images in JavaScript.

import { NavLink } from "react-router-dom";
import { useEffect, useState } from "react";
import { T, useT } from "../../lib/I18n.jsx";

export default function Header() {
  const t = useT();
  // A small piece of React state for the theme. It reads any saved choice once,
  // then writes the choice onto <html data-theme="..."> so the tokens switch.
  const [theme, setTheme] = useState(
    () => localStorage.getItem("bg-theme") || "light"
  );

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
    localStorage.setItem("bg-theme", theme);
  }, [theme]);

  return (
    <header className="site-header">
      <div className="container site-header__inner">
        {/* The logo is one link. The images inside are decorative (alt="")
            because the link's aria-label already says "BetterGloria, home". */}
        <NavLink to="/" className="logo-link" aria-label={t("shared.logo.homeLabel")}>
          {/* Desktop: full logo. Hidden on narrow screens by CSS. */}
          <img
            className="logo logo--full logo--light"
            src="/logo/bettergloria-logo.svg"
            alt=""
            width="240"
            height="60"
          />
          <img
            className="logo logo--full logo--dark"
            src="/logo/bettergloria-logo-on-dark.svg"
            alt=""
            width="240"
            height="60"
          />
          {/* Mobile: wordmark only. Shown on narrow screens by CSS. */}
          <img
            className="logo logo--wordmark logo--light"
            src="/logo/bettergloria-wordmark.svg"
            alt=""
            width="180"
            height="40"
          />
          <img
            className="logo logo--wordmark logo--dark"
            src="/logo/bettergloria-wordmark-on-dark.svg"
            alt=""
            width="180"
            height="40"
          />
        </NavLink>

        {/* Main navigation. NavLink adds an "active" class on the current page,
            which we use to mark it for sighted and screen-reader users alike. */}
        <nav className="site-nav" aria-label={t("shared.nav.label")}>
          <ul>
            <li>
              <NavLink to="/" end>
                <T id="shared.nav.home" />
              </NavLink>
            </li>
            <li>
              <NavLink to="/about">
                <T id="shared.nav.about" />
              </NavLink>
            </li>
          </ul>
        </nav>

        <button
          type="button"
          className="theme-toggle"
          onClick={() => setTheme(theme === "light" ? "dark" : "light")}
          aria-pressed={theme === "dark"}
        >
          <T id="shared.theme.label" />
        </button>
      </div>
    </header>
  );
}
