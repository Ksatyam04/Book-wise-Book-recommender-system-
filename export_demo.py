"""Render the finite synthetic catalog as an offline interactive Pages edition."""
from pathlib import Path
from shutil import copyfile

from flask import render_template

from app import BOOKS, app, popular, related


def export(folder):
    folder = Path(folder)
    folder.mkdir(parents=True, exist_ok=True)
    with app.app_context():
        rated = popular()
        for book in (None, *BOOKS):
            filename = "index.html" if book is None else f"book-{book}.html"
            page = render_template("library.html", popular=rated, books=BOOKS, selected=book,
                                   suggestions=related(book) if book else (), static_demo=True)
            (folder / filename).write_text(page, encoding="utf-8", newline="\n")
    assets = Path(__file__).resolve().parent / "static"
    copyfile(assets / "library.css", folder / "library.css")
    for script in ("browse.js", "shortlist.js"):
        copyfile(assets / script, folder / script)


if __name__ == "__main__":
    export(Path(__file__).resolve().parent / "docs")

