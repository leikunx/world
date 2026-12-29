"""Check release identity and prepare SSH control scripts for verified private stages."""
import base64
from datetime import datetime, timezone
from hashlib import sha256
import json
import os
from pathlib import Path
import re
import runpy
import io
import tarfile
import stat
import subprocess
import tempfile
import time

SCRIPTS = Path(__file__).resolve().parent
ROOT = SCRIPTS.parents[1]
COMMON = runpy.run_path(str(SCRIPTS / "world-ssh.py"))
PART = COMMON["PART"]
VM = COMMON["VM"]
GUEST = SCRIPTS / "blob-stage-guest.py"
OWNERS = runpy.run_path(str(SCRIPTS / "blob-owners.py"))
XMU = runpy.run_path(str(SCRIPTS / "siming-control.py"))
SERVICE = "world-xmu-zhangzhou"
MINGDE = "world-changsha-mingde"
CHECK_PREVIOUS = (MINGDE, "world-ujs")
# The cache can serve any registered owner. Staging also needs a matching
# native receiver, including its listener, before any privileged command.
NATIVE = {**runpy.run_path(str(SCRIPTS / "receive-city.py"))["PORTS"],
          SERVICE: 3024, MINGDE: 3028, "world-xmu": 3022}
APPROVED = tuple(name for name, port in OWNERS["PORTS"].items() if NATIVE.get(name) == port)
RX = runpy.run_path(str(GUEST), init_globals={"APPROVED_OWNERS": APPROVED})
SIMING = RX["SIMING"]
SERVICES = tuple(name for name in APPROVED if name != SIMING)
HEX = re.compile("[0-9a-f]{40}")
END = "\nZZ_RECEIPT\n"


def envelope(service):
    require(service in SERVICES, "Unsupported delivery target")
    return f"""#!/bin/bash
set -euo pipefail
test "$(hostname -s)" = {VM}
test "$(id -u)" = 0
exec systemd-run --quiet --wait --pipe --collect {COMMON["DEPLOYMENT_LIMITS"]} -- /bin/bash -s <<'ZZ_RECEIPT'
set -euo pipefail
export PATH=/usr/sbin:/usr/bin:/sbin:/bin LC_ALL=C
umask 077
base=/srv/world/releases/{service}
current=/srv/world/services/{service}
test "$(realpath /srv/world/releases)" = /srv/world/releases
test "$(stat -c %u:%a /srv/world/releases)" = 0:755
"""


def require(ok, message):
    if not ok:
        raise ValueError(message)


def digest(data):
    return sha256(data).hexdigest()


def local(*args):
    return subprocess.check_output(args, cwd=ROOT, text=True, timeout=70).strip()


def health(service):
    reply = local("curl", "-qfsS", "--retry", "2", "--max-time", "15",
                  "https://" + service + ".leikunx.com/api/health")
    value = json.loads(reply)
    if service == MINGDE:
        require(value.get("campus") == "长沙市明德中学", "Unexpected Mingde campus")
    if service == "world-ujs":
        require(value.get("campus") == "ujs", "Unexpected Jiangsu University campus")
    require(value.get("status") == "ok" and value.get("service") == service, "Unhealthy " + service)


def live(service):
    health(service)
    reply = local("curl", "-qfsS", "--retry", "2", "--max-time", "15",
                  "https://" + service + ".leikunx.com/api/version")
    version = json.loads(reply)
    if service != SIMING:
        require(version.get("service") == service, "Unexpected version identity")
    return version["commitId"]


def cpu():
    sub = os.environ["AZURE_SUBSCRIPTION_ID"]
    group = os.environ["AZURE_RESOURCE_GROUP"]
    vm = f"/subscriptions/{sub}/resourceGroups/{group}/providers/Microsoft.Compute/virtualMachines/{VM}"
    points = json.loads(local(
        *COMMON["azure_cli"](), "monitor", "metrics", "list", "--resource", vm, "--metric", "Percentage CPU",
        "--interval", "PT1M", "--aggregation", "Average", "Maximum", "--offset", "12m",
        "--query", "value[0].timeseries[0].data", "--only-show-errors", "-o", "json"))
    latest = next((p for p in reversed(points) if p.get("maximum") is not None), None)
    require(latest and latest.get("average") is not None, "Missing VM CPU metrics")
    stamp = datetime.fromisoformat(latest["timeStamp"].replace("Z", "+00:00"))
    age = (datetime.now(timezone.utc) - stamp).total_seconds()
    print("Azure CPU", latest, flush=True)
    require(0 <= age < 600 and 0 <= latest["average"] <= latest["maximum"] < 70,
            "Busy VM or stale VM CPU metrics")


GITHUB = "https://github.com/leikunx/world.git"


