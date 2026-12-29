"""Locked single-site transaction. Only the authenticated controller sends this file."""
from contextlib import redirect_stdout
import hashlib
import io
import json
import os
from pathlib import Path
import re
import runpy
import select
import sqlite3
import stat
import subprocess
import sys
import tempfile
import time

HERE = Path(__file__).resolve().parent
CORE = runpy.run_path(str(HERE / "receive-release.py"))
# As in the private importer, the owner comes from the trusted SSH command.
STAGE = runpy.run_path(str(HERE / "blob-stage-guest.py"),
                       init_globals={"APPROVED_OWNERS": tuple(sys.argv[1:2]) if __name__ == "__main__" else ()})
require, trusted = CORE["require"], CORE["trusted"]
ETC = Path("/etc")
DATA = Path("/var/lib")
ENV = {"LC_ALL": "C", "PATH": "/usr/sbin:/usr/bin:/sbin:/bin"}
SHA = re.compile("[0-9a-f]{64}")
OID = re.compile("[0-9a-f]{40}")


def sha(data):
    return hashlib.sha256(data).hexdigest()


def canonical(value):
    return (json.dumps(value, sort_keys=True, separators=(",", ":"), allow_nan=False) + "\n").encode("ascii")


def profile(service, receiver):
    """Use the selected native package allowlist, including its installed script name."""
    require(re.fullmatch(r"world-[a-z0-9]+(?:-[a-z0-9]+)*", service)
            and re.fullmatch(r"receive-[a-z]+\.py", receiver), "Invalid native receiver")
    adapter = runpy.run_path(str(HERE / receiver))
    if "City" in adapter:
        city = adapter["City"](service)
        unpack, required, source = city.unpack, city.required, adapter["installer"].SCRIPT
    else:
        unpack, required, source = adapter["unpack"], adapter["REQUIRED"], adapter["SCRIPT"]
    files = {name[7:] for name in required if name.startswith("deploy/")}
    host = service + ".leikunx.com"
    installer, = [name for name in files if name.startswith("activate-") and name.endswith(".sh")]
    hook, = [name for name in files if name.startswith("reload-") and name.endswith(".sh")]
    units = sorted(name for name in files if name.endswith(".service"))
    require(service + ".service" in units and files == {host, installer, hook, *units},
            "Native receiver does not own this site")
    return dict(service=service, host=host, installer=installer, source=source, hook=hook, units=units), unpack


def regular(path):
    trusted(path)
    require(path.stat().st_nlink == 1 and path.stat().st_size, "Expected a private regular file")
    return path.read_bytes()


def backup_digest(path):
    trusted(path)
    info = path.stat()
    require(info.st_nlink == 1 and stat.S_IMODE(info.st_mode) == 0o600 and info.st_size,
            "Unsafe backup")
    with path.open("rb") as source:
        return CORE["copy_hash"](source, info.st_size)


def verify_payload(plan, digests, manifest, revision):
    expected = plan["releases"][revision]
    require({k[7:]: v for k, v in digests.items() if k.startswith("deploy/")} == expected["controls"]
            and CORE["manifest"](digests) == manifest and sha(manifest) == expected["manifest"],
            "Deployment files or reconstructed manifest changed")


def decision(pin, fd=0, timeout=90):
    """Exactly one complete line and EOF within the original absolute deadline."""
    expected = ("ACTIVATE " + pin + "\n").encode("ascii")
    end, answer = time.monotonic() + timeout, b""
    print("READY_FOR_MAIN", pin, flush=True)
    while True:
        left = end - time.monotonic()
        require(left > 0 and select.select([fd], [], [], left)[0], "Approval expired")
        part = os.read(fd, len(expected) + 1 - len(answer))
        if not part:
            break
        answer += part
        require(expected.startswith(answer), "Unexpected or duplicate decision")
    require(time.monotonic() <= end and answer == expected, "Missing or incomplete approval")


def run(*args):
    return subprocess.run(args, stdin=subprocess.DEVNULL, check=True, env=ENV,
                          capture_output=True, text=True, timeout=30).stdout.strip()


