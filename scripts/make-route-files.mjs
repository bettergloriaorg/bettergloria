// Runs after `vite build`. Gives the host what it needs to send a real
// "404 Not Found" status for addresses that are not pages.
//
// A single-page app normally answers every address with index.html and status
// 200, so a mistyped address looks like a working page ("soft 404") and search
// engines keep it. Instead this script:
//   1. writes a real file for every page: dist/hotlines/index.html and
//      dist/tl/hotlines/index.html (the same app shell as index.html), and
//   2. writes dist/404.html, also the app shell. React then shows the Not Found
//      page for the address.
// Cloudflare Pages answers any address that has no file with 404.html AND a 404
// status, as long as the project has no "single-page app" fallback rule. Do
// not add a catch-all rewrite or redirect to index.html on the host.

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { PAGE_PATHS } from "../src/routes.js";

const dist = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../dist");
const shell = fs.readFileSync(path.join(dist, "index.html"), "utf8");

let count = 0;
for (const page of PAGE_PATHS) {
  for (const prefix of ["", "/tl"]) {
    const route = (prefix + (page === "/" ? "" : page)) || "/";
    if (route === "/") continue; // dist/index.html already exists
    const dir = path.join(dist, route);
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, "index.html"), shell);
    count++;
  }
}
// "/tl" (the Tagalog home page) is created by the loop above as tl/index.html.
fs.writeFileSync(path.join(dist, "404.html"), shell);
console.log(`Wrote ${count} page files and 404.html`);
