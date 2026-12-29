# Review handoff

Branch `portfolio/five-chapters` in the existing checkout. The public `docs/` edition remains intact. The private `Portfolio-Codex/` directory, browser captures and traces are local only and outside `dist/`. No push, merge or deployment was made.

## Cursor and moon follow-up

The cursor now uses a damped spring with short directional impulses. The lunar disc expands on the same grid as the landscape. The expanding pixel mask absorbs the moon into the dark stage before the ringed planet is fully visible. Supporting copy uses the self-hosted Instrument Sans Latin subset, with its SIL Open Font License in public/type/.

## Typography and artwork follow-up

The opening and landscape use the same Geist Pixel Circle wordmark through the retraction. Larger reading text and navigation use Geist Sans, with Geist Mono for labels. The map is wider while its campus marker remains anchored. Native image sources provide fallbacks while the WebGL images decode. The Work gallery uses grayscale masters so the renderer applies its halftone once. Regenerate them with `python scripts/art.py --project-tones`.

## V6 motion and interaction

- [x] Animated the official Geist Pixel Circle dot outlines and added persistent cursor displacement on the wordmark, artwork and closing R.
- [x] Placed the moon from the responsive ridge silhouette and used the same center for the iris and the still. The planetary rings and ribbon share an interpolated mesh during their transition.
- [x] Replaced the Skills artwork with four sculptures. Added interrupted-selection blending and retained the scroll stops and keyboard access.
- [x] Replaced the Portfolio poster and added the live halftone comparison. Added a limited, labeled shell walkthrough with a sample filesystem.
- [x] Checked desktop at 1440 × 800 and touch emulation at 390 × 844. Reviewed quarter, midpoint and three-quarter transition frames. The local contact sheet is review-captures/v6/overview.jpg.
- [x] Build, lint, generated-route tests and the focused production Chrome check passed. Tested persistent pointer deformation, keyboard selection, touch, focus return, copying email, reduced motion, disabled JavaScript, unavailable WebGL and context loss.
- [ ] Check native GPU rendering, physical mobile devices and Safari before publishing.

At 1440 × 800 in headless Chrome with SwiftShader on Balanced, the cold opening and warm forward/reverse pass both measured 16.7 ms median and 16.8 ms p95, with no sampled interval over 100 ms. The opening transferred 317,493 bytes. The primary JavaScript totaled about 14.5 kB gzipped including the shared renderer and module preload helper.

Run npm run build and npm run preview -- --host 127.0.0.1 --port 4175 for the local review at /Portfolio-UID/. Edit project and profile text in src/content.mjs. The Geist font and its license are in public/type/. Run python scripts/cinema-art.py with Pillow, NumPy, fontTools and Brotli installed to regenerate the new study art and outline data from the checked-in sources.

Sections below document earlier builds and their historical measurements.

## Motion and timeline repair

The current preview is at `/Portfolio-UID/`. The five editorial chapters, print artwork, Bodoni Moda, case copy and legacy Pages publishing files are preserved.

- The previous page pinned each chapter independently while positioning artwork in several coordinate systems. At 1427×660, Chrome showed the mountain behind Contact, About copy under its nav link, and the Work selector behind Skills. One sticky stage now owns the whole route, with a clipped artwork window between opaque header and HUD safe areas.
- Work and Skills had independent timed selection animations. Each now has four vertically ordered stops with a readable hold and a short reversible transition. Standard fragments also have physical positions on the native scroll rail. Explicit case returns and browser history preserve scene state and focus.
- The old terrain path replaced a detailed ridge with coarsely sampled dots and a large lift. The new GPU path moves texture-bearing cells from the actual ridge image. All other point assets use equal-mass partitions and neighboring swaps to keep whole shapes closer during travel. Packed targets use 12-bit positions and 8-bit depth and tone. The existing prints and font files are unchanged.
- The traveling monogram uses the same vector path as the first glyph and settles at the measured header position. Kerala pins project in the displayed image’s coordinate system. Each pin is one source-image pixel from a printed coastline pixel. The Skills print has a separate layout slot.
- Mobile uses the same sequence with stacked compositions and the Light rendering budget. Reduced motion and short viewports use the full document flow. If WebGL is missing or lost, the timeline keeps its navigation and uses still prints. The Motion menu can switch to document flow or return to the opening. The ripple is scroll-driven from the first frame.

The original notes below cover the initial build and remain useful for asset credits and release instructions. The latest browser run and still captures are under `review-captures/repair/`.

### Repair verification

Production build, TypeScript lint and all three generated-site tests passed. The browser suite passed 16 checks and produced 91 screenshots. The only network errors were the intentional point-file failures. Checks included slow and rapid scroll, pixel-identical reversal at a fixed quality tier, native scrollbar dragging, keyboard project and skill selection, real touch input in Chrome emulation, browser Back, case-study focus return, resize and reload at an intermediate position, direct links, and idle rendering. A supplemental Chrome check passed all four manual quality tiers and native Page Down and Home. Screenshots show 25%, 50% and 75% of each transition at 1427×660 and the major transitions at 390×844.

