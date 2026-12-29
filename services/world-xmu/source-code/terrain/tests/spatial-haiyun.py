"""The map inventory must stay independent from field measurements."""

import copy
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "spatial"))
from haiyun_context import SURVEY, locate, read, signed_distance, transverse_range, verify


class HaiyunTests(unittest.TestCase):
    def test_closed_polygon(self):
        ring = [(0, 0), (0, 3), (1, 3), (1, 1), (3, 1), (3, 0), (0, 0)]
        for points in (ring, ring[::-1]):
            self.assertEqual(locate((0.5, 2), points), 1)
            self.assertEqual(locate((2, 2), points), -1)
            self.assertEqual(locate((0.5, 1), points), 1)
            self.assertEqual(locate((1, 1), points), 0)
            self.assertEqual(locate((2, 1), points), 0)
            self.assertEqual(locate((4, 1), points), -1)
            with self.assertRaisesRegex(ValueError, "closed ring"):
                locate((1, 1), points[:-1])

    def test_signed_distance_uses_finite_segments_and_unambiguous_direction(self):
        line = [(0, 0), (1, 0), (2, 0)]
        self.assertEqual(signed_distance((5, -4), line), -5)
        self.assertEqual(signed_distance((5, -4), line[::-1]), 5)
        self.assertEqual(signed_distance((1, 4), line), 4)
        for points in ([], [(1, 0)], [(0, 0), (1, 0), (0, 0)], [(0, 0), (1, 1)]):
            with self.assertRaisesRegex(ValueError, "ambiguous"):
                signed_distance((1, 1), points)

    def test_transverse_extents_are_directional_projections(self):
        a, b = (0, 0), (2, 0)
        points = [(-10, -2), (3, 4), (9, 1)]
        self.assertEqual(transverse_range(a, b, points), (-2, 4))
        self.assertEqual(transverse_range(b, a, points), (-4, 2))
        self.assertEqual(transverse_range((4, 0), (12, 0), points), (-2, 4))
        self.assertEqual(transverse_range(a, (0, -2), points), (-10, 9))
        for args in [(a, a, points), (a, b, [])]:
            with self.assertRaisesRegex(ValueError, "missing comparison"):
                transverse_range(*args)

    def test_single_match(self):
        data = read(SURVEY / "haiyun-context.json")
        self.assertEqual(verify(data), {
            "relation": 20294581, "tracks": 6, "comparedOuterNodes": 294, "gameGapM": 59,
        })

    def test_keep_map_roles_separate(self):
        original = read(SURVEY / "haiyun-context.json")
        for keys, value, message in [
            (("field", "platformElevationM"), 0, "unmeasured"),
            (("field", "totalRisers"), 3, "unmeasured"),
            (("field", "footOfStairs"), original["junction"]["projectedXZ"], "unmeasured"),
            (("inventory", "selectedRelation"), 20292176, "inventory"),
            (("inventory", "outerOutside"), [], "inventory"),
            (("inventory", "coincidences", 0, "sharedNodeIds"), 16, "inventory"),
            (("junction", "node"), 4723005352, "road layers"),
            (("junction", "gameGapM"), 0, "road layers"),
            (("sideCheck", "approaches", 1, "join"), 4723005357, "approach sides"),
            (("sideCheck", "approaches", 0, "signedDistanceM", 5), -47.70, "approach sides"),
            (("aerialCheck", "grade"), "A", "aerial comparison"),
            (("aerialCheck", "cameraPose"), [0, 0, 0], "aerial comparison"),
            (("aerialCheck", "frameSeconds", 3), 23.513, "aerial comparison"),
            (("aerialCheck", "directions", 1, "courtMinusOuterM"), 6.468, "aerial comparison"),
        ]:
            with self.subTest(keys=keys):
                data = copy.deepcopy(original)
                item = data
                for key in keys[:-1]:
                    item = item[key]
                item[keys[-1]] = value
                with self.assertRaisesRegex(ValueError, message):
                    verify(data)


if __name__ == "__main__":
    unittest.main()
