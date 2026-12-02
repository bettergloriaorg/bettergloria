// The site footer: the standing disclaimer in both languages, the family line,
// and a sign-off. The disclaimer text is fixed and appears on every page.
// Note the lang attribute on the Filipino paragraph so screen readers switch
// pronunciation.

export default function Footer() {
  return (
    <footer className="site-footer">
      <div className="container">
        <p lang="fil" className="site-footer__disclaimer">
          Hindi ito opisyal na website ng Munisipyo ng Gloria. Volunteer-run at
          hindi konektado sa LGU. Galing sa pampublikong source ang impormasyon,
          naka-link sa bawat pahina. Para sa opisyal na transaksyon, bisitahin
          ang Munisipyo o ang gloria.gov.ph.
        </p>
        <p className="site-footer__disclaimer">
          This is not an official website of the Municipality of Gloria. It is
          volunteer-run and not affiliated with the LGU. Information comes from
          public sources, linked on each page. For official transactions, visit
          the Municipal Hall or gloria.gov.ph.
        </p>
        <p className="site-footer__meta">
          Bahagi ng BetterGov.ph LGU network. &middot; Part of the BetterGov.ph
          LGU network.
        </p>
        <p className="site-footer__meta">
          Gawa ng mga volunteer para sa Gloria. &middot; Built by volunteers for
          Gloria.
        </p>
      </div>
    </footer>
  );
}
