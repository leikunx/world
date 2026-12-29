"""Local checks for the protected large-model transfer. No external services."""
from contextlib import redirect_stdout
from datetime import datetime, timezone, timedelta
import importlib.util
import io
import json
import os
from pathlib import Path
import shutil
import shlex
import subprocess
import tempfile
import unittest
from unittest.mock import patch

SCRIPTS = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location("xmu", SCRIPTS / "siming-control.py")
tx = importlib.util.module_from_spec(spec)
spec.loader.exec_module(tx)
NEW, OLD = "a" * 40, "b" * 40

# Restricted path, native file hashing, OS shims and a simulated service switch.
SHIMS = r'''
exec 7<"$sandbox/cpu"
sleep() { :; }
stat() {
    [[ $1 == -c && $2 == %u:%a && $3 == "$sandbox"/* ]] || return 1
    if [[ $OSTYPE == darwin* ]]; then command stat -f '0:%Lp' "$3"
    else command stat -c '0:%a' "$3"; fi
}
mv() { [[ $1 == -T && $2 == -- ]] && command mv "$3" "$4"; }
systemctl() { [[ $* == 'is-active --quiet nginx' || $* == 'is-active --quiet world-xmu' ]]; }
flock() { [[ $* == '-n 8' || $* == '-n 9' ]]; }
python3() {
    if [[ $3 == - ]]; then command python3 "$@"; return; fi
    if [[ $3 == -c ]]; then return 0; fi
    [[ $1 == -I && $2 == -B && $3 == "$work/receive-release.py" ]]
    [[ $4 == "$work/release.tar.gz" && $5 == "$sha" && $6 == "$rev" && $7 == "$old" ]]
    cmp "$4" "$archive"
    cmp "$3" "$scripts/receive-release.py"
    if [[ $# == 9 ]]; then
        [[ $8 == --await-main && $9 == "$installer" ]] || exit 1
        command python3 -I -B "$sandbox/received.py" "${@:3}"
        return
    fi
    [[ $# == 7 ]] || exit 1
    ln -sfn "$base/$7" "$current-previous"
    ln -sfn "$base/$6" "$current"
    mkdir -p "$base/.deploy/$6"
    echo "$5" > "$base/.deploy/$6/archive.sha256"
    echo "RELEASE_OK $6"
}
'''


