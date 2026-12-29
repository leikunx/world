"""Check the original geometry, XZ conversion and evidence limits offline."""

import copy
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "spatial"))
from west_bridge import BRIDGE, SURVEY, Snapshot, intersection, inventory, read, verify


class BridgeTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.data = read(SURVEY / "west-bridge.json")
        cls.source = Snapshot(cls.data["source"])

    def test_raw_and_game(self):
        self.assertEqual(verify(self.data), {
            "bridge": BRIDGE, "vertices": 10, "stairs": 4,
            "separateCrossings": 2, "maxVertexOffsetM": 0.05789,
        })
        self.assertEqual([s["rawTags"]["incline"] for s in self.data["stairs"]],
                         ["down", "down", "up", "down"])
        self.assertEqual([r["rawLayer"] for r in self.data["below"]], [None, None])

    def test_reject_changed_records(self):
        for keys, value in [
            (("source", "sha256"), "0" * 64),
            (("field", "stairDimensions"), [1, 2]),
            (("field", "horizontalErrorM"), 0.05789),
            (("field", "surveyed"), 0),
            (("bridge", "rawNodes", 0), 3050294963),
            (("bridge", "rawTags", "layer"), "0"),
            (("stairs", 2, "low"), 3050294960),
            (("stairs", 0, "rawTags", "incline"), "up"),
            (("stairs", 1, "streetWays"), []),
            (("vertices", 3, "gameXZ", 1), 451.2),
            (("below", 0, "rawLayer"), 0),
            (("below", 1, "gameSegmentIndex"), 1),
        ]:
            with self.subTest(keys=keys):
                data = copy.deepcopy(self.data)
                item = data
                for key in keys[:-1]:
                    item = item[key]
                item[keys[-1]] = value
                with self.assertRaises(ValueError):
                    verify(data)

    def test_way_order_and_direction(self):
        source = copy.copy(self.source)
        source.tags = {**source.tags, "way": source.tags["way"].copy()}
        way = 552775546
        for direction in ["down", None]:
            source.tags["way"][way] = {"highway": "steps", "incline": direction}
            with self.assertRaisesRegex(ValueError, "upper endpoint|direction"):
                inventory(source)
        source.tags["way"][way] = {"highway": "steps", "incline": "down"}
        source.ways = {**source.ways, way: source.ways[way][::-1]}
        w, layer, line = source.roads[way]
        source.roads = {**source.roads, way: (w, layer, line[::-1])}
        row = inventory(source)["stairs"][2]
        self.assertEqual((row["low"], row["high"]), (1941112403, 3050294960))

    def test_plan_crossings_are_strict(self):
        a, b = (0, 0), (6, 0)
        self.assertEqual(len(intersection(a, b, [(3, -1), (3, 1), (4, -1)])), 2)
        self.assertEqual(intersection(a, b, [(1, 0), (2, 0), (2, -1)]), [])
        self.assertEqual(intersection(a, b, [(0, -2), (0, 2)]), [])


if __name__ == "__main__":
    unittest.main()
