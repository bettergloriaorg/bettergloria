// App decides which page to show based on the URL, and wraps every page in the
// shared Layout (the Header and Footer). English pages live at "/" and Tagalog
// pages at "/tl/": the same pages are listed once and shown in either language.

import { useEffect } from "react";
import { Routes, Route } from "react-router-dom";
import Layout from "./components/layout/Layout.jsx";
import Home from "./pages/Home.jsx";
import About from "./pages/About.jsx";
import History from "./pages/History.jsx";
import Barangays from "./pages/Barangays.jsx";
import Barangay from "./pages/Barangay.jsx";
import HotlinesPage from "./pages/Hotlines.jsx";
import NotFound from "./pages/NotFound.jsx";
import { I18nProvider } from "./lib/I18n.jsx";
import { lookup } from "./lib/i18n.js";

function Pages({ lang }) {
  // Keep <html lang> in step with the page so screen readers pick the right
  // voice and pronunciation.
  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  // The spoken text for the external-link icon lives in CSS (a pseudo-element
  // cannot read the translation files), so hand it over as a custom property.
  useEffect(() => {
    const { text } = lookup(lang, "shared.link.newTab");
    document.documentElement.style.setProperty("--external-alt", JSON.stringify(text));
  }, [lang]);

  return (
    <I18nProvider lang={lang}>
      <Layout>
        {/* Each <Route> maps a URL to a page. Add a page by adding a Route.
            Inside the "/tl/*" route below, these paths are relative to /tl. */}
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/about-gloria" element={<About />} />
          <Route path="/about-gloria/history" element={<History />} />
          <Route path="/government/barangays" element={<Barangays />} />
          <Route path="/government/barangays/:slug" element={<Barangay />} />
          <Route path="/hotlines" element={<HotlinesPage />} />
          {/* Anything else is a missing page. Keep the real list of pages in
              src/routes.js in step with the routes above. */}
          <Route path="*" element={<NotFound />} />
        </Routes>
      </Layout>
    </I18nProvider>
  );
}

export default function App() {
  return (
    <Routes>
      <Route path="/tl/*" element={<Pages lang="tl" />} />
      <Route path="/*" element={<Pages lang="en" />} />
    </Routes>
  );
}