class Transfer(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.addCleanup(os.umask, os.umask(0o077))
        self.root = root = Path(tmp.name).resolve()
        self.archive = root / f"world-xmu-{NEW}.tar.gz"
        self.check = root / (self.archive.name + ".sha256")
        self.journal = root / "ops.jsonl"
        self.data = b"".join(bytes([i]) * tx.PART for i in range(16)) + b"tail"
        self.archive.write_bytes(self.data)
        self.check.write_text(f"{tx.digest(self.data)}  {self.archive.name}\n")
        self.release = d = tx.Release(self.archive, NEW, OLD)
        self.base = root / "releases/world-xmu"
        self.base.mkdir(parents=True, mode=0o755)
        self.base.chmod(0o755)
        self.stage = self.base / (".staged-" + d.sha)
        self.link = root / "services/world-xmu"
        self.link.parent.mkdir()
        self.link.symlink_to(self.base / OLD)
        (root / "lock").touch()
        tools = root / "tools"
        tools.mkdir()
        for tool in "base64 cat cmp ln mkdir mktemp mv python3 readlink realpath rm rmdir sha256sum stat".split():
            (tools / tool).symlink_to(shutil.which(tool))

    def guest(self, script, *, fail=False, busy=3):
        for guard in ("CPUQuota=80%", "Nice=19", "IOSchedulingClass=idle", tx.VM):
            self.assertIn(guard, script)
        self.assertLess(len(script), 180000)
        self.assertNotRegex(script, r"https?://|git clone|bun run|npm install")
        subprocess.run(["/bin/bash", "-n"], input=script, text=True, check=True)
        body = script.split("<<'XMU_STAGE'\n", 1)[1].rsplit("XMU_STAGE", 1)[0]
        body = body.replace("/srv/world", str(self.root)).replace("/run/lock/world-xmu-deploy",
                                                                  str(self.root / "lock"))
        body = body.replace(" < /proc/stat", " <&7")
        body = body.replace("PATH=/usr/sbin:/usr/bin:/sbin:/bin", 'PATH="$sandbox/tools"')
        rows = f"cpu 0 0 0 0 0 0 0 0\ncpu {busy} 0 0 {100-busy} 0 0 0 0\n"
        (self.root / "cpu").write_text(rows * 2)
        env = dict(sandbox=str(self.root), rev=NEW, old=OLD, sha=self.release.sha,
                   scripts=str(SCRIPTS), archive=str(self.archive), PATH=str(self.root / "tools"))
        result = subprocess.run(["/bin/bash"], cwd=self.root, input=SHIMS + body, env=env,
                                text=True, capture_output=True, timeout=30)
        self.assertEqual(result.returncode == 0, not fail, result.stdout + result.stderr)
        return result.stdout.replace(str(self.root), "/srv/world")

    def test_pins_checksum_and_size(self):
        for old in (NEW, "invalid", "a" * 39 + "\n"):
            with self.assertRaises(ValueError):
                tx.Release(self.archive, NEW, old)
        self.check.write_text("0" * 64 + "  " + self.archive.name + "\n")
        with self.assertRaises(ValueError):
            tx.Release(self.archive, NEW, OLD)
        for size in (0, tx.MAX_BYTES + 1):
            with self.assertRaises(ValueError):
                self.release_for(bytes(size))
        for size in (1, tx.PART + 1, tx.MAX_BYTES):
            self.assertEqual(len(self.release_for(bytes(size)).parts), (size + tx.PART - 1) // tx.PART)
        for cmd in (self.release.status(), self.release.activate()[0], self.release.clean()[0]):
            self.assertLess(len(cmd), 180000)
            subprocess.run(["/bin/bash", "-n"], input=cmd, text=True, check=True)

    def release_for(self, data):
        self.archive.write_bytes(data)
        self.check.write_text(f"{tx.digest(data)}  {self.archive.name}\n")
        self.release = tx.Release(self.archive, NEW, OLD)
        self.stage = self.base / (".staged-" + self.release.sha)
        return self.release

    def test_blob_handoff_and_verified_cleanup(self):
        d = self.release_for(b"x" * tx.PART + b"tail")
        with patch.dict(tx.TX, remote=lambda script: self.guest(script.read_text())), redirect_stdout(io.StringIO()):
            def status():
                return tx.dispatch(d, self.journal, "status", d.status(), [])
            self.assertEqual(status()["PARTS"], "00")
            self.stage.mkdir(mode=0o700)
            (self.stage / "0000").write_bytes(d.parts[0])
            self.assertEqual(status()["PARTS"], "10")
            self.guest(d.activate()[0], fail=True)
            tail = self.stage / "0001"
            for invalid in (b"wrong", b"fail", b"tai"):
                tail.write_bytes(invalid)
                self.assertEqual(status()["PARTS"], "1X")
                self.guest(d.activate()[0], fail=True)
            tail.unlink()
            sibling = self.root / "tail"
            sibling.write_bytes(d.parts[1])
            tail.symlink_to(sibling)
            self.assertEqual(status()["PARTS"], "1X")
            self.guest(d.activate()[0], fail=True)
            tail.unlink()
            tail.write_bytes(d.parts[1])
            self.assertEqual(status()["PARTS"], "11")
            self.guest(d.activate()[0], fail=True, busy=70)
            self.assertEqual(self.link.readlink(), self.base / OLD)
            tx.dispatch(d, self.journal, "activate", *d.activate())
            info = status()
            self.assertEqual(info["RECEIPT"], d.sha)
            self.assertEqual(info["CURRENT"], tx.BASE + "/" + NEW)
            self.assertEqual(info["PREVIOUS"], tx.BASE + "/" + OLD)
            self.assertEqual(info["PARTS"], "11")
            self.guest(d.activate()[0], fail=True)
            tail.write_bytes(b"fail")
            self.guest(d.clean()[0], fail=True)
            self.assertTrue((self.stage / "0000").exists())
            tail.unlink()  # Recovery after an interrupted cleanup.
            tx.dispatch(d, self.journal, "clean", *d.clean())
            self.assertFalse(self.stage.exists())
            self.assertEqual(status()["PARTS"], "00")
            self.assertTrue(all(json.loads(line)["transport"] == "ssh"
                                for line in self.journal.read_text().splitlines()))

    def test_refuses_conflicting_stage_even_if_dangling(self):
        d = self.release_for(b"small")
        other = self.base / (".transfer-" + d.sha)
        other.mkdir(mode=0o700)
        self.guest(d.status(), fail=True)
        self.stage.mkdir(mode=0o700)
        part = self.stage / "0000"
        part.write_bytes(d.parts[0])
        self.guest(d.status(), fail=True)
        self.guest(d.activate()[0], fail=True)
        self.assertEqual(self.link.readlink(), self.base / OLD)
        other.rmdir()
        self.guest(d.activate()[0])
        other.symlink_to(self.root / "missing")
        self.guest(d.clean()[0], fail=True)
        self.assertEqual(part.read_bytes(), b"small")
        self.assertTrue(other.is_symlink())

    def test_pre_push_campus_check_waits_only_while_joins_are_disabled(self):
        def health(hz, revision=OLD):
            return json.dumps(dict(service="world-xmu-social", status="ok", campus="siming",
                                   commitId=revision, hz=hz))

        with patch.object(tx, "local") as request, patch.object(tx.time, "sleep") as sleep, \
                redirect_stdout(io.StringIO()):
            request.side_effect = [health(5)]
            tx.wait_for_campus(OLD)
            sleep.assert_not_called()
            request.side_effect = [health(0), health(1), health(2)]
            tx.wait_for_campus(OLD)
            self.assertEqual(sleep.call_count, 2)
            for replies in ([health(1)] * 4, [health(5, NEW)], [health(True)], [health(4)], ["null"]):
                request.side_effect = replies
                with self.assertRaises(ValueError):
                    tx.wait_for_campus(OLD)

    def test_prepared_ssh_stream_requires_matching_readiness_before_approval(self):
        release = self.release_for(b"verified")
        command, request, markers = release.prepare()
        self.assertIn(tx.VM, command)
        self.assertIn("CPUQuota=80%", command[-1])
        self.assertIn("--await-main " + tx.digest((SCRIPTS / "activate-release.sh").read_bytes()), request)
        self.assertNotIn("ACTIVATE ", request)
        subprocess.run(["bash", "-n"], check=True, input=request, text=True)
        # Exercise a real pipe with the same shell launch form used over pinned SSH.
        pin = f"{NEW} {OLD} {release.sha}"
        for fault in ("wrong", "disconnected", "busy", "rejected", "missing", ""):
            calls = []
            def approve():
                calls.append(1)
                if fault == "rejected":
                    raise ValueError("main moved")
            ready = "wrong" if fault == "wrong" else pin
            script = f"""echo READY_FOR_MAIN {ready}
IFS= read -r -t 5 answer || exit 1
[[ $answer == "ACTIVATE {pin}" ]] || exit 2
echo {markers[0]}
echo {markers[1] if fault != "missing" else "missing"}
"""
            if fault == "disconnected":
                script = "exit 0"
            program = "exec /bin/bash -c " + shlex.quote(script) + "\n"
            with self.subTest(fault=fault), redirect_stdout(io.StringIO()), \
                    patch.object(tx, "wait_for_campus") as campus, patch.object(
                    release, "prepare", return_value=(["/bin/bash", "-s"], program, markers)):
                if fault == "busy":
                    campus.side_effect = ValueError("busy")
                if fault:
                    with self.assertRaises(ValueError):
                        tx.prepared_switch(release, self.journal, approve)
                else:
                    tx.prepared_switch(release, self.journal, approve)
                if fault in ("wrong", "disconnected"):
                    campus.assert_not_called()
                else:
                    campus.assert_called_once_with(OLD)
                self.assertEqual(len(calls), int(fault not in ("wrong", "disconnected", "busy")))

    def test_cpu_history(self):
        def sample(age=120, avg=2, peak=3):
            at = datetime.now(timezone.utc) - timedelta(seconds=age)
            return dict(timeStamp=at.isoformat(), average=avg, maximum=peak)
        with patch.dict(os.environ, AZURE_SUBSCRIPTION_ID="test", AZURE_RESOURCE_GROUP="test"), \
                patch.object(tx, "local") as metrics, redirect_stdout(io.StringIO()):
            for bad in ([], [sample()], [sample(700)] * 3, [sample(peak=30)] * 3,
                        [sample(avg=9)] * 3, [sample(avg=None)] * 3):
                metrics.return_value = json.dumps(bad)
                with self.assertRaises(ValueError):
                    tx.cpu()
            end = datetime.now(timezone.utc) - timedelta(minutes=2)
            samples = [dict(sample(), timeStamp=(end - timedelta(minutes=i)).isoformat()) for i in (2, 1, 0)]
            for incomplete in ([sample()] * 3, [samples[0], dict(sample(600)), samples[-1]]):
                metrics.return_value = json.dumps(incomplete)
                with self.assertRaises(ValueError):
                    tx.cpu()
            metrics.return_value = json.dumps(samples)
            tx.cpu()

    def test_journal_and_unconfirmed_operation(self):
        d = self.release
        with patch.dict(tx.TX, remote=lambda _: "incomplete"), redirect_stdout(io.StringIO()):
            for op, parts in (("status", (d.status(), [])), ("activate", d.activate())):
                with self.assertRaises(ValueError):
                    tx.dispatch(d, self.journal, op, *parts)
        self.assertEqual([json.loads(s)["state"] for s in self.journal.read_text().splitlines()],
                         ["in_flight", "uncertain"] * 2)
        self.journal.chmod(0o644)
        with self.assertRaises(ValueError):
            tx.record(self.journal, d, "activate", "in_flight")


if __name__ == "__main__":
    unittest.main()
