import Hero from "../components/home/Hero.jsx";
import Hotlines from "../components/home/Hotlines.jsx";
import NodeBand from "../components/home/NodeBand.jsx";
import UpcomingEvents from "../components/home/UpcomingEvents.jsx";

// The home page content. Everything here drops into Layout's {children} slot,
// so it already has the header and footer around it. Notice there is exactly
// one <h1> per page.

export default function Home() {
  return (
    <>
      <Hero />
      <NodeBand />
      <Hotlines />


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
