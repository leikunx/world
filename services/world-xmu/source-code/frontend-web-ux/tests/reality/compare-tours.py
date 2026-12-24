"""Compare two builds with added guide positions and unchanged original tests."""

import argparse
import math
from pathlib import Path

from evaluate import read, require
from tours import check_tour, register


def compare(index, previous, current, old, new):
    slug = check_tour(index, new, current)
    lens, case = index[slug]
    # Only on the original, local replay. Old builds predate the detailed
    # overlays and cannot report their readiness. The underlying building
    # stream and materials must still have loaded in both captures.
    replay = {slug: (lens, {**case, "就绪": ["buildings", "materials"]})}
    require(check_tour(replay, old, previous) == slug, "Different tours")
    left, right = [read(folder / "run.json") for folder in (old, new)]
    require(
        left["site"].startswith(("http://127.0.0.1:", "http://localhost:")),
        "A historical camera replay must be local",
    )
    require(left["browser"] == right["browser"], "Browser changed")
    errors = []
    for a, b in zip(left["visits"], right["visits"], strict=True):
        for k in ("position", "target", "up", "fov", "near", "far"):
            u, v = a["camera"][k], b["camera"][k]
            diff = math.dist(u, v) if isinstance(u, list) else abs(u - v)
            require(diff < 0.001, slug + " " + a["title"] + " " + k)
            errors.append(diff)
    print(slug, len(lens["机位"]), "组镜头，最大参数差", max(errors))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("previous")
    parser.add_argument("current")
    parser.add_argument("--pair", type=Path, nargs=2, action="append", required=True)
    args = parser.parse_args()
    require(args.previous != args.current, "Identical revision labels")
    catalogue = register()
    for old, new in args.pair:
        compare(catalogue, args.previous, args.current, old, new)