def report(*args, **kwargs):
    # A lost SSH reply must not interrupt verification or recovery after approval.
    try:
        print(*args, **kwargs, flush=True)
    except BrokenPipeError:
        with open(os.devnull, "w") as sink:
            os.dup2(sink.fileno(), kwargs.get("file", sys.stdout).fileno())


def workers():
    """Only count accepting Nginx workers. Draining WebSockets may stay open."""
    pid = run("systemctl", "show", "-p", "MainPID", "--value", "nginx")
    require(pid.isdecimal() and int(pid) > 1, "Missing Nginx master")
    root = Path("/proc")
    children = (root / pid / "task" / pid / "children").read_text().split()
    ready = set()
    for child in children:
        try:
            command = (root / child / "cmdline").read_bytes().split(b"\0")[0].strip()
            if command == b"nginx: worker process":
                ready.add(child)
        except FileNotFoundError:
            continue
    return pid, ready


def reload_nginx(*, recovering=False):
    master, old = workers()
    require(old or recovering, "No accepting workers before reload")
    run("systemctl", "reload", "nginx")
    for _ in range(50):
        pid, new = workers()
        require(pid == master, "Unexpected Nginx master replacement")
        if new and not old.intersection(new):
            return
        time.sleep(0.2)
    raise ValueError("Nginx did not replace the accepting workers")


def sync_directory(path):
    fd = os.open(path, os.O_DIRECTORY | os.O_RDONLY | os.O_NOFOLLOW)
    try:
        os.fsync(fd)
    finally:
        os.close(fd)


def write_atomic(path, data, mode=0o600):
    """Keep temporary files out of sites-enabled. Preserve the approved site mode."""
    fd, source = tempfile.mkstemp(dir=path.parent, prefix=".site-")
    try:
        with os.fdopen(fd, "wb") as out:
            os.fchmod(fd, mode)
            out.write(data)
            out.flush()
            os.fsync(fd)
        os.replace(source, path)
        sync_directory(path.parent)
    finally:
        Path(source).unlink(missing_ok=True)


def backup(source, destination):
    """SQLite's online backup includes committed WAL pages. Never copy a live DB file."""
    end = time.monotonic() + 30

    def bounded(*_):
        require(time.monotonic() < end, "SQLite backup timed out")

    with destination.open("xb") as file:
        os.fchmod(file.fileno(), 0o600)
    src = sqlite3.connect(source.as_uri() + "?mode=ro", uri=True, timeout=2)
    try:
        dst = sqlite3.connect(destination)
        try:
            src.backup(dst, pages=256, progress=bounded, sleep=0.05)
            require(dst.execute("PRAGMA quick_check").fetchall() == [("ok",)] and
                    dst.execute("SELECT 1 FROM sqlite_master WHERE type='table' AND name='saves'").fetchone(),
                    "Invalid SQLite backup")
        finally:
            dst.close()
    finally:
        src.close()
    with destination.open("rb") as file:
        os.fsync(file.fileno())
    sync_directory(destination.parent)
    return backup_digest(destination)


