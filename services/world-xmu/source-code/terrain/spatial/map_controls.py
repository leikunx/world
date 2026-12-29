"""Check coverage of archived SIM-1 candidates without recomputing the alignment."""

import argparse
import hashlib
import json
import math
import statistics
from pathlib import Path

# Pin just the reviewed tables. A newer, internally consistent archive needs review.
REVIEW = {
    "calibration": "dbbda4f8d8c945ca1fc77b80e35980b5fc37aca2c34e428bb28bc691b03b9411",
    "bounds": "36281e6cb43694353e185f3585dc670dbb64b28ee761bc0d137277e13d19b73f",
    "pois": "e6d70ebdde3697ad874ce143d0320cd3f937afb0344ed3cc79359102ad8e404e",
}


def read_tables(root, expected):
    lines = (root / "SHA256SUMS").read_text(encoding="utf-8").splitlines()
    result = {}
    for table, digest in expected.items():
        path = f"review/{table}.json"
        entries = [line for line in lines if line.endswith("  " + path)]
        raw = (root / path).read_bytes()
        if entries != [f"{digest}  {path}"] or hashlib.sha256(raw).hexdigest() != digest:
            raise ValueError(f"check snapshot and checksum for {path}")
        result[table] = json.loads(raw)
    return result


def unique(rows, field, value):
    matches = [row for row in rows if row[field] == value]
    if len(matches) != 1:
        raise ValueError(f"expected one {field} match for {value}")
    return matches[0]


def number(value):
    if type(value) not in (int, float) or not math.isfinite(value):
        raise ValueError("expected a finite number")
    return value


def candidate(row):
    return number(row["candidateX"]), number(row["candidateZ"])


def reported(summary, count):
    values = [number(summary[key]) for key in ("median", "p90", "max")]
    if (type(summary["n"]) is not int or summary["n"] != count
            or not 0 <= values[0] <= values[1] <= values[2]):
        raise ValueError("inconsistent archived summary")
    return dict(n=count, median=values[0], p90=values[1], max=values[2])


def coverage(calibration, bounds, pois):
    controls, errors = [], []
    for name, pair in calibration["names"].items():
        bound = unique(bounds, "name", name)
        error = number(pair["error"])
        if error < 0 or error != number(bound["shiftM"]):
            raise ValueError("control error differs from the archived shift")
        controls.append((bound["id"], candidate(bound)))
        errors.append(error)
    if not controls or len({key for key, _ in controls}) != len(controls):
        raise ValueError("missing or repeated controls")

    xs = [point[0] for _, point in controls]
    rows = {}
    for table, ids in ((bounds, (390040, 390043, 392915)), (pois, (389991, 389992))):
        for key in ids:
            rows[key] = unique(table, "id", key)
    points = {key: candidate(row) for key, row in rows.items()}
    nearest = {}
    for key, point in points.items():
        distance, control = min((math.dist(point, p), k) for k, p in controls)
        nearest[key] = dict(control=control, distanceM=round(distance, 2),
                            beyondEastM=round(max(0, point[0] - max(xs)), 2))

    gate = rows[392915]
    gates = calibration["gates"]
    shift = number(gates[gate["name"]]["error"])
    if shift < 0 or shift != number(gate["shiftM"]):
        raise ValueError("apartment gate shift mismatch")
    return {
        "controlXRangeM": [min(xs), max(xs)],
        "controlShiftM": dict(n=len(errors), median=statistics.median(errors), max=max(errors)),
        "reportedLeaveOneOutM": reported(calibration["controlLOO"], len(controls)),
        "candidateToControl": nearest,
        "candidatePairGapM": {
            f"{b}/{p}": round(math.dist(points[b], points[p]), 2)
            for b, p in ((390040, 389991), (390043, 389992))
        },
        "archivedApartmentGateShiftM": shift,
        "reportedAllGatesM": reported(calibration["gatesAll"], len(gates)),
        "reportedOtherGatesM": reported(calibration["gatesExcludingApartment"], len(gates) - 1),
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--archive", type=Path, required=True, help="siming-20261221 snapshot")
    args = parser.parse_args()
    tables = read_tables(args.archive, REVIEW)
    print(json.dumps(coverage(**tables), indent=2, allow_nan=False))


if __name__ == "__main__":
    main()
