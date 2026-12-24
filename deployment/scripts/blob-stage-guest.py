"""Private, locked handoff from the verified Blob cache to the native receivers."""
import hashlib
import json
import os
from pathlib import Path
import re
import subprocess
import tempfile
import time

# Sent alone to the VM. Never accept filesystem paths, hostnames, quotas or
# executable names from the incoming descriptor.
TRANSFER_SERVICES = ("world-xmu-zhangzhou", "world-suzhou", "world-changsha",
                     "world-xmu-malaysia", "world-xmu-xiangan", "world-suzhou-nju",
                     "world-ujs", "world-changsha-mingde")
SIMING = "world-xmu"
SERVICES = (*TRANSFER_SERVICES, SIMING)
RELEASES = Path("/srv/world/releases")
LINKS = Path("/srv/world/services")
SITES = Path("/etc/nginx/sites-available")
LOCK = "/run/lock/world-xmu-deploy"
BLOCK = 128 * 1024
# This script runs on its own in the privileged import directory. The
# workstation tests check this bound against the unprivileged worker.
MAX_BYTES = 32 * 1024 * 1024


def require(ok, reason):
    if not ok:
        raise ValueError(reason)


def sha(data):
    return hashlib.sha256(data).hexdigest()


class Target:
    """Map the approved service to the existing receiver's private layout."""
    def __init__(self, name):
        require(name in SERVICES, "No verified staging protocol for this service")
        self.name = name
        self.host = name + ".leikunx.com"
        self.base = RELEASES / name
        self.site = SITES / self.host
        self.quota = 3 if name == SIMING else 10
        self.prefix = ".staged-" if name == SIMING else ".transfer-"


def cpu():
    def counters():
        with open("/proc/stat") as f:
            fields = f.readline().split()
        require(fields[0] == "cpu", "CPU data unavailable")
        busy = sum(int(fields[i]) for i in (1, 2, 3, 6, 7, 8))
        return busy, busy + int(fields[4]) + int(fields[5])

    a, b = counters()
    time.sleep(1)
    c, d = counters()
    require(d > b and c >= a, "CPU data unavailable")
    busy = (c - a) * 100 / (d - b)
    print(f"VM_CPU {busy:.2f}%", flush=True)
    require(busy < 70, "CPU guard")


def validate(spec):
    require(set(spec) == {"service", "action", "revision", "previous", "siming", "site",
                          "id", "size", "digest"} and spec["action"] == "stage", "Invalid stage fields")
    target = Target(spec["service"])
    if target.name == SIMING:
        require(spec["previous"] == spec["siming"], "Conflicting Siming pins")
    require(re.fullmatch("[a-f0-9]{24}", spec["id"]), "Unexpected transfer ID")
    for key in ("previous", "siming", "revision"):
        if key == "previous" and spec[key] == "none" and target.name != SIMING:
            continue
        require(re.fullmatch("[a-f0-9]{40}", spec[key]), "Invalid Git pin")
    for key in ("digest", "site"):
        require(re.fullmatch("[a-f0-9]{64}", spec[key]), "Invalid digest")
    require(type(spec["size"]) is int and 0 < spec["size"] <= MAX_BYTES, "Invalid object size")
    require(spec["previous"] != spec["revision"], "Target already current")
    return target


def verify_file(fd, spec):
    require(os.fstat(fd).st_size == spec["size"], "Wrong stored length")
    hasher = hashlib.sha256()
    for i in range(0, spec["size"], BLOCK):
        hasher.update(os.pread(fd, BLOCK, i))
    require(hasher.hexdigest() == spec["digest"], "Whole-file SHA-256 mismatch")


def command(*args, timeout=12):
    return subprocess.run(args, check=True, text=True, capture_output=True, timeout=timeout).stdout


def vacant(base, digest):
    for prefix in (".transfer-", ".staged-"):
        require(not os.path.lexists(base / (prefix + digest)), "Reconcile the existing stage before retrying")


def stage(fd, spec, base):
    """Atomic, offline-only handoff to the existing status and activation commands."""
    require(spec["action"] == "stage", "Probe cannot stage a release")
    verify_file(fd, spec)
    target = base / (validate(spec).prefix + spec["digest"])
    vacant(base, spec["digest"])
    with tempfile.TemporaryDirectory(dir=base, prefix=".pending-") as folder:
        for i, offset in enumerate(range(0, spec["size"], BLOCK)):
            data = os.pread(fd, BLOCK, offset)
            with (Path(folder) / f"{i:04}").open("xb") as out:
                os.fchmod(out.fileno(), 0o600)
                out.write(data)
                out.flush()
                os.fsync(out.fileno())
        vacant(base, spec["digest"])
        os.rename(folder, target)
    print("STAGED", spec["digest"], flush=True)


def pins(spec):
    target = validate(spec)
    require(LINKS.resolve(strict=True) == LINKS, "Bad service root")
    for svc, pin in {target.name: spec["previous"], SIMING: spec["siming"]}.items():
        if pin == "none":
            require(not os.path.lexists(LINKS / svc) and not os.path.lexists(LINKS / (svc + "-previous"))
                    and not os.path.lexists(target.base / ".deploy")
                    and not any(target.base.iterdir()),
                    "First install requires a new service with an empty release directory")
            continue
        correct = RELEASES / svc / pin
        link = LINKS / svc
        require(link.is_symlink() and link.readlink() == correct and
                link.resolve(strict=True) == correct, "Installed release moved")
        require(json.loads((correct / "version.json").read_bytes())["commitId"] == pin,
                "Installed metadata changed")
        command("systemctl", "is-active", "--quiet", svc)
    require(not target.site.is_symlink() and target.site.is_file(), "Invalid site file")
    site = target.site.read_bytes()
    if spec["previous"] == "none":
        # Only a separately prepared ACME-only site may be replaced. Activation
        # additionally checks the certificate, unit, hook and listener.
        lines = [s.strip() for s in site.decode("ascii").splitlines()
                 if s.strip() and not s.lstrip().startswith("#")]
        expected = ["server {", "listen 80;", "listen [::]:80;", f"server_name {target.host};",
                    "if ($host != " + target.host + ") { return 404; }",
                    "location ^~ /.well-known/acme-challenge/ { root /var/www/acme; }",
                    "location / { return 404; }", "}"]
        require(lines == expected, "Expected the prepared challenge site")
    else:
        receipt = target.base / ".deploy" / spec["previous"]
        require(receipt.resolve(strict=True) == receipt and
                re.fullmatch(rb"[0-9a-f]{64}\n", (receipt / "archive.sha256").read_bytes()),
                "Missing or invalid release receipt")
        require((receipt / target.host).read_bytes() == site, "Active Nginx site differs from receipt")
        require(sha(site) == spec["site"], "Unexpected live site")
    command("systemctl", "is-active", "--quiet", "nginx")
    vacant(target.base, spec["digest"])
    require(not os.path.lexists(target.base / spec["revision"]) and
            not os.path.lexists(target.base / ".deploy" / spec["revision"]), "Target exists")
