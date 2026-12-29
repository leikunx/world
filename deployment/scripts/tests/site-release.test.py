"""Real CLI, native archives, pipes, SQLite and host lock. No cloud or host commands."""
from contextlib import ExitStack, redirect_stdout
import fcntl
import gzip
import io
import json
import os
from pathlib import Path
import runpy
import shlex
import shutil
import sqlite3
import subprocess
import sys
import tempfile
from textwrap import indent
from types import SimpleNamespace
import unittest
from unittest.mock import patch, Mock

TESTS = Path(__file__).resolve().parent
SCRIPTS, ROOT = TESTS.parent, TESTS.parents[2]
XMU = runpy.run_path(str(TESTS / "receive-release.test.py"))
CITY = runpy.run_path(str(TESTS / "city-release.test.py"))
REVIEW = runpy.run_path(str(SCRIPTS / "site-review.py"))
GUEST = REVIEW["GUEST"]
sha, canonical = GUEST["sha"], GUEST["canonical"]
OWNERS = ("world-xmu", "world-suzhou")
PRIOR = "c" * 40

# Inject only into a private, fixture Git repo before computing its tool digest.
# All host paths and external commands terminate at the test directory.
SIMULATOR = r'''
ROOT = Path(FIXTURE)
ETC, DATA = ROOT / "etc", ROOT / "var/lib"
CORE["LOCK"] = ROOT / "lock"
STAGE.update(RELEASES=ROOT / "releases", LINKS=ROOT / "links", cpu=lambda: None)
time.sleep = lambda _: None

def event(*parts):
    with (ROOT / "events").open("a") as out:
        print(*parts, file=out)

def fail(what):
    f = ROOT / "fault"
    if f.exists() and f.read_text() == what:
        f.unlink()
        raise ValueError("simulated " + what)

def workers():
    return ("2" if (ROOT / "newmaster").exists() else "1"), {(ROOT / "worker").read_text()}

def run(*args):
    event(*args)
    if args[:2] == ("systemctl", "show"):
        key, unit = args[3], args[5]
        if key == "NeedDaemonReload":
            return "yes" if (ROOT / "pending").exists() else "no"
        return {"FragmentPath": str(ETC / "systemd/system" / unit), "DropInPaths": ""}[key]
    if args[:2] == ("systemctl", "is-active"):
        return ""
    if args == ("nginx", "-t"):
        if tx.site.read_bytes() != (ROOT / "initial").read_bytes():
            fail("invalid")
    elif args == ("systemctl", "reload", "nginx"):
        fail("reload")
        fault = ROOT / "fault"
        if fault.exists() and fault.read_text() == "stale":
            fault.unlink()
        else:
            if fault.exists() and fault.read_text() == "newmaster":
                fault.rename(ROOT / "newmaster")
            (ROOT / "worker").write_text(workers()[1].pop() + "1")
            (ROOT / "served").write_bytes(tx.site.read_bytes())
    elif args[:2] == ("systemctl", "restart"):
        assert set(args[2:]) == set(tx.layout["units"])
        fail("restart")
        (ROOT / "running").write_text(tx.current.readlink().name)
    else:
        raise AssertionError(args)

def check_only(args, **options):
    assert args == ["/bin/bash", str(tx.installer), args[2], args[2], str(tx.fd), "--check-site"]
    assert options["pass_fds"] == (tx.fd,) and options["stdin"] == subprocess.DEVNULL
    assert args[2] == tx.current.readlink().name == (ROOT / "running").read_text()
    assert tx.site.read_bytes() == (ROOT / "served").read_bytes()
    event("verify", args[2])
    if args[2] == tx.new:
        fail("backend")
        fail("companion")
        if (ROOT / "broken").exists():
            (ROOT / "fault").write_text("restart")
            raise ValueError("persistent failure")
    return subprocess.CompletedProcess(args, 0, "SITE_CHECKS " + args[2] + "\n")
subprocess.run = check_only
'''


def replace_option(args, key, value):
    result = list(args)
    result[result.index(key) + 1] = value
    return result


def tab_asset(revision):
    data = f'export default "{revision}"\n'.encode()
    return Path("dist/client/assets/tab-" + sha(data)[:8] + ".js"), data


def write(path, data):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(data)
    return path


def git(root, *args):
    return subprocess.check_output(["git", *args], cwd=root, text=True, stderr=subprocess.PIPE).strip()


