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
    paths = {path.relative_to(actual) for path in actual.rglob("*") if path.is_file()}
    if paths != {path.relative_to(expected) for path in expected.rglob("*") if path.is_file()}:
        raise SystemExit("Static export paths differ.")
    for path in paths:
        if (actual / path).read_bytes() != (expected / path).read_bytes():
            raise SystemExit("Static export content differs.")
