# BookWise

BookWise is an editorial reading index with title and author search, item-to-item recommendations, and a browser-local reading list. The sample contains eight fictional titles with authored fictional bylines and ten synthetic reader profiles. The typographic jackets are made in CSS.

## Discover and save a book

1. Run Flask locally or serve the generated `docs/` folder over HTTP. In **Discover**, search for **Mara Vale** or type **low tide** to narrow the index to **Maps at Low Tide**.
2. Open **Maps at Low Tide**. Its first recommendation is **The Weather Room**, with four shared fictional readers in the sample.
3. Save **The Weather Room** from the recommendations. Reload to see it in **Reading list**. Use **Remove** to clear it from the list.

The list is stored in this browser profile for the site's origin. Clearing site data removes it. If the browser blocks storage, BookWise shows a message when you try to save or remove a title.

The published Pages checkpoint includes the authored BookWise interface preview and the earlier reading index. Editorial discovery was verified in local Flask and the local Pages-compatible export. [Original design preview](https://ksatyam04.github.io/Book-wise-Book-recommender-system-/original/) · [Published reading index](https://ksatyam04.github.io/Book-wise-Book-recommender-system-/) · [Release verification notes](docs-source-architecture.md#verify-and-record-the-release)

## Run locally

Use Python 3.12 in a project virtual environment.

```powershell
python -m pip install -r requirements.lock
python -m flask --app app run --host 127.0.0.1
```

Open `http://127.0.0.1:5000/` to use the maintained Flask backend. The reading index sends requests to `GET /recommend`, and the original form endpoint `POST /recommend_books` still accepts a `book` field. Flask computes recommendations on request from the checked-in synthetic fixture without a database. Pages serves precomputed results for the same sample titles. The historical real-book pipeline requires data and serialized inputs that are absent from this checkout.

Run `python export_demo.py` to regenerate `docs/`, `python -m scripts.project verify` for Python tests and byte-for-byte export checks, and `python -m scripts.project smoke` for the four-viewport Edge journey in both editions. [Browser prerequisites and architecture](docs-source-architecture.md#verify-local-discovery)

## Ranking

A reader’s average is subtracted from each of their ratings. Two titles need at least two shared readers. The adjusted cosine over shared ratings is multiplied by `overlap / (overlap + 2)`. BookWise excludes nonpositive scores and breaks ties deterministically. The displayed reader counts and rankings describe the synthetic sample.
