# BookWise

BookWise demonstrates item-to-item book recommendations with eight fictional titles and ten synthetic reader profiles. The reading index ranks titles by mean sample rating and lets you keep a reading list as you explore recommendations.

## Try the Pages edition

1. Open the [original BookWise design](https://ksatyam04.github.io/Book-wise-Book-recommender-system-/original/) and select **Get Recommendations**. Choose **Maps at Low Tide** to see **The Weather Room** at the top of the sample results.
2. Follow **Reading index**, then save **The Weather Room** from **Highest sample ratings**. Choose **Maps at Low Tide** and select **Find related**. The recommendation shows four shared fictional readers.
3. Reload to see the saved title in **Reading list**. Select **Saved** beside The Weather Room to remove it, then reload to confirm the list is empty.

The list is stored in this browser profile for the site's origin. Clearing site data removes it. If the browser blocks storage, BookWise shows a message when you try to save or remove a title.

[Open the BookWise Pages demo](https://ksatyam04.github.io/Book-wise-Book-recommender-system-/)

The save, reload and removal journey passed in Microsoft Edge at four desktop, tablet and mobile viewport sizes in both Pages and local Flask. The release notes identify the verified Pages deployment and describe the private v6 walkthrough. [Release verification notes](docs-source-architecture.md#verify-and-record-the-release)

## Run locally

Use Python 3.12 in a project virtual environment.

```powershell
python -m pip install -r requirements.lock
python -m flask --app app run --host 127.0.0.1
```

Open `http://127.0.0.1:5000/` to use the maintained Flask backend. The reading index sends requests to `GET /recommend`, and the original form endpoint `POST /recommend_books` still accepts a `book` field. Flask computes recommendations on request from the checked-in synthetic fixture without a database. Pages serves precomputed results for the same sample titles. The historical real-book pipeline requires data and serialized inputs that are absent from this checkout.

Run `python -m scripts.project verify` for the ranking, routing and export checks. Run `python export_demo.py` to regenerate `docs/`. The [architecture and verification guide](docs-source-architecture.md) describes the Flask routes, public release checks and how to record the browser journey.

## Ranking

A reader’s average is subtracted from each of their ratings. Two titles need at least two shared readers. The adjusted cosine over shared ratings is multiplied by `overlap / (overlap + 2)`. BookWise excludes nonpositive scores and breaks ties deterministically. The displayed reader counts and rankings describe the synthetic sample.