On the Acer Aspire A715-79G, Chrome 154 used ANGLE SwiftShader. The original 1427×660 run recorded 16.7 ms median and 33.4 ms p95 across the opening and one forward pass. It ended at Light and could reach only AuraNR by scrolling. The original 390×844 path was static. The repair measurements cover a cold forward pass and a warm reverse pass, each sampled at 220 scroll steps. The revised timeline contains more scenes, so the original and repaired runs cover different workloads.

| Viewport | Tier | Cold median / p95 | Warm median / p95 | Longest frame |
| --- | --- | --- | --- | --- |
| 1920×1080 | Balanced | 16.7 / 16.8 ms | 16.7 / 16.8 ms | 33.4 ms |
| 1440×900 | Balanced | 16.7 / 33.3 ms | 16.7 / 16.8 ms | 33.4 ms |
| 1427×660 | Balanced | 16.7 / 33.2 ms | 16.7 / 16.8 ms | 50.0 ms |
| 1366×768 | Balanced | 16.7 / 16.8 ms | 16.7 / 33.3 ms | 33.4 ms |
| 1024×768 | Balanced | 16.7 / 33.3 ms | 16.7 / 16.8 ms | 33.4 ms |
| 390×844 | Light | 16.7 / 16.8 ms | 16.7 / 16.8 ms | 33.4 ms |
| 360×800 | Light | 16.7 / 16.8 ms | 16.7 / 16.8 ms | 33.4 ms |

No measured frame interval exceeded 100 ms in the repaired runs. The first view transferred about 628 KB in the separate Chrome cold-load check. A full forward pass transferred about 3.45 MB including deferred artwork. The final JavaScript totaled 12,748 bytes gzipped. Compressed point files decreased from 4,282,570 to 2,814,763 bytes. Desktop software-rendered p95 varied by viewport and direction. Native-GPU laptops and real Android phones remain unverified.

Evidence is in `review-captures/repair/results.json`, `before-after.jpg`, and the desktop and mobile transition sheets. The preceding baseline is in `review-captures/repair-before/`. These files stay out of the published bundle.

## Original build notes

## Checklist

- [x] Read the handoff, inspected every approved viewport and its full board, audited legacy routes, links, assets and source.
- [x] Built all five chapters, four direct case-study routes, exhibition index, four selectable skills studies and a readable unenhanced layout.
- [x] Implemented scroll-driven ripple, shared glyph silhouettes, a row-wise retraction, a Western Ghats point field, Kerala relief and two palette wipes.
- [x] Added adaptive quality, a replay control, reduced-motion and GPU fallbacks, browser history restoration and copy-email feedback.
- [x] Built and type-checked the project. Added generated-route assertions and a repeatable production Chrome suite.
- [ ] Review visual and device tradeoffs below and approve the publishing change separately.

## Assets and content

