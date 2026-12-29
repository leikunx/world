"""Publish a reviewed World package and notify the VM cache. Never activates a service."""
import argparse
from concurrent.futures import ThreadPoolExecutor, as_completed
from contextlib import contextmanager, nullcontext
from datetime import datetime, timezone
import json
import os
if os.name != "nt":
    import fcntl
from pathlib import Path
import runpy
import secrets
import socket
import stat
import subprocess
import tempfile
import threading
import time

HERE = Path(__file__).resolve().parent
A = runpy.run_path(str(HERE / "blob-storage.py"))
P = A["PROTOCOL"]
CONTROL = runpy.run_path(str(HERE / "release-control.py"))
require = P["require"]
ROOT = HERE.parents[1]
CHUNK = P["CHUNK"]
SERVICES = tuple(A["OWNERS"]["PORTS"])


def registered(service):
    require(service in SERVICES, "Expected a registered service owner")
PUT_INTERRUPTED = P["DISCONNECT"] + (TimeoutError,)


@contextmanager
def transfer_slot():
    """Fail fast on overlapping cache jobs without blocking SSH commands or other sites."""
    if os.name == "nt":
        with A["CONTROL"]["windows_slot"]("-blob"):
            yield
        return
    path = A["CONTROL"]["lock_directory"]() / f"world-{os.getuid()}-{A['VM']}-blob.lock"
    flags = os.O_RDWR | os.O_CREAT | os.O_NOFOLLOW | os.O_NONBLOCK
    with os.fdopen(os.open(path, flags, 0o600), "r+b") as lock:
        st = os.fstat(lock.fileno())
        require(stat.S_ISREG(st.st_mode) and st.st_nlink == 1 and st.st_uid == os.getuid()
                and stat.S_IMODE(st.st_mode) == 0o600, "Unsafe Blob transfer lock")
        try:
            fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        except BlockingIOError as exc:
            raise RuntimeError("A World cache transfer is active. Recheck its result first.") from exc
        yield


class Journal:
    def __init__(self, path, checkout):
        require(all(not path.resolve().is_relative_to(tree) for tree in (ROOT, checkout)),
                "Keep journals outside the source tree")
        fd = A["CONTROL"]["journal_fd"](path, "new")
        self.file = os.fdopen(fd, "w")

    def write(self, state, **fields):
        row = dict(state=state, at=datetime.now(timezone.utc).isoformat(), **fields)
        text = json.dumps(row, sort_keys=True)
        self.file.write(text + "\n")
        self.file.flush()
        os.fsync(self.file.fileno())
        if state in ("active", "confirmed", "uncertain", "reconcile", "reserved"):
            self.file.close()
        print(text, flush=True)


class Publisher(P["Storage"]):
    """Retry a stalled conditional upload once. Never repeat a guest command."""
    def __init__(self, account, token):
        super().__init__(account, token)
        self.owner = secrets.token_hex(16)
        self.lock = threading.Lock()
        self.retries = 0
        self.attempted = 0

    def connection(self, api):
        conn = super().connection(api)
        # Windows can spend several seconds in a single TLS write. The
        # end-to-end receipt deadlines are checked separately.
        conn.timeout = 8 if os.name == 'nt' else 2.75
        if os.name == "nt" and conn.sock is None:
            conn.connect()
            conn.sock.setsockopt(socket.SOL_SOCKET, socket.SO_SNDBUF, CHUNK)
        if conn.sock is not None:
            conn.sock.settimeout(conn.timeout)
        return conn

    def request(self, api, method, path, statuses, **kwargs):
        probe = path.startswith("/" + P["CONTAINER"] + "/v1/probes/")
        if method == "PUT":
            if probe:
                kwargs["headers"] = dict(kwargs["headers"], **{"x-ms-meta-worldattempt": self.owner})
            with self.lock:
                self.attempted += len(kwargs["body"])
        code, headers, data = super().request(api, method, path, statuses, **kwargs)
        if probe and method == "HEAD" and code == 200:
            require(headers.get("x-ms-meta-worldattempt") == self.owner,
                    "Probe does not belong to this publisher run")
        return code, headers, data

    def delete_probe(self, name, etag):
        # Conditional deletion is idempotent even if the first reply was lost.
        try:
            super().delete_probe(name, etag)
        except PUT_INTERRUPTED:
            self.close()
            super().delete_probe(name, etag)

    def put(self, name, data, *, unique=False):
        try:
            return super().put(name, data, unique=unique)
        except PUT_INTERRUPTED:
            self.close()
            with self.lock:
                self.retries += 1
            # A lost response can mean the object already committed. HEAD
            # verifies the original digest, length and (for tests) owner.
            # The second PUT, if needed, is still conditional on absence.
            etag, created = super().put(name, data, unique=False)
            return etag, created or unique


