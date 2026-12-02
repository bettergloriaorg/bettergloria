// App decides which page to show based on the URL, and wraps every page in the
// shared Layout (the Header and Footer). This is the heart of "templating":
// the Header and Footer are written ONCE, in Layout, and every page gets them.

import { Routes, Route } from "react-router-dom";
import Layout from "./components/layout/Layout.jsx";
import Home from "./pages/Home.jsx";
import About from "./pages/About.jsx";

export default function App() {
  return (
    <Layout>
      {/* Each <Route> maps a URL to a page. Add a page by adding a Route. */}
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/about" element={<About />} />
      </Routes>
    </Layout>
  );
}
