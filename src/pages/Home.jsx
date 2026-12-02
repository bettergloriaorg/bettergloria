import UpcomingEvents from "../components/home/UpcomingEvents.jsx";

// The home page content. Everything here drops into Layout's {children} slot,
// so it already has the header and footer around it. Notice there is exactly
// one <h1> per page.

export default function Home() {
  return (
    <>
      {/* Hero. The tagline is small and decorative; the H1 is the real heading
          that says what the site is, for both search engines and screen readers. */}
      <section className="hero container">
        <p className="hero__tagline">Gloria, made clear.</p>
        <h1 className="type-display-l">
          Find what you need from the Municipality of Gloria
        </h1>
        <p className="type-body-l hero__sub">
          Services, hotlines, offices and public records, in one place.
        </p>
      </section>

      {/* A demo "card row" styled entirely with tokens, no Tailwind. */}
      <section className="container section">
        <h2 className="type-h2">Common tasks</h2>
        <ul className="card-grid">
          <li className="card">
            <h3 className="type-h3">Barangay clearance</h3>
            <p>What to bring and where to go.</p>
          </li>
          <li className="card">
            <h3 className="type-h3">Business permit</h3>
            <p>New, renewal, requirements and fees.</p>
          </li>
          <li className="card">
            <h3 className="type-h3">Emergency hotlines</h3>
            <p>Every number for Gloria.</p>
          </li>
        </ul>
      </section>

      <UpcomingEvents />
    </>
  );
}
