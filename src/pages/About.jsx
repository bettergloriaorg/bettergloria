// A second page. Its only job in this starter is to prove the point: it has the
// exact same header and footer as the home page, and you did not copy them here.
// They come from Layout. Edit the header once, both pages update.

import Seo from "../components/layout/Seo.jsx";
import { useLang } from "../lib/I18n.jsx";

export default function About() {
  const lang = useLang();
  return (
    <>
      <Seo page="about" translated={false} />
      {/* The text below is English only for now. On a Tagalog page it is
          marked as English so screen readers use the right voice. */}
      <section className="container section" lang={lang === "tl" ? "en" : undefined}>
      <h1 className="type-h1">About BetterGloria</h1>
      <p className="type-body-l">
        BetterGloria is a free, volunteer-built website for the people of Gloria.
        It collects the town's public information in one place. It is not an
        official municipal website, and it does not take sides.
      </p>
      <p>
        This page shares the same header and footer as the home page. They are
        written once in <code>Layout.jsx</code>, not copied into each page. That
        is the difference from the static version of the site.
      </p>
      </section>
    </>
  );
}
