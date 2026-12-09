// This is the entry point. It does three things, once:
//  1. pulls in the design tokens and the base styles (order matters: tokens first),
//  2. wraps the app in the router so URLs like /about-gloria work,
//  3. mounts <App /> into the <div id="root"> from index.html.

import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter } from "react-router-dom";

import "./styles/tokens.css"; // the design tokens (colors, spacing, type)
import "./styles/app.css"; // base/global styles that USE those tokens

import App from "./App.jsx";

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </React.StrictMode>
);
