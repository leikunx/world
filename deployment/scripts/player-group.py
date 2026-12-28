"""Review or rotate the single expiring Siming invitation through the private Blob cache."""
import argparse
from datetime import datetime
import os
from pathlib import Path
import runpy
import struct
import tempfile
import time
import zlib

HERE = Path(__file__).resolve().parent
STAGE = runpy.run_path(str(HERE / "stage-blob.py"))
SEND, CONTROL = STAGE["SEND"], STAGE["CONTROL"]
GUEST = HERE / "player-group-guest.py"
RECEIVER = runpy.run_path(str(GUEST))
checksum, require = RECEIVER["checksum"], RECEIVER["require"]
ROOT, OWNER = SEND["ROOT"], "world-xmu"


def payload(png, expires):
    """Accept only a small square bilevel PNG with no metadata or trailing bytes."""
    require(0 < expires - int(time.time() * 1000) <= 604800000, "Check expiry and time zone")
    require(67 <= len(png) <= 65536 - 14 and png.startswith(b"\x89PNG\r\n\x1a\n"), "Invalid PNG")
    start, width = 8, 0
    compressed = bytearray()
    while start + 12 <= len(png):
        size, kind = struct.unpack_from(">I4s", png, start)
        end = start + 8 + size
        require(end + 4 <= len(png) and zlib.crc32(png[start+4:end]) ==
                int.from_bytes(png[end:end+4], "big"), "Invalid PNG checksum")
        body = png[start+8:end]
        start = end + 4
        if not width:
            require(kind == b"IHDR" and size == 13 and body[8:] == b"\x01\0\0\0\0",
                    "Use a 1-bit grayscale PNG without interlacing")
            width, height = struct.unpack(">II", body[:8])
            require(256 <= width == height <= 1536, "Check image dimensions")
        elif kind == b"IDAT":
            compressed.extend(body)
        else:
            require(kind == b"IEND" and size == 0 and start == len(png), "Remove PNG metadata")
            break
    else:
        raise ValueError("Truncated PNG")
    stride = (width + 7) // 8 + 1
    decoder = zlib.decompressobj()
    raw = decoder.decompress(compressed, stride * width + 1)
    require(decoder.eof and not decoder.unused_data and len(raw) == stride * width
            and max(raw[::stride]) <= 4, "Invalid PNG data")
    return str(expires).encode("ascii") + b"\n" + png


def command(job):
    RECEIVER["validate"](job)
    return f"""#!/bin/bash
set -euo pipefail
test "$(hostname -s)" = vm-world-leikunx
test "$(id -u)" = 0
exec systemd-run --quiet --wait --pipe --collect -p CPUQuota=3% -p Nice=19 \\
    -p IOSchedulingClass=idle -p NoNewPrivileges=yes -- /bin/bash -s <<'XMU_GROUP'
set -euo pipefail
umask 077
export PATH=/usr/sbin:/usr/bin:/sbin:/bin LC_ALL=C
{CONTROL["COMMON"]["CPU_GUARD"]}
exec /usr/bin/python3 -I -B - <<'XMU_INSTALL'
{GUEST.read_text(encoding="ascii")}
activate({job!r})
XMU_INSTALL
XMU_GROUP
"""


def cache(data, spec, folder):
    account, region = SEND["environment"]()
    version = SEND["verify_worker"](account)
    CONTROL["healthy"](spec)
    publisher = SEND["store_for"](account)
    revision = spec["revision"]
    entry = SEND["new_job"]("cache", OWNER, revision, data)
    log = folder / "cache.jsonl"
    journal = SEND["Journal"](log, ROOT)
    journal.write("started", mode="cache", style="pipeline", service=OWNER, trials=1,
                  account=account, region=region, revision=revision, streams=2, control="ssh",
                  worker=version, previous=spec["previous"], siming=spec["siming"], site=spec["site"])
    try:
        journal.write("sending", id=entry["id"], sha256=spec["digest"], bytes=len(data))
        row = SEND["transfer"](publisher, entry, data, 2, "pipeline",
                               report=lambda row: journal.write("receipt", **row))
        require(row["withinTen"] and row["withinOne"], "Late receipt. Stop and reconcile")
        CONTROL["healthy"](spec)
    except BaseException:
        journal.write("uncertain")
        raise
    finally:
        publisher.close()
    journal.write("confirmed", allWithinLimit=True, count=1)
    result = STAGE["checked_receipt"](log, spec, account, region)
    require(result == entry["id"], "Wrong cache identity")
    return result


def publish(data, job, folder):
    folder = folder.resolve()
    require(not folder.is_relative_to(ROOT), "Use fresh logs outside the source tree")
    folder.mkdir(mode=0o700, exist_ok=False)
    # An unrelated site can advance main without switching Siming. Pin the
    # delivery tools to main and the destination to the active Siming receipt.
    main = CONTROL["local"]("git", "rev-parse", "HEAD")
    CONTROL["local"]("git", "merge-base", "--is-ancestor", job["revision"], main)
    spec = dict(service=OWNER, revision=main, previous=job["revision"],
                siming=job["revision"], size=len(data), digest=checksum(data), site=job["site"])
    with SEND["transfer_slot"](), tempfile.TemporaryDirectory() as tmp:
        script = Path(tmp) / "activate.sh"
        script.write_text(command(job), encoding="ascii")
        cache_id = cache(data, spec, folder)
        CONTROL["healthy"](spec)
        journal = SEND["Journal"](folder / "invitation.jsonl", ROOT)
        journal.write("in_flight", cacheId=cache_id, **job)
        try:
            reply = CONTROL["COMMON"]["remote"](script)
            print(reply, flush=True)
            marker = f"GROUP_OK {job['revision']} {job['digest']} {job['expires']}"
            require(reply.splitlines()[-1:] == [marker], "Reconcile the invitation before retrying")
        except BaseException:
            journal.write("uncertain", cacheId=cache_id, **job)
            raise
        journal.write("confirmed", cacheId=cache_id, **job)
    CONTROL["healthy"](spec)


def main():
    parser = argparse.ArgumentParser(description=__doc__, allow_abbrev=False)
    parser.add_argument("--revision", required=True, help="Reviewed live world-xmu revision")
    parser.add_argument("--expected", required=True, help="Previous file SHA-256 or none")
    parser.add_argument("--png", type=Path, required=True)
    parser.add_argument("--expires", required=True, help="ISO 8601 time with time zone")
    parser.add_argument("--logs", type=Path)
    parser.add_argument("--activate", action="store_true")
    args = parser.parse_args()
    require(args.activate == bool(args.logs), "Pass --activate and --logs together")
    when = datetime.fromisoformat(args.expires)
    require(when.utcoffset() is not None, "Specify the time zone")
    expires = int(when.timestamp() * 1000)
    require(args.png.is_file() and not args.png.is_symlink() and args.png.stat().st_size <= 65522,
            "Provide a small local invitation image")
    data = payload(args.png.read_bytes(), expires)
    target = CONTROL["RX"]["Target"](OWNER)
    site = CONTROL["check_checkout"](ROOT, target) if args.activate else CONTROL["reviewed_site"](target)
    site = CONTROL["staging_site"](target, ROOT, args.revision, site)
    job = dict(revision=args.revision, site=site, expected=args.expected,
               size=len(data), digest=checksum(data), expires=expires)
    RECEIVER["validate"](job)
    print("Invitation", job, flush=True)
    if args.activate:
        publish(data, job, args.logs)
    else:
        print("Local plan only. Check the crop, offline scan and expiry before activation.")


if __name__ == "__main__":
    os.umask(0o077)
    main()
