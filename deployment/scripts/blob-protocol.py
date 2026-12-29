"""World's fixed Azure Blob protocol. Use Entra ID for storage and SSH for control."""
from email.utils import formatdate
import hashlib
import http.client
import json
import re
import ssl
import threading
import time

CONTAINER = "world-artifacts"
MIB = 1024 * 1024
CHUNK = MIB
PROBE = 10 * MIB
# Keep the v1 wire format through 32 MiB, including the 10 MiB probe.
# Both formats have at most 32 digests in one 3072-byte plan, 4096 bytes
# including committed indexes and the seal. Piece size is never caller-selected.
V1_LIMIT = 32 * MIB
LIMIT = 128 * MIB
VERSION = "2023-11-03"
HEX = re.compile("[0-9a-f]{64}")
URL_PART = re.compile("[a-z0-9][a-z0-9./-]*")
ACCOUNT = re.compile("[a-z0-9]{3,24}")
# Bound keep-alive reuse on the always-on VM. Only peer disconnects qualify
# for a new connection. A certificate or authentication error must propagate.
IDLE_SECONDS = 30
DISCONNECT = (ConnectionError, http.client.IncompleteRead, ssl.SSLEOFError, ssl.SSLZeroReturnError)


def require(ok, message):
    if not ok:
        raise ValueError(message)


def sha(data):
    return hashlib.sha256(data).hexdigest()


def encode(obj):
    return json.dumps(obj, sort_keys=True, separators=(",", ":"), allow_nan=False).encode("ascii")


def layout(size):
    require(type(size) is int and 0 < size <= LIMIT, "Invalid archive size (maximum 128 MiB)")
    return (1, CHUNK) if size <= V1_LIMIT else (2, 4 * MIB)


def manifest(service, revision, data):
    version, piece = layout(len(data))
    view = memoryview(data)
    return {"v": version, "service": service, "revision": revision, "size": len(data), "sha256": sha(data),
            "chunks": [sha(view[i:i + piece]) for i in range(0, len(data), piece)]}


def service_key(name):
    # One bounded Blob path component. No live-site lookup or activation privileges.
    # Reserve the shared issues frontend and the receiver's rollback link suffix.
    return (type(name) is str and len(name) <= 63 and name != "world-issues" and
            not name.endswith("-previous") and
            re.fullmatch(r"world-[a-z0-9]+(?:-[a-z0-9]+)*", name) is not None)


def check_manifest(m):
    require(type(m) is dict and set(m) == {"v", "service", "revision", "size", "sha256", "chunks"},
            "Invalid manifest fields")
    n = m["size"]
    version, piece = layout(n)
    require(type(m["v"]) is int and m["v"] == version and service_key(m["service"]), "Unsupported release")
    require(re.fullmatch("[a-f0-9]{40}", m["revision"]) and HEX.fullmatch(m["sha256"]),
            "Invalid release ID or digest")
    require(type(m["chunks"]) is list and len(m["chunks"]) == (n + piece - 1) // piece and
            all(HEX.fullmatch(s) for s in m["chunks"]), "Invalid part list")


def validate(job, *, now=None):
    require(type(job) is dict and set(job) == {"id", "mode", "manifest", "sentMs"},
            "Unexpected job fields")
    require(re.fullmatch("[0-9a-f]{32}", job["id"]) and job["mode"] in ("probe", "cache"),
            "Invalid request identity")
    m = job["manifest"]
    check_manifest(m)
    require(job["mode"] != "probe" or m["size"] == PROBE, "Invalid test size")
    if now is not None:
        require(type(job["sentMs"]) is int and -3000 <= now - job["sentMs"] <= 60000,
                "Stale signal or clock mismatch")
    return m


def blob_name(job, index=None):
    m = job["manifest"]
    if job["mode"] == "probe":
        prefix = "probes/" + job["id"] + "/"
        return prefix + ("manifest.json" if index is None else f"{index:04d}")
    if index is None:
        return f"releases/{m['service']}/{m['revision']}/{m['sha256']}.json"
    return "pieces/" + m["service"] + "/" + m["chunks"][index]


