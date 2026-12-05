// A photo section so the page feels like a town, not just a directory. Uses
// the same photo list as the hero (only photos with permission confirmed),
// each with its place name and photographer credit.

import { LocalLink as Link } from "../ui/LocalLink.jsx";
import photos from "../../data/photos.json";
import { T } from "../../lib/I18n.jsx";
import Icon from "../ui/Icon.jsx";
import Dot from "../ui/Dot.jsx";

// These links appear once their pages exist.
const EXPLORE_PAGE_READY = false;
const CONTRIBUTE_PAGE_READY = false;

const shown = photos.photos.filter((p) => p.permission === true).slice(0, 3);

export default function GetToKnowGloria() {
  if (shown.length < 3) return null;

  return (
    <section className="section know" aria-labelledby="know-heading">
      <div className="container">
        <div className="section-head">
          <div className="know__intro">
            <h2 id="know-heading" className="section-title">
              <T id="home.know.heading" />
            </h2>
            <p className="type-body-l">
              <T id="home.know.intro" />
            </p>
          </div>
          {EXPLORE_PAGE_READY && (
            <Link to="/about-gloria" className="section-link">
              <T id="home.know.explore" />
              <Icon name="arrow-right" size={18} />
            </Link>
          )}
        </div>

        <ul className="mosaic">
          {shown.map((p, i) => (
            <li key={p.id} className={`mosaic__item mosaic__item--${i}`}>
              <figure>
                <img
                  src={`/photos/hero/${p.file}`}
                  alt={p.alt}
                  loading="lazy"
                  width="800"
                  height="600"
                />
                <figcaption>
                  <Icon name="map-pin" size={14} />
                  <span>
                    {p.place} <Dot /> <T id="home.hero.photoBy" /> {p.credit}
                  </span>
                </figcaption>
              </figure>
            </li>
          ))}
        </ul>

        <div className="invite">
          <span className="invite__icon" aria-hidden="true">
            <Icon name="camera" size={24} />
          </span>
          <p>
            <T id="home.know.invite" />
          </p>
          {CONTRIBUTE_PAGE_READY && (
            <Link to="/contribute" className="invite__button">
              <T id="home.know.inviteButton" />
            </Link>
          )}
        </div>
      </div>
    </section>
  );
}
