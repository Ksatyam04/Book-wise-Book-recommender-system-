import unittest

from app import BOOKS, app, popular, related


class RecommendationTests(unittest.TestCase):
    def test_ranks_shared_reading_and_excludes_selected_entry(self):
        choices = related("low-tide")
        self.assertEqual(choices[0]["id"], "weather-room")
        self.assertNotIn("low-tide", [row["id"] for row in choices])
        self.assertTrue(all(row["count"] >= 2 and 0 < row["score"] < 1 for row in choices))

    def test_popularity_and_ranking_are_reproducible(self):
        self.assertEqual({row["id"] for row in popular()}, set(BOOKS))
        self.assertEqual(related("night-train"), related("night-train"))
        self.assertEqual(related("night-train")[0]["id"], "street-lamps")
        self.assertEqual(len(related("night-train", 1)), 1)

    def test_real_catalog_and_recommendation_routes(self):
        with app.test_client() as client:
            home = client.get("/")
            self.assertEqual(home.status_code, 200)
            self.assertIn(b"synthetic reader ratings", home.data)
            self.assertIn("frame-ancestors 'none'", home.headers["Content-Security-Policy"])
            result = client.get("/recommend?book=low-tide")
            self.assertEqual(result.status_code, 200)
            self.assertIn(b"Readers of Maps at Low Tide", result.data)
            response = client.post("/recommend_books", data={"book": "night-train"})
            self.assertEqual(response.status_code, 200)
            self.assertIn(b"shared fictional readers", response.data)

    def test_unknown_and_oversize_inputs(self):
        with app.test_client() as client:
            self.assertEqual(client.get("/recommend?book=unknown").status_code, 400)
            unknown = client.post("/recommend_books", data={"book": "x" * 4096})
            self.assertEqual(unknown.status_code, 413)


if __name__ == "__main__":
    unittest.main()

