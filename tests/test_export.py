import tempfile
import unittest
from pathlib import Path

from app import BOOKS, related
from export_demo import export


class StaticDemoTests(unittest.TestCase):
    def test_exposes_exact_rendered_results_for_all_titles(self):
        with tempfile.TemporaryDirectory() as folder:
            export(folder)
            files = {p.name for p in Path(folder).iterdir()}
            self.assertEqual(files, {"index.html", "library.css", "browse.js", "shortlist.js", "original"} |
                             {f"book-{book}.html" for book in BOOKS})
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

