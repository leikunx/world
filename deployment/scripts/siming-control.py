"""Status, activation and post-verification cleanup for the private Siming stage."""
import base64
from datetime import datetime, timezone
from hashlib import sha256
import json
import os
from pathlib import Path
import re
import runpy
import stat
import shlex
import threading
import subprocess
import tempfile
import time

SCRIPTS = Path(__file__).resolve().parent
ROOT = SCRIPTS.parents[1]
TX = runpy.run_path(str(SCRIPTS / "world-ssh.py"))
MAX_BYTES = runpy.run_path(str(SCRIPTS / "blob-protocol.py"))["LIMIT"]
PART = TX["PART"]
VM = TX["VM"]
BASE = "/srv/world/releases/world-xmu"
LINK = "/srv/world/services/world-xmu"
END = "\nXMU_STAGE\n"


def require(ok, reason):
    if not ok:
        raise ValueError(reason)


def digest(data):
    return sha256(data).hexdigest()


def encode(name, data):
    encoded = base64.b64encode(data).decode("ascii")
    lines = "\n".join(encoded[i:i + 65536] for i in range(0, len(encoded), 65536))
    return f"""base64 -d > {name} <<'XMU_BYTES'
{lines}
XMU_BYTES
echo "{digest(data)}  {name}" | sha256sum -c --quiet -
"""