class Transaction:
    def __init__(self, owner, receiver, request, proof_hash, action):
        self.plan, self.proof = plan, proof = request["plan"], request["proof"]
        self.layout, self.unpack = profile(owner, receiver)
        layout = self.layout
        self.rollback = action == "rollback"
        require(action in ("activate", "rollback") and plan["version"] == 1 and plan["layout"] == layout
                and plan["mode"] in ("main", "single") and type(plan["fallback"]) is bool and type(plan["backup"]) is bool
                and OID.fullmatch(plan["tree"]) and OID.fullmatch(plan["previousTree"]) and SHA.fullmatch(plan["patch"])
                and set(proof) == {"plan", "producer", "quality"}
                and proof["plan"] == sha(canonical(plan)) and proof_hash == sha(canonical(proof))
                and SHA.fullmatch(proof["quality"]) and SHA.fullmatch(proof["producer"])
                and proof["quality"] != proof["producer"], "Wrong site review or decision")
        for name, value in plan["programs"].items():
            require(re.fullmatch("[a-z-]+[.]py", name) and sha(regular(HERE / name)) == value,
                    "Changed receiver code")
        require({receiver, "receive-release.py", "blob-stage-guest.py", "site-guest.py"} <= plan["programs"].keys(),
                "Missing reviewed receiver")
        self.owner, self.host, self.proof_hash = owner, layout["host"], proof_hash
        self.old, self.new, self.prior = plan["previous"], plan["revision"], plan["prior"]
        self.start, self.target = (self.new, self.old) if self.rollback else (self.old, self.new)
        require(all(OID.fullmatch(key) for key in (self.old, self.new, plan["siming"], plan["tools"]))
                and self.old != self.new and set(plan["releases"]) == {self.old, self.new}
                and (self.prior == "none" or (plan["fallback"] and OID.fullmatch(self.prior)
                     and self.prior not in (self.old, self.new)))
                and type(plan["size"]) is int and 0 < plan["size"] <= STAGE["MAX_BYTES"]
                and len(request["parts"]) == (plan["size"] + STAGE["BLOCK"] - 1) // STAGE["BLOCK"]
                and all(SHA.fullmatch(part) for part in request["parts"]), "Invalid site pins")
        self.parts = request["parts"]
        self.archive = plan["releases"][self.new]["archive"]
        self.before = self.old if self.rollback and plan["fallback"] else self.prior
        self.after = self.old if not self.rollback and plan["fallback"] else "none"
        self.base, self.current = STAGE["RELEASES"] / owner, STAGE["LINKS"] / owner
        self.previous = self.current.with_name(owner + "-previous")
        self.meta = self.base / ".deploy"
        self.ledger = self.meta / (".site-" + self.new)
        self.site = ETC / "nginx/sites-available" / self.host
        self.enabled = ETC / "nginx/sites-enabled" / self.host
        self.units = [ETC / "systemd/system" / unit for unit in layout["units"]]
        self.hook = ETC / "letsencrypt/renewal-hooks/deploy" / owner
        self.controls = {unit.name: unit for unit in self.units}
        self.controls[layout["hook"]] = self.hook
        self.installer = self.meta / self.new / layout["installer"]
        self.lock = CORE["LOCK"]
        self.record = dict(proof=proof_hash, previous=self.old, revision=self.new, service=owner)
        self.routed = self.reloaded = self.switched = self.restarted = False
        for revision in (self.old, self.new):
            release = plan["releases"][revision]
            require(set(release["controls"]) == {self.host, layout["installer"], *self.controls}
                    and all(SHA.fullmatch(s) for s in (release["archive"], release["manifest"],
                                                       *release["controls"].values())), "Incomplete controls")
        require(self.digest(self.old, self.host) != self.digest(self.new, self.host)
                and all(self.digest(self.old, name) == self.digest(self.new, name) for name in self.controls),
                "Only the selected site may change")

    def digest(self, revision, name):
        return self.plan["releases"][revision]["controls"][name]

    def installed(self, revision):
        root, deploy = self.base / revision, self.meta / revision
        trusted(root, directory=True)
        trusted(deploy, directory=True)
        files = CORE["hashes"](root, "release/")
        require(json.loads(regular(root / "version.json"))["commitId"] == revision and
                json.loads(regular(root / "package.json"))["name"] == self.owner,
                "Unexpected installed application")
        entries = self.plan["releases"][revision]
        require(regular(deploy / "archive.sha256") == (entries["archive"] + "\n").encode() and
                {p.name for p in deploy.iterdir()} == {*entries["controls"], "archive.sha256", CORE["MANIFEST"]},
                "Unexpected installed archive receipt")
        files.update({"deploy/" + key: sha(regular(deploy / key)) for key in entries["controls"]})
        verify_payload(self.plan, files, regular(deploy / CORE["MANIFEST"]), revision)

    def assert_link(self, path, pin):
        if pin == "none":
            require(not os.path.lexists(path), "Unexpected previous link")
            return
        target = self.base / pin
        require(path.is_symlink() and path.readlink() == target and path.resolve(strict=True) == target,
                "Unexpected release link")
        trusted(target, directory=True)
        require(json.loads(regular(target / "version.json"))["commitId"] == pin, "Wrong linked version")

    def check(self, revision, prior, *, running=True):
        require(os.path.samestat(os.fstat(self.fd), self.lock.lstat()), "Deployment lock replaced")
        self.assert_link(self.current, revision)
        self.assert_link(self.previous, prior)
        if self.owner != STAGE["SIMING"]:
            pin = self.plan["siming"]
            cohost = STAGE["RELEASES"] / STAGE["SIMING"] / pin
            link = STAGE["LINKS"] / STAGE["SIMING"]
            require(link.readlink() == cohost and link.resolve(strict=True) == cohost
                    and json.loads(regular(cohost / "version.json"))["commitId"] == pin, "Companion release moved")
            run("systemctl", "is-active", "--quiet", STAGE["SIMING"])
        else:
            require(self.plan["siming"] == self.old, "Conflicting cohost pin")
        require(self.enabled.is_symlink() and self.enabled.resolve(strict=True) == self.site
                and self.enabled.readlink() in (self.site, Path("../sites-available") / self.host)
                and sha(regular(self.site)) == self.digest(revision, self.host)
                and self.site.stat().st_uid == os.geteuid() and self.site.stat().st_gid == os.getegid()
                and stat.S_IMODE(self.site.stat().st_mode) == 0o644, "Unreviewed active site")
        for name, path in self.controls.items():
            require(sha(regular(path)) == self.digest(revision, name), "Changed unit or renewal hook")
        for unit in self.units:
            for key, expected in (("NeedDaemonReload", "no"), ("FragmentPath", str(unit)), ("DropInPaths", "")):
                require(run("systemctl", "show", "-p", key, "--value", unit.name) == expected,
                        "Unexpected loaded systemd configuration")
            if running:
                run("systemctl", "is-active", "--quiet", unit.name)
        run("systemctl", "is-active", "--quiet", "nginx")
        run("nginx", "-t")

    def verify(self, revision):
        # Always run the new, reviewed check-only entry, even for an old-format baseline.
        installer = regular(self.installer)
        require(sha(installer) == self.digest(self.new, self.layout["installer"]) and b"--check-site" in installer,
                "Changed verification script")
        result = subprocess.run(["/bin/bash", str(self.installer), revision, revision, str(self.fd), "--check-site"],
                                check=True, pass_fds=(self.fd,), stdin=subprocess.DEVNULL, env=ENV, cwd="/",
                                capture_output=True, text=True, timeout=180)
        rows = [line for line in result.stdout.splitlines() if line.startswith("SITE_CHECKS ")]
        require(len(rows) == 1 and re.fullmatch("SITE_CHECKS " + revision +
                r"( backend_hz=(none|[01235]) site_hz=(none|[01235]))?", rows[0]), "Incomplete site checks")
        report(rows[0])

    def install(self, stage):
        require(not os.path.lexists(self.base / self.new) and not os.path.lexists(self.meta / self.new),
                "Reconcile the prior installation")
        source = self.base / (STAGE["Target"](self.owner).prefix + self.archive)
        trusted(source, directory=True)
        require(Path.cwd() == source and stat.S_IMODE(source.stat().st_mode) == 0o700
                and {p.name for p in source.iterdir()} == {f"{k:04}" for k in range(len(self.parts))},
                "Wrong private stage or unexpected parts")
        with tempfile.TemporaryFile(dir=stage) as stream:
            for index, digest in enumerate(self.parts):
                path = source / f"{index:04}"
                info = path.lstat()
                require(stat.S_IMODE(info.st_mode) == 0o600 and
                        info.st_size == min(STAGE["BLOCK"], self.plan["size"] - index * STAGE["BLOCK"]),
                        "Invalid staged part size or mode")
                data = regular(path)
                require(sha(data) == digest, "Staged part changed")
                stream.write(data)
            stream.seek(0)
            require(CORE["copy_hash"](stream, self.plan["size"]) == self.archive and not stream.read(1),
                    "Staged archive changed")
            stream.seek(0)
            previous_mask = os.umask(0o022)
            try:
                files = self.unpack(stream, stage, self.new, self.base / self.old)
            finally:
                os.umask(previous_mask)
        verify_payload(self.plan, files, (stage / CORE["MANIFEST"]).read_bytes(), self.new)
        CORE["publish"](stage, self.base, self.meta, self.new, self.archive, files,
                        script=self.layout["installer"])

    def mark(self, state):
        write_atomic(self.ledger / "state.json", canonical(dict(self.record, state=state)))

    def check_record(self, state):
        trusted(self.ledger, directory=True)
        require(stat.S_IMODE(self.ledger.stat().st_mode) == 0o700
                and regular(self.ledger / "state.json") == canonical(dict(self.record, state=state)),
                "Reconcile the previous site operation")

    def saves(self):
        directory = DATA / self.owner
        actual = directory.resolve(strict=True)
        require(actual in (directory, DATA / "private" / self.owner) and actual.is_dir()
                and not actual.stat().st_mode & 0o022, "Unexpected application state directory")
        db = actual / "game.sqlite"
        if not self.plan["backup"]:
            require(not os.path.lexists(db), "Undeclared save database")
            return None
        for suffix in ("", "-wal", "-shm"):
            part = db.with_name(db.name + suffix)
            if suffix and not os.path.lexists(part):
                continue
            info = part.lstat()
            require(stat.S_ISREG(info.st_mode) and info.st_nlink == 1 and info.st_uid == actual.stat().st_uid
                    and (suffix or info.st_size > 0), "Unexpected SQLite state")
        return db

    def point(self, link, pin, allowed):
        current = link.readlink() if link.is_symlink() else None
        require(not os.path.lexists(link) or current is not None, "Unsafe release link")
        require(current in {self.base / key if key != "none" else None for key in allowed},
                "Refusing to replace a foreign release link")
        if pin == "none":
            link.unlink(missing_ok=True)
        elif current != self.base / pin:
            with tempfile.TemporaryDirectory(dir=link.parent, prefix=".link-") as tmp:
                source = Path(tmp) / "link"
                source.symlink_to(self.base / pin)
                os.replace(source, link)
        sync_directory(link.parent)

    def route(self, revision):
        recovering = revision == self.start
        payload = regular(self.meta / revision / self.host)
        require(sha(payload) == self.digest(revision, self.host) and
                sha(regular(self.site)) in {self.digest(k, self.host) for k in (self.start, self.target)}
                and self.enabled.resolve(strict=True) == self.site, "Site changed during switch")
        self.routed = True
        if payload != self.site.read_bytes():
            write_atomic(self.site, payload, 0o644)
        run("nginx", "-t")
        report("SITE_CONFIG_OK", revision)
        if not recovering or self.reloaded:
            self.reloaded = True
            reload_nginx(recovering=recovering)
            report("SITE_RELOAD_OK", revision)

    def switch(self):
        self.switched = True
        if self.plan["fallback"]:
            self.point(self.previous, self.after, [self.before])
        self.point(self.current, self.target, [self.start])
        # Restart the owner and any declared companion as one systemd job.
        self.restarted = True
        run("systemctl", "restart", *(unit.name for unit in self.units))
        report("SITE_RESTART_OK", self.target)

    def restore(self):
        failures = []

        def attempt(operation, *args):
            try:
                operation(*args)
                return True
            except BaseException as error:
                failures.append(type(error).__name__)
                return False

        # Never reopen the older routing while a newer backend may still be running.
        if self.rollback and self.routed:
            attempt(self.route, self.start)
        if self.switched:
            if self.plan["fallback"]:
                attempt(self.point, self.previous, self.before, [self.before, self.after])
            if attempt(self.point, self.current, self.start, [self.start, self.target]) and self.restarted:
                attempt(run, "systemctl", "restart", *(unit.name for unit in self.units))
        if not self.rollback and self.routed and not failures:
            attempt(self.route, self.start)
        attempt(self.installed, self.start)
        attempt(self.check, self.start, self.before)
        attempt(self.verify, self.start)
        attempt(self.mark, "recovery_failed" if failures else "restored")
        if failures:
            report("ROLLBACK_FAILED", self.start, "backups retained", file=sys.stderr)
            raise ValueError("Incomplete recovery, stop and reconcile")
        report("ROLLBACK_OK", self.start, file=sys.stderr)

    def execute(self, pin):
        import fcntl
        flags = os.O_RDWR | os.O_CREAT | os.O_NOFOLLOW | os.O_NONBLOCK
        with os.fdopen(os.open(self.lock, flags, 0o600), "r+b") as lock:
            self.fd = lock.fileno()
            trusted(self.lock)
            require(os.fstat(self.fd).st_nlink == 1, "Linked deployment lock")
            fcntl.flock(self.fd, fcntl.LOCK_EX | fcntl.LOCK_NB)
            for path in (self.base.parent, self.base, self.meta, self.current.parent, self.site.parent,
                         self.enabled.parent, self.hook.parent, self.units[0].parent):
                trusted(path, directory=True)
            self.check(self.start, self.before, running=not self.rollback)
            self.installed(self.start)
            self.saves()
            state = "active" if self.rollback else "prepared"
            if self.rollback:
                trusted(self.ledger, directory=True)
                if self.plan["backup"]:
                    self.record["backup"] = backup_digest(self.ledger / "game.sqlite")
                self.check_record("active")
            else:
                self.ledger.mkdir(mode=0o700)
                self.mark("receiving")
                with tempfile.TemporaryDirectory(dir=self.base, prefix=".receive-") as folder:
                    self.install(Path(folder))
                self.mark(state)
                self.verify(self.start)
            self.installed(self.target)
            self.check(self.start, self.before, running=not self.rollback)
            STAGE["cpu"]()
            decision(pin)
            # The workstation has rechecked both originals on this same SSH stream.
            # Repeat the installed proofs and load checks with the lock still held.
            self.check_record(state)
            self.installed(self.old)
            self.installed(self.new)
            self.check(self.start, self.before, running=not self.rollback)
            db = self.saves()
            if db is not None and not self.rollback:
                self.record["backup"] = backup(db, self.ledger / "game.sqlite")
                self.check(self.start, self.before)
                report("SITE_BACKUP_OK", self.old)
            elif db is not None:
                require(self.record["backup"] == backup_digest(self.ledger / "game.sqlite"),
                        "Backup changed during approval")
                report("SITE_BACKUP_VERIFIED", self.old)
            # A broken pipe cannot skip the CPU check or undo an accepted decision.
            with redirect_stdout(io.StringIO()) as sample:
                STAGE["cpu"]()
            if sample.getvalue():
                report(sample.getvalue().strip())
            self.mark("rolling_back" if self.rollback else "activating")
            try:
                if not self.rollback:
                    self.route(self.target)
                self.switch()
                if self.rollback:
                    self.route(self.target)
                self.verify(self.target)
                self.check(self.target, self.after)
                self.installed(self.target)
                # Keep the outgoing tree intact for open tabs and verified withdrawal.
                self.installed(self.start)
                self.mark("rolled_back" if self.rollback else "active")
            except BaseException:
                self.restore()
                raise
            report("RELEASE_OK", self.target)
            report("RECEIPT_OK", self.plan["releases"][self.target]["archive"])
            report("SITE_OK", pin)


if __name__ == "__main__":
    import signal
    os.umask(0o077)
    require(len(sys.argv) == 6 and os.geteuid() == 0, "Use the authenticated site release controller")
    owner, receiver, action, proof_hash, nonce = sys.argv[1:]
    require(re.fullmatch("[0-9a-f]{32}", nonce), "Invalid decision nonce")
    request = json.loads(regular(HERE / "request.json"))
    tx = Transaction(owner, receiver, request, proof_hash, action)
    # Once a complete decision arrives, finish or restore under the host lock
    # even if SSH goes away. A broken pipe before the decision cannot approve.
    for sig in (signal.SIGHUP, signal.SIGINT, signal.SIGTERM):
        signal.signal(sig, signal.SIG_IGN)
    try:
        tx.execute(" ".join([action, proof_hash, nonce]))
    except (OSError, ValueError, KeyError, TypeError, EOFError, sqlite3.Error, subprocess.SubprocessError) as error:
        sys.exit("Site action rejected. Reconcile the private operation and host state. " + type(error).__name__)
