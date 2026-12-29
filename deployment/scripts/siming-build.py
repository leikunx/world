"""Coordinate one isolated Mac build and its local checks with the private cache."""
import argparse
from concurrent.futures import ThreadPoolExecutor
from contextlib import contextmanager
from datetime import datetime, timezone
import hashlib
import json
import os
from pathlib import Path
import runpy
import shutil
import subprocess
import sys
import time

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
RX = runpy.run_path(str(HERE / "receive-release.py"))
require = RX["require"]


def event(name, **data):
    print(json.dumps(dict(state=name, at=datetime.now(timezone.utc).isoformat(), **data)), flush=True)


def checked(command, log, *, cwd=ROOT, timeout=600):
    started = time.monotonic()
    with log.open("xb") as output:
        ok = False
        try:
            subprocess.run(command, cwd=cwd, check=True, stdout=output, stderr=subprocess.STDOUT,
                           timeout=timeout, stdin=subprocess.DEVNULL)
            ok = True
        finally:
            event("local_exit", log=log.name, passed=ok, seconds=round(time.monotonic() - started, 6))


def replay(archive, baseline, revision, folder):
    """No external writes until an independent local reconstruction matches the archive."""
    checksum = archive.with_name(archive.name + ".sha256")
    require(not archive.is_symlink() and not checksum.is_symlink() and
            0 < archive.stat().st_size <= 32 * 1024 * 1024, "Unexpected pending archive")
    digest = hashlib.sha256(archive.read_bytes()).hexdigest()
    require(checksum.read_text() == f"{digest}  {archive.name}\n", "Pending archive changed")
    folder.mkdir(mode=0o700)
    with archive.open("rb") as source:
        files = RX["unpack"](source, folder, revision, baseline)
    sizes = [(folder / name).stat().st_size for name in files if name.startswith(RX["CLIENT"])]
    require(sizes and max(sizes) < 100000, "Invalid replayed client")
    event("replayed", revision=revision, digest=digest, files=len(files), client=len(sizes),
          largest=max(sizes), bytes=archive.stat().st_size)
    return digest


def wait_for_archive(archive, build):
    proof = archive.with_name(archive.name + ".sha256")
    while not proof.exists():
        if build.done():
            build.result()
            require(proof.exists(), "Build finished without an archive")
        else:
            time.sleep(0.05)


@contextmanager
def candidate(args):
    """Only the in-process build and test handles can authorize a cache import."""
    application = getattr(args, "release_checkout", ROOT)
    old = args.build_from.resolve(strict=True)
    require(json.loads((old / "version.json").read_text())["commitId"] == args.previous and
            json.loads((old / "package.json").read_text())["name"] == "world-xmu",
            "Wrong Siming baseline")
    output = args.archive.parent.resolve()
    require(args.archive.name == "world-xmu-" + args.revision + ".tar.gz" and
            not output.is_relative_to(ROOT) and not output.is_relative_to(application) and not output.exists(),
            "Use a new, external package directory")
    output.mkdir(mode=0o700)
    logs = output / "checks"
    logs.mkdir(mode=0o700)
    package = output / "candidate"
    package.mkdir(mode=0o700)
    saved = args.archive
    args.archive = package / saved.name
    verified = False
    try:
        with ThreadPoolExecutor(max_workers=3) as pool:
            event("build_started", revision=args.revision)
            build = pool.submit(checked, ["bun", "--no-env-file", "deployment/scripts/package-release.ts",
                "--pipeline", args.revision, str(package), str(old)], logs / "package.log", cwd=application)
            # Published builds have no pending transfer. Finish the full suite
            # before starting the receiver and browser on this workstation.
            if getattr(args, "reviewed_main", None):
                build.result()
            receiver = pool.submit(checked, [sys.executable, "-IB", str(HERE / "tests/receive-release.test.py")],
                                   logs / "receiver.log")
            wait_for_archive(args.archive, build)
            if receiver.done():
                receiver.result()
            digest = replay(args.archive, old, args.revision, package / "replay")
            preview = application / "deployment/scripts/tests/siming-preview.py"
            browser = pool.submit(checked, [sys.executable, "-IB", str(preview),
                                  str(package), args.revision], logs / "browser.log")
            checks = (build, receiver, browser)

            def gate(*, wait):
                nonlocal verified
                for check in checks:
                    if wait or check.done():
                        check.result()
                if wait and not verified:
                    require(hashlib.sha256(args.archive.read_bytes()).hexdigest() == digest,
                            "Candidate changed during testing")
                    # Publish only this run's successful local archive. Never replace an earlier one.
                    proof = args.archive.with_name(saved.name + ".sha256")
                    require(proof.read_text() == f"{digest}  {saved.name}\n", "Checksum changed during testing")
                    os.link(args.archive, output / saved.name)
                    try:
                        os.link(proof, output / proof.name)
                    except BaseException:
                        (output / saved.name).unlink()
                        raise
                    args.archive.unlink()
                    proof.unlink()
                    args.archive = output / saved.name
                    verified = True
                    event("tests_passed", revision=args.revision, digest=digest)
                return digest if verified else None
            try:
                yield gate
            finally:
                # Preserve a verified archive for status checks if the transfer was
                # interrupted. A failed build or test never leaves a release artifact.
                if not verified:
                    gate(wait=True)
    finally:
        args.archive = saved
        if not verified:
            # The directory was exclusively created by this attempt, outside all checkouts.
            shutil.rmtree(package)
            event("local_candidate_discarded", revision=args.revision)


def build_reviewed(args):
    """Run all checks on the workstation before issuing an archive-specific receipt."""
    review = runpy.run_path(str(HERE / "siming-review.py"))
    root = args.release_checkout.resolve(strict=True)
    args.release_checkout = root
    patch = review["scope"](root, args.previous, args.revision, args.reviewed_main)
    event("reviewed_inputs", revision=args.revision, previous=args.previous, patch=patch)
    with candidate(args) as gate:
        digest = gate(wait=True)
    require(review["checkout_id"](root) == args.revision, "Application changed during build")
    receipt = args.archive.with_name(args.archive.name + ".checks.json")
    require(hashlib.sha256(args.archive.read_bytes()).hexdigest() == digest and
            args.archive.with_name(args.archive.name + ".sha256").read_text()
            == f"{digest}  {args.archive.name}\n", "Archive changed after replay")
    identity = review["build_identity"](args, digest, patch)
    with receipt.open("x", encoding="utf-8") as output:
        json.dump(identity, output, sort_keys=True)
    review["build_proof"](args.archive, identity)


if __name__ == "__main__":
    os.umask(0o077)
    cli = argparse.ArgumentParser(description=__doc__, allow_abbrev=False)
    cli.add_argument("--reviewed-main", choices=("main", "single"), required=True)
    for name in ("previous", "revision"):
        cli.add_argument("--" + name, required=True)
    for name in ("release-checkout", "build-from", "archive"):
        cli.add_argument("--" + name, type=Path, required=True)
    build_reviewed(cli.parse_args())
