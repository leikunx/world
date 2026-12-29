"""Unprivileged pull-only cache. This service never unpacks or activates anything."""
from concurrent.futures import ThreadPoolExecutor, wait
import hashlib
import http.client
import json
import os
from pathlib import Path
import re
import runpy
import socket
import stat
import struct
import tempfile
import threading
import time

P = runpy.run_path(str(Path(__file__).with_name("blob-protocol.py")))
require = P["require"]
ROOT = Path("/var/lib/world-blob")
BUDGET = 256 * 1024 * 1024
READ_BLOCK = P["CHUNK"]


class ManagedIdentity:
    """Keep the VM's storage credential only in memory and bypass HTTP proxies."""
    def __init__(self):
        self.lock = threading.Lock()
        self.expires = 0

    def __call__(self):
        with self.lock:
            if time.time() >= self.expires - 180:
                c = http.client.HTTPConnection("169.254.169.254", timeout=4)
                try:
                    c.request("GET", "/metadata/identity/oauth2/token?api-version=2018-02-01"
                              "&resource=https%3A%2F%2Fstorage.azure.com%2F", headers={"Metadata": "true"})
                    reply = c.getresponse()
                    require(reply.status == 200, "Managed identity unavailable")
                    result = json.loads(reply.read(32768))
                    self.value = result["access_token"]
                    self.expires = int(result["expires_on"])
                finally:
                    c.close()
            return self.value


def usage():
    with open("/proc/stat") as src:
        c = [int(v) for v in src.readline().split()[1:9]]
    return sum(c) - c[3] - c[4], sum(c)


class Cpu:
    """Sample local CPU while the worker is blocked on its private Unix socket."""
    def __init__(self):
        self.last = usage()
        self.at = time.monotonic()
        self.valid = False

    def update(self):
        now = time.monotonic()
        if now - self.at >= 1:
            before, after = self.last, usage()
            self.last = after
            delta = after[1] - before[1]
            self.valid = now - self.at < 6 and delta > 0 and 0 <= after[0] - before[0] < .7 * delta
            self.at = now
        return self.valid


class Share:
    """Limit sustained use to 3% of a core, allowing 200 ms of saved idle time.

    systemd also caps each one-second period and schedules the private cache
    behind the applications. Account for TLS, signaling, hashing and disk work.
    Wait between jobs, never between a completed verification and its receipt.
    """
    def __init__(self):
        self.at = time.monotonic()
        self.cpu = time.process_time()
        self.credit = 0.

    def available(self):
        now, cpu = time.monotonic(), time.process_time()
        self.credit = min(.2, self.credit + (now - self.at) * .03 - (cpu - self.cpu))
        self.at, self.cpu = now, cpu
        return self.credit >= 0


def digest(fd, size):
    require(os.fstat(fd).st_size == size, "Wrong cache length")
    h = hashlib.sha256()
    for offset in range(0, size, READ_BLOCK):
        h.update(os.pread(fd, READ_BLOCK, offset))
    return h.hexdigest()


def reserve(root, size):
    total = 0
    for path in root.iterdir():
        st = path.lstat()
        if not stat.S_ISREG(st.st_mode):
            raise ValueError("Unexpected cache entry")
        # Only the isolated cache is subject to eviction. Never visit active releases.
        if time.time() - st.st_mtime > 86400 and (P["HEX"].fullmatch(path.name) or
                                                path.name.startswith(".part-")):
            path.unlink()
        else:
            total += st.st_size
    info = os.statvfs(root)
    require(total + size <= BUDGET and info.f_bavail * info.f_frsize > BUDGET + size,
            "Insufficient cache capacity")