def check_parent(checkout, service, revision, parent):
    # Only the single reviewed, unpublished commit may use the pre-push path.
    require(service == SIMING and checkout == ROOT and HEX.fullmatch(parent)
            and HEX.fullmatch(revision) and parent != revision and
            local("git", "show", "-s", "--format=%P", revision) == parent,
            "Expected a single Siming commit directly above the pinned main")


def check_pins(revision, expected, siming, service=SERVICE, *, checkout=ROOT, push_from=None, review=None):
    if getattr(review, "site_plan", None):
        require(push_from is None, "Site changes require a published revision")
        review.check(checkout, revision, expected, github=GITHUB, service=service, siming=siming)
    elif review is not None:
        require(service == SIMING and expected == siming and push_from is None,
                "Reviewed history only applies to published Siming releases")
        review.check(checkout, revision, expected, GITHUB)
    else:
        check_exact_main(checkout, revision, service, push_from)
    require(live("world-xmu") == siming, "Siming release changed")
    if expected != "none" and service != SIMING:
        require(live(service) == expected, service + " release changed")


def check_exact_main(checkout, revision, service, push_from):
    git = ["git"] if checkout == ROOT else ["git", "-C", str(checkout)]
    require(local(*git, "rev-parse", "HEAD") == revision and
            not local(*git, "status", "--porcelain", "--untracked-files=all"), "Dirty or wrong checkout")
    if push_from is not None:
        check_parent(checkout, service, revision, push_from)
    use_api = {"world-suzhou-nju": "WORLD_NJU_GITHUB_API", MINGDE: "WORLD_MINGDE_GITHUB_API"}
    if service in use_api and os.environ.get(use_api[service]) == "1":
        # Query the same public ref when the workstation cannot reach Git smart HTTP.
        # Never reuse an earlier result or retry a mismatched pin on a different path.
        base = "https://api.github.com/repos/leikunx/world/git/"
        pin = json.loads(local("curl", "-qfsS", "--proto", "=https", "--max-time", "15",
                               "-H", "Accept: application/vnd.github+json", "-H", "Cache-Control: no-cache",
                               base + f"ref/heads/main?check={time.time_ns()}"))
        obj = pin.get("object") if isinstance(pin, dict) else None
        require(isinstance(obj, dict) and pin.get("ref") == "refs/heads/main" and
                pin.get("url") == base + "refs/heads/main" and obj.get("type") == "commit" and
                obj.get("sha") == revision and obj.get("url") == base + "commits/" + revision,
                "GitHub main changed or returned an invalid reference")
    else:
        remote = local("git", "ls-remote", GITHUB, "refs/heads/main")
        require(remote.split() == [push_from or revision, "refs/heads/main"], "GitHub main changed")


def encode(name, data):
    text = base64.b64encode(data).decode("ascii")
    lines = "\n".join(text[k:k + 65536] for k in range(0, len(text), 65536))
    return f"""base64 -d > {name} <<'ZZ_DATA'
{lines}
ZZ_DATA
echo "{digest(data)}  {name}" | sha256sum -c --quiet -
"""


