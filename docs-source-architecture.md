# BookWise architecture

Flask renders the Jinja library at `GET /`. Recommendations run on request at `GET /recommend?book=<title-id>` and `POST /recommend_books` with the form field `book`. Both routes validate IDs against the fixture in [app.py](app.py). POST bodies are capped at 2 KiB. The runnable backend uses the checked-in Python fixture and requires no database. The historical real-book pipeline needs additional datasets and serialized inputs and is outside this runtime verification.

[export_demo.py](export_demo.py) uses the Flask template and ranking functions to build the Pages reading index, eight title pages, a stylesheet and two scripts. It also builds `docs/original/` from the adapted original HTML templates, with a landing page, an initial form, eight result pages and a stylesheet. The original preview credits and links to the authored interface. It uses the same fictional titles, sample ratings and ranking as the reading index. The preview retains external Bootstrap, icon, font and hero image references. Forms open generated title pages, and internal destinations are relative to the repository subpath.

Both editions store the list as a JSON array of known title IDs in `localStorage` under `bookwise:reading-list:v1`. The list survives navigation and reload within a browser profile and origin, and reconciles updates from other tabs on that origin. Unknown IDs and malformed stored data are ignored. When a write fails, the app retains the prior displayed list and announces the storage error.

## Verify and record the release

`python -m scripts.project verify` runs the Python suite and compares a fresh export with `docs/` byte for byte.

[scripts/verify_demo.mjs](scripts/verify_demo.mjs) runs the save, recommend, reload, remove and reload journey in fresh Edge contexts against local Flask and public Pages at 1440×900, 1920×1080, 768×1024 and 390×844. On Pages it starts in the original preview, requests recommendations for Maps at Low Tide and follows the link to the reading index. It tabs to the save button, checks focus, activates the button with Space and removes the title with a pointer click or a tap at 390×844. It checks overflow and axe results on the saved recommendations page and exercises a blocked storage write in a separate context for each edition. A loopback HTTP POST verifies the Flask form route with The Last Night Train.

The verifier reads the GitHub Pages deployment status and compares each exported file with the served bytes and the deployment commit’s Git blob hash. It also matches the local `app.py` fixture source to that commit. It checks both directory entry points, verifies the URL and bytes of the HTML and the four first-party CSS and JavaScript assets that Edge loads, and checks the deployment status again after the browser run. On 4 December 2026 at 21:02 UTC, all 23 export files matched deployment `8296725556` at revision `1839b32248a2164dc4609859524b6a5e1b5612f7`. All four viewport journeys passed in Pages and Flask, and both editions showed the expected message when a storage write was denied. The local Flask form POST returned HTTP 200 with recommendations for The Last Night Train. [GitHub deployment status](https://api.github.com/repos/Ksatyam04/Book-wise-Book-recommender-system-/deployments/8296725556/statuses)

Use Node.js 22 or later, the existing Edge installation, and a Node project with `playwright-core` and `axe-core`. Set `BOOKWISE_NODE_PROJECT` to that project's directory when the packages are installed outside BookWise. Set `BOOKWISE_PYTHON` to the project environment's Python when needed.

```powershell
node scripts/verify_demo.mjs
node scripts/verify_demo.mjs --record
```

Recording also requires Playwright's existing video helper and FFmpeg with VP9 encoding. Point `PLAYWRIGHT_BROWSERS_PATH` to the existing Playwright cache and `BOOKWISE_FFMPEG` to the encoder if needed. The second command records the authored preview and reading index at 1920×1080, trims the opening lead-in and preserves the remaining interactions at normal speed. It exports a silent 30 fps WebM and an English WebVTT sidecar based on the observed steps. Edge seeks to each caption and plays the edited recording through to the end.

The 58.77-second v6 preview shows the original recommendation form, the keyboard save, the retained title after reload, and the empty list after removal and a second reload. The opening frame shows the original preview with a plain hero background. Its private verification run contains the raw capture, edited WebM, nine captions, desktop and mobile screenshots, and `manifest.json` with the deployment and working-tree provenance, asset and media hashes, timestamps and exact edit settings. The private review packet adds the FFmpeg stream check and a schema-validated `demo-manifest-v6.json`. Human review and media publication approval remain pending.