def pull(store, pool, job, root, guard, source, notify, *, timeout=40):
    """One command supplies the plan, each committed index, then an explicit final seal."""
    start, start_cpu = time.monotonic(), time.process_time()
    expired = getattr(store, "expired_connections", 0)
    retries = getattr(store, "read_retries", 0)
    received_ms = time.time_ns() // 1_000_000
    m = P["validate"](job, now=received_ms)
    require(guard(), "CPU guard")
    n, expected = m["size"], m["sha256"]
    _, piece = P["layout"](n)
    reserve(root, n)
    deadline = start + timeout
    temporary = job["mode"] == "probe"
    pending = set(range(len(m["chunks"])))
    path = first = None
    mutex = threading.Lock()
    futures = []
    attempts = len(pending)
    manifest = P["encode"](m)
    notify(dict(state="accepted", id=job["id"]))

    def fetch(i):
        nonlocal first
        require(time.monotonic() < deadline and guard(), "Pull expired or VM busy")
        count = min(piece, n - i * piece)
        data = store.get(P["blob_name"](job, i), count)
        require(data is not None and len(data) == count and P["sha"](data) == m["chunks"][i],
                "Missing or invalid committed part")
        require(os.pwrite(fd, data, i * piece) == count, "Short cache write")
        with mutex:
            if first is None:
                first = time.monotonic()
                notify(dict(state="first", id=job["id"], index=i, sha256=m["chunks"][i]))
        return time.monotonic()

    def finalize(writes):
        # Start readback as soon as the last disk write finishes. The publisher
        # can still be waiting for the final manifest PUT and its SSH reply.
        pieces_done = max(f.result() for f in writes)
        require(time.monotonic() <= deadline and guard(), "Busy before readback")
        os.fsync(fd)
        verify = time.monotonic()
        require(digest(fd, n) == expected, "Whole-file digest mismatch")
        return pieces_done, verify, time.monotonic()

    try:
        with tempfile.NamedTemporaryFile(dir=root, prefix=".part-", delete=False) as out:
            path = Path(out.name)
            fd = out.fileno()
            try:
                while pending:
                    line = source.readline(12)
                    require(re.fullmatch(rb"(?:0|[1-9][0-9]?)\n", line), "Missing or invalid index")
                    i = int(line)
                    require(i in pending and time.monotonic() < deadline, "Repeated or expired part")
                    pending.remove(i)
                    futures.append(pool.submit(fetch, i))
                check = pool.submit(finalize, tuple(futures))
                futures.append(check)
                require(source.readline(12) == b"commit\n", "Missing seal")
                committed = time.monotonic()
                require(committed < deadline and guard(), "Commit expired or VM busy")
                seal = store.get(P["blob_name"](job), len(manifest))
                sealed = time.monotonic()
                require(seal == manifest and source.read(1) == b"", "Manifest or framing mismatch")
                framed = time.monotonic()
                pieces_done, verify, verified = check.result()
            finally:
                # A task must never write through a descriptor reused by a later job.
                for f in futures:
                    f.cancel()
                if futures:
                    wait(futures)
            require(time.monotonic() <= deadline and guard(), "High CPU or expired")
        if not temporary:
            os.replace(path, root / expected)
            path = None
            directory = os.open(root, os.O_RDONLY | os.O_DIRECTORY)
            try:
                os.fsync(directory)
            finally:
                os.close(directory)
        end = time.monotonic()
        return dict(id=job["id"], state="verified" if temporary else "cached",
                    sha256=expected, bytes=n, service=m["service"], revision=m["revision"],
                    receivedMs=received_ms, doneMs=time.time_ns() // 1_000_000,
                    firstSeconds=round(first - start, 6), partsSeconds=round(pieces_done - start, 6),
                    fsyncSeconds=round(verify - pieces_done, 6),
                    verifySeconds=round(verified - verify, 6), pullSeconds=round(end - start, 6),
                    manifestSeconds=round(sealed - committed, 6), eofSeconds=round(framed - sealed, 6),
                    readbackBeforeSeal=verified < committed,
                    expiredConnections=getattr(store, "expired_connections", 0) - expired,
                    retriedReads=getattr(store, "read_retries", 0) - retries,
                    cpuSeconds=round(time.process_time() - start_cpu, 6), partRequests=attempts,
                    afterSealSeconds=round(end - committed, 6))
    finally:
        if path is not None:
            path.unlink(missing_ok=True)


def serve(store, pool, root, guard, connection):
    """Serve one session. Neither a path nor a shell command is supplied by the publisher."""
    def reply(item):
        connection.sendall(P["encode"](item) + b"\n")
    connection.settimeout(45)
    try:
        with connection.makefile("rb") as src:
            line = src.readline(3073)
            require(line.endswith(b"\n") and len(line) <= 3072, "Invalid request")
            result = pull(store, pool, json.loads(line), root, guard, src, reply)
    except Exception as exc:
        # Avoid logging submitted text, URLs or credentials.
        result = dict(state="rejected", reason=type(exc).__name__)
        if isinstance(exc, P["HTTPError"]):
            result["http"] = exc.status
        print("rejected", result["reason"], flush=True)
    reply(result)


def main():
    require(os.geteuid() != 0 and socket.gethostname().split(".")[0] == "vm-world-leikunx",
            "Expected unprivileged World VM service")
    version = Path(__file__).resolve().parent.name
    require(P["HEX"].fullmatch(version), "Expected a versioned installation")
    runtime = Path("/run/world-blob")
    for folder in (runtime, ROOT):
        st = folder.stat()
        require(st.st_uid == os.geteuid() and stat.S_IMODE(st.st_mode) == 0o700, "Unsafe directory")
    os.umask(0o077)
    store = P["Storage"](os.environ["WORLD_BLOB_ACCOUNT"], ManagedIdentity())
    meter, share = Cpu(), Share()

    # Sample local CPU independently of the blocking accept. There is no idle
    # network request, scheduled cloud poll, or command listener on a TCP port.
    def sample():
        while True:
            time.sleep(1.01)
            meter.update()
    threading.Thread(target=sample, daemon=True).start()
    guard = lambda: meter.valid and time.monotonic() - meter.at < 6
    sock = runtime / (version + ".sock")
    with socket.socket(socket.AF_UNIX, socket.SOCK_STREAM) as listener, ThreadPoolExecutor(4) as pool:
        if sock.is_socket():
            sock.unlink()
        listener.bind(str(sock))
        listener.listen(1)
        time.sleep(1.1)
        print("WORLD_BLOB_ONLINE", flush=True)
        while True:
            with listener.accept()[0] as conn:
                try:
                    uid = struct.unpack("3i", conn.getsockopt(socket.SOL_SOCKET, socket.SO_PEERCRED, 12))[1]
                    require(uid == 0, "Expected the SSH submitter")
                    while not share.available():
                        time.sleep(.1)
                    serve(store, pool, ROOT, guard, conn)
                except (ValueError, OSError) as exc:
                    print("submission closed", type(exc).__name__, flush=True)


if __name__ == "__main__":
    main()
