"""Run directly with python3 -B. Changes are made only to in-memory copies."""

import copy
import sys
import unittest
from fractions import Fraction
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "spatial"))
from parcel_contacts import hits, inspect, strict_parameter
from survey_osm import SURVEY, UNIT, check_streets, read, segment_distance, touches_window


class StreetTests(unittest.TestCase):
    def setUp(self):
        self.data = read(SURVEY / "streets.json")

    def test_snapshot(self):
        self.assertEqual(check_streets(self.data), {
            "anchors": 28, "roads": 24,
            "comparedReferences": 194, "excludedReferences": 48,
        })

    def test_reject_stale_inventory(self):
        cases = [
            (("source", "sha256"), "0" * 64, "sha256"),
            (("projection", "scale"), [101390, 110760], "SIM-1 scale"),
            (("projection", "offsetFilter", "maxX"), 1320, "offset filter"),
            (("windows", "west", 0), -1700, "windows"),
            (("crossingAudit", "windows", "west", "onlySegment"), [], "crossing audit"),
            (("crossingAudit", "windows", "west", "crossingNodes"), [1641610631], "crossing audit"),
            (("crossingAudit", "nearestTaggedNodes", 1, "distanceM"), 0, "crossing audit"),
            (("anchors", 0, "lonLat", 0), 118.3, "lon/lat"),
            (("anchors", 0, "xz", 0), 1185.19, "XZ"),
            (("anchors", 1, "roads"), [], "roads"),
            (("anchors", 1, "node"), self.data["anchors"][0]["node"], "distinct"),
            (("anchors", -1, "area"), "west", "window"),
            (("roads", 0, "way"), 1, "coverage"),
            (("roads", 1, "maxOffsetM"), 0.3, "maxOffsetM"),
            (("roads", 12, "excludedNodes"), 0, "excludedNodes"),
            (("roads", 14, "gameWidthM"), 8, "gameWidthM"),
            (("roads", 1, "gameVertexCount"), 14, "gameVertexCount"),
            (("roads", 5, "highway"), "path", "highway"),
        ]
        for keys, bad, error in cases:
            with self.subTest(keys=keys):
                data = copy.deepcopy(self.data)
                item = data
                for key in keys[:-1]:
                    item = item[key]
                item[keys[-1]] = bad
                with self.assertRaisesRegex(ValueError, error):
                    check_streets(data)

    def test_window_includes_through_segments_corners_and_boundary(self):
        box = [0, 4, 1, 3]
        for a, b, expected in [
            ((-1, 2), (5, 2), True), ((1, 4), (1, 0), True),
            ((-2, 1), (5, 1), True), ((-1, 2), (1, 0), True),
            ((-1, 1), (1, 0), False), ((-2, 0), (7, 0), False),
            ((1, 2), (1, 2), True), ((4, 3), (4, 3), True),
            ((-1, 2), (-1, 2), False),
        ]:
            for p, q in [(a, b), (b, a)]:
                self.assertEqual(touches_window(p, q, box), expected)

    def test_segment_limits(self):
        a, b = (0, 0), (4, 0)
        self.assertEqual(segment_distance((3, 2), a, b), 2)
        self.assertEqual(segment_distance((-3, 4), a, b), 5)
        self.assertEqual(segment_distance((7, 4), a, b), 5)
        self.assertEqual(segment_distance((3, 4), a, a), 5)


class ParcelTests(unittest.TestCase):
    def test_contacts_with_multiple_precisions(self):
        data = read(SURVEY / "streets.json")
        rows = inspect(data)
        self.assertEqual([(r["raw"], r["front"], r["rounded"], r["shared"])
                          for r in rows], [
            (2, 2, 2, 0), (1, 1, 1, 0), (1, 1, 1, 0), (0, 2, 2, 0), (0, 6, 0, 6),
        ])
        data["parcelContacts"][-1]["sharedSegments"] = 0
        with self.assertRaisesRegex(ValueError, "parcel contacts"):
            inspect(data)

    def test_parameter_excludes_touches_and_collinear_runs(self):
        a, b = (0, 0), (3, 0)
        p, q = (1, -1), (1, 1)
        self.assertEqual(strict_parameter(a, b, p, q), Fraction(1, 3))
        self.assertEqual(strict_parameter(b, a, q, p), Fraction(2, 3))
        for x, y in [((1, 0), (2, 0)), (a, p), (b, p), (p, p), (p, (1, 0)), ((4, 1), (4, -1))]:
            self.assertIsNone(strict_parameter(a, b, x, y))

    def test_road_can_enter_and_leave_with_both_endpoints_outside(self):
        ring = [(x * UNIT, z * UNIT) for x, z in [(1, 1), (1, -1), (2, -1), (2, 1), (1, 1)]]
        ids = [10, 11, 12, 13, 10]
        line = [(0, 0), (3 * UNIT, 0)]
        result = hits(line, ring, ids)
        self.assertEqual(result, [
            {"alongM": 1, "edge": [10, 11], "xz": [1, 0]},
            {"alongM": 2, "edge": [12, 13], "xz": [2, 0]},
        ])
        with self.assertRaisesRegex(ValueError, "closure"):
            hits(line, ring[:-1], ids[:-1])


if __name__ == "__main__":
    unittest.main()