- **Typography** — No licensed Mezzotint CF webfont came with the checkout or handoff. The display uses an OFL Bodoni Moda subset (weight 900, optical size 12). The crisp name and monogram use thickened outlines derived from that licensed typeface. The particle mask rasterizes the exact name SVG during renderer setup. The body uses the system sans-serif. The license ships with the derived assets. [Bodoni Moda and OFL](https://github.com/google/fonts/tree/main/ofl/bodonimoda) · [Mezzotint CF licensing](https://connary.com/licensing/)
- **Western Ghats** — Derived WebP and point samples from the user-supplied `references/05-Mountain-source.png`. The depth proxy follows the illustration’s tones and samples. It represents an artistic lift of the source, with elevation data used separately for the Kerala relief. The original image and approved boards stay local.
- **Kerala** — geoBoundaries gbOpen India ADM1, boundary ID `IND-ADM1-93758946`, DataMeet India community, CC BY 2.5 IN. The Kerala feature was projected and rasterized, then shaded using Mapzen/AWS Terrarium tiles at zoom 8. Markers use the same local equirectangular projection. Calicut uses the city center at 11.24889° N, 75.78389° E and Amritapuri uses the campus at 9.095476° N, 76.489693° E. [Boundary metadata](https://www.geoboundaries.org/api/current/gbOpen/IND/ADM1/) · [License](https://creativecommons.org/licenses/by/2.5/in/) · [Elevation tiles](https://registry.opendata.aws/terrain-tiles/) · [Calicut](https://en.wikipedia.org/wiki/Kozhikode) · [Campus coordinates](https://commons.wikimedia.org/wiki/File:Amrita_Vishwa_Vidyapeetham_Amritapuri_Campus.jpg)
- **Posters and studies** — Original procedural illustrations generated by `scripts/art.py`. The CRT depicts `shell>> ls`, using the source prompt and its external-command path. MeloFi web and Android are presented as learning projects. The AuraNR art is a concept and the case study presents its engineering question and available evidence. [Shell source](https://github.com/Rishik-0/amfoss-curriculum/tree/main/task-08) · [MeloFi web](https://github.com/Rishik-0/amfoss-curriculum/tree/main/task-06/frontend/melofi-new) · [MeloFi Android](https://github.com/Rishik-0/amfoss-curriculum/tree/main/task-07/Melofiapp)
- **Contact** — Email, GitHub and LinkedIn came from the existing portfolio. LinkedIn rejected automated verification. No résumé URL or public AuraNR repository was found. The blank Instagram action was removed.

To regenerate artwork, install Pillow, NumPy, fontTools and Brotli in a local Python environment. Put the Bodoni Moda variable TTF at `bodoni.ttf`, the simplified India GeoJSON from the boundary metadata at `india.geojson`, and Terrarium tiles z=8, x=181–183, y=118–122 at `dem-{x}-{y}.png` in a local source folder. The CRT uses Liberation Mono Bold from the system. Run `python scripts/art.py --sources /path/to/sources`. Pass `--mountain /path/to/source.png` if the handoff is elsewhere. Regenerate only the opening and map with `--opening-only`.

## Review notes

The desktop opening and terrain are animated on the eligible viewport layout. Narrow screens, short landscape viewports, reduced motion and missing WebGL use the stacked editorial layouts. A compatible desktop can opt into motion from the keyboard-accessible quality control. Intro and transition data is progressive. The gallery can use stable prints while its point assets load. The project cases are full static pages using the same artwork as the gallery.

Motion and evidence are kept outside the production bundle. See `review-captures/` for live desktop/mobile screenshots, side-by-side storyboard comparisons, the browser run log and motion capture. The visual comparison led to thicker glyph hairlines, a calmer ripple near navigation, a complete baseline-aligned R, corrected wipe endpoints and an artwork layout that leaves the Skills copy clear.

## Test evidence

- `npm run build`, `npm run lint`, `npm test` and `git diff --check` passed. The production suite passed **18 checks**. It covered direct and refreshed case routes at `/Portfolio-UID/`, legacy redirects, keyboard selection, touch swipe in Chrome emulation, browser Back and focus return, clipboard feedback, manual quality modes, reduced motion, disabled JavaScript, absent WebGL, intentional context loss and throttled loading with deliberately failed point requests.
- The browser suite captured 360×800, 390×844, 768×1024, 1366×768, 1920×1080, 844×390 landscape and a 683×384 layout at 2× scale. The suite used a half-width layout at doubled scale. A separate Chromium profile at actual 200% browser zoom confirmed a 683 px layout with no horizontal overflow. A separate resize while retracting the name and a blocked webfont both preserved navigation. Firefox 159 passed work and skills deep-link and MeloFi case smoke checks. Chrome reported zero unexpected console or network errors. The six slow-test reports were the intentionally rejected graphics requests and their console equivalents.
- ADB listed no devices, so the Moto G54 remains untested. Tests ran on the Acer Aspire A715-79G on mains power with headless Chrome 154.0.8037.97 and ANGLE SwiftShader. The sandbox exposed no GPU device. Native GPU throughput, battery operation, iOS Safari and Android Chrome on hardware remain unverified.
- The existing GitHub Pages home transferred 714,646 bytes in a separate live Chrome capture. The capture includes the remote page’s requests. Local comparison timings should be treated as lab runs.
- The public shell source compiled with Readline and accepted `pwd`, `ls`, `cd /tmp` and `exit` in a local fixture. Both MeloFi source paths, GitHub and the portfolio repository returned HTTP 200.

| Chrome lab, 1366×768 | Frames | Median | p95 | Over 25 ms | Over 100 ms | Longest | Tier |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| Cold opening | 74 | 33.3 ms | 33.4 ms | 74.3% | 0 | 66.7 ms | Balanced |
| Warm forward/reverse journeys | 746 | 16.7 ms | 16.8 ms | 4.2% | 0 | 66.6 ms | Balanced |

The cold opening did not sustain 60 Hz on the software renderer. A separate slow opening/terrain profile stepped down to Light. The measured first-view transfer was 308,435 bytes, and the measured build contained 10,284 bytes of gzipped JavaScript including the case-page module. Cold local LCP was 92 ms and CLS was 0.000. The warm test reported 1,192 ms LCP and 0.010 CLS. The test did not establish INP. Ten repeated journeys left one canvas. Post-GC JavaScript heap grew from 1,419,500 to 2,046,124 bytes and backing storage grew by 118 bytes. The result bounds this run and does not establish a long-session leak rate.

## Remaining review

- Review the software-rendered cold opening and visual fidelity of the handoff’s relief, poster and monogram art on native GPUs. The landscape depth is inferred from the illustration and the gallery uses original editorial artwork. Mobile uses a stacked static stage and retains the tap, swipe and direct-link interactions.
- AuraNR evidence and a résumé remain content gaps. The public LinkedIn URL is inherited from the existing site and responds with an automated-access denial.
- Verify the Pages publishing source before preparing any release. The legacy files in `docs/` and the public site are available for rollback.