def store_for(account):
    # The credential stays inside this process. No tokens in parameters, logs or VM scripts.
    credential = A["az"]("account", "get-access-token", "--resource", "https://storage.azure.com/",
                         "--query", "{token:accessToken,subscription:subscription}")
    require(credential["subscription"] == os.environ["AZURE_SUBSCRIPTION_ID"], "Wrong publisher")
    return Publisher(account, lambda: credential["token"])


def verify_worker(account, *, size=None):
    """Check the installed relay before uploading anything and reuse this SSH connection."""
    manager = runpy.run_path(str(HERE / "manage-blob-worker.py"))
    version, files = manager["delivery_bundle"](account, size)
    marker = "READY " + version
    checks = "".join(f"{P['sha'](contents)}  {name}\n" for name, contents in files.items())
    body = f"""#!/bin/bash
set -euo pipefail
test "$(hostname -s)" = vm-world-leikunx
cd /opt/world-blob/{version}
test "$(pwd -P)" = /opt/world-blob/{version}
systemctl is-active --quiet world-blob-pull.service
systemctl is-enabled --quiet world-blob-pull.service
test -S /run/world-blob/{version}.sock
cmp -s world-blob-pull.service /etc/systemd/system/world-blob-pull.service
sha256sum --check --status <<'HASHES'
{checks}HASHES
echo '{marker}'
"""
    with tempfile.TemporaryDirectory(prefix="world-ssh-check-") as folder:
        path = Path(folder) / "verify.sh"
        path.write_text(body, encoding="ascii", newline="\n")
        require(A["CONTROL"]["remote"](path).splitlines() == [marker],
                "Reconcile SSH access and the installed cache version before uploading")
    return version


@contextmanager
def channel(version):
    # The digest selects a root-owned, versioned executable and its local
    # socket. No job fields, credentials or archive data appear in argv.
    require(P["HEX"].fullmatch(version), "Invalid worker version")
    command = A["CONTROL"]["ssh_command"](
        'test "$(hostname -s)" = vm-world-leikunx && echo WORLD_CHANNEL_READY && '
        'exec sudo -n /usr/bin/python3 -I -B '
        f'/opt/world-blob/{version}/blob-submit.py')
    with subprocess.Popen(command, stdin=subprocess.PIPE, stdout=subprocess.PIPE) as proc:
        try:
            # Never queue signals in a pipe behind an unfinished SSH handshake.
            # This time counts toward totalSeconds, before any signal is sent.
            require(proc.stdout.readline(64) == b"WORLD_CHANNEL_READY\n", "SSH channel unavailable")
            yield proc.stdin, proc.stdout
            require(proc.wait(timeout=8) == 0, "SSH submitter did not confirm clean exit")
        finally:
            if not proc.stdin.closed:
                try:
                    proc.stdin.close()
                except BrokenPipeError:
                    pass
            if proc.poll() is None:
                proc.terminate()
                try:
                    proc.wait(timeout=3)
                except subprocess.TimeoutExpired:
                    proc.kill()


