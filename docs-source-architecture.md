# BookWise architecture

Flask accepts a controlled title ID and renders the library with Jinja. The ranking functions use only the checked-in fixture in app.py. The same template and ranking functions render each title into the Pages export. A small local script selects a generated route from the catalog. Every title also has a regular link.

The fixture has ten synthetic reader profiles and eight invented titles. Scores measure relationships within this fixture. There is no database, object deserialization, remote service, user account, or visitor recording.

The focused test suite covers ranking, GET and POST routing, bounded input, response headers and content parity across every pre-rendered title. Desktop and mobile browser checks were run against the Flask server and the exported site.
