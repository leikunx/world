"""Check independent 10 MiB World Blob probe journals without contacting Azure."""
import argparse
import json
import os
from pathlib import Path
import re
import runpy
import stat
from statistics import mean

OWNERS = runpy.run_path(str(Path(__file__).with_name("blob-owners.py")))
P = OWNERS["PROTOCOL"]
require = P["require"]


def read(path):
    with os.fdopen(os.open(path, os.O_RDONLY | os.O_NOFOLLOW | os.O_NONBLOCK), "rb") as stream:
        st = os.fstat(stream.fileno())
        require(stat.S_ISREG(st.st_mode) and st.st_nlink == 1 and st.st_uid == os.getuid()
                and stat.S_IMODE(st.st_mode) == 0o600 and st.st_size <= 65536, "Unsafe journal")
        return [json.loads(line) for line in stream]


def summary(items, field):
    values = [item[field] for item in items]
    return {"mean": round(mean(values), 6), "slowest": max(values)}


def report(runs):
    require(len(runs) == 4, "Supply two runs of each style")
    groups = {"ready": [], "pipeline": []}
    ids, digests = set(), set()
    identity = None
    setup = []
    for rows in runs:
        first, last = rows[0], rows[-1]
        style, count = first["style"], first["trials"]
        actual = {k: first[k] for k in ("account", "region", "service", "streams", "worker", "control")}
        if identity is None:
            identity = actual
            manager = runpy.run_path(str(Path(__file__).with_name("manage-blob-worker.py")))
            require(first["worker"] == manager["bundle"](first["account"])[0],
                    "The benchmark used a different worker. Check the installed version.")
        if "preflightSeconds" in first:
            require(0 < first["preflightSeconds"] < float("inf"), "Invalid preflight timing")
            setup.append(first)
        require(identity == actual and first["service"] in OWNERS["PORTS"] and
                first["control"] == "ssh" and P["HEX"].fullmatch(first["worker"]) and
                first["mode"] == "probe" and first["revision"] == "0" * 40 and
                style in groups and 5 <= count <= 10 and
                [row["state"] for row in rows] == ["started", *(["sending", "receipt"] * count),
                                                   "confirmed"], "Wrong target or incomplete benchmark")
        batch = []
        for request, row in zip(rows[1:-1:2], rows[2:-1:2]):
            job, sha = request["id"], request["sha256"]
            require(re.fullmatch("[0-9a-f]{32}", job) and P["HEX"].fullmatch(sha) and
                    job not in ids and sha not in digests, "Missing or repeated probe")
            ids.add(job)
            digests.add(sha)
            fields = dict(id=job, bytes=P["PROBE"], sha256=sha, service=first["service"],
                          revision=first["revision"])
            guest = row["guest"]
            require(request["bytes"] == P["PROBE"] and
                    row.items() >= dict(fields, style=style, streams=first["streams"],
                                        uploadedBytes=P["PROBE"], reusedBytes=0).items() and
                    guest.items() >= dict(fields, state="verified").items(),
                    "The sample is not a fresh verified upload")
            tail = row["triggerToReceiptSeconds"] if style == "ready" else row["tailSeconds"]
            require(0 <= row["firstSignalSeconds"] <= row["totalSeconds"] and
                    0 < row["lastPartSeconds"] <= row["uploadSeconds"] <= row["totalSeconds"] and
                    abs(row["lastPartSeconds"] + row["lastDataToReceiptSeconds"] -
                        row["totalSeconds"]) < .00001 and
                    0 < guest["firstSeconds"] <= guest["pullSeconds"] and
                    0 <= tail <= row["totalSeconds"] and
                    abs(row["uploadSeconds"] + row["tailSeconds"] - row["totalSeconds"]) < .00001 and
                    abs(row["firstSignalSeconds"] + row["triggerToReceiptSeconds"] -
                        row["totalSeconds"]) < .00001, "Invalid timing")
            overlap = (style == "pipeline" and row["overlapObserved"] is True and
                       row["requestsAfterAck"] > 0 and
                       row["firstSignalSeconds"] <= row["firstWriteAckSeconds"] < row["lastPartSeconds"])
            passed = (row["withinTen"] is True and row["totalSeconds"] <= 10 and
                      row["withinOne"] is True and tail <= 1)
            batch.append(dict(upload=row["uploadSeconds"], total=row["totalSeconds"],
                              pull=guest["pullSeconds"], dataTail=row["lastDataToReceiptSeconds"], latency=tail, overlap=overlap, passed=passed))
        require(last["count"] == count and last["allWithinLimit"] is all(r["passed"] for r in batch),
                "Journal conclusion disagrees with samples")
        groups[style].append(batch)
    result = {**identity, "qualified": True}
    if len(setup) == len(runs):
        result["preflightSeconds"] = summary(setup, "preflightSeconds")
    for style, batches in groups.items():
        require(len(batches) == 2, "Need two independent runs of each style")
        samples = [s for batch in batches for s in batch]
        failed = sum(not r["passed"] for r in samples)
        overlapped = sum(r["overlap"] for r in samples)
        result[style] = dict(samples=len(samples), failed=failed, overlaps=overlapped,
                             uploadSeconds=summary(samples, "upload"), totalSeconds=summary(samples, "total"),
                             workerSeconds=summary(samples, "pull"),
                             lastDataToReceiptSeconds=summary(samples, "dataTail"),
                             deadlineSeconds=summary(samples, "latency"))
        if failed or (style == "pipeline" and not all(any(s["overlap"] for s in b) for b in batches)):
            result["qualified"] = False
    return result


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__, allow_abbrev=False)
    parser.add_argument("journals", type=Path, nargs=4)
    check = report([read(path) for path in parser.parse_args().journals])
    print(json.dumps(check, sort_keys=True, indent=2))
    if not check["qualified"]:
        raise SystemExit("Timing or transfer overlap not confirmed")
