// The site footer: wordmark and disclaimer, link groups, family line and
// sign-off. Same layout as the design: a dark band in both themes.
//
// All text comes from src/data/<lang>/shared.json. The disclaimer is the fixed
// standing text and shows on every page, in the page's language.
//
// LINKS: a link is shown only when its page exists (ready: true). To add a
// page's link to the footer, build the page and flip its flag to true. A group
// with no ready links is left out. Internal links use `to`, external use `href`.

import { LocalLink as Link } from "../ui/LocalLink.jsx";
import ExternalLink from "../ui/ExternalLink.jsx";
import { T, useT } from "../../lib/I18n.jsx";

const groups = [
  {
    id: "find",
    links: [
      { key: "services", to: "/services", ready: false },
      { key: "government", to: "/government", ready: false },
      { key: "hotlines", to: "/hotlines", ready: true },
      { key: "barangays", to: "/government/barangays", ready: true },
      { key: "transparency", to: "/transparency", ready: false },
    ],
  },
  {
    id: "about",
    links: [
      // About BetterGloria.org (the site itself) has no page yet.
      { key: "about", to: "/about-bettergloria", ready: false },
      { key: "neutral", to: "/about-bettergloria#neutral", ready: false },
      { key: "contribute", to: "/contribute", ready: false },
      { key: "contact", to: "/contact", ready: false },
    ],
  },
  {
    id: "legal",
    links: [
      { key: "accessibility", to: "/accessibility", ready: false },
      { key: "privacy", to: "/privacy", ready: false },
      { key: "terms", to: "/terms", ready: false },
    ],
  },
  {
    id: "network",
    links: [
      {
        key: "orientalMindoro",
        href: "https://betterorientalmindoro.org",
        ready: true,
      },
      { key: "betterGov", href: "https://bettergov.ph", ready: true },
      { key: "allLgu", href: "https://lgu.bettergov.ph", ready: true },
    ],
  },
];

export default function Footer() {
  const t = useT();

  return (
    <footer className="site-footer">
      <div className="container">
        <div className="site-footer__top">
          <div className="site-footer__brand">
            {/* The dark-background logo is used in both themes because the
                footer is always dark. The brand name is not translated. */}
            <img
              className="site-footer__logo"
              src="/logo/bettergloria-bamboo-lockup-dark.svg"
              alt="BetterGloria.org"
              width="220"
              height="55"
            />
            <p className="site-footer__disclaimer">
              <T id="shared.footer.disclaimer" />
            </p>
          </div>

          <nav className="site-footer__nav" aria-label={t("shared.footer.navLabel")}>
            {groups.map((group) => {
              const links = group.links.filter((l) => l.ready);
              if (links.length === 0) return null;
              return (
                <div className="site-footer__group" key={group.id}>
                  <h2 className="site-footer__heading">
                    <T id={`shared.footer.group.${group.id}`} />
                  </h2>
                  <ul>
                    {links.map((l) => (
                      <li key={l.key}>
                        {l.to ? (
                          <Link to={l.to}>
                            <T id={`shared.footer.link.${l.key}`} />
                          </Link>
                        ) : (
                          <ExternalLink href={l.href}>
                            <T id={`shared.footer.link.${l.key}`} />
                          </ExternalLink>
                        )}
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </nav>
        </div>

        <div className="site-footer__bottom">
          <p>
            <T id="shared.footer.family" />
          </p>
          <p>
            <T id="shared.footer.signoff" />{" "}
            <span className="site-footer__cost">
              <T id="shared.footer.cost.label" />{" "}
              {/* Screen readers announce the peso sign as "P", so they get the
                  amount in words instead. */}
              <span aria-hidden="true">₱0.</span>
              <span className="sr-only">
                <T id="shared.footer.cost.spoken" />.
              </span>
            </span>
          </p>
        </div>
      </div>
    </footer>
  );
}
