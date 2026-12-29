"""Import one verified VM cache object into the standard private World staging layout."""
import argparse
import json
import os
from pathlib import Path
import runpy
import stat
import secrets
import tempfile

HERE = Path(__file__).resolve().parent
SEND = runpy.run_path(str(HERE / "send-blob.py"))
CONTROL, P, require = SEND["CONTROL"], SEND["P"], SEND["require"]

# This runs under the existing authenticated SSH channel. Never execute or
# extract bytes from the cache. Never accept an installation path from a signal.
IMPORT = r"""
import fcntl, json, os, runpy, stat, sys, tempfile
from pathlib import Path
r = runpy.run_path("receiver.py", init_globals={"APPROVED_OWNERS": (OWNER,)})
job = json.load(sys.stdin)
target = r["validate"](job)
check = r["require"]
check(job["action"] == "stage" and os.geteuid() == 0, "Expected a privileged staging command")
for d in (target.base, r["RELEASES"], r["SITES"]):
    check(d.resolve(strict=True) == d and d.is_dir() and d.stat().st_uid == 0 and
          d.stat().st_mode & 0o022 == 0, "Unsafe release path")
check((Path("/etc/nginx/sites-enabled") / target.host).resolve(strict=True) == target.site,
      "Unexpected enabled site")
flags = os.O_CREAT | os.O_RDWR | os.O_NOFOLLOW | os.O_NONBLOCK
with os.fdopen(os.open(r["LOCK"], flags, 0o600), "r+b") as lock:
    st = os.fstat(lock.fileno())
    check(stat.S_ISREG(st.st_mode) and st.st_uid == 0 and st.st_nlink == 1 and
          os.path.samestat(st, os.lstat(r["LOCK"])), "Invalid release lock")
    fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
    r["pins"](job)
    r["cpu"]()
    cache = Path("/var/lib/world-blob").resolve(strict=True)
    check(str(cache) in ("/var/lib/private/world-blob", "/var/lib/world-blob"), "Invalid cache root")
    dfd = os.open(cache, os.O_RDONLY | os.O_DIRECTORY | os.O_NOFOLLOW)
    try:
        fd = os.open(job["digest"], os.O_RDONLY | os.O_NOFOLLOW | os.O_NONBLOCK, dir_fd=dfd)
    finally:
        os.close(dfd)
    with os.fdopen(fd, "rb") as src, tempfile.TemporaryFile(dir=target.base) as private:
        info = os.fstat(fd)
        check(stat.S_ISREG(info.st_mode) and info.st_nlink == 1 and info.st_size == job["size"]
              and not info.st_mode & 0o077, "Invalid cache entry")
        for offset in range(0, job["size"], r["BLOCK"]):
            buf = src.read(min(job["size"] - offset, r["BLOCK"]))
            check(private.write(buf) == len(buf), "Short staging write")
        private.flush()
        os.fsync(private.fileno())
        r["verify_file"](private.fileno(), job)
        r["pins"](job)
        r["stage"](private.fileno(), job, target.base)
    print("BLOB_IMPORT_OK", target.name, job["id"], job["digest"])
"""


def private_rows(path):
    with os.fdopen(SEND["A"]["CONTROL"]["journal_fd"](path, "read"), "rb") as f:
        st = os.fstat(f.fileno())
        require(st.st_size <= 16384, "Unsafe cache journal")
        return [json.loads(line) for line in f]


def checked_receipt(path, spec, account, region):
    rows = private_rows(path)
    require([r["state"] for r in rows] == ["started", "sending", "receipt", "confirmed"],
            "No confirmed cache result")
    start, request, receipt, end = rows
    # Bind the SSH receipt to the reviewed worker installation.
    version = runpy.run_path(str(HERE / "manage-blob-worker.py"))["delivery_bundle"](account, spec["size"])[0]
    require(start.get("control") == "ssh" and start.get("worker") == version,
            "Reconcile the worker version and SSH cache receipt")
    common = dict(service=spec["service"], revision=spec["revision"])
    identity = dict(sha256=spec["digest"], bytes=spec["size"], id=request["id"])
    _, piece = P["layout"](spec["size"])
    count = (spec["size"] + piece - 1) // piece
    require(start["style"] == "pipeline", "Only streaming cache receipts can stage")
    latency = receipt["tailSeconds"]
    require(start.items() >= dict(common, mode="cache", trials=1, account=account, region=region,
                                  previous=spec["previous"], siming=spec["siming"], site=spec["site"]).items()
            and all(type(row.get("bytes")) is int for row in (request, receipt, receipt["guest"]))
            and type(receipt.get("parts")) is int and type(receipt["guest"].get("partRequests")) is int
            and request.items() >= identity.items()
            and receipt.items() >= dict(identity, **common, parts=count, withinTen=True, withinOne=True).items()
            and receipt["guest"].items() >= dict(identity, **common, state="cached", partRequests=count).items()
            and receipt["style"] == start["style"] and 0 < receipt["totalSeconds"] <= 10
            and 0 <= latency <= 1
            and end.get("allWithinLimit") is True and end.get("count") == 1,
            "Cache journal does not match target, release or timing")
    return request["id"]


