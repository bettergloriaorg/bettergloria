// The site header: the logo, the main navigation, and a light/dark toggle.
// The logo comes in two SVG files (full logo, one for light and one for dark
// backgrounds). CSS picks the right one by theme, so this component only has to
// render the links, not switch images in JavaScript.

import { Link, useLocation } from "react-router-dom";
import { LocalNavLink as NavLink, switchLangPath } from "../ui/LocalLink.jsx";
import { useEffect, useRef, useState } from "react";
import { T, useT, useLang, useRich } from "../../lib/I18n.jsx";
import Icon from "../ui/Icon.jsx";

// Each language is named in itself, the usual convention for a switcher.
const LANGUAGE_NAMES = { en: "English", tl: "Tagalog" };

export default function Header() {
  const t = useT();
  const lang = useLang();
  const { rich } = useRich();
  const location = useLocation();
  // The same page in the other language (separate URLs: "/" and "/tl/").
  const otherLang = lang === "tl" ? "en" : "tl";
  const otherPath =
    switchLangPath(location.pathname, otherLang) + location.search + location.hash;
  // The theme. A script in index.html sets <html data-theme> before the page
  // paints, so there is no flash of the wrong theme. It uses the saved choice,
  // otherwise the device's light/dark setting, and this state starts from that.
  // A choice is saved only when the visitor makes one; until then the page
  // keeps following the device setting.
  const [theme, setTheme] = useState(
    () => document.documentElement.getAttribute("data-theme") || "light"
  );

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
  }, [theme]);

  function chooseTheme(next) {
    localStorage.setItem("bg-theme", next);
    setTheme(next);
  }

  useEffect(() => {
    if (localStorage.getItem("bg-theme")) return;
    const query = window.matchMedia("(prefers-color-scheme: dark)");
    const follow = (e) => {
      if (!localStorage.getItem("bg-theme")) setTheme(e.matches ? "dark" : "light");
    };
    query.addEventListener("change", follow);
    return () => query.removeEventListener("change", follow);
  }, []);

  // Mobile menu. On narrow screens the nav and theme button live in a panel
  // that this state opens and closes. On wide screens CSS shows them inline
  // and the menu button is hidden, so this state does nothing there.
  const [menuOpen, setMenuOpen] = useState(false);
  const headerRef = useRef(null);
  const menuButtonRef = useRef(null);

  // After the user picks a link, close the menu and move focus to the page
  // content (the clicked link has just disappeared).
  useEffect(() => {
    setMenuOpen((wasOpen) => {
      if (wasOpen) document.getElementById("main")?.focus();
      return false;
    });
  }, [location.pathname]);

  // Close the menu if the window grows to the wide layout.
  useEffect(() => {
    const wide = window.matchMedia("(min-width: 48em)");
    const onChange = (e) => e.matches && setMenuOpen(false);
    wide.addEventListener("change", onChange);
    return () => wide.removeEventListener("change", onChange);
  }, []);

  // While the menu is open: Escape closes it and returns focus to the menu
  // button, and Tab cycles inside the header instead of reaching the page
  // behind it.
  useEffect(() => {
    if (!menuOpen) return;
    const onKeyDown = (e) => {
      if (e.key === "Escape") {
        setMenuOpen(false);
        menuButtonRef.current?.focus();
        return;
      }
      if (e.key !== "Tab") return;
      const items = [
        ...headerRef.current.querySelectorAll("a[href], button"),
      ].filter((el) => el.offsetParent !== null);
      const first = items[0];
      const last = items[items.length - 1];
      const active = document.activeElement;
      if (!headerRef.current.contains(active)) {
        e.preventDefault();
        first.focus();
      } else if (e.shiftKey && active === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && active === last) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [menuOpen]);

  return (
    <header className="site-header" ref={headerRef}>
      <div className="container site-header__inner">
        {/* The logo is one link. The images inside are decorative (alt="")
            because the link's aria-label already says "BetterGloria, home". */}
        <NavLink to="/" className="logo-link" aria-label={t("shared.logo.homeLabel")}>
          {/* The full logo at every screen size. CSS shows the light or dark
              version to match the theme and sets the width. */}
          <img
            className="logo logo--full logo--light"
            src="/logo/bettergloria-bamboo-lockup-light.svg"
            alt=""
            width="240"
            height="60"
          />
          <img
            className="logo logo--full logo--dark"
            src="/logo/bettergloria-bamboo-lockup-dark.svg"
            alt=""
            width="240"
            height="60"
          />
        </NavLink>

        {/* Menu button: narrow screens only. The label stays "Menu"; the
            open or closed state is announced through aria-expanded, and only
            the icon changes. */}
        <button
          type="button"
          ref={menuButtonRef}
          className="menu-button"
          aria-expanded={menuOpen}
          aria-controls="site-menu"
          aria-label={t("shared.menu.label")}
          onClick={() => setMenuOpen(!menuOpen)}
        >
          <Icon name={menuOpen ? "x" : "menu"} size={22} />
        </button>

        {/* The panel: inline on wide screens, a dropdown on narrow ones. */}
        <div
          id="site-menu"
          className={"site-header__panel" + (menuOpen ? " is-open" : "")}
        >
          {/* Main navigation. NavLink adds an "active" class on the current page,
              which we use to mark it for sighted and screen-reader users alike. */}
          <nav className="site-nav" aria-label={t("shared.nav.label")}>
            <ul>
              <li>
                <NavLink to="/" end>
                  <T id="shared.nav.home" />
                  <Icon name="chevron-right" size={20} />
                </NavLink>
              </li>
              <li>
                <NavLink to="/hotlines">
                  <T id="shared.nav.hotlines" />
                  <Icon name="chevron-right" size={20} />
                </NavLink>
              </li>
              <li>
                <NavLink to="/government/barangays">
                  <T id="shared.nav.barangays" />
                  <Icon name="chevron-right" size={20} />
                </NavLink>
              </li>
              <li>
                <NavLink to="/about-gloria">
                  <T id="shared.nav.about" />
                  <Icon name="chevron-right" size={20} />
                </NavLink>
              </li>
            </ul>
          </nav>

          {/* Wide screens: a pill that shows the CURRENT language, so nobody
              mistakes it for a "switch to English" button. It is a real link
              (each language has its own URL). On hover and keyboard focus a
              tooltip says what a click does, like the theme button. The tooltip
              is also part of the link's name, which starts with the visible
              text ("English, switch language to Tagalog"). */}
          <Link to={otherPath} className="lang-toggle" hrefLang={otherLang}>
            <Icon name="globe" size={16} />
            <span lang={lang}>{LANGUAGE_NAMES[lang]}</span>
            <span className="lang-toggle__tip">
              <span className="sr-only">. </span>
              {rich("shared.language.switchTo", {
                language: <span lang={otherLang}>{LANGUAGE_NAMES[otherLang]}</span>,
              })}
            </span>
          </Link>

          {/* Wide screens: one round button. Its label says what a click
              does and changes with the theme, so it has no aria-pressed.
              The icon shows the mode a click switches to. The label appears
              as a tooltip on hover and keyboard focus, and is always the
              button's accessible name. */}
          <button
            type="button"
            className="theme-toggle"
            onClick={() => chooseTheme(theme === "light" ? "dark" : "light")}
          >
            <Icon name={theme === "dark" ? "sun" : "moon"} size={18} />
            <span className="theme-toggle__tip">
              <T
                id={
                  theme === "dark"
                    ? "shared.theme.switchToLight"
                    : "shared.theme.switchToDark"
                }
              />
            </span>
          </button>

          {/* Narrow screens (inside the menu): both languages, the current one
              marked. Links, not buttons, because each is its own page. */}
          <div className="lang-switch" role="group" aria-labelledby="lang-switch-label">
            <span id="lang-switch-label" className="theme-switch__label">
              <T id="shared.language.label" />
            </span>
            <div className="lang-switch__options">
              {["en", "tl"].map((code) => (
                <Link
                  key={code}
                  to={code === lang ? location.pathname : switchLangPath(location.pathname, code) + location.search + location.hash}
                  lang={code}
                  hrefLang={code}
                  aria-current={code === lang ? "true" : undefined}
                >
                  {LANGUAGE_NAMES[code]}
                </Link>
              ))}
            </div>
          </div>

          {/* Narrow screens (inside the menu): a Light / Dark switch. */}
          <div className="theme-switch" role="group" aria-labelledby="theme-switch-label">
            <span id="theme-switch-label" className="theme-switch__label">
              <T id="shared.theme.appearance" />
            </span>
            <div className="theme-switch__options" data-selected={theme}>
              <button
                type="button"
                aria-pressed={theme === "light"}
                onClick={() => chooseTheme("light")}
              >
                <Icon name="sun" size={16} />
                <T id="shared.theme.light" />
              </button>
              <button
                type="button"
                aria-pressed={theme === "dark"}
                onClick={() => chooseTheme("dark")}
              >
                <Icon name="moon" size={16} />
                <T id="shared.theme.dark" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </header>
  );
}