def read_replies(source, job):
    m = job["manifest"]
    replies = []
    for stage in ("accepted", "first", "verified" if job["mode"] == "probe" else "cached"):
        line = source.readline(2049)
        require(len(line) <= 2048 and line.endswith(b"\n"), "Missing or partial SSH receipt")
        row = json.loads(line)
        if row.get("state") == "rejected":
            # Never echo arbitrary remote output or automatically resubmit a job.
            if row.get("reason") in ("SSLEOFError", "SSLZeroReturnError", "ConnectionResetError"):
                raise ValueError("Worker lost its storage connection. Check the journal and private cache.")
            raise ValueError("Worker rejected the job. Check worker logs and CPU before retrying.")
        require(row.get("state") == stage and row.get("id") == job["id"],
                "Rejected or mismatched SSH receipt")
        if stage == "first":
            i = row["index"]
            require(type(i) is int and 0 <= i < len(m["chunks"]) and row["sha256"] == m["chunks"][i],
                    "Invalid first write")
        elif stage != "accepted":
            require(row["sha256"] == m["sha256"] and type(row["bytes"]) is int and row["bytes"] == m["size"] and
                    row["service"] == m["service"] and row["revision"] == m["revision"] and
                    type(row["partRequests"]) is int and row["partRequests"] == len(m["chunks"]) and
                    0 < row["pullSeconds"] < 60,
                    "Inconsistent VM receipt")
        replies.append(time.monotonic())
    return row, replies


def guest_clock():
    """Anchor freshness to the authenticated VM without changing either system clock."""
    for _ in range(3):
        start = time.monotonic_ns()
        stamp = subprocess.check_output(A["CONTROL"]["ssh_command"]("date +%s%N"), timeout=12).strip()
        end = time.monotonic_ns()
        require(stamp.isdigit() and abs(int(stamp) - time.time_ns()) < 30_000_000_000,
                "Check workstation and VM clocks")
        if end - start < 5_000_000_000:
            return int(stamp) - (start + end) // 2
    raise TimeoutError("No precise VM clock sample")


def transfer(store, job, data, streams, style, *, report=None, pool=None, worker=None):
    """Signal the plan at startup, then send only committed indexes and a final seal."""
    m = P["validate"](job)
    _, piece = P["layout"](m["size"])
    registered(m["service"])
    probe = job["mode"] == "probe"
    require(style in ("pipeline", "ready") and 1 <= streams <= 8, "Unknown transfer mode")
    require(P["manifest"](m["service"], m["revision"], data) == m, "Archive changed")
    created, requests, durations = {}, {}, {}
    retries = getattr(store, "retries", 0)
    attempted = getattr(store, "attempted", 0)
    mutex = threading.Lock()
    def put(index):
        name = P["blob_name"](job, index)
        part = P["encode"](m) if index is None else data[index * piece:(index + 1) * piece]
        before = time.monotonic()
        if index is not None:
            with mutex:
                requests[index] = before
        etag, new = store.put(name, part, unique=probe)
        with mutex:
            if index is not None:
                durations[index] = time.monotonic() - before
            if new:
                created[name] = etag
        return index, len(part) if new else 0

    def trigger():
        offset = getattr(store, "clock_offset_ns", None)
        stamp = time.time_ns() if offset is None else time.monotonic_ns() + offset
        job["sentMs"] = stamp // 1_000_000
        sent = time.monotonic()
        tx.write(P["encode"](job) + b"\n")
        tx.flush()
        return sent

    try:
        size = 0
        count = len(m["chunks"])
        started = time.monotonic()
        version = runpy.run_path(str(HERE / "manage-blob-worker.py"))["delivery_bundle"](
            store.account, len(data))[0]
        require(worker is None or worker == version, "Worker changed since preflight")
        # Start the SSH session in parallel with DNS, TLS and the first PUTs.
        # The reader runs concurrently so first-write evidence has a client timestamp.
        uploads = nullcontext(pool) if pool is not None else ThreadPoolExecutor(max_workers=streams)
        with ThreadPoolExecutor(max_workers=1) as reader, uploads as workers:
            tasks = [workers.submit(put, i) for i in range(count)] if style == "ready" else []
            with channel(version) as (tx, rx):
                replies = reader.submit(read_replies, rx, job)
                if style == "pipeline":
                    sent = trigger()
                    tasks = [workers.submit(put, i) for i in range(count)]
                for finished in as_completed(tasks):
                    index, uploaded = finished.result()
                    size += uploaded
                    if style == "pipeline":
                        tx.write(f"{index}\n".encode("ascii"))
                        tx.flush()
                last = time.monotonic()
                workers.submit(put, None).result()
                committed = time.monotonic()
                if style == "ready":
                    sent = trigger()
                    for index in range(count):
                        tx.write(f"{index}\n".encode("ascii"))
                tx.write(b"commit\n")
                tx.close()
                receipt, (acknowledged, first, arrived) = replies.result(timeout=55)
        elapsed = arrived - started
        after = arrived - (sent if style == "ready" else committed)
        # Strong evidence: a whole additional PUT began after our workstation
        # received the VM's acknowledgment of a verified disk write.
        dispatched_after_first = sum(t > first for t in requests.values())
        item = dict(id=job["id"], style=style, service=m["service"], revision=m["revision"],
                    bytes=len(data), sha256=m["sha256"], streams=streams,
                    uploadedBytes=size, reusedBytes=len(data) - size,
                    attemptedPutBytes=getattr(store, "attempted", 0) - attempted,
                    retriedObjects=getattr(store, "retries", 0) - retries,
                    slowestPartSeconds=round(max(durations.values()), 6),
                    parts=count, firstSignalSeconds=round(sent - started, 6),
                    signalAckSeconds=round(acknowledged - sent, 6),
                    firstWriteAckSeconds=round(first - started, 6),
                    requestsAfterAck=dispatched_after_first,
                    overlapObserved=style == "pipeline" and dispatched_after_first > 0,
                    lastPartSeconds=round(last - started, 6),
                    uploadSeconds=round(committed - started, 6),
                    triggerToReceiptSeconds=round(arrived - sent, 6),
                    lastDataToReceiptSeconds=round(arrived - last, 6),
                    tailSeconds=round(arrived - committed, 6),
                    totalSeconds=round(elapsed, 6), withinTen=elapsed <= 10,
                    withinOne=after <= 1, guest=receipt)
        if report:
            report(item)
        return item
    finally:
        if probe:
            cleanup_pool = nullcontext(pool) if pool is not None else ThreadPoolExecutor(max_workers=4)
            with cleanup_pool as cleaner:
                cleanup = [cleaner.submit(store.delete_probe, name, etag) for name, etag in created.items()]
                for task in cleanup:
                    task.result()