def descriptor(data, spec):
    require(len(data) == spec["size"] and P["sha"](data) == spec["digest"], "Local package changed")
    job = dict(spec, id=secrets.token_hex(12))
    CONTROL["RX"]["validate"](job)
    return job


def stage_command(data, spec):
    job = descriptor(data, spec)
    target = CONTROL["RX"]["Target"](spec["service"])
    text = f"""#!/bin/bash
set -euo pipefail
test "$(hostname -s)" = vm-world-leikunx
test "$(id -u)" = 0
exec systemd-run --pipe --collect --quiet --wait {CONTROL["COMMON"]["DEPLOYMENT_LIMITS"]} \\
  -p NoNewPrivileges=yes -- /bin/bash -s <<'WORLD_BLOB'
set -euo pipefail
export PATH=/usr/sbin:/usr/bin:/sbin:/bin LC_ALL=C
umask 077
work=$(mktemp -d /run/world-blob-import-XXXXXXXX)
trap 'rm -f -- "$work/receiver.py" "$work/import.py"; rmdir -- "$work"' EXIT
cd "$work"
"""
    encode = CONTROL["encode"]
    importer = f"OWNER = {target.name!r}\n" + IMPORT
    text += encode("receiver.py", CONTROL["GUEST"].read_bytes()) + encode("import.py", importer.encode("ascii"))
    text += "python3 -I -B import.py <<'JOB'\n" + P["encode"](job).decode() + "\nJOB\nWORLD_BLOB\n"
    expected = [f"STAGED {job['digest']}",
                f"BLOB_IMPORT_OK {target.name} {job['id']} {job['digest']}"]
    return text, expected


def main():
    cli = argparse.ArgumentParser(description=__doc__, allow_abbrev=False)
    cli.add_argument("--service", required=True, choices=CONTROL["APPROVED"])
    for name in ("revision", "previous", "siming"):
        cli.add_argument("--" + name, required=True)
    for name in ("archive", "cache-journal", "journal"):
        cli.add_argument("--" + name, type=Path, required=True)
    cli.add_argument("--release-checkout", type=Path, default=SEND["ROOT"])
    import_cached(cli.parse_args())


def import_cached(args, *, planned=None):
    checkout = args.release_checkout.resolve(strict=True)
    account, region = SEND["environment"]()
    push_from = getattr(args, "push_from", None)
    review = getattr(args, "review", None)
    require((push_from is None and review is None) or planned is not None, "Expected a coordinated release")
    spec, data = SEND["review"](args.service, args.revision, args.previous, args.siming, args.archive,
                                checkout, push_from=push_from, review=review)
    require(planned is None or spec == planned, "Package changed before import")
    cache_id = checked_receipt(args.cache_journal, spec, account, region)
    program, markers = stage_command(data, spec)
    SEND["verify_worker"](account)
    journal = SEND["Journal"](args.journal, checkout)
    with tempfile.TemporaryDirectory(prefix="world-blob-") as folder:
        script = Path(folder) / "import.sh"
        script.write_text(program, encoding="ascii", newline="\n")
        journal.write("in_flight", cacheId=cache_id, **spec)
        try:
            result = CONTROL["COMMON"]["remote"](script)
            require(all(result.splitlines().count(value) == 1 for value in markers),
                    "Check the existing stage, version and lock. Do not replay automatically")
            CONTROL["healthy"](spec, checkout, push_from=push_from, review=review)
        except BaseException:
            journal.write("uncertain", cacheId=cache_id, **spec)
            raise
        journal.write("confirmed", cacheId=cache_id, **spec)
    return spec


if __name__ == "__main__":
    os.umask(0o077)
    main()
