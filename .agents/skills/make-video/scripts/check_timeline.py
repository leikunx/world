"""Check a hard-cut route and its output-to-source frame map before expensive work."""

import argparse
import csv
import json
import re
import sys
from collections import Counter
from fractions import Fraction
from pathlib import Path

from video_batch import require


def check(route, rows, native_only=False):
    shots = route["shots"]
    fps = Fraction(str(route["fps"]))
    require(shots and fps > 0, "Expected shots and positive fps")
    cuts = []
    first = shots[0]["start"]
    cursor = first
    require(isinstance(first, int) and first >= 0, "Invalid start")
    for shot in shots:
        require(
            shot["id"] and shot["start"] == cursor and shot["end"] >= cursor,
            f"Gap or overlap at {cursor}",
        )
        cuts.append(cursor)
        cursor = shot["end"] + 1
    require(len(rows) == cursor - first, "Frame count disagrees with route")
    direct = Counter()
    interpolated = 0
    widest = 0
    for shot in shots:
        for n in range(shot["start"], shot["end"] + 1):
            row = rows[n - first]
            require(
                int(row["Output frame"]) == n and row["Take"] == shot["id"],
                f"Wrong take or out-of-order frame at {n}",
            )
            dims = row["Input dimensions"]
            require(
                re.fullmatch(r"[1-9]\d*x[1-9]\d*", dims),
                f"Invalid input dimensions at {n}",
            )
            a = int(row["First view"])
            if row["Source"] == "Blender Cycles":
                require(
                    a == n and not row["Second view"], f"Invalid direct source at {n}"
                )
                direct[dims] += 1
                continue
            require(
                not native_only and row["Source"] == "Reprojection",
                f"Unexpected source at {n}",
            )
            b = int(row["Second view"])
            require(
                shot["start"] <= a < n < b <= shot["end"],
                f"Unbracketed or cross-cut views at {n}",
            )
            for k in (a, b):
                anchor = rows[k - first]
                require(
                    anchor["Source"] == "Blender Cycles"
                    and anchor["Input dimensions"] == dims,
                    f"Invalid anchor {k} for {n}",
                )
            widest = max(widest, b - a)
            interpolated += 1
    return {
        "frames": len(rows),
        "fps": str(fps),
        "seconds": float(len(rows) / fps),
        "cut_starts": cuts,
        "direct_by_size": dict(direct),
        "reconstructed": interpolated,
        "largest_anchor_gap": widest,
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("route", type=Path)
    parser.add_argument("frame_map", type=Path)
    parser.add_argument(
        "--native-only",
        action="store_true",
        help="Forbid reconstruction. Still check dimensions against your brief.",
    )
    args = parser.parse_args()
    with args.frame_map.open(encoding="utf-8-sig", newline="") as f:
        rows = list(csv.DictReader(f))
    report = check(
        json.loads(args.route.read_text(encoding="utf-8-sig")), rows, args.native_only
    )
    print(json.dumps(report, indent=2))


if __name__ == "__main__":
    try:
        main()
    except (KeyError, TypeError, OSError, ValueError, ZeroDivisionError) as exc:
        sys.exit(f"Timeline check failed: {exc}")
