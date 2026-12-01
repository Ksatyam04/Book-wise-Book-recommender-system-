# BookWise

BookWise demonstrates item-to-item book recommendations in Flask. The index ranks titles by mean sample rating. The recommendation view compares books with shared readers using adjusted cosine similarity and discounts small overlaps.

This modernization uses an original eight-title sample and ten synthetic reader profiles. Earlier notebook work remains in Git history. The app uses no old serialized model files or datasets.

## Run locally

Use Python 3.12 in a project virtual environment. Run `python -m pip install -r requirements.lock`, then `python -m flask --app app run --host 127.0.0.1`. Open the loopback URL, choose a title and follow any related title to run another recommendation.

Run `python -m unittest discover -s tests` for ranking, route, request-bound, response-header and complete export checks. Run `python export_demo.py` to build the static interactive edition into `docs`. The static edition exposes the same recommendations for the built-in sample. The live Flask HTTP form and a larger dataset are outside the static edition.

## Ranking

A reader’s average is subtracted from each of their ratings. Two titles need at least two shared readers. The cosine over shared ratings is multiplied by `overlap / (overlap + 2)`. Nonpositive similarity is excluded and ties are deterministic. No claim about accuracy on actual reading behavior follows from this synthetic demo.
