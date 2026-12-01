"""BookWise collaborative filtering demonstration backed by a synthetic library."""
from math import sqrt
from statistics import fmean

from flask import Flask, abort, render_template, request

BOOKS = {
    "low-tide": ("Maps at Low Tide", "Coastal field notes"),
    "glass-garden": ("The Glass Garden", "Plant care and observation"),
    "quiet-forest": ("Hours in a Quiet Forest", "Woodland ecology"),
    "night-train": ("The Last Night Train", "Railway mystery"),
    "street-lamps": ("A City of Street Lamps", "Urban history"),
    "silver-case": ("The Silver Case", "Archival mystery"),
    "weather-room": ("The Weather Room", "Everyday meteorology"),
    "signal-fire": ("Signal Fires at Dawn", "Discrete communication"),
}
RATINGS = (
    {"low-tide": 5, "glass-garden": 5, "quiet-forest": 4, "night-train": 2, "weather-room": 4},
    {"low-tide": 5, "glass-garden": 4, "quiet-forest": 5, "silver-case": 2, "weather-room": 5},
    {"low-tide": 4, "quiet-forest": 5, "weather-room": 4, "street-lamps": 2},
    {"glass-garden": 5, "quiet-forest": 5, "weather-room": 4, "night-train": 3, "signal-fire": 2},
    {"night-train": 5, "silver-case": 5, "street-lamps": 4, "low-tide": 2, "signal-fire": 3},
    {"night-train": 5, "silver-case": 4, "street-lamps": 5, "glass-garden": 2, "signal-fire": 4},
    {"night-train": 4, "silver-case": 5, "street-lamps": 4, "quiet-forest": 2, "signal-fire": 5},
    {"signal-fire": 5, "night-train": 3, "street-lamps": 4, "weather-room": 3, "silver-case": 4},
    {"weather-room": 5, "low-tide": 5, "quiet-forest": 4, "signal-fire": 3, "glass-garden": 4},
    {"street-lamps": 5, "night-train": 4, "silver-case": 5, "low-tide": 3, "signal-fire": 4},
)


def popular():
    entries = []
    for slug, (title, subject) in BOOKS.items():
        scores = [reader[slug] for reader in RATINGS if slug in reader]
        if scores:
            entries.append({"id": slug, "title": title, "subject": subject, "mean": fmean(scores), "count": len(scores)})
    return sorted(entries, key=lambda row: (-row["mean"], -row["count"], row["title"]))


def related(selected, limit=4):
    if selected not in BOOKS:
        raise ValueError("Unknown synthetic title.")
    suggestions = []
    for slug, (title, subject) in BOOKS.items():
        if slug == selected:
            continue
        common = [(reader[selected] - fmean(reader.values()), reader[slug] - fmean(reader.values()))
                  for reader in RATINGS if selected in reader and slug in reader]
        if len(common) < 2:
            continue
        length = sqrt(sum(x * x for x, _ in common) * sum(y * y for _, y in common))
        if not length:
            continue
        cosine = sum(x * y for x, y in common) / length
        if cosine > 0:
            # Discount small overlaps. A similarity score is a ranking input rather than a probability.
            score = cosine * len(common) / (len(common) + 2)
            suggestions.append({"id": slug, "title": title, "subject": subject, "score": score, "count": len(common)})
    return sorted(suggestions, key=lambda row: (-row["score"], -row["count"], row["title"]))[:limit]


app = Flask(__name__)
app.config["MAX_CONTENT_LENGTH"] = 2048


@app.after_request
def response_headers(response):
    response.headers["Content-Security-Policy"] = "default-src 'self'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'"
    response.headers["Referrer-Policy"] = "no-referrer"
    response.headers["X-Content-Type-Options"] = "nosniff"
    return response


@app.get("/")
def index():
    return render_template("library.html", popular=popular(), books=BOOKS, selected=None, suggestions=())


@app.route("/recommend", methods=["GET"])
@app.post("/recommend_books")
def recommend():
    key = request.values.get("book")
    if key is not None and key not in BOOKS:
        abort(400, "Choose a title in the synthetic library.")
    return render_template("library.html", popular=popular(), books=BOOKS, selected=key,
                           suggestions=related(key) if key else ())

