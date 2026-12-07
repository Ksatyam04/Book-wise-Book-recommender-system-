import tempfile
import unittest
from pathlib import Path

from app import BOOKS, related
from catalog import CATALOG, SOURCE_REVISION
from export_demo import export


class StaticDemoTests(unittest.TestCase):
    def test_exposes_exact_rendered_results_for_all_titles(self):
        with tempfile.TemporaryDirectory() as folder:
            export(folder)
            files = {p.name for p in Path(folder).iterdir()}
            self.assertEqual(files, {"index.html", "library.css", "bookwise.svg", "browse.js", "shortlist.js", "original"} |
                             {f"book-{book}.html" for book in BOOKS})
            index = (Path(folder) / "index.html").read_text(encoding="utf-8")
            self.assertIn('data-mode="synthetic"', index)
            self.assertIn(f'data-source-revision="{SOURCE_REVISION}"', index)
            for book in CATALOG.values():
                self.assertIn(f'data-search-title="{book.title}" data-search-author="{book.author}"', index)
            for book, (title, _) in BOOKS.items():
                html = (Path(folder) / f"book-{book}.html").read_text(encoding="utf-8")
                self.assertIn(f"Readers of {title}", html)
                self.assertIn('src="browse.js"', html)
                self.assertIn('src="shortlist.js"', html)
                self.assertIn('Static demo', html)
                for entry in related(book):
                    self.assertIn(f'href="book-{entry["id"]}.html"', html)
            original = Path(folder) / "original"
            self.assertIn("Discover Your Next Favorite Book", (original / "index.html").read_text(encoding="utf-8"))
            result = (original / "book-low-tide.html").read_text(encoding="utf-8")
            self.assertIn("Get Personalized Book Recommendations", result)
            self.assertIn("The Weather Room", result)

