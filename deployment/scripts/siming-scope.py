"""Compare a single reviewed change with all tracked changes since live, offline."""
import argparse
import json
import os
import re
import subprocess
import sys


def git(*args):
    return subprocess.check_output(
        ["git", "--no-replace-objects", "--no-optional-locks", "-c", "core.fsmonitor=false", *args],
        env={**os.environ, "GIT_NO_LAZY_FETCH": "1"}, timeout=90,
    )


def commit(revision):
    if not re.fullmatch("[0-9a-f]{40}", revision) or git("cat-file", "-t", revision) != b"commit\n":
        raise ValueError("Expected a full local commit ID")
    return revision


def pins():
    head = git("rev-parse", "--verify", "HEAD")
    main = git("show-ref", "--verify", "--hash", "refs/remotes/origin/main")
    return commit(head.decode().strip()), commit(main.decode().strip())


def parents(revision):
    return git("rev-list", "--parents", "-1", revision).decode().split()[1:]


def changes(before, after):
    # Compare both object IDs and both modes. Keep paths independent of quoting
    # and similarity heuristics, even for binary files, deletions and renames.
    raw = git("diff-tree", "--raw", "--no-commit-id", "-r", "-z", "--no-abbrev",
              "--no-renames", "--no-relative", "--no-ext-diff", "--no-textconv",
              "--ignore-submodules=none", before, after, "--")
    fields = raw.split(b"\0")
    if fields.pop() or len(fields) % 2:
        raise ValueError("Invalid raw Git diff")
    return {path.decode("utf-8", "surrogateescape"): entry
            for entry, path in zip(fields[::2], fields[1::2])}


def compare(live, reviewed):
    head, main = pins()
    base = parents(reviewed)
    if len(base) != 1:
        raise ValueError("The reviewed commit must have exactly one parent")
    expected = changes(base[0], reviewed)
    if not expected:
        raise ValueError("The reviewed change is empty")
    actual = changes(live, head)
    if head == main:
        relation = "at-main"
    elif parents(head) == [main]:
        relation = "direct-child"
    elif git("merge-base", head, main).decode().strip() == head:
        relation = "in-main-history"
    else:
        relation = "other"
    ancestor = git("merge-base", live, head).decode().strip() == live
    extra = sorted(actual.keys() - expected.keys())
    missing = sorted(expected.keys() - actual.keys())
    different = sorted(p for p in actual.keys() & expected.keys() if actual[p] != expected[p])
    if git("status", "--porcelain=v1", "-z", "--untracked-files=all", "--ignore-submodules=none"):
        raise ValueError("Use a clean checkout")
    if pins() != (head, main):
        raise ValueError("HEAD or the local origin/main changed during comparison")
    return {
        "live": live, "reviewed": reviewed, "reviewed_parent": base[0],
        "head": head, "origin_main": main, "main_relation": relation,
        "live_is_ancestor": ancestor, "same_commit": head == reviewed,
        "reviewed_paths": sorted(expected), "extra": extra, "missing": missing, "different": different,
        "exact_match": (head == reviewed and base == [live] and ancestor and relation != "other"
                        and not (extra or missing or different)),
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--live", required=True, help="Verified installed and public Siming commit ID")
    parser.add_argument("--reviewed", required=True, help="Single independently reviewed commit ID")
    args = parser.parse_args()
    try:
        report = compare(commit(args.live), commit(args.reviewed))
    except (ValueError, OSError, subprocess.SubprocessError) as error:
        print(f"Scope comparison failed: {error}", file=sys.stderr)
        return 2
    print(json.dumps(report, indent=2))
    return 0 if report["exact_match"] else 1


if __name__ == "__main__":
    sys.exit(main())