def new_job(mode, service, revision, data):
    registered(service)
    job = {"id": secrets.token_hex(16), "mode": mode, "sentMs": 0,
           "manifest": P["manifest"](service, revision, data)}
    P["validate"](job)
    return job


def review(service, revision, previous, siming, archive, checkout, *, push_from=None, review=None):
    CONTROL["validate_pins"](service, revision, previous, siming)
    target = CONTROL["RX"]["Target"](service)
    candidate = CONTROL["check_checkout"](checkout, target)
    site = CONTROL["staging_site"](target, checkout, previous, candidate)
    require(site == candidate or getattr(review, "site_plan", None),
            "Use the reviewed single-site procedure for a site difference")
    data = CONTROL["reviewed_archive"](archive, service, revision, previous, siming)
    spec = dict(service=service, action="stage", revision=revision, previous=previous,
                siming=siming, site=site, size=len(data), digest=P["sha"](data))
    CONTROL["healthy"](spec, checkout, push_from=push_from, review=review)
    return spec, data


def environment():
    require(socket.gethostname().split(".")[0].lower() != A["VM"] and
            not ROOT.is_relative_to("/srv/world"), "Workstation only")
    account = A["selected"]()
    # The subscription was checked above. Fetch independent read-only resource
    # descriptions together, then compare the two locations before any upload.
    with ThreadPoolExecutor(max_workers=2) as pool:
        guest = pool.submit(A["machine"])
        store = A["store_properties"](account)
        vm = guest.result()
    require(vm["identity"] and "SystemAssigned" in vm["kind"], "Missing system identity")
    A["check_account"](store, account, vm["region"])
    return account, vm["region"]


