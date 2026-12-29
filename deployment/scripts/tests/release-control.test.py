"""Exercise the shared release controls locally. No account, network or root privileges needed."""
from contextlib import redirect_stdout
from datetime import datetime, timezone
import hashlib
import importlib.util
import io
import json
import os
from pathlib import Path
import shutil
import subprocess
import tempfile
import tarfile
import unittest
from unittest.mock import Mock, patch

SCRIPTS = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location("sender", SCRIPTS / "release-control.py")
tx = importlib.util.module_from_spec(spec)
spec.loader.exec_module(tx)
NEW, OLD, SIMING = "1" * 40, "2" * 40, "3" * 40


def digest(data):
    return hashlib.sha256(data).hexdigest()


# Restrict the guest shell to local file tools. Emulate a root-owned VM tree,
# systemd and the receiver. Use actual base64, SHA, stage and receipt checks.
GUEST = r'''
exec 7<"$sandbox/cpu"
sleep() { :; }
stat() {
    [[ $1 == -c && $2 == %u:%a && $3 == "$sandbox"/* ]] || return 1
    if [[ $OSTYPE == darwin* ]]; then command stat -f '0:%Lp' "$3"
    else command stat -c '0:%a' "$3"; fi
}
mv() { [[ $1 == -T && $2 == -- ]] && command mv "$3" "$4"; }
systemctl() { [[ $* == 'is-active --quiet nginx' || $* == 'is-active --quiet world-xmu' ]]; }
flock() { [[ $* == '-n 8' ]]; }
python3() {
    if [[ $3 == - ]]; then command python3 "$@"; return; fi
    if [[ $3 == -c ]]; then return 0; fi  # TemporaryDirectory cleans up.
    [[ $1 == -I && $2 == -B && $3 == "$work/receive-zhangzhou.py" ]]
    [[ $4 == "$work/release.tar.gz" && $5 == "$sha" && $6 == "$rev" && $7 == "$expected" ]]
    cmp "$4" "$archive"
    cmp "$3" "$scripts/receive-zhangzhou.py"
    cmp "$work/receive-release.py" "$scripts/receive-release.py"
    echo "$6 $7" >> "$sandbox/activated"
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
        self.journal = root / "journal.jsonl"
        self.archive = root / f"{tx.SERVICE}-{NEW}.tar.gz"
        self.data = bytes(range(256)) * (tx.PART // 256) + b"b" * tx.PART + b"\xff"
        self.archive.write_bytes(self.data)
        self.check = root / (self.archive.name + ".sha256")
        self.check.write_text(f"{digest(self.data)}  {self.archive.name}\n")
        self.d = tx.Delivery(self.archive, NEW, "none", SIMING)
        self.base = root / "releases" / tx.SERVICE
        self.base.parent.mkdir()
        self.base.parent.chmod(0o755)
        self.stage = self.base / (".transfer-" + self.d.sha)
        self.current = root / "services" / tx.SERVICE
        self.current.parent.mkdir()
        self.cohost = self.current.with_name("world-xmu")
        self.cohost.symlink_to(root / "releases/world-xmu" / SIMING)
        self.activated = root / "activated"
        tools = root / "tools"
        tools.mkdir()
        for tool in "base64 cat cmp grep ln mkdir mktemp mv python3 readlink realpath rm rmdir sha256sum stat".split():
            (tools / tool).symlink_to(shutil.which(tool))

    def guest(self, script, busy=(10, 25, 35), *, fail=False, expected="none"):
        for guard in ("CPUQuota=80%", "Nice=19", "IOSchedulingClass=idle", tx.VM):
            self.assertIn(guard, script)
        subprocess.run(["/bin/bash", "-n"], input=script, text=True, check=True)
        body = script.split("<<'ZZ_RECEIPT'\n", 1)[1].rsplit("ZZ_RECEIPT", 1)[0]
        body = body.replace("/srv/world", str(self.root)).replace(" < /proc/stat", " <&7")
        body = body.replace("/run/lock/world-xmu-deploy", str(self.root / "lock"))
        body = body.replace("PATH=/usr/sbin:/usr/bin:/sbin:/bin", 'PATH="$sandbox/tools"')
        rows = "".join(f"cpu 0 0 0 0 0 0 0 0\ncpu {n} 0 0 {100-n} 0 0 0 0\n" for n in busy)
        (self.root / "cpu").write_text(rows)
        env = dict(sandbox=str(self.root), rev=NEW, expected=expected, sha=self.d.sha,
                   scripts=str(SCRIPTS), archive=str(self.archive), PATH=str(self.root / "tools"))
        result = subprocess.run(["/bin/bash"], cwd=self.root, input=GUEST + body, env=env,
                                text=True, capture_output=True, timeout=15)
        self.assertEqual(result.returncode == 0, not fail, result.stdout + result.stderr)
        return result.stdout.splitlines()

    def test_control_checks_stage_pins_before_switching(self):
        self.base.mkdir()
        self.base.chmod(0o755)
        self.stage.mkdir()
        for i, part in enumerate(self.d.parts):
            (self.stage / f"{i:04}").write_bytes(part)
        self.assertEqual(self.guest(self.d.status()), ["CURRENT none", "LOCK absent", "STATUS_OK"])
        (self.root / "lock").touch()
        self.assertIn("LOCK busy", self.guest(self.d.status()))
        self.guest(self.d.activate(), busy=(70, 1), fail=True)
        self.guest(self.d.activate(), busy=(1, 75), fail=True)
        self.cohost.unlink()
        self.guest(self.d.activate(), fail=True)
        self.cohost.symlink_to(self.root / "releases/world-xmu" / SIMING)
        (self.stage / "0001").write_bytes(b"wrong")
        self.assertIn("MISSING 1", self.guest(self.d.status()))
        self.guest(self.d.activate(), fail=True)
        self.assertFalse(self.activated.exists())
        (self.stage / "0001").write_bytes(self.d.parts[1])
        self.assertIn("RECEIPT_OK " + self.d.sha, self.guest(self.d.activate()))
        self.assertFalse(self.stage.exists())
        self.assertEqual(self.current.readlink(), self.base / NEW)
        self.guest(self.d.activate(), fail=True)

    def test_control_uses_the_pinned_alias_and_only_stdin(self):
        with patch.dict(os.environ, WORLD_XMU_SSH_HOST=tx.VM), patch.object(subprocess, "check_output") as ssh:
            tx.COMMON["remote"](self.archive)
            ssh.assert_called_once()
            args = ssh.call_args.args[0]
            self.assertEqual(args[0], "ssh")
            self.assertEqual(args[-2], tx.VM)
            for opt in ("StrictHostKeyChecking=yes", "UpdateHostKeys=no", "HostKeyAlias=" + tx.VM,
                        "UserKnownHostsFile=~/.ssh/" + tx.VM + ".known_hosts", "ForwardAgent=no",
                        "ClearAllForwardings=yes", "BatchMode=yes", "IdentitiesOnly=yes"):
                self.assertIn(opt, args)
            self.assertEqual(Path(ssh.call_args.kwargs["stdin"].name), self.archive)
        with patch.dict(os.environ, WORLD_XMU_SSH_HOST="other.example"), self.assertRaises(ValueError):
            tx.COMMON["ssh_command"]("true")

    def test_mingde_uses_its_distinct_receiver_and_identity(self):
        path = self.archive.with_name(f"{tx.MINGDE}-{NEW}.tar.gz")
        path.write_bytes(self.data)
        path.with_name(path.name + ".sha256").write_text(f"{digest(self.data)}  {path.name}\n")
        control = tx.Delivery(path, NEW, OLD, SIMING, tx.MINGDE).activate()
        self.assertIn('"$work/receive-mingde.py"', control)
        self.assertIn(f'test "$(readlink "$current-previous")" = "$base/{OLD}"', control)
        self.assertNotIn("receive-city.py", control)
        self.assertNotIn("receive-zhangzhou.py", control)
        health = dict(service=tx.MINGDE, status="ok", campus="长沙市明德中学")
        version = dict(service=tx.MINGDE, commitId=OLD)
        for first, second in [(dict(health, campus="other"), version), (health, dict(version, service="other"))]:
            with patch.object(tx, "local", side_effect=map(json.dumps, (first, second))), self.assertRaises(ValueError):
                tx.live(tx.MINGDE)
        with patch.object(tx, "local", side_effect=map(json.dumps, (health, version))):
            self.assertEqual(tx.live(tx.MINGDE), OLD)

    def test_public_identity_matches_the_target_before_any_upload(self):
        for service in tx.SERVICES:
            health = dict(service=service, status="ok", campus="ujs")
            if service == tx.MINGDE:
                health["campus"] = "长沙市明德中学"
            version = dict(service="other", commitId=OLD)
            with self.subTest(service=service), patch.object(
                    tx, "local", side_effect=map(json.dumps, (health, version))), self.assertRaises(ValueError):
                tx.live(service)
        with patch.object(tx, "local", return_value=json.dumps(
                dict(service="world-ujs", status="ok", campus="wrong"))), self.assertRaises(ValueError):
            tx.live("world-ujs")

    def states(self):
        entries = [json.loads(line) for line in self.journal.read_text().splitlines()]
        for entry in entries:
            self.assertEqual((entry["digest"], entry["revision"], entry["target"]),
                             (self.d.sha, NEW, tx.VM))
        return [entry["state"] for entry in entries]

    def test_nju_and_mingde_api_pins_require_the_exact_public_main_commit(self):
        for service, option in [("world-suzhou-nju", "WORLD_NJU_GITHUB_API"),
                                (tx.MINGDE, "WORLD_MINGDE_GITHUB_API")]:
            with self.subTest(service=service), patch.dict(os.environ, {option: "1"}, clear=True):
                self.check_main_api_pin(service)

    def check_main_api_pin(self, service):
        base = "https://api.github.com/repos/leikunx/world/git/"
        target = {"type": "commit", "sha": NEW, "url": base + "commits/" + NEW}
        pin = {"ref": "refs/heads/main", "url": base + "refs/heads/main", "object": target}
        with patch.object(tx, "local") as read, \
                patch.object(tx, "live", side_effect=[SIMING, OLD]) as live:
            for changed in [
                None, {},
                dict(pin, ref="refs/heads/test"),
                dict(pin, url=base.replace("leikunx", "another") + "refs/heads/main"),
                dict(pin, object=dict(target, type="tag")),
                dict(pin, object=dict(target, url=base + "commits/" + OLD)),
                dict(pin, object=dict(target, sha=OLD, url=base + "commits/" + OLD)),
            ]:
                read.side_effect = [NEW, "", json.dumps(changed)]
                with self.assertRaisesRegex(ValueError, "GitHub main"):
                    tx.check_pins(NEW, OLD, SIMING, service)
            read.side_effect = [NEW, "", subprocess.TimeoutExpired("curl", 15)]
            with self.assertRaises(subprocess.TimeoutExpired):
                tx.check_pins(NEW, OLD, SIMING, service)
            live.assert_not_called()
            read.side_effect = [NEW, "", json.dumps(pin)]
            tx.check_pins(NEW, OLD, SIMING, service)
            request = read.call_args.args
            self.assertEqual(request[:2], ("curl", "-qfsS"))
            self.assertIn("Cache-Control: no-cache", request)
            self.assertTrue(request[-1].startswith(base + "ref/heads/main?check="))
            self.assertEqual([c.args for c in live.call_args_list], [("world-xmu",), (service,)])

    def test_preparation_pins_one_direct_commit_and_checks_the_observed_remote(self):
        with patch.object(tx, "local") as read, patch.object(tx, "live", return_value=OLD):
            for service, parent, remote in [(tx.SERVICE, SIMING, SIMING), (tx.SIMING, OLD, SIMING),
                                             (tx.SIMING, SIMING + " " + OLD, SIMING), (tx.SIMING, SIMING, NEW)]:
                read.side_effect = [NEW, "", parent, remote + "\trefs/heads/main"]
                with self.assertRaises(ValueError):
                    tx.check_pins(NEW, OLD, OLD, service, push_from=SIMING)
            read.side_effect = [NEW, "", SIMING, SIMING + "\trefs/heads/main"]
            tx.check_pins(NEW, OLD, OLD, tx.SIMING, push_from=SIMING)
            read.side_effect = [NEW, "", SIMING + "\trefs/heads/main"]
            with self.assertRaisesRegex(ValueError, "GitHub main"):
                tx.check_pins(NEW, OLD, OLD, tx.SIMING)

    def test_git_is_default_and_api_options_are_scoped_to_their_service(self):
        for service, flags in [
            ("world-suzhou-nju", {}),
            (tx.MINGDE, {}),
            ("world-suzhou-nju", {"WORLD_MINGDE_GITHUB_API": "1"}),
            (tx.MINGDE, {"WORLD_NJU_GITHUB_API": "1"}),
            ("world-suzhou", {"WORLD_NJU_GITHUB_API": "1"}),
            (tx.SERVICE, {"WORLD_NJU_GITHUB_API": "1", "WORLD_MINGDE_GITHUB_API": "1"}),
        ]:
            with self.subTest(service=service, flags=flags), patch.dict(os.environ, flags, clear=True), \
                    patch.object(tx, "local") as read, patch.object(tx, "live", return_value=SIMING):
                read.side_effect = [NEW, "", NEW + "\trefs/heads/main"]
                tx.check_pins(NEW, "none", SIMING, service)
                self.assertEqual(read.call_args.args[:2], ("git", "ls-remote"))

    def test_private_journal_distinguishes_receipts_failures_and_ambiguous_replies(self):
        release, receipt = "RELEASE_OK " + NEW, "RECEIPT_OK " + self.d.sha
        for operation, reply, ok in [
            ("status", "Enable succeeded", False), ("status", "CURRENT none\nLOCK idle\nSTAGE_ABSENT", True),
            ("status", "CURRENT none\nLOCK busy\nMISSING 0\nSTATUS_OK", True),
            ("status", "CURRENT none\nSTATUS_OK", False),
            ("status", "MISSING 0\nSTATUS_OK", False), ("activate", release, False),
            ("activate", "prefix" + release + "\n" + receipt, False),
            ("activate", release + "\nRECEIPT_OK " + "0" * 64, False),
            ("activate", subprocess.CalledProcessError(1, "ssh"), False),
            ("activate", release + "\n" + receipt, True),
        ]:
            def send(path):
                self.assertEqual(self.states()[-1], "in_flight")
                self.assertEqual(path.read_text(), "PRIVATE_SCRIPT")
                if isinstance(reply, Exception):
                    raise reply
                return reply

            markers = [] if operation == "status" else [release, receipt]
            with patch.dict(tx.COMMON, remote=send), redirect_stdout(io.StringIO()):
                args = self.d, self.journal, operation, "PRIVATE_SCRIPT", markers
                if ok:
                    tx.dispatch(*args)
                else:
                    with self.assertRaises((ValueError, subprocess.CalledProcessError)):
                        tx.dispatch(*args)
            self.assertEqual(self.states()[-2:], ["in_flight", "confirmed" if ok else "uncertain"])
        self.assertEqual(self.journal.stat().st_mode & 0o777, 0o600)
        self.assertNotIn("PRIVATE_SCRIPT", self.journal.read_text())

    def test_unsafe_journals_stop_before_dispatch(self):
        target = self.root / "other"
        target.write_text("unchanged")
        upload = Mock()
        with patch.dict(tx.COMMON, remote=upload), redirect_stdout(io.StringIO()):
            for kind in ("symlink", "hardlink", "public"):
                if kind == "symlink":
                    self.journal.symlink_to(target)
                elif kind == "hardlink":
                    os.link(target, self.journal)
                else:
                    self.journal.touch()
                    self.journal.chmod(0o644)
                with self.assertRaises((ValueError, OSError)):
                    tx.dispatch(self.d, self.journal, "status", "body", [])
                self.journal.unlink()
        upload.assert_not_called()
        self.assertEqual(target.read_text(), "unchanged")

    def test_cpu_requires_both_azure_measurements(self):
        env = dict(AZURE_SUBSCRIPTION_ID="test", AZURE_RESOURCE_GROUP="vm-world-leikunx_group")
        stamp = datetime.now(timezone.utc).isoformat()
        with patch.dict(os.environ, env), redirect_stdout(io.StringIO()):
            for sample in ({"maximum": 2}, {"average": 1}, {"maximum": 1, "average": 2}):
                with patch.object(tx, "local", return_value=json.dumps([dict(sample, timeStamp=stamp)])):
                    with self.assertRaisesRegex(ValueError, "CPU metrics"):
                        tx.cpu()


RX = tx.RX
TX = vars(tx)
SHA = tx.digest


def plan(data, service):
    return dict(action="stage", revision="a" * 40, previous="b" * 40,
                siming=("b" if service == tx.SIMING else "c") * 40, service=service,
                id="1" * 24, site=SHA(b"site"), digest=SHA(data), size=len(data)), None


class Review(unittest.TestCase):
    def test_inventory_and_limits(self):
        inventory = json.loads((tx.ROOT / "nginx-routing/production.json").read_bytes())
        self.assertEqual(set(RX["SERVICES"]), set(inventory["services"]))
        self.assertEqual(RX["BLOCK"], tx.PART)
        for service in RX["SERVICES"]:
            target = RX["Target"](service)
            self.assertEqual(target.host, inventory["services"][service]["hostname"])
            site = tx.ROOT / "nginx-routing/nginx/sites-available" / target.host
            self.assertEqual(tx.reviewed_site(target), SHA(site.read_bytes()))
            job, _ = plan(b"stage", service=service)
            self.assertEqual(RX["validate"](dict(job, size=134217728)).name, service)
            for size in (0, True, 134217729):
                with self.assertRaisesRegex(ValueError, "object size"):
                    RX["validate"](dict(job, size=size))

    def test_every_release_unit_uses_the_same_single_cpu_limit(self):
        with tempfile.TemporaryDirectory() as tmp:
            for service in tx.APPROVED:
                with self.subTest(service=service):
                    path = Path(tmp) / f"{service}-{NEW}.tar.gz"
                    path.write_bytes(b"fixture")
                    path.with_name(path.name + ".sha256").write_text(f"{digest(b'fixture')}  {path.name}\n")
                    if service == tx.SIMING:
                        release = tx.XMU["Release"](path, NEW, OLD)
                        commands = [release.status(), release.activate()[0], release.clean()[0],
                                    release.prepare()[0][-1]]
                    else:
                        release = tx.Delivery(path, NEW, OLD, SIMING, service)
                        commands = [release.status(), release.activate()]
                    for command in commands:
                        self.assertEqual(command.count("CPUQuota="), 1)
                        self.assertIn("-p CPUQuota=80% -p Nice=19 -p IOSchedulingClass=idle", command)

    def test_separate_tool_and_release_require_matching_clean_checkouts(self):
        target = RX["Target"]("world-suzhou")
        root = TX["ROOT"]
        with tempfile.TemporaryDirectory() as tmp:
            checkout = Path(tmp).resolve()
            dirty = set()
            def local(*args):
                self.assertEqual(args[:2], ("git", "-C"))
                if args[3] == "rev-parse":
                    return args[2]
                self.assertEqual(args[3], "status")
                return "modified" if Path(args[2]) in dirty else ""
            with patch.dict(TX, local=local), \
                    patch.dict(TX["check_checkout"].__globals__, reviewed_site=lambda *_: "site"):
                self.assertEqual(TX["check_checkout"](checkout, target), "site")
                for directory in (root, checkout):
                    dirty.add(directory)
                    with self.assertRaisesRegex(ValueError, "clean"):
                        TX["check_checkout"](checkout, target)
                    dirty.clear()
            with patch.dict(TX, local=local), \
                    patch.dict(TX["check_checkout"].__globals__, reviewed_site=lambda _, folder=root: str(folder)):
                with self.assertRaisesRegex(ValueError, "disagree"):
                    TX["check_checkout"](checkout, target)

    def test_selected_service_controls_load_threshold_and_release_pin(self):
        for name in RX["SERVICES"]:
            job, _ = plan(b"abcde", service=name)
            calls = []
            checkout = Path("/verified-release")
            def pins(revision, previous, siming, service, **kwargs):
                calls.append((revision, previous, siming, service, kwargs["checkout"]))
            with patch.dict(TX, check_pins=pins, local=lambda *_: "",
                            cpu=lambda: calls.append("city")), \
                    patch.dict(TX["XMU"], cpu=lambda: calls.append("siming")):
                TX["healthy"](job, checkout)
            self.assertEqual(calls, [(job["revision"], job["previous"], job["siming"], name, checkout),
                                     "siming" if name == "world-xmu" else "city"])

    def test_import_pins_previous_site_and_checks_candidate_separately(self):
        for name in RX["SERVICES"]:
            with self.subTest(service=name):
                self.check_sites(name)

    def check_sites(self, name):
        target = RX["Target"](name)
        site = "nginx-routing/nginx/sites-available/" + target.host
        selected = (tx.ROOT / site).read_bytes()
        old = b"earlier config"
        with patch.object(subprocess, "check_output", return_value=old) as read:
            self.assertEqual(tx.staging_site(target, tx.ROOT, OLD, SHA(selected)), SHA(old))
            read.assert_called_once_with(["git", "-C", str(tx.ROOT), "--no-replace-objects", "cat-file", "blob", OLD + ":" + site],
                                         timeout=30)
            if name == tx.SIMING:
                with self.assertRaisesRegex(ValueError, "site revision"):
                    tx.staging_site(target, tx.ROOT, "none", SHA(selected))
            else:
                self.assertEqual(tx.staging_site(target, tx.ROOT, "none", SHA(selected)), SHA(selected))
            self.assertEqual(read.call_count, 1)
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder) / f"{name}-{NEW}.tar.gz"
            for configs in ([selected], [old], [], [selected, selected]):
                with tarfile.open(path, "w:gz") as out:
                    def add(name, data):
                        info = tarfile.TarInfo(name)
                        info.size = len(data)
                        out.addfile(info, io.BytesIO(data))
                    add("release/package.json", json.dumps({"name": name}).encode())
                    add("release/version.json", json.dumps({"commitId": NEW}).encode())
                    for data in configs:
                        add("deploy/" + target.host, data)
                path.with_name(path.name + ".sha256").write_text(f"{SHA(path.read_bytes())}  {path.name}\n")
                args = (path, name, NEW, OLD, OLD)
                if configs == [selected]:
                    self.assertEqual(tx.reviewed_archive(*args), path.read_bytes())
                else:
                    with self.assertRaisesRegex(ValueError, "archive site"):
                        tx.reviewed_archive(*args)

    def test_renamed_archive_cannot_cross_service_or_revision(self):
        service = "world-suzhou"
        revision = "a" * 40
        with tempfile.TemporaryDirectory() as folder:
            archive = Path(folder) / f"{service}-{revision}.tar.gz"
            args = (archive, service, revision, "b" * 40, "c" * 40)
            for name, pin in [(service, revision), (service, "b" * 40), ("world-changsha", revision)]:
                with tarfile.open(archive, "w:gz") as out:
                    for key, obj in [("package", {"name": name}), ("version", {"commitId": pin})]:
                        data = json.dumps(obj).encode()
                        item = tarfile.TarInfo("release/" + key + ".json")
                        item.size = len(data)
                        out.addfile(item, io.BytesIO(data))
                    host = service + ".leikunx.com"
                    data = (tx.ROOT / "nginx-routing/nginx/sites-available" / host).read_bytes()
                    item = tarfile.TarInfo("deploy/" + host)
                    item.size = len(data)
                    out.addfile(item, io.BytesIO(data))
                digest = SHA(archive.read_bytes())
                archive.with_name(archive.name + ".sha256").write_text(f"{digest}  {archive.name}\n")
                if name == service and pin == revision:
                    self.assertEqual(TX["reviewed_archive"](*args), archive.read_bytes())
                else:
                    with self.assertRaisesRegex(ValueError, "Wrong archive"):
                        TX["reviewed_archive"](*args)

    def test_guest_requires_matching_service_link_site_receipt_and_active_release(self):
        job, _ = plan(b"abcdefgh", service="world-suzhou")
        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder).resolve()
            sites, links, releases = (root / name for name in ("sites", "links", "releases"))
            sites.mkdir()
            links.mkdir()
            for service, pin in [(job["service"], job["previous"]), ("world-xmu", job["siming"])]:
                release = releases / service / pin
                release.mkdir(parents=True)
                (release / "version.json").write_text(json.dumps({"commitId": pin}))
                (links / service).symlink_to(release)
            host = job["service"] + ".leikunx.com"
            receipt = releases / job["service"] / ".deploy" / job["previous"]
            receipt.mkdir(parents=True)
            (receipt / "archive.sha256").write_text("d" * 64 + "\n")
            (receipt / host).write_bytes(b"site")
            (sites / host).write_bytes(b"site")
            with patch.dict(RX["pins"].__globals__, RELEASES=releases, LINKS=links, SITES=sites,
                            command=lambda *_: None):
                RX["pins"](job)
                with self.assertRaises(ValueError):
                    RX["pins"]({**job, "previous": "e" * 40})
                (sites / host).write_bytes(b"changed")
                with self.assertRaisesRegex(ValueError, "differs"):
                    RX["pins"](job)
                (sites / host).write_bytes(b"site")
                (receipt / "archive.sha256").write_text("incomplete")
                with self.assertRaisesRegex(ValueError, "receipt"):
                    RX["pins"](job)


    def test_new_site_requires_an_empty_base_and_an_exact_challenge_site(self):
        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder).resolve()
            sites, links, releases = (root / name for name in ("sites", "links", "releases"))
            sites.mkdir()
            links.mkdir()
            job, _ = plan(b"new", service="world-ujs")
            job["previous"] = "none"
            base = releases / job["service"]
            base.mkdir(parents=True)
            siming = releases / "world-xmu" / job["siming"]
            siming.mkdir(parents=True)
            (siming / "version.json").write_text(json.dumps({"commitId": job["siming"]}))
            (links / "world-xmu").symlink_to(siming)
            host = job["service"] + ".leikunx.com"
            site = sites / host
            gate = ("server {\nlisten 80;\nlisten [::]:80;\nserver_name " + host + ";\n"
                    "if ($host != " + host + ") { return 404; }\n"
                    "location ^~ /.well-known/acme-challenge/ { root /var/www/acme; }\n"
                    "location / { return 404; }\n}\n")
            with patch.dict(RX["pins"].__globals__, RELEASES=releases, LINKS=links, SITES=sites,
                            command=lambda *_: None):
                for contents in (gate.replace(host, "another.example"), gate + "listen 443;"):
                    site.write_text(contents)
                    with self.assertRaisesRegex(ValueError, "challenge"):
                        RX["pins"](job)
                site.write_text(gate)
                RX["pins"](job)
                (base / ".deploy").mkdir()
                with self.assertRaisesRegex(ValueError, "First install"):
                    RX["pins"](job)


if __name__ == "__main__":
    unittest.main()