class Release:
    service = Path(BASE).name
    application_review = True

    def receivers(self):
        return ["receive-release.py"]

    def __init__(self, path, revision, expected):
        require(re.fullmatch("[a-f0-9]{40}", revision) and re.fullmatch("[a-f0-9]{40}", expected)
                and revision != expected, "Invalid Siming release pins")
        require(path.name == f"world-xmu-{revision}.tar.gz" and
                not path.is_symlink() and path.is_file(), "Expected a regular Siming archive")
        size = path.stat().st_size
        require(0 < size <= MAX_BYTES, "Expected a nonempty Siming archive of at most 32 MiB")
        checksum = path.with_name(path.name + ".sha256")
        require(checksum.is_file() and not checksum.is_symlink(), "Missing checksum")
        proof = checksum.read_text()
        self.sha = proof[:64]
        data = path.read_bytes()
        require(len(data) == size and digest(data) == self.sha and proof == f"{self.sha}  {path.name}\n",
                "Archive checksum mismatch")
        self.revision, self.expected = revision, expected
        self.parts = [data[i:i + PART] for i in range(0, len(data), PART)]
        self.start = f"""#!/bin/bash
set -euo pipefail
test "$(hostname -s)" = {VM}
test "$(id -u)" = 0
exec systemd-run --quiet --wait --pipe --collect {TX["DEPLOYMENT_LIMITS"]} -- /bin/bash -s <<'XMU_STAGE'
set -euo pipefail
export PATH=/usr/sbin:/usr/bin:/sbin:/bin LC_ALL=C
umask 077
base={BASE}
current={LINK}
stage="$base/.staged-{self.sha}"
test "$(realpath "$base")" = "$base"
case "$(stat -c %u:%a "$base")" in 0:755|0:700|0:750) ;; *) exit 1 ;; esac
other="$base/.transfer-{self.sha}"
if [[ -e "$other" || -L "$other" ]]; then
  echo 'Conflicting Siming transfer. Reconcile the original upload first.' >&2
  exit 1
fi
"""
        self.lock = """test -d "$stage" && test ! -L "$stage" || exit 1
test "$(stat -c %u:%a "$stage")" = 0:700
exec 8<"$stage"
flock -n 8
cd "$stage"
"""
        self.guard = f"""test "$(readlink "$current")" = "$base/{expected}"
systemctl is-active --quiet nginx
systemctl is-active --quiet world-xmu
{TX["CPU_GUARD"]}
"""
        self.receipt = f'"$base/.deploy/{revision}/archive.sha256"'

    def status(self):
        # Read-only even after a lost activation reply or a rollback. Report a
        # complete fixed-length bitmap so a truncated response cannot pass.
        script = self.start + f"""echo 'BEGIN {self.sha}'
echo "CURRENT $(readlink "$current")"
echo "PREVIOUS $(readlink "$current-previous" || echo none)"
if [[ -f {self.receipt} ]]; then echo "RECEIPT $(cat {self.receipt})"; else echo 'RECEIPT none'; fi
lock=/run/lock/world-xmu-deploy
if [[ ! -e "$lock" && ! -L "$lock" ]]; then echo 'LOCK absent'
elif [[ -f "$lock" && ! -L "$lock" ]] && (exec 9<"$lock" && flock -n 9); then echo 'LOCK idle'
else echo 'LOCK busy'; fi
bits=
if [[ ! -e "$stage" && ! -L "$stage" ]]; then
  bits={'0' * len(self.parts)}
else
{self.lock}"""
        for i, data in enumerate(self.parts):
            script += f"""if [[ ! -e {i:04} && ! -L {i:04} ]]; then bits+=0
elif [[ -f {i:04} && ! -L {i:04} ]] && echo '{digest(data)}  {i:04}' | sha256sum -c --status -; then bits+=1
else bits+=X; fi
"""
        return script + f"""fi
echo "PARTS $bits"
echo 'END {self.sha}'""" + END

    def parse(self, reply):
        rows = reply.splitlines()
        first = f"BEGIN {self.sha}"
        last = f"END {self.sha}"
        require(rows.count(first) == rows.count(last) == 1, "Incomplete status")
        middle = rows[rows.index(first) + 1:rows.index(last)]
        keys = ["CURRENT", "PREVIOUS", "RECEIPT", "LOCK", "PARTS"]
        require([s.partition(" ")[0] for s in middle] == keys, "Unexpected status")
        info = dict(s.split(" ", 1) for s in middle)
        bits = info["PARTS"]
        require(len(bits) == len(self.parts) and set(bits) <= set("01X"), "Incomplete part map")
        return info

    def verify_parts(self, cleanup=False):
        body = ""
        for i, data in enumerate(self.parts):
            check = f"""test -f {i:04} && test ! -L {i:04} || exit 1
echo '{digest(data)}  {i:04}' | sha256sum -c --quiet -
"""
            if cleanup:
                check = f"if [[ -e {i:04} || -L {i:04} ]]; then\n{check}fi\n"
            body += check
        return body

    @property
    def files(self):
        return " ".join(f"{i:04}" for i in range(len(self.parts)))

    def activate(self, *, await_main=None):
        # Leave staging intact until the public version and both links have
        # been verified. The receiver owns the shared lock and rollback.
        option = ""
        if await_main is not None:
            require(re.fullmatch("[0-9a-f]{64}", await_main), "Expected the reviewed installer digest")
            option = " --await-main " + await_main
        body = self.start + self.guard + self.lock + self.verify_parts()
        body += f"""work=$(mktemp -d "$base/.activate-XXXXXXXX")
trap 'python3 -I -B -c "import shutil,sys;shutil.rmtree(sys.argv[1])" "$work"' EXIT
cat -- {self.files} > "$work/release.tar.gz"
cd "$work"
echo '{self.sha}  release.tar.gz' | sha256sum -c --quiet -
{encode('receive-release.py', (SCRIPTS / 'receive-release.py').read_bytes())}
{TX["CPU_GUARD"]}
python3 -I -B "$work/receive-release.py" "$work/release.tar.gz" {self.sha} {self.revision} {self.expected}{option}
test "$(readlink "$current")" = "$base/{self.revision}"
test "$(readlink "$current-previous")" = "$base/{self.expected}"
test "$(cat {self.receipt})" = "{self.sha}"
echo 'RECEIPT_OK {self.sha}'""" + END
        return body, ["RELEASE_OK " + self.revision, "RECEIPT_OK " + self.sha]

    def prepare(self):
        # A heredoc would consume stdin. Execute the same fixed receiver script
        # inside the quota and leave stdin open solely for the final decision.
        script, markers = self.activate(await_main=digest((SCRIPTS / "activate-release.sh").read_bytes()))
        wrapper, split, receiver = script.partition(" <<'XMU_STAGE'\n")
        require(split and receiver.endswith(END), "Missing receiver boundary")
        command = TX["ssh_command"]('test "$(hostname -s)" = ' + VM +
                                    " && exec sudo -n /bin/bash -c " + shlex.quote(wrapper))
        request = "exec /bin/bash -c " + shlex.quote(receiver.removesuffix(END)) + "\n"
        require(len(request) < 120000, "Prepared receiver exceeds the command limit")
        return command, request, markers

    def clean(self):
        body = self.start + f"""test "$(readlink "$current")" = "$base/{self.revision}"
test "$(readlink "$current-previous")" = "$base/{self.expected}"
test "$(cat {self.receipt})" = "{self.sha}"
{TX["CPU_GUARD"]}
if [[ -e "$stage" || -L "$stage" ]]; then
{self.lock}{self.verify_parts(cleanup=True)}
rm -f -- {self.files}
cd "$base"
rmdir -- "$stage"
fi
echo 'CLEAN_OK {self.sha}'""" + END
        return body, ["CLEAN_OK " + self.sha]


def local(*args):
    return subprocess.check_output(args, cwd=ROOT, text=True, timeout=65).strip()


def cpu():
    sub = os.environ["AZURE_SUBSCRIPTION_ID"]
    group = os.environ["AZURE_RESOURCE_GROUP"]
    resource = f"/subscriptions/{sub}/resourceGroups/{group}/providers/Microsoft.Compute/virtualMachines/{VM}"
    rows = json.loads(local(
        *TX["azure_cli"](), "monitor", "metrics", "list", "--resource", resource, "--metric", "Percentage CPU",
        "--interval", "PT1M", "--aggregation", "Average", "Maximum", "--offset", "12m",
        "--query", "value[0].timeseries[0].data", "-o", "json"))
    samples = [r for r in rows if r.get("average") is not None and r.get("maximum") is not None][-3:]
    require(len(samples) == 3, "Missing VM CPU history")
    stamps = [datetime.fromisoformat(r["timeStamp"].replace("Z", "+00:00")) for r in samples]
    age = (datetime.now(timezone.utc) - stamps[-1]).total_seconds()
    print("Azure CPU", samples, flush=True)
    require(0 <= age < 360 and all((b - a).total_seconds() == 60 for a, b in zip(stamps, stamps[1:]))
            and all(0 <= p["average"] <= p["maximum"] < 14 and p["average"] < 8 for p in samples),
            "Wait for three consecutive quiet VM CPU samples")


