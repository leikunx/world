"""The map inventory must stay independent from field measurements."""

import copy
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "spatial"))
from haiyun_context import SURVEY, locate, read, verify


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
