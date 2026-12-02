# BetterGloria (starter)

A minimal Vite + React starter for the BetterGloria civic portal. Plain CSS with
design tokens, no Tailwind, accessibility built in. This is a learning scaffold,
not the finished site.

## What it shows

- **Templating.** The header and footer live in `src/components/layout/` and are
  written once. Both pages (`/` and `/about`) share them through `Layout.jsx`.
  Edit the header once, every page updates. This is the fix for the static
  site's copy-into-every-file problem.
- **Design tokens, no Tailwind.** All colors, spacing, type and radius are CSS
  custom properties in `src/styles/tokens.css`. `src/styles/app.css` styles the
  site using only those tokens.
- **Portable token names.** Tokens are named by role (`--primary`, `--surface`,
  `--text`, `--border`), not by brand. Any project can reuse this file by
  swapping the values and keeping the names.
- **Fluid type and spacing.** Font sizes and the larger spacing steps use
  `clamp()` to scale smoothly between a 320px and a 1280px viewport, rather than
  jumping at breakpoints. Each clamp keeps a rem base so browser zoom and user
  font-size settings still work (WCAG 2.2 SC 1.4.4).
- **Light and dark themes** from the same tokens. The toggle in the header flips
  `data-theme` on `<html>`; the tokens do the rest.
- **Accessibility**: skip link, semantic landmarks, one `h1` per page, visible
  focus rings, 44px tap targets, `lang` on Filipino text, reduced-motion support.

## Run it

You need Node.js (the LTS version). Then:

```bash
npm install
npm run dev
```

Open the URL it prints (usually http://localhost:5173). Edit any file and the
page updates instantly.

To build the static files for hosting:

```bash
npm run build      # outputs to dist/
npm run preview    # serve the build locally to check it
```

`dist/` is what you deploy to Cloudflare Pages, Vercel, or your xCloud server.

## Where things are

```
index.html                     the single HTML entry; sets <html lang> and <title>
src/
  main.jsx                     mounts the app, loads the styles and the router
  App.jsx                      maps URLs to pages, wraps them in Layout
  components/layout/
    Layout.jsx                 skip link + Header + <main> + Footer
    Header.jsx                 wordmark, nav, theme toggle
    Footer.jsx                 the standing disclaimer, both languages
  pages/
    Home.jsx                   hero + common-tasks cards
    About.jsx                  proves it shares the same chrome
  styles/
    tokens.css                 role-based design tokens, fluid scales (retune here)
    app.css                    base and layout styles, tokens only
```

## Add a page (the pattern you will repeat)

1. Create `src/pages/Services.jsx` with a component that returns the content.
2. In `App.jsx`, add `<Route path="/services" element={<Services />} />`.
3. In `Header.jsx`, add a `<NavLink to="/services">Services</NavLink>`.

That is the whole loop. Everything else (header, footer, styles) is inherited.

## Next steps toward the real site

- Move content into data files (JSON) and render pages from them, so non-coders
  can edit content without touching components.
- Add the remaining sections from the sitemap.
- Wire the hotline strip and search.
