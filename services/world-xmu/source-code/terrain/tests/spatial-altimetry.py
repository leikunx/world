"""Protect the distinction between a catalogue hit, a returned beam and a photon."""

import copy
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "spatial"))
from altimetry import SURVEY, read, responses, verify


class AltimetryTests(unittest.TestCase):
    def setUp(self):
        self.data = read(SURVEY / "haiyun-altimetry.json")

    def test_parcels_and_catalogues(self):
        self.assertEqual(verify(self.data), {
            "granules": 31, "trackDates": 66, "empty": 36, "withBeams": 30,
            "matchingDaysWithBeams": 21, "beamRows": 87, "selected": 0,
        })
        oa = self.data["openAltimetry"]
        rows, _ = responses(oa, self.data["bounds"]["query"])
        for track, expected in [(255, (34, 20, 41)), (872, (32, 16, 46))]:
            beams = [v for (t, _), v in rows.items() if t == track]
            self.assertEqual((len(beams), beams.count([]), sum(map(len, beams))), expected)

    def test_missing_or_inconsistent_responses(self):
        def check_rows(change, reason):
            oa = copy.deepcopy(self.data["openAltimetry"])
            change(oa["tracks"]["255"]["responses"])
            with self.assertRaisesRegex(ValueError, reason):
                responses(oa, self.data["bounds"]["query"])

        check_rows(lambda rows: rows.pop(), "coverage")
        check_rows(lambda rows: rows.append(rows[-1]), "unique sorted")
        check_rows(lambda rows: rows[0].__setitem__(0, "2018-10-14"), "coverage")
        for beams in [None, ["gt3r", "gt3r"], ["gt4l"]]:
            check_rows(lambda rows: rows[0].__setitem__(1, beams), "invalid beam")
        for value in [None, False, "0", -1, 1, 50020]:
            check_rows(lambda rows: rows[0].__setitem__(2, value), "selected photons")

    def test_reject_misplaced_or_relabelled_data(self):
        oa = "openAltimetry"
        for path, value, reason in [
            (("bounds", "query", 0), 118.10919, "parcel bounds"),
            (("bounds", "ways", 1), 1587334089, "parcel bounds"),
            (("cmr", "granules", 0), "ATL03_20181014072935_02550101_007_01", "unqueried"),
            (("cmr", "granules", 0), "ATL03_20181015072935_02550101_006_01", "V007"),
            ((oa, "productVersion"), "007", "unreported"),
            ((oa, "control", "target", "selected"), 50020, "control selected"),
            ((oa, "control", "project", "segment"), 133930, "same segment"),
            ((oa, "control", "project", "photonBounds", 2), 118.10918, "west"),
            (("field", "riseM"), 0, "unmeasured"),
            (("field", "platformM"), 0, "unmeasured"),
            (("field", "verticalDatum"), "WGS84 ellipsoid", "unmeasured"),
            (("field", "verticalErrorM"), 0.01, "unmeasured"),
        ]:
            with self.subTest(path=path):
                data = copy.deepcopy(self.data)
                parent = data
                for key in path[:-1]:
                    parent = parent[key]
                parent[path[-1]] = value
                with self.assertRaisesRegex(ValueError, reason):
                    verify(data)


if __name__ == "__main__":
    unittest.main()
