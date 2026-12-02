// Layout is the frame around every page: the skip link, the header, the main
// content area, and the footer. The {children} slot is where each page's content
// drops in. Change the header here and it changes on every page at once. That is
// the whole payoff over copying header.html into every file.

import Header from "./Header.jsx";
import Footer from "./Footer.jsx";
import { T } from "../../lib/I18n.jsx";

export default function Layout({ children }) {
  return (
    <>
      {/* Skip link: the first thing a keyboard user reaches. It jumps past the
          nav straight to the content. It is visually hidden until focused. */}
      <a className="skip-link" href="#main">
        <T id="shared.skip" />
      </a>

      <Header />

      {/* One <main> per page, with a matching id for the skip link.
          tabIndex=-1 lets focus land here after the skip link is used. */}
      <main id="main" tabIndex={-1} className="page">
        {children}
      </main>

      <Footer />
    </>
  );
}
