// The top of the home page: a photo of Gloria, the tagline, the H1, a one-line
// subhead and the search box. The photo's place name and credit sit in the
// bottom corner.
//
// The search box is a PLACEHOLDER for review: it looks right but does nothing
// (no search backend is decided yet). It must be wired up or removed before
// launch.

import { useState } from "react";
import { T, useT } from "../../lib/I18n.jsx";
import { pickHeroPhoto } from "../../lib/heroPhoto.js";
import Icon from "../ui/Icon.jsx";
import Dot from "../ui/Dot.jsx";
import HeroChips from "./HeroChips.jsx";

export default function Hero() {
  const t = useT();
  // useState with a function runs the pick once per page load, so the photo
  // does not change when the component re-renders (for example, when the
  // theme button is pressed).
  const [photo] = useState(pickHeroPhoto);

  return (
    <section className="hero">
      {photo && (
        <img
          className="hero__photo"
          src={`/photos/hero/${photo.file}`}
          alt={photo.alt}
          width="1600"
          height="900"
        />
      )}
      <div className="hero__scrim" aria-hidden="true" />

      <div className="container hero__content">
        {/* The tagline is small and decorative. The H1 is the page's one
            real heading and comes first in the document. */}
        <p className="hero__tagline">
          <span className="hero__rule" aria-hidden="true" />
          <T id="home.hero.tagline" />
        </p>
        <h1>
          <T id="home.hero.title" />
        </h1>
        <p className="hero__sub">
          <T id="home.hero.sub" />
        </p>

        {/* Placeholder search. preventDefault stops the page from reloading. */}
        <form
          className="hero__search"
          role="search"
          onSubmit={(e) => e.preventDefault()}
        >
          <label htmlFor="hero-search" className="hero__search-label">
            <T id="home.hero.search.label" />
          </label>
          <div className="hero__search-row">
            <Icon name="search" size={22} />
            <input
              id="hero-search"
              type="search"
              name="q"
              placeholder={t("home.hero.search.placeholder")}
              autoComplete="off"
            />
            <button type="submit">
              <T id="home.hero.search.button" />
            </button>
          </div>
          <p className="hero__search-helper">
            <Icon name="arrow-down" size={16} />
            <T id="home.hero.search.helper" />
          </p>
        </form>

        <HeroChips />
      </div>

      {photo && (
        <p className="hero__credit">
          <Icon name="camera" size={16} />
          <span>
            {photo.place} <Dot /> <T id="home.hero.photoBy" /> {photo.credit}
          </span>
        </p>
      )}
    </section>
  );
}
