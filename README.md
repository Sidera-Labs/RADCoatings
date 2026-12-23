# RÄD Coatings website samples

Four sample home pages for RÄD Coatings, a wheel powder coating shop in Mesa, Arizona. Open `index.html` to compare them.

| Folder | Idea |
|---|---|
| `1-color-booth` | Recolor a real wheel, then request that color |
| `2-sunset` | The logo's stripes become the page |
| `3-autobahn` | Portfolio by make, styled on German road signs |
| `4-drop-off-tag` | Quote request that fills in a shop tag |

Plain HTML, CSS and JavaScript with no build step. Shared photos, clips and the quote form script live in `assets/`.

- Preview: `python3 -m http.server`, then open http://localhost:8000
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
