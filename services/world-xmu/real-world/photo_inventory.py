"""Check both the shared picture store and the original Blender image paths."""

import hashlib
import json
from pathlib import Path

SHARED = Path("../not-code/resources/实景照片")
LINKED = Path("web_images")
SHOTS = Path("game_images")


def verify_inventory(root, pairs):
    extra = json.loads((root / "sandbox-sources.json").read_bytes())
    photos, shots, hashes = set(), set(), set()
    for row in [*pairs, *extra]:
        path = Path(row["file"])
        if (
            path.parent.parent not in (SHARED, LINKED)
            or path.parent.name != row["scene"]
            or path in photos
            or row["sha256"] in hashes
            or not row["source"]
            or hashlib.sha256((root / path).read_bytes()).hexdigest() != row["sha256"]
        ):
            raise ValueError(f"Invalid, duplicate or changed photograph: {path}")
        photos.add(path)
        hashes.add(row["sha256"])
    if any("render" in row for row in extra):
        raise ValueError("Sandbox-only reference has a paired screenshot")
    for row in pairs:
        path = Path(row["render"])
        if path.parent.parent != SHOTS or path in shots:
            raise ValueError(f"Invalid or duplicate screenshot: {path}")
        shots.add(path)
    for folders, expected in (((LINKED, SHARED), photos), ((SHOTS,), shots)):
        actual = {
            p.relative_to(root)
            for folder in folders
            for p in (root / folder).rglob("*")
            if p.is_file() and not p.name.startswith(".")
        }
        if actual != expected:
            raise ValueError(f"Missing or unexpected files: {actual ^ expected}")