class Delivery:
    application_review = False

    def __init__(self, archive, revision, expected, siming, service=SERVICE):
        self.service = service
        prefix = envelope(service)
        label = "Zhangzhou" if service == SERVICE else service
        require(HEX.fullmatch(revision) and HEX.fullmatch(siming) and
                (expected == "none" or HEX.fullmatch(expected)) and revision != expected,
                "Pass full Git IDs, or none on the first install")
        require(isinstance(archive, Path) and archive.name == f"{service}-{revision}.tar.gz" and archive.is_file()
                and not archive.is_symlink(), f"Expected a regular {label} archive")
        size = archive.stat().st_size
        require(0 < size <= RX["MAX_BYTES"], f"Expected a {label} archive of at most 128 MiB")
        with archive.open("rb") as source:
            data = source.read(size + 1)
        require(len(data) == size, "Archive size changed")
        self.sha = digest(data)
        check = archive.with_name(archive.name + ".sha256")
        require(check.is_file() and not check.is_symlink() and check.read_text() == f"{self.sha}  {archive.name}\n",
                "Archive checksum mismatch")
        self.data = data
        self.parts = COMMON["stage_parts"](data)
        self.revision, self.expected, self.siming = revision, expected, siming
        self.start = prefix + f'stage="$base/.transfer-{self.sha}"\n'
        self.guard = f'test "$(readlink /srv/world/services/world-xmu)" = /srv/world/releases/world-xmu/{siming}\n'
        self.guard += ('test ! -e "$current" && test ! -L "$current" || exit 1\n' if expected == "none"
                       else f'test "$(readlink "$current")" = "$base/{expected}"\n')
        self.guard += f"""systemctl is-active --quiet nginx
systemctl is-active --quiet world-xmu
{COMMON["CPU_GUARD"]}
"""
        self.lock = """test -d "$base" && test ! -L "$base" || exit 1
test "$(stat -c %u:%a "$base")" = 0:755
test -d "$stage" && test ! -L "$stage" || exit 1
test "$(stat -c %u:%a "$stage")" = 0:700
exec 8<"$stage"
flock -n 8
cd "$stage"
"""

    def status(self):
        script = self.start + f"""printf 'CURRENT %s\\n' "$(readlink "$current" || echo none)"
lock=/run/lock/world-xmu-deploy
if [[ ! -e "$lock" && ! -L "$lock" ]]; then echo 'LOCK absent'
elif [[ -f "$lock" && ! -L "$lock" ]] && (exec 9<"$lock" && flock -n 9); then echo 'LOCK idle'
else echo 'LOCK busy'; fi
"""
        if self.service in CHECK_PREVIOUS:
            script += """printf 'PREVIOUS %s\\n' "$(readlink "$current-previous" || echo none)"\n"""
        script += f"""
if [[ -f "$base/.deploy/{self.revision}/archive.sha256" ]]; then
  printf 'RECEIPT %s\\n' "$(cat "$base/.deploy/{self.revision}/archive.sha256")"
fi
if [[ ! -e "$stage" && ! -L "$stage" ]]; then echo STAGE_ABSENT; exit 0; fi
{self.lock}
"""
        return script + COMMON["stage_checks"](self.parts) + """
for ((i=0; i<${#bits}; i++)); do
  if [[ "${bits:i:1}" != 1 ]]; then echo "MISSING $i"; fi
done
echo STATUS_OK""" + END

    def receivers(self):
        if self.service == MINGDE:
            return ["receive-release.py", "receive-mingde.py"]
        files = ["receive-release.py", "receive-zhangzhou.py"]
        if self.service != SERVICE:
            files.append("receive-city.py")
        return files

    def activate(self):
        script = self.start + self.guard + self.lock + """
work=$(mktemp -d "$base/.activate-XXXXXXXX")
trap 'python3 -I -B -c "import shutil,sys;shutil.rmtree(sys.argv[1])" "$work"' EXIT
"""
        script += COMMON["stage_checks"](self.parts) + '[[ "$bits" != *[!1]* ]] || exit 1\n'
        files = " ".join(f"{i:04}" for i in range(len(self.parts)))
        script += f"""cat -- {files} > "$work/release.tar.gz"
cd "$work"
echo '{self.sha}  release.tar.gz' | sha256sum -c --quiet -
"""
        files_to_send = self.receivers()
        receiver = files_to_send[-1]
        extra = " " + self.service if receiver == "receive-city.py" else ""
        for name in files_to_send:
            script += encode(name, (SCRIPTS / name).read_bytes())
        previous = ""
        if self.service in CHECK_PREVIOUS:
            previous = ('test ! -e "$current-previous" && test ! -L "$current-previous" || exit 1'
                        if self.expected == "none" else
                        f'test "$(readlink "$current-previous")" = "$base/{self.expected}"')
        script += COMMON["CPU_GUARD"] + f"""
python3 -I -B "$work/{receiver}" "$work/release.tar.gz" {self.sha} {self.revision} {self.expected}{extra}
test "$(readlink "$current")" = "$base/{self.revision}"
{previous}
test "$(cat "$base/.deploy/{self.revision}/archive.sha256")" = "{self.sha}"
cd "$stage"
rm -- {files}
cd "$base"
rmdir -- "$stage"
echo 'RECEIPT_OK {self.sha}'
"""
        return script + END


def dispatch(delivery, journal, operation, body, markers):
    def record(state):
        # Durably identify each request before and after the remote call. The
        # log contains public identifiers and checksums, never script bodies.
        entry = {"at": datetime.now(timezone.utc).isoformat(), "target": VM,
                 "service": delivery.service, "revision": delivery.revision, "expected": delivery.expected,
                 "transport": "ssh", "siming": delivery.siming,
                 "operation": operation, "digest": delivery.sha, "state": state}
        fd = COMMON["journal_fd"](journal, "append")
        try:
            line = (json.dumps(entry) + "\n").encode("utf-8")
            require(os.write(fd, line) == len(line), "Incomplete operation log")
            os.fsync(fd)
        finally:
            os.close(fd)

    with tempfile.TemporaryDirectory(prefix="zz-release-") as work:
        file = Path(work) / "delivery.sh"
        file.write_text(body, encoding="ascii", newline="\n")
        print("Dispatching", operation, flush=True)
        record("in_flight")
        try:
            reply = COMMON["remote"](file)
            print(reply, flush=True)
            lines = reply.splitlines()
            if operation == "status":
                # A truncated reply could hide missing parts.
                require(len(lines) >= 3 and lines[0].startswith("CURRENT ") and
                        lines[1] in ("LOCK absent", "LOCK idle", "LOCK busy") and
                        lines[-1] in ("STAGE_ABSENT", "STATUS_OK"),
                        "Incomplete private stage status. Check the link and stage before continuing")
            else:
                require(markers and all(lines.count(m) == 1 for m in markers),
                        "Unconfirmed operation. Inspect status and receipt before retrying")
        except BaseException:
            record("uncertain")
            raise
        record("confirmed")
        return reply


