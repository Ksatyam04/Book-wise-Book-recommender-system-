# BookWise architecture

Flask renders the Jinja library at `GET /`. Recommendations run on request at `GET /recommend?book=<title-id>` and `POST /recommend_books` with the form field `book`. Both routes validate IDs against the fixture in [app.py](app.py). POST bodies are capped at 2 KiB. The runnable backend uses the checked-in Python fixture and requires no database. The historical real-book pipeline needs additional datasets and serialized inputs and is outside this runtime verification.

[export_demo.py](export_demo.py) uses the same template and ranking functions to build the Pages edition. `docs/` contains one index, eight title pages, one stylesheet and two JavaScript files. The static form navigates to a generated title page. All catalog and recommendation links use relative destinations so the demo works at the repository subpath.

Both editions store the list as a JSON array of known title IDs in `localStorage` under `bookwise:reading-list:v1`. The list survives navigation and reload within a browser profile and origin, and reconciles updates from other tabs on that origin. Unknown IDs and malformed stored data are ignored. When a write fails, the app retains the prior displayed list and announces the storage error.

## Verify and record the release

`python -m scripts.project verify` runs the Python suite and compares a fresh export with `docs/` byte for byte.

[scripts/verify_demo.mjs](scripts/verify_demo.mjs) runs the save, recommend, reload, remove and reload journey in fresh Edge contexts against local Flask and public Pages at 1440×900, 1920×1080, 768×1024 and 390×844. It tabs to the save button, checks focus, activates the button with Space and removes the title with a pointer click. It checks overflow and axe results on the saved recommendations page. A separate HTTP POST verifies the Flask form route with a second title.

The verifier reads the GitHub Pages deployment status and compares all 12 served files byte for byte against the checked-in export and its deployed revision. It also checks the bytes Edge receives during the public journey for the landing and recommendation pages. On 2 December 2026, the journey passed against Pages deployment `8221714521` at revision `2839455d263befa184db8f9379fd0e8067001fa6`.

Use Node.js 22 or later, the existing Edge installation, and a Node project with `playwright-core` and `axe-core`. Set `BOOKWISE_NODE_PROJECT` to that project's directory when the packages are installed outside BookWise. Set `BOOKWISE_PYTHON` to the project environment's Python when needed.

```powershell
node scripts/verify_demo.mjs
node scripts/verify_demo.mjs --record
```

Recording also requires Playwright's existing video helper and FFmpeg with VP9 encoding. Point `PLAYWRIGHT_BROWSERS_PATH` to the existing Playwright cache and `BOOKWISE_FFMPEG` to the encoder if needed. The second command captures the public journey at 1920×1080, trims the first quarter-second and encodes a silent 30 fps WebM at normal speed. Edge plays the edit through to the end. The timestamped `test-results/` directory keeps the screenshots, raw recording, edit and manifest local. The manifest identifies the source and deployment revisions, verifier hash, browser, observed steps, media hashes and exact edit settings. Playback verification and the supervisor's human review are recorded separately. The recording stays local pending that review.
