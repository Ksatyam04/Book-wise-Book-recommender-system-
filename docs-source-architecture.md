# BookWise architecture

Flask renders the Jinja library at `GET /`. Recommendations run on request at `GET /recommend?book=<title-id>` and `POST /recommend_books` with the form field `book`. Both routes validate IDs against the fixture in [app.py](app.py). POST bodies are capped at 2 KiB. The runnable backend uses the checked-in Python fixture and requires no database. The historical real-book pipeline needs additional datasets and serialized inputs and is outside this runtime verification.

[export_demo.py](export_demo.py) uses the Flask template and ranking functions to build the Pages reading index, eight title pages, a stylesheet and two scripts. It also builds `docs/original/` from the adapted original HTML templates, with a landing page, an initial form, eight result pages and a stylesheet. The original preview credits and links to the authored interface. It uses the same fictional titles, sample ratings and ranking as the reading index. The preview retains external Bootstrap, icon, font and hero image references. Forms open generated title pages, and internal destinations are relative to the repository subpath.

Both editions store the list as a JSON array of known title IDs in `localStorage` under `bookwise:reading-list:v1`. The list survives navigation and reload within a browser profile and origin, and reconciles updates from other tabs on that origin. Unknown IDs and malformed stored data are ignored. When a write fails, the app retains the prior displayed list and announces the storage error.

## Verify and record the release

`python -m scripts.project verify` runs the Python suite and compares a fresh export with `docs/` byte for byte.

[scripts/verify_demo.mjs](scripts/verify_demo.mjs) runs the save, recommend, reload, remove and reload journey in fresh Edge contexts against local Flask and public Pages at 1440×900, 1920×1080, 768×1024 and 390×844. On Pages it starts in the original preview, requests recommendations for Maps at Low Tide and follows the link to the reading index. It tabs to the save button, checks focus, activates the button with Space and removes the title with a pointer click or a tap at 390×844. It checks overflow and axe results on the saved recommendations page and exercises a blocked storage write in a separate context for each edition. A loopback HTTP POST verifies the Flask form route with The Last Night Train.

The verifier reads the GitHub Pages deployment status, compares the complete recursive export with the served files and checks each file against the deployment commit’s Git blob hash. It checks both directory entry points and hashes the HTML Edge receives during the journey. The 4 December 2026 run exercised deployment `8252318857` at revision `84778d662de313bab8255d15eb4bef1f43365155` across all four viewports. The mobile spacing and contrast adjustments in the local original-preview stylesheet require a new deployment before the verifier can match the updated export to Pages.

Use Node.js 22 or later, the existing Edge installation, and a Node project with `playwright-core` and `axe-core`. Set `BOOKWISE_NODE_PROJECT` to that project's directory when the packages are installed outside BookWise. Set `BOOKWISE_PYTHON` to the project environment's Python when needed.

```powershell
node scripts/verify_demo.mjs
node scripts/verify_demo.mjs --record
```

Recording also requires Playwright's existing video helper and FFmpeg with VP9 encoding. Point `PLAYWRIGHT_BROWSERS_PATH` to the existing Playwright cache and `BOOKWISE_FFMPEG` to the encoder if needed. The second command captures the original-preview and reading-index journey at 1920×1080, trims the first quarter-second and encodes a silent 30 fps WebM at normal speed. Edge plays the edit through to the end. The timestamped `test-results/` directory keeps the screenshots, raw recording, edit and manifest local. The manifest identifies the source and deployment revisions, recursive export digest, verifier hash, browser, observed steps, media hashes and exact edit settings. Human review and publication of the recording are supervisor gates.
