"""Bind a published Siming release to one immutable application and two decisions."""
from hashlib import sha256
import json
import os
from pathlib import Path
import re
import runpy
import subprocess

RX = runpy.run_path(str(Path(__file__).with_name("receive-release.py")))


def require(ok, reason):
    if not ok:
        raise ValueError(reason)


def git(root, *args):
    # Never infer the current main from a tracking ref, a replacement commit
    # or a checkout selected by the caller's Git environment.
    require(not any(k in os.environ for k in ("GIT_DIR", "GIT_COMMON_DIR", "GIT_WORK_TREE",
                                              "GIT_INDEX_FILE", "GIT_GRAFT_FILE")),
            "Use the explicit release checkout")
    return subprocess.check_output(
        ["git", "--no-replace-objects", "--no-optional-locks", "-c", "core.fsmonitor=false",
         "-c", "http.followRedirects=false", *args],
        cwd=root, timeout=65, stdin=subprocess.DEVNULL,
        env={**os.environ, "GIT_NO_LAZY_FETCH": "1", "GIT_TERMINAL_PROMPT": "0"})


def checkout_id(root):
    require(Path(os.fsdecode(git(root, "rev-parse", "--show-toplevel").strip())).resolve() == root
            and git(root, "rev-parse", "--is-shallow-repository") == b"false\n"
            and not (root / os.fsdecode(git(root, "rev-parse", "--git-path", "info/grafts").strip())).exists()
            and not git(root, "status", "--porcelain=v1", "-z", "--untracked-files=all",
                        "--ignore-submodules=none"), "Use a clean, complete, ungrafted checkout")
    return git(root, "rev-parse", "--verify", "HEAD").decode().strip()


def forward(root, before, after):
    require(git(root, "merge-base", before, after).decode().strip() == before,
            "Expected forward Git history")


def scope(root, previous, revision, mode):
    require(mode in ("single", "main") and previous != revision
            and all(re.fullmatch("[0-9a-f]{40}", oid) and git(root, "cat-file", "-t", oid) == b"commit\n"
                    for oid in (previous, revision)), "Expected two distinct full Siming commits")
    require(checkout_id(root) == revision, "Wrong application checkout")
    forward(root, previous, revision)
    if mode == "single":
        require(git(root, "rev-list", "--parents", "-1", revision).decode().split() == [revision, previous],
                "A single release requires one direct child of the live revision")
    patch = git(root, "diff", "--no-ext-diff", "--no-textconv", "--binary", "--no-renames",
                "--no-relative", "--ignore-submodules=none", "--abbrev=9", "--no-color",
                "--src-prefix=a/", "--dst-prefix=b/", previous, revision, "--")
    require(patch, "Empty Siming release")
    return sha256(patch).hexdigest()


def github_main(root, github):
    require(git(root, "ls-remote", "--get-url", github).decode().strip() == github,
            "Unexpected GitHub URL rewrite")
    ref = "refs/heads/main"
    row = git(root, "ls-remote", "--exit-code", github, ref).decode()
    require(re.fullmatch(r"[0-9a-f]{40}\trefs/heads/main\n", row), "Invalid GitHub main response")
    tip = row[:40]
    # Fetch objects only. Do not move any branch, tracking ref, index or HEAD.
    try:
        git(root, "cat-file", "-e", tip)
    except subprocess.CalledProcessError:
        git(root, "fetch", "--no-tags", "--no-recurse-submodules", "--no-write-fetch-head",
            "--no-auto-maintenance", "--refmap=", github, ref)
    require(git(root, "cat-file", "-t", tip) == b"commit\n", "GitHub main must identify a commit")
    return tip


def record(path, role, previous, revision, patch):
    require(not path.is_symlink() and path.is_file(), "Expected an original review record")
    data = path.read_bytes()
    lines = [line for line in data.decode("utf-8").splitlines() if line.strip()]
    if lines and lines[0].startswith("# "):
        lines.pop(0)
    expected = f"SIMING_REVIEW {role} PASS {previous} {revision} {patch}"
    require(lines and lines[0] == expected
            and sum(line.startswith("SIMING_REVIEW ") for line in lines) == 1,
            "Missing or ambiguous " + role + " decision for this exact Siming change")
    return sha256(data).hexdigest()


def check_logs(archive):
    logs = {}
    for name in ("package", "receiver", "browser"):
        path = archive.parent / "checks" / (name + ".log")
        require(path.is_file() and not path.is_symlink() and path.stat().st_size, "Missing local test log")
        logs[name] = sha256(path.read_bytes()).hexdigest()
    return logs


def build_identity(args, digest, patch):
    tree = git(args.release_checkout, "rev-parse", args.revision + "^{tree}").decode().strip()
    return dict(service="world-xmu", previous=args.previous, revision=args.revision, tree=tree,
                mode=args.reviewed_main, patch=patch, sha256=digest, logs=check_logs(args.archive))


def build_proof(archive, expected):
    path = archive.with_name(archive.name + ".checks.json")
    require(not path.is_symlink() and path.is_file(), "Missing local build receipt")
    proof = path.read_bytes()
    require(json.loads(proof) == expected and check_logs(archive) == expected["logs"], "Wrong build receipt")
    checksum = archive.with_name(archive.name + ".sha256")
    require(checksum.is_file() and not checksum.is_symlink() and
            checksum.read_text() == f'{expected["sha256"]}  {archive.name}\n' and
            RX["archive_digest"](archive) == expected["sha256"],
            "Package changed after replay")
    return sha256(proof).hexdigest()


class Review:
    """The same object follows the plan through transfer, import and the locked decision."""

    def __init__(self, args, tools, digest):
        self.root, self.tools = args.release_checkout, tools
        self.mode, self.previous, self.revision = args.reviewed_main, args.previous, args.revision
        self.archive, self.digest = args.archive, digest
        self.records = dict(quality=args.quality_record, producer=args.producer_record)
        self.tool_id = checkout_id(tools)
        self.patch = scope(self.root, self.previous, self.revision, self.mode)
        self.build = build_identity(args, digest, self.patch)
        self.proof = self.evidence()
        self.last_main = None

    def evidence(self):
        decisions = {role: record(path, role, self.previous, self.revision, self.patch)
                     for role, path in self.records.items()}
        build = build_proof(self.archive, self.build)
        return dict(mode=self.mode, tools=self.tool_id, tree=self.build["tree"],
                    patch=self.patch, build=build, **decisions)

    def check(self, checkout, revision, expected, github):
        require(checkout == self.root and revision == self.revision and expected in (self.previous, revision)
                and checkout_id(self.tools) == self.tool_id and checkout_id(self.root) == revision,
                "Changed release or tool checkout")
        require(self.evidence() == self.proof, "Siming evidence changed after planning")
        tip = github_main(self.root, github)
        forward(self.root, self.previous, revision)
        forward(self.root, revision, tip)
        if self.last_main is not None:
            forward(self.root, self.last_main, tip)
        self.last_main = tip
        print("SIMING_MAIN_OK", self.previous, revision, tip, flush=True)
