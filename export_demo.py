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
    export_original(folder / "original", assets)


def export_original(folder, assets):
    """Render the original visual design using only the reviewed synthetic catalog."""
    folder.mkdir(parents=True, exist_ok=True)
    with app.app_context():
        ranked = popular()
        index = render_template("original-index.html", book_name=[row["title"] for row in ranked],
                                author=[row["subject"] for row in ranked],
                                rating=[f'{row["mean"]:.2f}' for row in ranked], votes=[row["count"] for row in ranked])
        (folder / "index.html").write_text(index, encoding="utf-8", newline="\n")
        for selected in (None, *BOOKS):
            results = [(row["title"], row["subject"]) for row in related(selected)] if selected else []
            page = render_template("original-recommend.html", books=BOOKS, selected=selected, data=results)
            name = f"book-{selected}.html" if selected else "recommend.html"
            (folder / name).write_text(page, encoding="utf-8", newline="\n")
    copyfile(assets / "original-support.css", folder / "original-support.css")


if __name__ == "__main__":
    export(Path(__file__).resolve().parent / "docs")

