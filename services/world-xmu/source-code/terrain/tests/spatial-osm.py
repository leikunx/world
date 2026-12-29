"""Run directly with python3 -B. Changes are made only to in-memory copies."""

import copy
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "spatial"))
from survey_osm import SURVEY, check_streets, read, segment_distance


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

    def test_segment_limits(self):
        a, b = (0, 0), (4, 0)
        self.assertEqual(segment_distance((3, 2), a, b), 2)
        self.assertEqual(segment_distance((-3, 4), a, b), 5)
        self.assertEqual(segment_distance((7, 4), a, b), 5)
        self.assertEqual(segment_distance((3, 4), a, a), 5)


if __name__ == "__main__":
    unittest.main()