class HTTPError(RuntimeError):
    def __init__(self, status):
        self.status = status
        super().__init__(f"Azure Storage HTTP {status}")


class Storage:
    """No user-provided URL, redirects, account keys, SAS, or credential persistence."""
    def __init__(self, account, token):
        require(ACCOUNT.fullmatch(account), "Invalid storage account")
        self.account, self.token = account, token
        self.tls = ssl.create_default_context()
        self.tls.minimum_version = ssl.TLSVersion.TLSv1_2
        self.local = threading.local()
        self.metrics = threading.Lock()
        self.expired_connections = self.read_retries = 0

    def connection(self, api):
        require(api == "blob", "Unexpected endpoint")
        host = f"{self.account}.{api}.core.windows.net"
        conn = getattr(self.local, api, None)
        now = time.monotonic()
        if conn is not None and now - self.local.last_use >= IDLE_SECONDS:
            self.close()
            conn = None
            with self.metrics:
                self.expired_connections += 1
        if conn is None:
            conn = http.client.HTTPSConnection(host, timeout=8, context=self.tls)
            setattr(self.local, api, conn)
        self.local.last_use = now
        return conn

    def request(self, api, method, path, statuses, *, body=None, headers=None, limit=16384):
        require(path.startswith("/"), "Unexpected endpoint")
        conn = self.connection(api)
        fields = {"x-ms-version": VERSION, "x-ms-date": formatdate(usegmt=True),
                  "Authorization": "Bearer " + self.token(), **(headers or {})}
        try:
            conn.request(method, path, body=body, headers=fields)
            reply = conn.getresponse()
            data = reply.read(limit + 1)
            require(len(data) <= limit, "Oversized response")
            if reply.status not in statuses:
                raise HTTPError(reply.status)
            return reply.status, reply.headers, data
        except BaseException:
            self.close()
            raise

    def close(self):
        conn = getattr(self.local, "blob", None)
        if conn is not None:
            del self.local.blob
            conn.close()

    @staticmethod
    def path(name):
        require(URL_PART.fullmatch(name) and ".." not in name, "Invalid artifact name")
        return "/" + CONTAINER + "/v1/" + name

    def put(self, name, data, *, unique=False):
        """Return (etag, created). Concurrent sends cannot replace an existing object."""
        path, digest = self.path(name), sha(data)
        def existing():
            code, meta, _ = self.request("blob", "HEAD", path, (200, 404))
            if code == 404:
                return None
            require(meta.get("x-ms-meta-sha256") == digest and
                    meta.get("Content-Length") == str(len(data)), "Conflicting stored object")
            return meta["ETag"], False
        if not unique:
            found = existing()
            if found:
                return found
        code, meta, _ = self.request("blob", "PUT", path, (201, 409, 412), body=data, headers={
            "Content-Type": "application/octet-stream", "x-ms-blob-type": "BlockBlob",
            "x-ms-meta-sha256": digest, "If-None-Match": "*"})
        if code != 201:
            found = None if unique else existing()
            require(found, "Unexpected Blob creation conflict")
            return found
        require(meta.get("ETag"), "Missing Azure Blob receipt")
        return meta["ETag"], True

    def get(self, name, size):
        path = self.path(name)
        try:
            code, _, body = self.request("blob", "GET", path, (200, 404), limit=max(size, 4096))
        except DISCONNECT:
            # The peer may close a socket even before the idle cutoff.
            # Repeat only this idempotent GET, once on a fresh TLS connection.
            self.close()
            with self.metrics:
                self.read_retries += 1
            code, _, body = self.request("blob", "GET", path, (200, 404), limit=max(size, 4096))
        if code == 404:
            return None
        require(len(body) == size, "Wrong object length")
        return body

    def delete_probe(self, name, etag):
        require(re.fullmatch(r"probes/[0-9a-f]{32}/(?:[0-9]{4}|manifest\.json)", name) and etag,
                "Only this transfer's test objects can be removed")
        self.request("blob", "DELETE", self.path(name), (202, 404), headers={"If-Match": etag})
