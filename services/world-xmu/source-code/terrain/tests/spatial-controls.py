"""Synthetic archive checks. No university map files are needed."""

import hashlib
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "spatial"))
from map_controls import coverage, read_tables


def row(key, name, x, z, shift=None):
    # Deliberately make all game positions equal.
    return dict(id=key, name=name, candidateX=x, candidateZ=z, x=0, z=0, shiftM=shift)


class ControlTests(unittest.TestCase):
    def setUp(self):
        self.calibration = {
            "names": {"left": {"error": 2}, "right": {"error": 4}},
            "controlLOO": dict(n=2, median=6, p90=7, max=8),
            "gates": {"entry": {"error": 20}, "other": {"error": 2}},
            "gatesAll": dict(n=2, median=11, p90=18.2, max=20),
            "gatesExcludingApartment": dict(n=1, median=2, p90=2, max=2),
        }
        self.bounds = [
            row(1, "left", -20, 0, 2), row(2, "right", 1, 1, 4),
            row(390040, "first", -20, 1), row(390043, "second", 4, 5),
            row(392915, "entry", 1, 0, 20),
            row(5, "north", 0, 0), row(5, "south", 1, 1),
        ]
        self.pois = [row(389991, "one", -20, 2), row(389992, "two", 1, 1)]

    def report(self):
        return coverage(self.calibration, self.bounds, self.pois)

    def test_distinguish_candidates_game_shifts_and_left_out_errors(self):
        report = self.report()
        self.assertEqual(report["controlShiftM"]["median"], 3)
        self.assertEqual(report["reportedLeaveOneOutM"]["median"], 6)
        self.assertEqual(report["candidateToControl"][390043],
                         dict(control=2, distanceM=5, beyondEastM=3))
        self.assertEqual(report["candidateToControl"][390040]["control"], 1)
        self.assertEqual(report["candidatePairGapM"]["390043/389992"], 5)
        self.assertEqual(report["reportedAllGatesM"]["n"], 2)
        self.assertEqual(report["reportedOtherGatesM"]["n"], 1)
        self.assertEqual(report["archivedApartmentGateShiftM"], 20)

    def test_only_require_uniqueness_for_queried_rows(self):
        self.bounds.append(row(9, "right", 1, 2, 4))
        with self.assertRaisesRegex(ValueError, "one name"):
            self.report()
        self.bounds.pop()
        self.pois.pop()
        with self.assertRaisesRegex(ValueError, "one id"):
            self.report()

    def test_no_fallback_or_substitution(self):
        for value in (None, False, "1", float("nan"), float("inf")):
            self.pois[0]["candidateX"] = value
            with self.assertRaisesRegex(ValueError, "finite"):
                self.report()
        self.pois[0]["candidateX"] = 0
        self.bounds[0]["shiftM"] = 6
        with self.assertRaisesRegex(ValueError, "control error"):
            self.report()
        self.bounds[0]["shiftM"] = 2
        self.calibration["controlLOO"]["n"] = 1
        with self.assertRaisesRegex(ValueError, "summary"):
            self.report()

    def test_reject_changed_snapshot_even_with_updated_manifest(self):
        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder)
            (root / "review").mkdir()
            table = root / "review" / "bounds.json"
            manifest = root / "SHA256SUMS"
            digest = hashlib.sha256(b"[]").hexdigest()
            record = f"{digest}  review/bounds.json\n"
            expected = {"bounds": digest}
            table.write_bytes(b"[]")
            manifest.write_text(record)
            self.assertEqual(read_tables(root, expected), {"bounds": []})
            manifest.write_text(record * 2)
            with self.assertRaisesRegex(ValueError, "snapshot"):
                read_tables(root, expected)
            table.write_bytes(b"[1]")
            for line in (record, record.replace(digest, hashlib.sha256(b"[1]").hexdigest())):
                manifest.write_text(line)
                with self.assertRaisesRegex(ValueError, "snapshot"):
                    read_tables(root, expected)


if __name__ == "__main__":
    unittest.main()