def healthy(spec, checkout=ROOT, *, push_from=None, review=None):
    service = spec["service"]
    if review is not None:
        require(spec["digest"] == review.digest, "Package differs from reviewed build")
    check_pins(spec["revision"], spec["previous"], spec["siming"], service, checkout=checkout,
               push_from=push_from, review=review)
    local("curl", "-qfsS", "--max-time", "8", "-o", os.devnull,
          "https://world-issues.leikunx.com/api/issues?limit=1")
    (XMU["cpu"] if service == SIMING else cpu)()


def validate_pins(service, revision, previous, siming):
    RX["Target"](service)
    require(HEX.fullmatch(revision) and HEX.fullmatch(siming) and revision != previous and
            (HEX.fullmatch(previous) or (previous == "none" and service != SIMING)) and
            (service != SIMING or previous == siming), "Invalid release or live pins")


def reviewed_site(target, checkout=ROOT):
    port = OWNERS["owners"](checkout).get(target.name)
    require(port is not None and NATIVE.get(target.name) == port,
            "Target differs from reviewed inventory")
    site = (checkout / "nginx-routing/nginx/sites-available" / target.host).read_bytes()
    require(site.count(b"    location ^~ /api/ {") == 1 and
            ("server_name " + target.host + ";").encode() in site and
            f'root {RX["LINKS"].as_posix()}/{target.name}/dist/client;'.encode() in site and
            f'proxy_pass http://127.0.0.1:{port};'.encode() in site,
            "Check this service's HTTPS site before use")
    return digest(site)


def check_checkout(checkout, target):
    # Transport tooling can be reviewed separately from a pinned release.
    # Never import code from a supplied application checkout.
    for path in {ROOT, checkout}:
        git = ("git", "-C", str(path))
        require(not path.is_relative_to("/srv/world") and
                Path(local(*git, "rev-parse", "--show-toplevel")) == path and
                not local(*git, "status", "--porcelain", "--untracked-files=all"),
                "Use clean workstation checkouts for the tool and release")
    site = reviewed_site(target)
    require(checkout == ROOT or reviewed_site(target, checkout) == site,
            "Tool and release disagree on the target site")
    return site


def staging_site(target, checkout, previous, candidate):
    # At import the VM still serves the previous site. Verify that exact
    # revision against its installed receipt for every owner. On first
    # install the guest checks the separate ACME-only site before staging.
    if previous == "none" and target.name != SIMING:
        return candidate
    require(HEX.fullmatch(previous), "Invalid previous site revision")
    name = "nginx-routing/nginx/sites-available/" + target.host
    installed = subprocess.check_output(
        ["git", "-C", str(checkout), "--no-replace-objects", "cat-file", "blob", previous + ":" + name], timeout=30)
    require(installed, "Missing previous site")
    return digest(installed)


def reviewed_archive(path, service, revision, previous, siming):
    require(path.is_file() and not path.is_symlink() and 0 < path.stat().st_size <= RX["MAX_BYTES"],
            "Use a regular release archive up to 128 MiB")
    if service == SIMING:
        require(previous == siming, "Conflicting Siming pins")
        release = XMU["Release"](path, revision, previous)
    else:
        release = Delivery(path, revision, previous, siming, service)
    # Check the same bytes the receiver will verify, even if a different
    # service's tarball and checksum were both renamed. No extraction here.
    data = release.data
    require(digest(data) == release.sha, "Archive changed")
    metadata = {}
    site_target = RX["Target"](service)
    archived_site = None
    with tarfile.open(fileobj=io.BytesIO(data), mode="r|gz") as archive:
        for member in archive:
            require(previous != "none" or member.name != "REUSE", "First install requires a full archive")
            if member.name == "deploy/" + site_target.host:
                require(member.isfile() and 0 < member.size <= 1024 * 1024 and archived_site is None,
                        "Invalid archive site")
                archived_site = digest(archive.extractfile(member).read())
            if member.name in ("release/package.json", "release/version.json"):
                require(member.isfile() and member.size <= 1024 * 1024 and member.name not in metadata,
                        "Invalid release metadata")
                metadata[member.name] = json.load(archive.extractfile(member))
    require(metadata.get("release/package.json", {}).get("name") == service and
            metadata.get("release/version.json", {}).get("commitId") == revision,
            "Wrong archive service or revision")
    require(archived_site == reviewed_site(site_target), "Unexpected archive site")
    return data
