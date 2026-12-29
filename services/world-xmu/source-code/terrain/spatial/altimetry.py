"""Check the scope and accounting of a frozen photon search, without network access."""

import hashlib
import json
import re
from datetime import date, datetime

from haiyun_context import HOUSING, SITE
from survey_osm import SURVEY, Snapshot, check, read

CMR = "https://cmr.earthdata.nasa.gov/search/granules.json"
OA = "https://openaltimetry.earthdatacloud.nasa.gov/data"
ATL = OA + "/api/icesat2/atl03"
PROJECT = [118.078, 24.429, 118.117, 24.447]


def parcel_bounds():
    snapshot = Snapshot(read(SURVEY / "haiyun-context.json")["source"])
    ways = [SITE, HOUSING]
    points = (snapshot.lonlat[n] for w in ways for n in snapshot.ways[w])
    lon, lat = zip(*points)
    # Original coordinates have seven decimal places. Round the envelope outwards.
    raw = [min(lon), min(lat), max(lon), max(lat)]
    e7 = [round(v * 10**7) for v in raw]
    outward = [v // 100 for v in e7[:2]] + [-(-v // 100) for v in e7[2:]]
    return {
        "source": "haiyun-context.json", "ways": ways, "axes": "WGS84 lon,lat",
        "raw": raw, "query": [v / 10**5 for v in outward],
    }


def params(box):
    return "&".join(f"{k}={v}" for k, v in zip(("minx", "miny", "maxx", "maxy"), box))


def granule_dates(cmr, box):
    bounds = ",".join(map(str, box))
    check("catalogue scope", cmr["query"],
          f"{CMR}?short_name=ATL03&version=007&bounding_box={bounds}&page_size=200")
    check("product", cmr["doi"], "10.5067/ATLAS/ATL03.007")
    check("collection", cmr["collection"], "C3326974349-NSIDC_CPRD")
    pairs = set()
    for name in cmr["granules"]:
        match = re.fullmatch(r"ATL03_(\d{14})_(0255|0872)\d{4}_007_\d{2}", name)
        if not match:
            raise ValueError(f"invalid V007 granule {name}")
        stamp, track = match.groups()
        day = datetime.strptime(stamp, "%Y%m%d%H%M%S").date().isoformat()
        pairs.add((int(track), day))
    check("distinct granules and start days", (len(cmr["granules"]), len(pairs)), (31, 31))
    return pairs


def responses(oa, box):
    check("API definition", oa["api"], OA + "/openapi/v3/api-docs")
    check("unreported product version", oa["productVersion"], None)
    check("unfiltered request", oa["request"],
          ATL + "?date={date}&trackId={id}&" + params(box) + "&sampling=false&outputFormat=json")
    check("columns", oa["columns"], ["dateUTC", "beams", "selected"])
    check("tracks", sorted(oa["tracks"]), ["255", "872"])
    rows = {}
    total = 0
    for track, series in oa["tracks"].items():
        check("date index", series["dateIndex"],
              f"{OA}/api/v2/icesat2/collections/atl03/tracks/{track}/dates")
        days = []
        for stamp, beams, selected in series["responses"]:
            days.append(date.fromisoformat(stamp).isoformat())
            if (not isinstance(beams, list) or beams != sorted(set(beams))
                    or any(not re.fullmatch(r"gt[123][lr]", beam) for beam in beams)):
                raise ValueError(f"invalid beam list {track} {stamp}")
            # Null/failure and false are never zero. New hits require new evidence.
            if type(selected) is not int or selected != 0:
                raise ValueError(f"recheck selected photons {track} {stamp}")
            total += selected
            rows[(int(track), stamp)] = beams
        check("unique sorted dates", days, sorted(set(days)))
        digest = hashlib.sha256("\n".join(days).encode("ascii")).hexdigest()
        check("date index coverage", digest, series["datesSHA256"])
    return rows, total


def controls(samples, box, rows):
    check("control beam", "gt3r" in rows[(255, "2021-04-10")], True)
    for name, extent in (("project", PROJECT), ("target", box)):
        entry = samples[name]
        check("control request", entry["url"],
              f"{ATL}?date=2021-04-10&trackId=255&{params(extent)}"
              "&beamNames=gt3r&photonConfidence=high&sampling=false&outputFormat=json")
        check("same segment", (entry["segment"], entry["segmentTotal"]), (133929, 50020))
        check("control count type", type(entry["selected"]), int)
        check("control selected", entry["selected"], 3563 if name == "project" else 0)
    check("target has no extent", samples["target"]["photonBounds"], None)
    west, south, east, north = samples["project"]["photonBounds"]
    if not (PROJECT[0] <= west <= east < box[0] <= PROJECT[2]
            and PROJECT[1] <= south <= north <= PROJECT[3]):
        raise ValueError("control photons must be inside the project and west of the target")


def verify(data):
    check("coverage only", (data["version"], data["role"], data["retrievedUTC"]),
          ("1.0.0", "searchCoverage", "2026-12-28"))
    field = data["field"]
    check("unmeasured", field, {
        "surveyed": False, "footOfRampM": None, "footOfStairsM": None, "platformM": None,
        "riseM": None, "horizontalErrorM": None, "verticalErrorM": None, "verticalDatum": None,
    })
    if field["surveyed"] is not False:
        raise ValueError("expected unmeasured field data")
    bounds = parcel_bounds()
    check("parcel bounds", data["bounds"], bounds)
    box = bounds["query"]
    cmr = granule_dates(data["cmr"], box)
    oa = data["openAltimetry"]
    rows, total = responses(oa, box)
    check("unqueried granules", sorted(cmr - rows.keys()), [])
    controls(oa["control"], box, rows)
    with_beams = {k for k, beams in rows.items() if beams}
    return {
        "granules": len(cmr), "trackDates": len(rows), "empty": len(rows) - len(with_beams),
        "withBeams": len(with_beams), "matchingDaysWithBeams": len(cmr & with_beams),
        "beamRows": sum(map(len, rows.values())), "selected": total,
    }


if __name__ == "__main__":
    print(json.dumps(verify(read(SURVEY / "haiyun-altimetry.json"))))
