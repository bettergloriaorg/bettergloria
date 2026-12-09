// A short, friendly statement of what this site is. Styled quietly, not as a
// warning: the full disclaimer is in the footer.

import { LocalLink as Link } from "../ui/LocalLink.jsx";
import { T } from "../../lib/I18n.jsx";
import Icon from "../ui/Icon.jsx";

// "About BetterGloria.org" (what this site is, at /about-bettergloria) has no
// page yet, so the link stays hidden until it exists.
const SITE_ABOUT_PAGE_READY = false;

export default function UnofficialNote() {
  return (
    <section className="note" aria-labelledby="note-heading">
      <div className="container note__inner">
        <span className="note__badge" aria-hidden="true">
          <Icon name="info" size={22} />
        </span>
        <div>
          <h2 id="note-heading" className="note__title">
            <T id="home.note.title" />
          </h2>
          <p className="note__body">
            <T id="home.note.body" />
            {SITE_ABOUT_PAGE_READY && (
              <>
                {" "}
                <Link to="/about-bettergloria">
                  <T id="shared.footer.link.about" />
                </Link>
              </>
            )}
          </p>
        </div>
      </div>
    </section>
  );
}
