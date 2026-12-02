from pathlib import Path
import subprocess
import sys
import tempfile

root = Path(__file__).resolve().parents[1]
for command in [[sys.executable, "-m", "unittest", "discover", "-s", "tests", "-v"]]:
    subprocess.run(command, cwd=root, check=True)

with tempfile.TemporaryDirectory() as folder:
    from export_demo import export
    export(folder)
    actual = Path(folder)
    expected = root / "docs"
    if {path.name for path in actual.iterdir()} != {path.name for path in expected.iterdir()}:
        raise SystemExit("Static export paths differ.")
    for path in actual.iterdir():
        if path.read_bytes() != (expected / path.name).read_bytes():
            raise SystemExit("Static export content differs.")