class Fixture:
    def __init__(self, base, owner, *, changed=True):
        self.base = base
        base.mkdir()
        self.host = base / "guest"
        self.repo = repo = base / "repo"
        self.scripts = scripts = repo / "deployment/scripts"
        scripts.mkdir(parents=True)
        self.owner = owner
        self.name = owner + ".leikunx.com"
        self.direct = owner == OWNERS[0]
        self.prior = PRIOR if self.direct else "none"
        for file in SCRIPTS.iterdir():
            if file.suffix in (".py", ".sh"):
                shutil.copy2(file, scripts / file.name)
        # The isolated executable cannot call systemd, curl or Nginx.
        guest = scripts / "site-guest.py"
        marker = 'if __name__ == "__main__":'
        source = guest.read_text()
        assert source.count(marker) == 1 and source.count("os.geteuid() == 0") == 1
        guest.write_text(source.replace(marker, marker + "\n" + indent(SIMULATOR.replace("FIXTURE", repr(str(self.host))), "    "))
                         .replace("os.geteuid() == 0", "True"))
        shutil.copytree(ROOT / "nginx-routing", repo / "nginx-routing", symlinks=True)
        self.deploy = runpy.run_path(str(scripts / "deploy-blob.py"))
        self.ctl = self.deploy["CONTROL"]
        native = self.deploy["XMU"]["Release"] if self.direct else self.ctl["Delivery"]
        self.layout, files, _ = REVIEW["sources"](SimpleNamespace(
            service=owner, receivers=lambda: native.receivers(SimpleNamespace(service=owner))))
        files[self.layout["installer"]] = "deployment/scripts/" + self.layout["source"]
        self.controls = {name: (repo / file).read_bytes() for name, file in files.items()}
        site = repo / files[self.name]
        installer = repo / files[self.layout["installer"]]
        # The old app cannot understand --check-site and lacks a new required backend.
        if changed:
            site.write_bytes(self.controls[self.name].replace(b"client_max_body_size 8k;",
                                                              b"client_max_body_size 7k;", 1))
            assert site.read_bytes() != self.controls[self.name]
        installer.write_text("#!/bin/bash\nexit 97\n")
        self.original = {**self.controls, self.name: site.read_bytes(), self.layout["installer"]: installer.read_bytes()}
        git(repo, "init", "-q", "--initial-branch=main")
        self.old = self.commit("old")
        site.write_bytes(self.controls[self.name])
        installer.write_bytes(self.controls[self.layout["installer"]])
        self.new = self.commit("candidate")
        self.siming = self.old if self.direct else "d" * 40
        self.archive = base / f"{owner}-{self.new}.tar.gz"
        self.plan = base / "plan.json"
        self.records = {role: base / (role + ".md") for role in ("quality", "producer")}
        self.old_dir = base / "replay"
        previous = self.payload(self.old, self.original)
        previous.pop("release/source-code/backend-service/accounts.ts", None)
        for key, data in previous.items():
            write(self.old_dir / key, data)
        self.old_sha = sha(XMU["archive"](previous))
        self.manifest = GUEST["CORE"]["manifest"]({k: sha(v) for k, v in previous.items()})
        write(self.old_dir / "deploy/SHA256SUMS", self.manifest)
        write(self.old_dir / "deploy/archive.sha256", (self.old_sha + "\n").encode())
        new = self.payload(self.new, self.controls)
        reuse = [next(k for k in new if k.startswith("release/dist/client/assets/") and k.endswith(".js"))]
        data = XMU["archive"](new, reuse=reuse)
        write(self.archive, data)
        write(base / (self.archive.name + ".sha256"), f"{sha(data)}  {self.archive.name}\n".encode())
        for name in ("package", "receiver", "browser"):
            write(base / "checks" / (name + ".log"), b"offline fixture")
        self.patch = REVIEW["REVIEW"]["scope"](repo, self.old, self.new, "main")
        if self.direct:
            args = SimpleNamespace(release_checkout=repo, previous=self.old, revision=self.new,
                                   archive=self.archive, reviewed_main="main")
            receipt = REVIEW["REVIEW"]["build_identity"](args, sha(data), self.patch)
            write(base / (self.archive.name + ".checks.json"), canonical(receipt))
        self.target = ["--service", owner, "--previous", self.old, "--revision", self.new, "--siming", self.siming,
                       "--archive", str(self.archive), "--release-checkout", str(repo)]
        self.scope = [*self.target, "--site-change", self.name, "--reviewed-main", "main",
                      "--installed-archive", self.old_sha, "--installed-manifest", sha(self.manifest),
                      "--installed-prior", self.prior, "--baseline-service", str(self.old_dir / "release")]
        self.common = [*self.scope, "--site-plan", str(self.plan), "--quality-record", str(self.records["quality"]),
                       "--producer-record", str(self.records["producer"])]
        if not changed:
            return
        self.cli([*self.scope, "--write-site-plan", str(self.plan)])
        self.approve()
        self.native, self.spec, self.review = self.planned()

    def commit(self, message):
        git(self.repo, "add", "-A")
        git(self.repo, "commit", "-qm", message)
        return git(self.repo, "rev-parse", "HEAD")

    def payload(self, revision, controls):
        if self.direct:
            files = XMU["payload"]()
            files["release/source-code/backend-service/store.ts"] = b'const db = "game.sqlite"'
        else:
            files = CITY["fixture"](CITY["City"](self.owner))
        version = json.loads(files["release/version.json"])
        version.update(version=revision[:12], commitId=revision, githubLink="https://github.com/leikunx/world/commit/" + revision)
        files["release/version.json"] = canonical(version)
        files.update({"deploy/" + k: v for k, v in controls.items()})
        asset, data = tab_asset(revision)
        key = "release/" + asset.as_posix()
        files.update({key: data, key + ".gz": gzip.compress(data, mtime=0), key + ".br": b"fixture"})
        return files

    def cli(self, args, ok=True):
        result = subprocess.run([sys.executable, "-IB", str(self.scripts / "deploy-blob.py"), *args],
                                cwd=self.repo, text=True, capture_output=True, timeout=45)
        if (result.returncode == 0) != ok:
            raise AssertionError(result.stdout + result.stderr)
        return result.stdout if ok else result.stderr

    def approve(self):
        for role, path in self.records.items():
            line = f"{self.old} {self.new} {self.patch}"
            original = f"SIMING_REVIEW {role} PASS {line}\n" if self.direct else ""
            path.write_text("# Local fixture only\n" + original +
                            f"SITE_REVIEW {role} PASS {self.owner} {self.name} {line} {sha(self.plan.read_bytes())}\n")

    def planned(self):
        prepared = []
        def capture(args):
            native, spec = self.deploy["plan"](args)
            prepared.append((native, spec, args.review))
            return native, spec
        with patch.dict(self.deploy["main"].__globals__, plan=capture), \
                patch.object(sys, "argv", ["deploy-blob", *self.common]), redirect_stdout(io.StringIO()):
            self.deploy["main"]()
        return prepared[0]

    def reset(self):
        root = self.host
        if root.exists():
            shutil.rmtree(root)
        self.base_dir = root / "releases" / self.owner
        self.meta = self.base_dir / ".deploy"
        self.ledger = self.meta / (".site-" + self.new)
        self.current = root / "links" / self.owner
        self.previous = self.current.with_name(self.owner + "-previous")
        self.current.parent.mkdir(parents=True)
        shutil.copytree(self.old_dir / "release", self.base_dir / self.old)
        shutil.copytree(self.old_dir / "deploy", self.meta / self.old)
        self.current.symlink_to(self.base_dir / self.old)
        if self.direct:
            write(self.base_dir / self.prior / "version.json", canonical({"commitId": self.prior}))
            asset, data = tab_asset(self.prior)
            write(self.base_dir / self.prior / asset, data)
            self.previous.symlink_to(self.base_dir / self.prior)
        else:
            write(root / "releases/world-xmu" / self.siming / "version.json", canonical({"commitId": self.siming}))
            (root / "links/world-xmu").symlink_to(root / "releases/world-xmu" / self.siming)
        etc = root / "etc"
        self.site = write(etc / "nginx/sites-available" / self.name, self.original[self.name])
        self.site.chmod(0o644)
        enabled = etc / "nginx/sites-enabled" / self.name
        enabled.parent.mkdir()
        enabled.symlink_to(self.site)
        self.protected = [write(etc / "nginx/sites-available/unrelated", b"unchanged"),
                          write(etc / "letsencrypt/live" / self.name / "fullchain.pem", b"certificate"),
                          write(etc / "letsencrypt/renewal-hooks/deploy" / self.owner,
                                self.original[self.layout["hook"]]),
                          write(etc / "systemd/system/world-blob-pull.service", b"private receiver"),
                          write(etc / "letsencrypt/live" / self.name / "privkey.pem", b"fixture"),
                          write(root / "var/www" / self.owner / "proof", b"fixture")]
        for unit in self.layout["units"]:
            self.protected.append(write(etc / "systemd/system" / unit, self.original[unit]))
        write(root / "worker", b"1")
        write(root / "initial", self.site.read_bytes())
        write(root / "served", self.site.read_bytes())
        write(root / "running", self.old.encode())
        self.db = root / "var/lib" / self.owner / "game.sqlite"
        self.db.parent.mkdir(parents=True)
        if self.direct:
            con = sqlite3.connect(self.db)
            con.execute("create table saves(id integer)")
            con.commit()
            con.close()
        self.stage = self.base_dir / ((".staged-" if self.direct else ".transfer-") + self.native.sha)
        self.stage.mkdir(mode=0o700)
        for index, part in enumerate(self.native.parts):
            write(self.stage / f"{index:04}", part).chmod(0o600)
        self.tools = root / "tools"
        self.tools.mkdir()
        for name in ("base64", "sha256sum", "mktemp", "rm", "rmdir"):
            (self.tools / name).symlink_to(shutil.which(name))
        (self.tools / "python3").symlink_to(sys.executable)

    def local_channel(self, *args, prepare=None, **kwargs):
        command, request, markers, pin = (prepare or self.review.prepare)(*args, **kwargs)
        assert "CPUQuota=80%" in command[-1] and "StrictHostKeyChecking=yes" in command
        assert "ACTIVATE " not in request
        if not kwargs.get("rollback"):
            assert "flock -n 8" in request
        body = shlex.split(request)[3]
        marker = "work=$(mktemp -d"
        body = marker + body.split(marker, 1)[1]
        # Only decode the exact generated payload and run its isolated guest.
        assert "/srv/world" not in body and "systemctl" not in body and "sudo" not in body
        sandbox = f"set -euo pipefail\numask 077\nexport PATH={shlex.quote(str(self.tools))}\n"
        sandbox += f"base={shlex.quote(str(self.base_dir))}\nstage={shlex.quote(str(self.stage))}\n"
        sandbox += 'cd "$base"\n' if kwargs.get("rollback") else 'cd "$stage"\n'
        return ["/bin/bash", "-s"], "exec /bin/bash -c " + shlex.quote(sandbox + body) + "\n", markers, pin

    def execute(self, *, rollback=False, fault="", decision="ok", ready=None):
        if fault:
            (self.host / "fault").write_text(fault)
        command, request, markers, pin = self.local_channel(rollback=rollback)
        with subprocess.Popen(command, text=True, stdin=subprocess.PIPE, stdout=subprocess.PIPE,
                              stderr=subprocess.PIPE) as process:
            process.stdin.write(request)
            process.stdin.flush()
            first = process.stdout.readline()
            if first.startswith("SITE_CHECKS "):
                assert first == "SITE_CHECKS " + self.old + "\n"
                first = process.stdout.readline()
            if first.startswith("READY_FOR_MAIN"):
                assert first == f"READY_FOR_MAIN {pin}\n"
                if ready:
                    ready()
                answer = f"ACTIVATE {pin}\n"
                if decision == "lost":
                    process.stdout.close()
                    process.stdin.write(answer)
                    process.stdin.close()
                    return process.wait(timeout=20), process.stderr.read()
                if decision != "ok":
                    answer = {"eof": "", "truncated": answer[:-1], "wrong": "ACTIVATE bad\n",
                              "duplicate": answer * 2}[decision]
                process.stdin.write(answer)
            stdout, stderr = process.communicate(timeout=20)
            if not process.returncode:
                assert all(stdout.splitlines().count(m) == 1 for m in markers)
            return process.returncode, first + stdout + stderr

    def protected_snapshot(self):
        return [(p.stat().st_ino, p.stat().st_mode, p.stat().st_mtime_ns, p.read_bytes()) for p in self.protected]

    def state(self):
        return json.loads((self.ledger / "state.json").read_text())["state"]


class SiteTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        temp = tempfile.TemporaryDirectory()
        cls.addClassCleanup(temp.cleanup)
        cls.root = Path(temp.name).resolve()
        cls.addClassCleanup(os.umask, os.umask(0o022))
        env = {k: v for k, v in os.environ.items() if not k.startswith(("GIT_", "AZURE_", "WORLD_"))}
        env.update(GIT_ALLOW_PROTOCOL="file", GIT_CONFIG_NOSYSTEM="1", GIT_CONFIG_GLOBAL=os.devnull,
                   GIT_AUTHOR_NAME="Local Fixture", GIT_COMMITTER_NAME="Local Fixture",
                   GIT_AUTHOR_EMAIL="fixture@example.invalid", GIT_COMMITTER_EMAIL="fixture@example.invalid")
        context = patch.dict(os.environ, env, clear=True)
        context.start()
        cls.addClassCleanup(context.stop)
        cls.fixtures = [Fixture(cls.root / name, name) for name in OWNERS]

    def assert_live(self, f, active, prior):
        self.assertEqual(f.current.readlink(), f.base_dir / active)
        if prior == "none":
            self.assertFalse(os.path.lexists(f.previous))
        else:
            self.assertEqual(f.previous.readlink(), f.base_dir / prior)
        self.assertEqual((f.host / "running").read_text(), active)
        self.assertEqual(f.site.read_bytes(), (f.meta / active / f.name).read_bytes())
        self.assertEqual(f.site.read_bytes(), (f.host / "served").read_bytes())

    def test_two_real_native_packages_upgrade_and_withdraw(self):
        for f in self.fixtures:
            with self.subTest(owner=f.owner):
                f.reset()
                before = f.protected_snapshot()
                self.assertIn("Offline only", f.cli(f.common))
                code, out = f.execute(ready=lambda: self.assert_live(f, f.old, f.prior))
                self.assertEqual(code, 0, out)
                self.assert_live(f, f.new, f.old if f.direct else "none")
                self.assertEqual(f.state(), "active")
                self.assertEqual(before, f.protected_snapshot())
                code, out = f.execute(rollback=True)
                self.assertEqual(code, 0, out)
                self.assert_live(f, f.old, "none")
                self.assertEqual(f.state(), "rolled_back")
                self.assertEqual(before, f.protected_snapshot())
                self.assertTrue((f.base_dir / f.new).is_dir())
                self.assertNotEqual(f.execute(rollback=True)[0], 0)

    def test_retained_client_files_links_and_exact_rollback_target(self):
        # Check the installed trees and link resolution only. The browser and
        # real Nginx still need the candidate's application-specific route tests.
        for f in self.fixtures:
            def retained(revision):
                asset, data = tab_asset(revision)
                root = f.base_dir / revision
                self.assertEqual((root / asset).read_bytes(), data)
                if revision != f.prior:
                    manifest = (f.meta / revision / "SHA256SUMS").read_bytes()
                    self.assertIn(f"{sha(data)}  release/{asset.as_posix()}\n".encode(), manifest)
                    self.assertEqual(sha(manifest), f.review.site_plan["releases"][revision]["manifest"])
                return root.stat().st_ino, (root / asset).stat().st_ino

            old, old_data = tab_asset(f.old)
            new, new_data = tab_asset(f.new)
            for fault in ("", "backend"):
                with self.subTest(owner=f.owner, fault=fault):
                    f.reset()
                    before = {r: retained(r) for r in (f.old, f.prior) if r != "none"}
                    code, out = f.execute(fault=fault)
                    self.assertEqual(code == 0, not fault, out)
                    if fault:
                        self.assert_live(f, f.old, f.prior)
                    else:
                        self.assertEqual((f.current / new).read_bytes(), new_data)
                        self.assertFalse((f.current / old).exists())
                        if f.review.site_plan["fallback"]:
                            self.assertEqual((f.previous / old).read_bytes(), old_data)
                        else:
                            self.assertFalse(os.path.lexists(f.previous))
                        for link in (f.current, f.previous):
                            self.assertFalse((link / "dist/client/assets/absent-00000000.js").exists())
                        before[f.new] = retained(f.new)
                        code, out = f.execute(rollback=True)
                        self.assertEqual(code, 0, out)
                        self.assert_live(f, f.old, "none")
                    self.assertEqual((f.current / old).read_bytes(), old_data)
                    self.assertFalse((f.current / new).exists() or (f.previous / new).exists())
                    self.assertEqual(before, {r: retained(r) for r in before})
                    retained(f.new)
            f.reset()
            self.assertEqual(f.execute()[0], 0)
            (f.base_dir / f.old / old).write_bytes(b"damaged prior client")
            code, out = f.execute(rollback=True)
            self.assertNotEqual(code, 0, out)
            self.assertNotIn("READY_FOR_MAIN", out)
            self.assertEqual(f.current.readlink(), f.base_dir / f.new)

    def test_lost_reply_after_approval_finishes_or_restores_then_status_is_read_only(self):
        for f in self.fixtures:
            for fault in ("", "restart"):
                with self.subTest(owner=f.owner, fault=fault):
                    f.reset()
                    before = f.protected_snapshot()
                    f.execute(decision="lost", fault=fault)
                    state = "restored" if fault else "active"
                    self.assertEqual(f.state(), state)
                    self.assert_live(f, f.old if fault else f.new, f.prior if fault or not f.direct else f.old)
                    logs = f.base / ("status-" + state)
                    args = [*f.target, "--site-change", f.name, "--status", "--logs", str(logs)]
                    dispatch = Mock()

                    def remote(script):
                        source = script.read_text()
                        subprocess.run(["bash", "-n"], input=source, text=True, check=True)
                        self.assertNotRegex(source, "restart|reload|chmod|\\brm\\b|\\bmv\\b")
                        body, rest = source.split("<<'SITE_STATE'\n", 1)[1].split("\nSITE_STATE\n", 1)
                        body = body.replace("/etc/nginx/", str(f.host / "etc/nginx") + "/")
                        output = subprocess.check_output([sys.executable, "-IB", "-", f.base_dir, f.current],
                                                         input=body, text=True)
                        self.assertIn("SITE_STATUS_OK " + f.native.sha, rest)
                        return output + "SITE_STATUS_OK " + f.native.sha + "\n"

                    no = Mock(side_effect=AssertionError("Unexpected write during status"))
                    with patch.object(sys, "argv", ["deploy-blob", *args]), redirect_stdout(io.StringIO()), \
                            patch.dict(f.ctl["COMMON"], remote=remote), patch.dict(f.ctl, dispatch=dispatch), \
                            patch.dict(f.deploy["XMU"], dispatch=dispatch), patch.dict(f.deploy["TX"], run=no), \
                            patch.dict(f.deploy["STAGE"], import_cached=no):
                        f.deploy["main"]()
                    dispatch.assert_called_once()
                    self.assertEqual(dispatch.call_args.args[2], "status")
                    info = (logs / "site-status.txt").read_text()
                    self.assertIn(f"SITE_STATE {state} {f.review.proof_hash}", info)
                    self.assertIn(f"INSTALLED {f.old} {f.old_sha} {sha(f.manifest)}", info)
                    self.assertIn("SITE_SHA256 " + sha(f.site.read_bytes()), info)
                    self.assertEqual(f.protected_snapshot(), before)

    def test_declaration_or_missing_reviews_never_fall_through_to_an_upgrade(self):
        for f in self.fixtures:
            with self.subTest(owner=f.owner):
                self.assertIn("cannot change host controls", f.cli(f.target, ok=False))
                self.assertIn("both original", f.cli(f.common[:-2], ok=False))
                self.assertIn("explicit --site-change", f.cli(f.target + ["--site-plan", str(f.plan)], ok=False))
                for key in ("--service", "--site-change", "--previous", "--quality-record"):
                    self.assertIn("exactly once", f.cli(f.common + [key, f.common[f.common.index(key) + 1]], ok=False))
                self.assertIn("primary site", f.cli(replace_option(f.common, "--site-change", "foreign.example"), ok=False))
                self.assertIn("primary site", f.cli(f.common + ["--push-main-from", PRIOR], ok=False))
                self.assertIn("primary site", f.cli(replace_option(f.common, "--previous", "none"), ok=False))
                self.assertIn("both installed receipts", f.cli(replace_option(f.common, "--installed-manifest", "x"), ok=False))
                self.assertIn("differs from installed", f.cli(replace_option(f.common, "--installed-manifest", "f"*64), ok=False))
                self.assertIn("declaration differs", f.cli(replace_option(f.common, "--installed-archive", "e"*64), ok=False))
                with self.assertRaises(FileExistsError):
                    with f.plan.open("xb"):
                        pass

    def test_unchanged_controls_keep_the_native_route_and_reject_a_site_grant(self):
        for owner in OWNERS:
            f = Fixture(self.root / ("unchanged-" + owner), owner, changed=False)
            self.assertIn("Offline only", f.cli(f.target))
            if f.direct:
                for role, path in f.records.items():
                    path.write_text(f"SIMING_REVIEW {role} PASS {f.old} {f.new} {f.patch}\n")
                self.assertIn("Offline only", f.cli([*f.target, "--reviewed-main", "main", *f.common[-4:]]))
            self.assertIn("Only the declared site", f.cli([*f.scope, "--write-site-plan", str(f.plan)], ok=False))
            self.assertFalse(f.plan.exists())

    def test_both_originals_and_every_declaration_field_are_bound(self):
        for f in self.fixtures:
            plan = f.plan.read_bytes()
            proof = f.review.proof
            self.assertEqual(proof["plan"], sha(plan))
            for field in json.loads(plan):
                with self.subTest(field=field), self.assertRaisesRegex(ValueError, "declaration"):
                    f.plan.write_bytes(canonical({**json.loads(plan), field: "changed"}))
                    try:
                        f.review.evidence()
                    finally:
                        f.plan.write_bytes(plan)
            for role, path in f.records.items():
                original = path.read_text()
                for replacement in ("WITHDRAWN", original * 2, original.replace("SITE_REVIEW", "OTHER"),
                                    original.replace(f.name, "elsewhere"), original.replace(f.patch, "f"*64),
                                    original.replace(sha(plan), "0"*64), original.replace("PASS", "FAIL")):
                    with self.subTest(owner=f.owner, role=role), self.assertRaises(ValueError):
                        path.write_text(replacement)
                        try:
                            f.review.evidence()
                        finally:
                            path.write_text(original)
                path.write_text(original + "changed discussion\n")
                try:
                    self.assertNotEqual(f.review.evidence(), proof)
                finally:
                    path.write_text(original)
            if f.direct:
                original = f.records["quality"].read_text()
                f.records["quality"].write_text(original.replace("SIMING_REVIEW", "OLD"))
                try:
                    with self.assertRaisesRegex(ValueError, "quality"):
                        f.review.evidence()
                finally:
                    f.records["quality"].write_text(original)
            for path in (f.base / "checks/browser.log", f.archive, f.base / (f.archive.name + ".sha256")):
                original = path.read_bytes()
                path.write_bytes(b"drift")
                try:
                    with self.assertRaises(ValueError):
                        f.review.evidence()
                finally:
                    path.write_bytes(original)

    def test_approval_eof_wrong_duplicate_timeout_and_lock_are_pre_switch(self):
        f = self.fixtures[0]
        for answer in ("eof", "wrong", "duplicate", "truncated"):
            f.reset()
            before = f.protected_snapshot()
            code, out = f.execute(decision=answer)
            self.assertNotEqual(code, 0, out)
            self.assertIn("READY_FOR_MAIN", out)
            self.assert_live(f, f.old, f.prior)
            self.assertEqual(f.protected_snapshot(), before)
            self.assertEqual(f.state(), "prepared")
            self.assertFalse((f.ledger / "game.sqlite").exists())
            self.assertNotIn("restart", (f.host / "events").read_text())
            self.assertNotIn("reload nginx", (f.host / "events").read_text())
            self.assertNotEqual(f.execute()[0], 0)
        reader, writer = os.pipe()
        with os.fdopen(reader), os.fdopen(writer, "w"), redirect_stdout(io.StringIO()), \
                self.assertRaisesRegex(ValueError, "expired"):
            GUEST["decision"]("locked", fd=reader, timeout=0.01)
        f.reset()
        with (f.host / "lock").open("wb") as lock:
            fcntl.flock(lock, fcntl.LOCK_EX)
            code, out = f.execute()
            self.assertNotEqual(code, 0)
            self.assertNotIn("READY_FOR_MAIN", out)
        self.assertFalse(f.ledger.exists())
        self.assert_live(f, f.old, f.prior)

    def test_drift_before_and_after_approval_prevents_any_live_write(self):
        f = self.fixtures[0]
        def replace_link():
            f.previous.unlink()
            f.previous.symlink_to(f.base_dir / f.old)
        mutations = {
            "prior": replace_link,
            "unit": lambda: f.protected[-1].write_bytes(b"another unit"),
            "companion": lambda: f.protected[-2].write_bytes(b"another unit"),
            "hook": lambda: f.protected[2].write_bytes(b"foreign hook"),
            "old site": lambda: f.site.write_bytes(b"manually edited"),
            "site mode": lambda: f.site.chmod(0o600),
            "enabled link": lambda: (f.host / "etc/nginx/sites-enabled" / f.name).unlink(),
            "operation": lambda: (f.ledger / "state.json").write_text("{}"),
            "ledger access": lambda: f.ledger.chmod(0o755),
            "installed manifest": lambda: (f.meta / f.old / "SHA256SUMS").write_bytes(b"drift"),
            "old receipt": lambda: (f.meta / f.old / "archive.sha256").write_text("a"*64 + "\n"),
            "old service": lambda: (f.base_dir / f.old / "dist/client/index.html").write_bytes(b"old drift"),
            "pending unit": lambda: (f.host / "pending").touch(),
            "invalid database": lambda: f.db.write_bytes(b"invalid database"),
            "candidate installer": lambda: (f.meta / f.new / f.layout["installer"]).write_text("exit 0"),
            "candidate service": lambda: (f.base_dir / f.new / "dist/client/index.html").write_bytes(b"new drift"),
            "candidate site": lambda: (f.meta / f.new / f.name).write_text("drift"),
            "candidate receipt": lambda: (f.meta / f.new / "archive.sha256").write_text("d"*64 + "\n"),
        }
        for label, change in mutations.items():
            with self.subTest(label=label):
                f.reset()
                code, out = f.execute(ready=change)
                self.assertNotEqual(code, 0, out)
                self.assertIn("READY_FOR_MAIN", out)
                self.assertEqual(f.current.readlink(), f.base_dir / f.old)
                self.assertEqual((f.host / "running").read_text(), f.old)
                self.assertNotIn("restart", (f.host / "events").read_text())
                self.assertNotIn("reload nginx", (f.host / "events").read_text())
        for label in ("prior", "unit", "hook", "old site", "old receipt", "pending unit", "installed manifest"):
            f.reset()
            mutations[label]()
            code, out = f.execute()
            self.assertNotEqual(code, 0)
            self.assertNotIn("READY_FOR_MAIN", out)
        for damage in (lambda p: p.write_bytes(b"wrong"), lambda p: p.chmod(0o644),
                       lambda p: p.write_bytes(b"a" * p.stat().st_size), lambda p: p.parent.chmod(0o755),
                       lambda p: (p.parent / "9999").write_bytes(b"extra"),
                       lambda p: os.link(p, f.host / "copy")):
            f.reset()
            damage(f.stage / "0000")
            code, out = f.execute()
            self.assertNotEqual(code, 0)
            self.assertNotIn("READY_FOR_MAIN", out)
            self.assert_live(f, f.old, f.prior)

    def test_failure_paths_restore_only_this_site_and_both_links(self):
        f = self.fixtures[0]
        for fault in ("invalid", "reload", "stale", "newmaster", "restart", "backend", "companion"):
            with self.subTest(fault=fault):
                f.reset()
                before = f.protected_snapshot()
                code, out = f.execute(fault=fault)
                self.assertNotEqual(code, 0)
                self.assertIn("ROLLBACK_OK " + f.old, out)
                self.assertEqual(f.state(), "restored")
                self.assert_live(f, f.old, f.prior)
                self.assertEqual(f.protected_snapshot(), before)
                self.assertTrue((f.ledger / "game.sqlite").is_file())
                events = (f.host / "events").read_text()
                self.assertEqual(events.count("verify " + f.old), 2)
                self.assertNotIn("daemon-reload", events)
                if fault in ("invalid", "reload", "stale", "newmaster"):
                    self.assertNotIn("restart", events)
                if fault == "invalid":
                    self.assertNotIn("reload nginx", events)
        f.reset()
        (f.host / "broken").touch()
        code, out = f.execute()
        self.assertNotEqual(code, 0)
        self.assertIn("ROLLBACK_FAILED", out)
        self.assertNotIn("ROLLBACK_OK", out)
        self.assertEqual(f.state(), "recovery_failed")
        self.assertTrue((f.ledger / "game.sqlite").is_file())
        self.assertNotEqual(f.execute()[0], 0)

    def test_wal_backup_is_consistent_private_and_never_restored_over_live_saves(self):
        f = self.fixtures[0]
        f.reset()
        con = sqlite3.connect(f.db)
        try:
            self.assertEqual(con.execute("PRAGMA journal_mode=WAL").fetchone(), ("wal",))
            con.execute("INSERT INTO saves VALUES(17)")
            con.commit()
            self.assertTrue(f.db.with_name("game.sqlite-wal").is_file())
            code, out = f.execute()
            self.assertEqual(code, 0, out)
            saved = f.ledger / "game.sqlite"
            self.assertEqual(saved.stat().st_mode & 0o777, 0o600)
            db = sqlite3.connect(saved.as_uri() + "?mode=ro", uri=True)
            try:
                self.assertEqual(db.execute("SELECT * FROM saves").fetchall(), [(17,)])
            finally:
                db.close()
            con.execute("INSERT INTO saves VALUES(21)")
            con.commit()
            code, out = f.execute(rollback=True)
            self.assertEqual(code, 0, out)
            self.assertEqual(con.execute("SELECT * FROM saves").fetchall(), [(17,), (21,)])
            self.assert_live(f, f.old, "none")
        finally:
            con.close()

    def test_rollback_rechecks_receipt_backup_and_active_transaction(self):
        f = self.fixtures[0]
        for target in ("game.sqlite", "state.json"):
            f.reset()
            self.assertEqual(f.execute()[0], 0)
            (f.ledger / target).write_bytes(b"tampered")
            code, out = f.execute(rollback=True)
            self.assertNotEqual(code, 0)
            self.assertNotIn("READY_FOR_MAIN", out)
            self.assert_live(f, f.new, f.old)
        f.reset()
        self.assertEqual(f.execute()[0], 0)
        code, out = f.execute(rollback=True, fault="reload")
        self.assertNotEqual(code, 0)
        self.assertIn("ROLLBACK_OK " + f.new, out)
        self.assert_live(f, f.new, f.old)
        self.assertEqual(f.state(), "restored")

    def test_limits_and_ownership_for_every_registered_native_adapter(self):
        ctl = self.fixtures[0].ctl
        for owner in ctl["APPROVED"]:
            direct = owner == ctl["SIMING"]
            native = ctl["XMU"]["Release"] if direct else ctl["Delivery"]
            adapter = SimpleNamespace(service=owner, receivers=lambda: native.receivers(SimpleNamespace(service=owner)))
            layout, files, _ = REVIEW["sources"](adapter)
            doc = (ROOT / REVIEW["INVENTORY"]).read_bytes()
            row, aliases = REVIEW["inventory"](doc, layout, ctl["OWNERS"]["unique"])
            site = (ROOT / files[row["hostname"]]).read_bytes()
            boundary = REVIEW["site_boundary"](site, row["hostname"], [a["hostname"] for a in aliases])
            self.assertEqual(layout["service"], owner)
            self.assertEqual(layout["host"], row["hostname"])
            self.assertTrue(boundary[1])
            self.assertEqual(site.count(b"location ^~ /api/ {"), 1)
        for f in self.fixtures:
            limit, block = ctl["RX"]["MAX_BYTES"], ctl["RX"]["BLOCK"]
            self.assertEqual(limit, f.deploy["P"]["LIMIT"])
            self.assertEqual(block, ctl["PART"])
            huge = [str(i).encode() for i in range(0, limit, block)]
            with patch.object(f.native, "parts", huge):
                _, script, _, _ = f.review.prepare()
                self.assertLess(len(script), 120000)
            with tempfile.TemporaryDirectory() as folder:
                archive = Path(folder) / f.archive.name
                with archive.open("wb") as target:
                    target.truncate(limit + 1)
                self.assertIn("archive", f.cli(replace_option(f.common, "--archive", str(archive)), ok=False))


    def coordinated(self, f, args, *, fail=None):
        d, ctl = f.deploy, f.ctl
        original = f.local_channel
        prepared = d["SITE"]["SiteReview"].prepare
        run = d["main"]
        # Only known private fixture programs, never SSH, Azure, systemd or curl.
        before = subprocess.Popen
        def safe_popen(argv, *a, **kw):
            self.assertIn(argv[0], ("git", "bash", "/bin/bash"))
            if argv[0] == "git":
                self.assertFalse(any(arg.startswith("https:") for arg in argv))
            else:
                self.assertTrue(argv[1] in ("-n", "-s"))
            return before(argv, *a, **kw)

        def healthy(spec, checkout, *, review=None, **_):
            review.check(checkout, spec["revision"], spec["previous"], github=str(f.repo),
                         service=spec["service"], siming=spec["siming"])
            self.assertEqual(f.current.readlink().name, spec["previous"])
            if fail == "withdraw" and f.ledger.exists():
                f.records["quality"].write_text("withdrawn")

        def state(native, spec, journal, phase):
            active = phase == "active"
            self.assert_live(f, f.new if active else f.old, f.old if active and f.direct else f.prior)
            if active:
                self.assertEqual(f.stage.exists(), f.direct)
                if fail == "lost":
                    raise TimeoutError("lost postflight")

        def stage(request, *, planned):
            self.assertEqual(planned, f.spec)
            self.assertEqual(request.review.proof, f.review.proof)
            return planned

        def channel(review, *, rollback=False):
            self.assertEqual(review.proof, f.review.proof)
            self.assertEqual(review.digest, f.native.sha)
            # Use the same pinned control bytes, with only the local shell substituted.
            return original(rollback=rollback, prepare=lambda **kw: prepared(review, **kw))
        with ExitStack() as stack:
            stack.enter_context(patch.object(sys, "argv", ["deploy-blob", *args]))
            stack.enter_context(patch.object(subprocess, "Popen", side_effect=safe_popen))
            stack.enter_context(patch.dict(ctl["check_exact_main"].__globals__, GITHUB=str(f.repo)))
            stack.enter_context(patch.dict(ctl, GITHUB=str(f.repo), healthy=healthy, cpu=Mock(), live=lambda *_: f.siming))
            stack.enter_context(patch.dict(d["XMU"], cpu=Mock(), wait_for_campus=Mock()))
            stack.enter_context(patch.dict(d["TX"], run=Mock(), environment=lambda: ("account", "region"),
                                          verify_worker=Mock()))
            stack.enter_context(patch.dict(d["TX"]["A"]["CONTROL"], lock_directory=lambda: self.root))
            stack.enter_context(patch.dict(d["STAGE"], import_cached=stage, checked_receipt=lambda *_: "e"*32))
            stack.enter_context(patch.dict(run.__globals__, check_state=state))
            stack.enter_context(patch.object(d["SITE"]["SiteReview"], "prepare", channel))
            stack.enter_context(redirect_stdout(io.StringIO()))
            run()

    def test_real_coordinator_promotion_reservation_interruption_and_rollback(self):
        for f in self.fixtures:
            with self.subTest(owner=f.owner):
                f.reset()
                logs = f.base / "activation"
                args = [*f.common, "--activate", "--logs", str(logs)]
                with self.assertRaisesRegex(TimeoutError, "postflight"):
                    self.coordinated(f, args, fail="lost")
                self.assertEqual(f.state(), "active")
                reader = f.deploy["STAGE"]["private_rows"]
                rows = reader(logs / "release.jsonl")
                states = [r["state"] for r in rows]
                self.assertEqual(states, ["started", "cached", "staged", "prepare_requested",
                                          "switch_requested", "reconcile"])
                self.assertEqual(rows[0]["review"], f.review.proof)
                self.assertEqual(reader(logs / "promotion.jsonl")[0]["review"], f.review.proof)
                with self.assertRaisesRegex(ValueError, "Never replay"):
                    f.deploy["resume_stage"](logs / "cache.jsonl", f.spec, f.repo, f.review)
                for filename, key in (("release", "review"), ("native", "siteProof"), ("promotion", "review")):
                    path = logs / (filename + ".jsonl")
                    saved = path.read_bytes()
                    records = reader(path)
                    records[0].pop(key)
                    path.write_bytes(b"".join(canonical(row) for row in records))
                    try:
                        with self.assertRaises(ValueError):
                            f.review.check_activation(logs, f.spec, reader)
                    finally:
                        path.write_bytes(saved)
                rollback = [*f.common, "--rollback-site", str(logs), "--logs"]
                self.coordinated(f, [*rollback, str(f.base / "withdraw")])
                self.assertEqual(f.state(), "rolled_back")
                self.assert_live(f, f.old, "none")
                self.assertTrue((logs / "rollback.jsonl").exists())
                with self.assertRaises(FileExistsError):
                    self.coordinated(f, [*rollback, str(f.base / "second")])

    def test_interrupted_import_preserves_the_original_claim_for_a_reviewed_withdrawal(self):
        f = self.fixtures[1]
        f.reset()
        cache = f.base / "import"
        cache.mkdir(mode=0o700)
        activation = f.base / "resumed"
        journal = f.deploy["TX"]["Journal"](cache / "release.jsonl", f.repo)
        imported = f.deploy["TX"]["Journal"](cache / "import.jsonl", f.repo)
        with redirect_stdout(io.StringIO()):
            journal.write("started", **f.spec, review=f.review.proof)
            journal.write("cached", **f.spec)
            journal.write("reconcile", **f.spec)
            imported.write("in_flight", **f.spec, cacheId="e"*32)
            imported.write("uncertain", **f.spec, cacheId="e"*32)
        self.coordinated(f, [*f.common, "--activate", "--logs", str(activation),
                             "--resume-staged", str(cache / "cache.jsonl")])
        reader = f.deploy["STAGE"]["private_rows"]
        claim, = reader(cache / "promotion.jsonl")
        self.assertEqual(reader(activation / "release.jsonl")[3]["reservation"], claim)
        with self.assertRaisesRegex(ValueError, "Never replay"):
            f.deploy["resume_stage"](cache / "cache.jsonl", f.spec, f.repo, f.review)
        self.coordinated(f, [*f.common, "--rollback-site", str(activation), "--logs", str(f.base / "after-resume")])
        self.assert_live(f, f.old, "none")

    def test_withdrawal_while_ready_sends_no_switch(self):
        f = self.fixtures[0]
        f.reset()
        logs = f.base / "cancel"
        try:
            with self.assertRaisesRegex(ValueError, "quality"):
                self.coordinated(f, [*f.common, "--activate", "--logs", str(logs)], fail="withdraw")
            rows = f.deploy["STAGE"]["private_rows"](logs / "release.jsonl")
            self.assertNotIn("switch_requested", [r["state"] for r in rows])
            self.assertEqual(rows[-1]["state"], "reconcile")
            self.assert_live(f, f.old, f.prior)
        finally:
            f.approve()


    def test_same_read_only_mode_runs_the_real_activation_checks(self):
        for key, module, case in [
            ("application", XMU, "Host"),
            ("campus", runpy.run_path(str(TESTS / "activate-mingde.test.py")), "Activation"),
            ("city", runpy.run_path(str(TESTS / "activate-zhangzhou.test.py")), "SuzhouActivation"),
        ]:
            with self.subTest(adapter=key):
                host = module[case]()
                host.setUp()
                try:
                    env = {"fault": ""}
                    if key == "application":
                        host.receive()
                        revision = module["NEW"]
                        installer = host.releases / ".deploy" / revision / module["rx"].SCRIPT
                        lock = module["rx"].LOCK
                    else:
                        revision, installer, lock = module["FIRST"], host.script, host.lock
                        if key == "city":
                            env.update(expected_page=host.page, expected_port=str(host.port))
                        host.run_script(revision, "none")
                    events = host.base / "events"
                    events.write_text("")
                    with lock.open("ab") as file:
                        fd = file.fileno()
                        fcntl.flock(fd, fcntl.LOCK_EX)
                        checked = subprocess.run(["/bin/bash", installer, revision, revision, str(fd), "--check-site"],
                                                 cwd=host.base, pass_fds=(fd,), env=env, capture_output=True,
                                                 text=True, timeout=60, stdin=subprocess.DEVNULL)
                        self.assertEqual(checked.returncode, 0, checked.stdout + checked.stderr)
                        self.assertIn("SITE_CHECKS " + revision, checked.stdout)
                    self.assertNotRegex(events.read_text(), "restart|daemon-reload|reload nginx|systemctl stop")
                    if key == "application":
                        self.assertEqual(host.requests().count("https://world-xmu.leikunx.com/api/version"), 2)
                    # A conventional installer cannot cross this ledger in either direction.
                    marker = host.releases / ".deploy" / (".site-" + revision)
                    marker.mkdir()
                    other = module["OLD" if key == "application" else "SECOND"]
                    original = host.current.readlink()
                    status = subprocess.run(["/bin/bash", installer, other, revision], cwd=host.base, env=env,
                                            capture_output=True, text=True, timeout=30, stdin=subprocess.DEVNULL)
                    self.assertNotEqual(status.returncode, 0)
                    self.assertEqual(host.current.readlink(), original)
                    self.assertNotRegex(events.read_text(), "restart|daemon-reload|reload nginx|systemctl stop")
                finally:
                    host.doCleanups()

    def test_secondary_hosts_and_control_paths_cannot_be_added_or_reassigned(self):
        f = self.fixtures[0]
        old = f.original[f.name]
        aliases = ["world-issues.leikunx.com"]
        original = REVIEW["site_boundary"](old, f.name, aliases)
        for other in (old + b"\nserver { server_name foreign.example; }\n",
                      old.replace(b"listen 80;", b"listen 8181;"),
                      old.replace(b"access_log off;", b"access_log /tmp/extra;"),
                      old.replace(b"server {", b"server { include other.conf;"),
                      old.replace(b"proxy_pass http://127.0.0.1:3022;", b"proxy_pass http://127.0.0.1:9000;"),
                      old.replace(b"server_name world-issues.leikunx.com;",
                                  b"server_name world-issues.leikunx.com; location /write { return 200; }")):
            self.assertNotEqual(old, other)
            try:
                value = REVIEW["site_boundary"](other, f.name, aliases)
            except ValueError:
                continue
            self.assertNotEqual(original, value)

    def test_guest_rejects_even_self_consistent_changes_outside_the_site(self):
        f = self.fixtures[0]
        request = dict(plan=f.review.site_plan, proof=f.review.proof, parts=[sha(p) for p in f.native.parts])
        transaction = f.deploy["SITE"]["GUEST"]["Transaction"]
        transaction(f.owner, f.native.receivers()[-1], request, f.review.proof_hash, "activate")
        for key in [*f.layout["units"], f.layout["hook"], "other.service", f.name]:
            changed = json.loads(canonical(request))
            controls = changed["plan"]["releases"][f.new]["controls"]
            controls[key] = sha(f.original[f.name]) if key == f.name else "f" * 64
            changed["proof"]["plan"] = sha(canonical(changed["plan"]))
            with self.subTest(control=key), self.assertRaisesRegex(ValueError, "controls|selected site"):
                transaction(f.owner, f.native.receivers()[-1], changed, sha(canonical(changed["proof"])), "activate")


if __name__ == "__main__":
    unittest.main(verbosity=2)