def main():
    parser = argparse.ArgumentParser(description=__doc__, allow_abbrev=False)
    parser.add_argument("mode", choices=("probe", "cache"))
    parser.add_argument("--service", required=True, choices=SERVICES)
    parser.add_argument("--journal", type=Path, required=True)
    parser.add_argument("--style", choices=("pipeline", "ready"), default="pipeline")
    parser.add_argument("--trials", type=int, choices=range(1, 11))
    parser.add_argument("--streams", type=int, choices=range(1, 9), default=4)
    parser.add_argument("--release-checkout", type=Path, default=ROOT)
    parser.add_argument("--archive", type=Path)
    for flag in ("revision", "previous", "siming"):
        parser.add_argument("--" + flag)
    args = parser.parse_args()
    probe = args.mode == "probe"
    release = (args.revision, args.previous, args.siming, args.archive)
    if (probe and any(release)) or (not probe and (not all(release) or args.trials is not None)):
        parser.error("Use synthetic probes only, or pass --archive --revision --previous --siming to cache")
    if not probe and args.style != "pipeline":
        parser.error("Release delivery streams committed pieces. The ready benchmark is probe-only.")
    with transfer_slot():
        run(args, probe, release)


def run(args, probe, release, *, planned=None):
    registered(args.service)
    push_from = getattr(args, "push_from", None)
    reviewed = getattr(args, "review", None)
    require((push_from is None and reviewed is None) or (not probe and planned is not None),
            "Expected a coordinated release")
    preflight = time.monotonic()
    checkout = args.release_checkout.resolve(strict=True)
    account, region = environment()
    # No data or job leaves the workstation until all three checks succeed.
    # A slow SSH handshake can overlap the Entra and Azure Monitor requests.
    with ThreadPoolExecutor(max_workers=2) as pool:
        check = (pool.submit(verify_worker, account) if probe else
                 pool.submit(verify_worker, account, size=args.archive.stat().st_size))
        publisher = pool.submit(store_for, account)
        if probe:
            CONTROL["cpu"]()
            revision = "0" * 40
            trials = args.trials or 5
        else:
            revision, trials = args.revision, 1
            spec, data = review(args.service, *release, checkout, push_from=push_from, review=reviewed)
            require(planned is None or spec == planned, "Package changed after the local plan")
        version, store = check.result(), publisher.result()
    if os.name == "nt" and isinstance(store, Publisher):
        store.clock_offset_ns = guest_clock()
    if push_from is not None:
        # A failure during Azure or SSH preflight must still stop the first PUT.
        args.local_gate(wait=False)
    journal = Journal(args.journal, checkout)
    pins = {} if probe else {name: spec[name] for name in ("previous", "siming", "site")}
    journal.write("started", mode=args.mode, style=args.style, service=args.service, trials=trials,
                  account=account, region=region, revision=revision, streams=args.streams,
                  control="ssh", worker=version, preflightSeconds=round(time.monotonic() - preflight, 6), **pins)
    results = []
    last_receipt = final_cpu = None

    def record(row):
        nonlocal last_receipt, final_cpu
        last_receipt = time.monotonic()
        journal.write("receipt", **row)
        if probe and len(results) + 1 == trials:
            # The VM has finished and the remaining deletes are Blob-only.
            # Require both cleanup and the independent CPU check to succeed.
            final_cpu = checks.submit(CONTROL["cpu"])

    try:
        # Keep the thread-local TLS sessions alive across parts, cleanup and trials.
        with ThreadPoolExecutor(max_workers=1) as checks, ThreadPoolExecutor(max_workers=args.streams) as pool:
            for _ in range(trials):
                if probe:
                    data = os.urandom(P["PROBE"])
                job = new_job(args.mode, args.service, revision, data)
                journal.write("sending", id=job["id"], sha256=job["manifest"]["sha256"], bytes=len(data))
                result = transfer(store, job, data, args.streams, args.style, report=record, pool=pool,
                                  worker=version)
                store.close()
                results.append(result)
            if probe:
                final_cpu.result()
            else:
                CONTROL["healthy"](spec, checkout, push_from=push_from, review=reviewed)
    except BaseException:
        journal.write("uncertain", completed=len(results))
        raise
    finally:
        store.close()
    passed = all(row["withinTen"] and row["withinOne"] for row in results)
    finished = time.monotonic()
    journal.write("confirmed", allWithinLimit=passed, count=len(results),
                  postflightSeconds=round(finished - last_receipt, 6),
                  runSeconds=round(finished - preflight, 6),
                  maxTotal=max(x["totalSeconds"] for x in results),
                  maxAfterCommit=max(x["tailSeconds"] for x in results))
    require(passed, "Timing target missed. Keep every sample and do not promote.")


if __name__ == "__main__":
    os.umask(0o077)
    main()
