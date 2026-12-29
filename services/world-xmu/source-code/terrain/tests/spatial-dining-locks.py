"""Check the actual pre-solve pins without fitting or writing a heightfield."""

import sys
import unittest
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from fit import interface_locks
from survey import SITES, X, Z


class DiningLocks(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.locks = interface_locks(np.empty(X.shape, dtype=float))

    def test_room_pads_end_at_their_own_margins(self):
        first, second = SITES["plan"]["diningCourts"]
        for hall, half_width, half_depth in [(first, 25, 19.5), (second, 20, 15)]:
            with self.subTest(hall=hall["name"]):
                x, z = abs(X - hall["x"]), abs(Z - hall["z"])
                room = (x <= half_width) & (z <= half_depth)
                self.assertGreater(room.sum(), 0)
                self.assertTrue(np.isfinite(self.locks[room]).all())
                self.assertEqual(np.ptp(self.locks[room]), 0)

        # Reject the former extra pin south of the second dining room, a
        # mirrored one north of it, or a pad pointing towards the junction.
        # The room's game elevation does not measure the outside approach.
        x, z = abs(X - second["x"]), abs(Z - second["z"])
        outside = ((x > 20) | (z > 15)) & (x <= 24) & (z <= 24)
        self.assertTrue(np.isnan(self.locks[outside]).all())


if __name__ == "__main__":
    unittest.main()
