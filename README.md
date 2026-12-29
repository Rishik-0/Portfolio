# Rishik Raj P’s portfolio

Five chapters built with static HTML, TypeScript, CSS and one WebGL canvas. The production build uses `/Portfolio-Cinema/` by default. Set the public path in [site-base.mjs](site-base.mjs). The `docs/` directory contains the archived Pages edition.

## Local review

Requires Node.js 22.12 or newer and npm.

```sh
npm ci
npm run build
npm run lint
npm test
npm run preview -- --host 127.0.0.1
```

Open [the local portfolio](http://127.0.0.1:4173/Portfolio-Cinema/). Use `npm run dev` for development. The Vite build emits `dist/` and the page generator writes its intermediates to `.site/`.

Run `CHROME_PATH=/path/to/chrome npm run test:browser` with the preview running. On this checkout, the default Chrome path is `/opt/google/chrome/google-chrome`. Captures and browser results go to `review-captures/repair/`. Set `PORTFOLIO_TEST_GROUP` to `interaction`, `fallback`, `desktop-wide`, `desktop-short`, `desktop-standard` or `mobile` to run a smaller group. The production build also supports `?review=1` for local frame intervals in `window.portfolioReview`.

## Editing

- Edit biography, education, contact details, project descriptions, case-study sections, project links and skill text in [src/content.mjs](src/content.mjs). Rebuild to regenerate the home page and cases. Project IDs serve as permanent routes.
- [scripts/pages.mjs](scripts/pages.mjs) generates the semantic HTML. [src/timeline.ts](src/timeline.ts) defines scroll timing, [src/main.ts](src/main.ts) owns layout and navigation, [src/renderer.ts](src/renderer.ts) draws the point field and glyphs, and [src/style.css](src/style.css) sets the layout and fallback compositions.
- [scripts/art.py](scripts/art.py) generates the shipped assets. The build uses the derived files in [public/art](public/art) and needs no access to the private handoff or GIS downloads. Instructions and evidence are in [REVIEW.md](REVIEW.md).

## Cinematic edition

The circular wordmark uses Vercel’s official Geist Pixel Circle outlines. Geist Sans and Geist Mono are served locally under the OFL. `scripts/cinema-art.py` regenerates the original planet, ribbon, and exact glyph SVGs with Pillow, NumPy, fontTools and Brotli. The normal build uses the checked-in assets.

## Publishing after approval

Publish the contents of `dist/` at the existing Pages base using the authorized publishing path. If Pages is configured to publish `docs/` on the main branch, prepare a separate reviewed deployment change that copies the built entries and assets into that folder. Preserve the four legacy entry URLs, verify all four case paths on the preview, and confirm the repository’s Pages source before merge. To roll back, redeploy the previously approved publishing commit or artifact. This branch contains no publishing workflow or repository setting changes.
