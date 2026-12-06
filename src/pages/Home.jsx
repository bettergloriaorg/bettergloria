import Seo from "../components/layout/Seo.jsx";
import Hero from "../components/home/Hero.jsx";
import NodeBand from "../components/home/NodeBand.jsx";
import Hotlines from "../components/home/Hotlines.jsx";
import TodayInGloria from "../components/home/TodayInGloria.jsx";
import CommonTasks from "../components/home/CommonTasks.jsx";
import GetToKnowGloria from "../components/home/GetToKnowGloria.jsx";
import UpcomingEvents from "../components/home/UpcomingEvents.jsx";
import BrowseEverything from "../components/home/BrowseEverything.jsx";
import UnofficialNote from "../components/home/UnofficialNote.jsx";

// The home page content. Everything here drops into Layout's {children} slot,
// so it already has the header and footer around it. Notice there is exactly
// one <h1> per page (in Hero). The latest advisories and recent updates
// sections are added once there is content for them.

export default function Home() {
  return (
    <>
      <Seo page="home" />
      <Hero />
      <NodeBand />
      <Hotlines />
      <TodayInGloria />
      <CommonTasks />
      <GetToKnowGloria />
      <UpcomingEvents />
      <BrowseEverything />
      <UnofficialNote />
    </>
  );
}
