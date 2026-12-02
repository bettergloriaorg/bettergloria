// The site header: the wordmark, the main navigation, and a light/dark toggle
// (the toggle is here mainly to show the design tokens flipping themes live).

import { NavLink } from "react-router-dom";
import { useEffect, useState } from "react";

export default function Header() {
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
        {/* Wordmark. "Better" is lighter, "Gloria" is bold: the town is the
            subject. aria-hidden on the decorative split so screen readers hear
            one clean name via the link label below. */}
        <NavLink to="/" className="wordmark" aria-label="BetterGloria, home">
          <span aria-hidden="true">
            <span className="wordmark__better">Better</span>
            <span className="wordmark__gloria">Gloria</span>
          </span>
        </NavLink>

        {/* Main navigation. NavLink adds an "active" class on the current page,
            which we use to mark it for sighted and screen-reader users alike. */}
        <nav className="site-nav" aria-label="Main">
          <ul>
            <li>
              <NavLink to="/" end>
                Home
              </NavLink>
            </li>
            <li>
              <NavLink to="/about">About</NavLink>
            </li>
          </ul>
        </nav>

        <button
          type="button"
          className="theme-toggle"
          onClick={() => setTheme(theme === "light" ? "dark" : "light")}
          aria-pressed={theme === "dark"}
        >
          {theme === "light" ? "Dark mode" : "Light mode"}
        </button>
      </div>
    </header>
  );
}