def record(path, release, operation, state, *, binding=None):
    entry = {"at": datetime.now(timezone.utc).isoformat(), "target": VM, "service": release.service,
             "revision": release.revision, "expected": release.expected, "digest": release.sha,
             "operation": operation, "state": state}
    entry["transport"] = "ssh"
    if binding is not None:
        entry["siteProof"] = binding
    with os.fdopen(TX["journal_fd"](path, "append"), "ab", buffering=0) as log:
        line = (json.dumps(entry) + "\n").encode()
        require(log.write(line) == len(line), "Incomplete journal write")
        os.fsync(log.fileno())


def dispatch(release, journal, operation, body, markers):
    require(len(body) < 180000 and (markers or operation == "status"), "Unbounded request")
    with tempfile.TemporaryDirectory(prefix="xmu-transfer-") as work:
        script = Path(work) / "request.sh"
        script.write_text(body, encoding="ascii", newline="\n")
        record(journal, release, operation, "in_flight")
        print("Dispatch", operation, flush=True)
        try:
            reply = TX["remote"](script)
            print(reply, flush=True)
            require(all(reply.splitlines().count(marker) == 1 for marker in markers),
                    "Missing acknowledgment. Check status and live version")
            info = release.parse(reply) if operation == "status" else None
        except BaseException:
            record(journal, release, operation, "uncertain")
            raise
        record(journal, release, operation, "confirmed")
        return info


def wait_for_campus(expected):
    """Keep the old version live while the shared campus refuses new players."""
    started = time.monotonic()
    for attempt in range(4):
        data = json.loads(local("curl", "-qfsS", "--max-time", "3", "-H", "Cache-Control: no-cache",
                                "https://world-xmu.leikunx.com/api/campus/health"))
        require(isinstance(data, dict), "Invalid pre-push campus health response")
        hz = data.get("hz")
        require(data.get("service") == "world-xmu-social" and data.get("status") == "ok"
                and data.get("campus") == "siming" and data.get("commitId") == expected
                and type(hz) is int and hz in (0, 1, 2, 3, 5), "Unexpected pre-push campus health")
        print(f"CAMPUS_BEFORE_MAIN hz={hz} seconds={time.monotonic() - started:.3f}", flush=True)
        # The campus guard admits players above 1 Hz and needs eight
        # consecutive one-second samples to recover by one level.
        if hz > 1:
            return
        require(attempt < 3, "Campus still refusing new players. Withholding publication")
        time.sleep(8)


def prepared_switch(release, journal, authorize):
    """Wait on the same pinned SSH stream. EOF or an exception withholds approval."""
    command, request, markers = release.prepare()
    pin = f"{release.revision} {release.expected} {release.sha}"

    def approve():
        wait_for_campus(release.expected)
        authorize()

    locked_switch(release, journal, approve, command, request, markers, pin)


def locked_switch(release, journal, authorize, command, request, markers, pin, *, binding=None, action="activate"):
    """Send at most one decision, on the same connection as the exact ready pin."""
    record(journal, release, "prepare", "in_flight", binding=binding)
    approved = False
    try:
        with subprocess.Popen(command, stdin=subprocess.PIPE, stdout=subprocess.PIPE,
                              text=True, encoding="ascii", errors="replace") as process:
            timer = threading.Timer(600, process.kill)
            timer.start()
            try:
                process.stdin.write(request)
                process.stdin.flush()
                output = []
                for line in process.stdout:
                    print(line, end="", flush=True)
                    output.append(line.rstrip("\n"))
                    if line.startswith("READY_FOR_MAIN"):
                        require(not approved and line == "READY_FOR_MAIN " + pin + "\n",
                                "Unexpected readiness response")
                        record(journal, release, "prepare", "confirmed", binding=binding)
                        authorize()
                        record(journal, release, action, "in_flight", binding=binding)
                        approved = True
                        process.stdin.write("ACTIVATE " + pin + "\n")
                        process.stdin.close()
                require(process.wait() == 0 and approved and
                        all(output.count(marker) == 1 for marker in markers),
                        "Missing approval or activation receipt. Inspect status before continuing")
            finally:
                timer.cancel()
                if process.poll() is None:
                    # On interruption close the channel. Never send a second switch.
                    process.kill()
    except BaseException:
        record(journal, release, action if approved else "prepare", "uncertain", binding=binding)
        raise
    record(journal, release, action, "confirmed", binding=binding)
