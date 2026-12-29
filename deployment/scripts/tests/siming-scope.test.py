"""Run the scope CLI in local throwaway repositories without a remote server."""
import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest

SCRIPT = Path(__file__).resolve().parents[1] / "siming-scope.py"
MAIN = "refs/remotes/origin/main"


class Scope(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.root = Path(folder.name)
        self.env = {k: v for k, v in os.environ.items() if not k.startswith("GIT_")}
        self.env.update(GIT_CONFIG_NOSYSTEM="1", GIT_CONFIG_GLOBAL=os.devnull)
        self.git("init", "-q", "--template=", "--initial-branch=main")
        self.git("config", "user.name", "Fixture")
        self.git("config", "user.email", "fixture@example.invalid")
        self.git("config", "core.filemode", "false")
        self.file = self.root / "player"
        self.file.write_bytes(b"before")
        self.live = self.save("live")
        self.git("update-ref", MAIN, self.live)
        self.file.write_bytes(b"after")
        self.reviewed = self.save("reviewed")

    def git(self, *args):
        return subprocess.check_output(["git", *args], cwd=self.root, env=self.env, text=True).strip()

    def save(self, message):
        self.git("add", "-A")
        self.git("commit", "-qm", message)
        return self.git("rev-parse", "HEAD")

    def check(self, code, *, reviewed=None, live=None):
        result = subprocess.run(
            [sys.executable, "-IB", str(SCRIPT), "--live", live or self.live,
             "--reviewed", reviewed or self.reviewed],
            cwd=self.root, env=self.env, capture_output=True, text=True,
        )
        self.assertEqual(result.returncode, code, result.stderr + result.stdout)
        if code == 2:
            self.assertFalse(result.stdout)
            return result.stderr
        report = json.loads(result.stdout)
        self.assertEqual(report["exact_match"], code == 0)
        return report

    def test_direct_child_and_published_tip_leave_refs_unchanged(self):
        for tip, relation in [(self.live, "direct-child"), (self.reviewed, "at-main")]:
            self.git("update-ref", MAIN, tip)
            refs = self.git("show-ref")
            self.assertEqual(self.check(0)["main_relation"], relation)
            self.assertEqual(self.git("show-ref"), refs)
            self.assertEqual(self.git("status", "--porcelain"), "")

    def test_later_main_keeps_the_exact_reviewed_commit(self):
        (self.root / "notes").write_text("next")
        self.git("update-ref", MAIN, self.save("advance"))
        self.git("checkout", "-q", "--detach", self.reviewed)
        report = self.check(0)
        self.assertEqual(report["main_relation"], "in-main-history")
        self.assertTrue(report["same_commit"])
        self.assertEqual(report["extra"], [])
        self.assertEqual(report["head"], self.reviewed)

    def test_parallel_main_excludes_reviewed_commit(self):
        self.git("checkout", "-q", "--detach", self.live)
        (self.root / "other").write_text("parallel")
        self.git("update-ref", MAIN, self.save("parallel"))
        self.git("checkout", "-q", "--detach", self.reviewed)
        self.assertEqual(self.check(1)["main_relation"], "other")

    def test_extra_shared_change_before_the_reviewed_commit(self):
        (self.root / "shared").write_bytes(b"\0other feature")
        parent = self.save("unrelated")
        self.git("update-ref", MAIN, parent)
        self.file.write_bytes(b"latest")
        report = self.check(1, reviewed=self.save("last change"))
        self.assertEqual(report["extra"], ["shared"])
        self.assertEqual(report["different"], ["player"])
        self.assertEqual(report["main_relation"], "direct-child")
        self.assertTrue(report["same_commit"])

    def test_same_patch_on_a_different_commit_requires_review(self):
        self.git("commit", "--amend", "-qm", "different identity")
        report = self.check(1)
        self.assertFalse(report["same_commit"])
        self.assertEqual(report["extra"] + report["different"] + report["missing"], [])

    def test_matching_tree_on_a_divergent_live_branch(self):
        self.git("checkout", "-q", "--detach", self.live)
        self.git("commit", "--allow-empty", "-qm", "parallel live revision")
        other = self.git("rev-parse", "HEAD")
        self.git("checkout", "-q", "--detach", self.reviewed)
        report = self.check(1, live=other)
        self.assertFalse(report["live_is_ancestor"])
        self.assertEqual(report["extra"] + report["different"] + report["missing"], [])

    def test_merge_cannot_stand_for_a_single_reviewed_change(self):
        self.git("checkout", "-q", "--detach", self.live)
        (self.root / "shared").write_bytes(b"parallel")
        other = self.save("other")
        self.git("checkout", "-q", "--detach", self.reviewed)
        self.git("merge", "-q", "--no-edit", other)
        self.assertIn("one parent", self.check(2, reviewed=self.git("rev-parse", "HEAD")))

    def test_changes_to_result_or_mode_are_visible(self):
        self.git("update-index", "--chmod=+x", "player")
        self.git("commit", "-qm", "mode")
        self.assertEqual(self.check(1)["different"], ["player"])
        self.git("checkout", "-q", "--detach", self.reviewed)
        self.file.write_bytes(b"unexpected")
        self.save("other result")
        self.assertEqual(self.check(1)["different"], ["player"])

    def test_deletion_binary_path_and_missing_change(self):
        name = "双 页" if os.name == "nt" else "双 页\nsecond line"
        self.file.unlink()
        (self.root / name).write_bytes(b"\0binary")
        self.git("update-ref", MAIN, self.reviewed)
        change = self.save("move")
        report = self.check(0, live=self.reviewed, reviewed=change)
        self.assertEqual(report["reviewed_paths"], ["player", name])
        self.git("checkout", "-q", "--detach", self.reviewed)
        self.assertEqual(self.check(1, live=self.reviewed, reviewed=change)["missing"], ["player", name])

    def test_dirty_untracked_and_staged_files_are_rejected(self):
        (self.root / "new").write_bytes(b"pending")
        self.assertIn("clean checkout", self.check(2))
        self.git("add", "new")
        self.assertIn("clean checkout", self.check(2))

    def test_reject_ambiguous_or_unavailable_evidence(self):
        for invalid in ("main", self.live[:10], self.git("rev-parse", "HEAD:player")):
            self.assertIn("full local commit ID", self.check(2, live=invalid))
        self.assertIn("one parent", self.check(2, reviewed=self.live))
        self.git("commit", "--allow-empty", "-qm", "empty fixture")
        self.assertIn("empty", self.check(2, reviewed=self.git("rev-parse", "HEAD")))
        self.git("update-ref", "-d", MAIN)
        self.assertIn("Scope comparison failed", self.check(2))


if __name__ == "__main__":
    unittest.main()
