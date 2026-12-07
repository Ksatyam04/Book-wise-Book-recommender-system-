"""BookWise's authored, fictional discovery metadata."""
from dataclasses import dataclass


@dataclass(frozen=True)
class Book:
    book_id: str
    title: str
    author: str
    subject: str
    description: str


DATA_MODE = "synthetic"
SOURCE_REVISION = "bookwise-synthetic-v1"

CATALOG = {
    book.book_id: book
    for book in (
        Book("low-tide", "Maps at Low Tide", "Mara Vale", "Coastal field notes",
             "A notebook of shorelines, tide tables and the narrow paths that appear when the sea draws back."),
        Book("glass-garden", "The Glass Garden", "Iona Reed", "Plant care and observation",
             "A season inside a greenhouse, told through the small changes in its light, leaves and soil."),
        Book("quiet-forest", "Hours in a Quiet Forest", "Ellis Moss", "Woodland ecology",
             "Field observations of a woodland from the first morning calls to the last light under the canopy."),
        Book("night-train", "The Last Night Train", "Adrian Lark", "Railway mystery",
             "A missing passenger and a marked timetable give the final train of the night an unexpected destination."),
        Book("street-lamps", "A City of Street Lamps", "Nina Calder", "Urban history",
             "A history of a city after dark, traced through the streets that first lit up and the people who kept them lit."),
        Book("silver-case", "The Silver Case", "Clara Voss", "Archival mystery",
             "A misfiled letter leads an archivist to a locked silver case and a dispute long thought settled."),
        Book("weather-room", "The Weather Room", "Mara Vale", "Everyday meteorology",
             "A collection of everyday weather observations, from the pressure before a storm to the first clear sky after it."),
        Book("signal-fire", "Signal Fires at Dawn", "Theo Finch", "Discrete communication",
             "An account of how simple signals carry complex messages across hills, harbors and the hours before daylight."),
    )
}

# These local typographic jackets stand in for unavailable edition artwork.
COVER_STATUS = "Typographic placeholder"
COVER_SOURCE = "Original BookWise CSS"
