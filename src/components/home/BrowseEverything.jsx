// "Browse everything": a card for each part of the site, for people who did
// not find what they needed in search or the task tiles. A card becomes a
// link only when its page exists (ready: true).

import { LocalLink as Link } from "../ui/LocalLink.jsx";
import { T } from "../../lib/I18n.jsx";
import Icon from "../ui/Icon.jsx";

const cards = [
  { key: "services", to: "/services", bar: "#36b383", ready: false },
  { key: "government", to: "/government", bar: "#e0c27e", ready: false },
  { key: "hotlines", to: "/hotlines", bar: "#6fcea4", ready: true },
  { key: "barangays", to: "/government/barangays", bar: "#b4873a", ready: true },
  { key: "transparency", to: "/transparency", bar: "#6fcea4", ready: false },
  { key: "about", to: "/about-gloria", bar: "#36b383", ready: true },
];

function Card({ card }) {
  const inner = (
    <>
      <span className="browse__bar" style={{ backgroundColor: card.bar }} aria-hidden="true" />
      <span className="browse__row">
        <span className="browse__label">
          <T id={`home.browse.${card.key}.label`} />
        </span>
        {card.ready ? (
          <Icon name="arrow-right" size={20} />
        ) : (
          <span className="pill pill--on-dark">
            <T id="shared.status.comingSoon" />
          </span>
        )}
      </span>
      <span className="browse__line">
        <T id={`home.browse.${card.key}.line`} />
      </span>
    </>
  );
  return card.ready ? (
    <Link to={card.to} className="browse__card">
      {inner}
    </Link>
  ) : (
    <div className="browse__card">{inner}</div>
  );
}

export default function BrowseEverything() {
  return (
    <section className="browse" aria-labelledby="browse-heading">
      <div className="container">
        <div className="section-head">
          <h2 id="browse-heading" className="section-title">
            <T id="home.browse.heading" />
          </h2>
          <p className="browse__intro">
            <T id="home.browse.intro" />
          </p>
        </div>
        <ul className="browse__grid">
          {cards.map((c) => (
            <li key={c.key}>
              <Card card={c} />
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
