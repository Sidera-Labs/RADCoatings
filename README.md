# RÄD Coatings website samples

Four sample home pages for RÄD Coatings, a wheel powder coating shop in Mesa, Arizona. Open `index.html` to compare them.

| Folder | Idea |
|---|---|
| `1-color-booth` | Opens on the RÄD logo filling a black screen. Then a 3D wheel you spin, restyle and coat, watch stripped, sprayed and baked as you scroll, and see on real cars. Below that, 29 real jobs lined up by color, and raw powder turning into the finished coat. Each wheel has its own shareable link. A FAQ sits right above the quote form; its answers come from RÄD's current site, so prices, warranty and timing for loose wheels are left for Riley to supply. The wall behind the wheel always contrasts with the powder, in colors from the logo's stripes |
| `2-sunset` | The striped RAD logo fills the screen with finished cars parked in front of it |
| `3-autobahn` | Scrolling drives you down a desert Autobahn, past finished cars and under signs, until dusk falls and you take the shop's exit |
| `4-drop-off-tag` | Quote request that fills in a shop tag |

Plain HTML, CSS and JavaScript. Shared photos, clips and the quote form script live in `assets/`. Only the 3D scripts for samples 1 and 3 have a build step: edit them in `src/`, then run `npm install && npm run build` to update `assets/booth.js` and `assets/road.js`. The nine recolorable cars in sample 1 (`assets/try/`) come from `python3 tools/wheel_layers.py`. To add one, put its cut-out and a grey wheel layer in `assets/cutouts/`, run `tools/ground_shadows.py` and `tools/wheel_layers.py` with its name, then add a `.ride` and a Car option in `1-color-booth/index.html`. `assets/logo.svg` is a vector redraw of RÄD's 2000 px logo, made by `tools/trace_logo.py`; sample 1 has a copy of it inside the page.

The swatches in sample 1 are Prismatic Powders colors, listed with their item numbers at the top of `src/booth.js`. The numbers come from Prismatic data sheets and resellers, and the on-screen colors are approximate, so check both against the real swatches before launch. Canfield Blue still needs its number.

RÄD only does a different color lip on two-piece wheels, never one-piece. Sample 1 says so by the lip choices, in the quote form, in the FAQ and in the text it writes, so keep those notes if the lip options change.

When someone shares a link to sample 1, the preview shows `assets/share.png` (the logo on black, 1200 by 630). The `og:` tags in its `<head>` need the full web address, so change them when the site moves to its own domain.

Wheel shapes are drawn in code in `src/wheel.js`. Lip colors are in `src/stage.js` (what you see) and `src/booth.js` (names, and the tones used to pick a wall that suits the lip).

iPhone Safari tints its own bars from whatever is pinned to the top and bottom of the screen and ignores the page background there. The two `.edge` strips at the top of sample 1's `<body>` keep both bars black, so leave them first in the page and always visible.

The job photos in `assets/jobs/` are from RÄD's website, YouTube, Facebook and Instagram, cropped to leave out text overlays. Most are frames of phone videos, so swap in Riley's originals before launch. Riley should also confirm the powder names and the story in the About section.

- Preview: `python3 -m http.server`, then open http://localhost:8000 (sample 3 shows photos instead of the 3D drive if you open the file straight from disk)
- Single-file copies to email or present: `python3 tools/standalone.py OUTPUT_DIR`

The quote forms have no server. They write a text message the visitor sends from their own phone. All pages are marked `noindex` while they are samples.

## Live samples

| Sample | Address |
|---|---|
| Color Booth | https://rad-color-booth.148-230-82-109.sslip.io |
| Sunset | https://rad-sunset.148-230-82-109.sslip.io |
| Autobahn | https://rad-autobahn.148-230-82-109.sslip.io |
| Drop-off Tag | https://rad-tag.148-230-82-109.sslip.io |

`docker-compose.yml` runs as the `rad-samples` Docker project on the Hostinger VPS, behind its existing Traefik. To publish changes, push to the default branch, then redeploy `rad-samples` in Hostinger so its `fetch` step downloads the pages again. That step reads this repo without a login, so the repo has to be public when you redeploy.
