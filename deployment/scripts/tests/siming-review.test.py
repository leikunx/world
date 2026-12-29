"""Exercise published Siming history using a private file remote and real Git objects."""
from hashlib import sha256
import io
import json
import os
from pathlib import Path
import runpy
import subprocess
import tarfile
import tempfile
from types import SimpleNamespace
import unittest
from unittest.mock import patch

SCRIPTS = Path(__file__).resolve().parents[1]
REVIEW = runpy.run_path(str(SCRIPTS / "siming-review.py"))
CONTROL = runpy.run_path(str(SCRIPTS / "release-control.py"))


class History(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.home = Path(temp.name).resolve()
        env = {k: v for k, v in os.environ.items() if not k.startswith("GIT_")}
        env.update(GIT_ALLOW_PROTOCOL="file", GIT_CONFIG_NOSYSTEM="1", GIT_CONFIG_GLOBAL=os.devnull,
                   GIT_AUTHOR_NAME="Fixture", GIT_COMMITTER_NAME="Fixture",
                   GIT_AUTHOR_EMAIL="fixture@example.invalid", GIT_COMMITTER_EMAIL="fixture@example.invalid")
        context = patch.dict(os.environ, env, clear=True)
        context.start()
        self.addCleanup(context.stop)
        self.remote = self.home / "remote"
        self.app = self.home / "application"
        self.tools = self.home / "tools"
        self.git(self.home, "init", "-q", "--initial-branch=main", str(self.remote))
        self.live = self.save("game", "live")
        self.revision = self.save("game", "fix")
        self.git(self.home, "clone", "-q", str(self.remote), str(self.app))
        self.git(self.app, "checkout", "--detach", "-q", self.revision)
        self.tool_id = self.save("tool", "controls")
        self.git(self.home, "clone", "-q", str(self.remote), str(self.tools))
        self.args = SimpleNamespace(release_checkout=self.app, reviewed_main="single", previous=self.live,
                                    revision=self.revision, quality_record=self.home / "quality.md",
                                    producer_record=self.home / "scope.md", archive=self.home / "package")
        self.patch = sha256(subprocess.check_output(
            ["git", "diff", "--binary", "--no-renames", "--abbrev=9", self.live, self.revision],
            cwd=self.app)).hexdigest()
        self.args.archive.write_bytes(b"verified artifact")
        self.digest = sha256(self.args.archive.read_bytes()).hexdigest()
        (self.home / "package.sha256").write_text(self.digest + "  package\n")
        self.proof = self.home / "package.checks.json"
        (self.home / "checks").mkdir()
        for name in ("package", "receiver", "browser"):
            (self.home / "checks" / (name + ".log")).write_text(name + " ok")
        self.proof.write_text(json.dumps(REVIEW["build_identity"](self.args, self.digest, self.patch)))
        self.approve()

    def git(self, root, *args):
        return subprocess.check_output(["git", *args], cwd=root, text=True).strip()

    def save(self, name, text):
        (self.remote / name).write_text(text)
        self.git(self.remote, "add", "--", name)
        self.git(self.remote, "commit", "-qm", text)
        return self.git(self.remote, "rev-parse", "HEAD")

    def approve(self):
        for role, path in (("quality", self.args.quality_record), ("producer", self.args.producer_record)):
            path.write_text(f"# Report\n\nSIMING_REVIEW {role} PASS {self.live} {self.revision} {self.patch}\n")

    def review(self):
        return REVIEW["Review"](self.args, self.tools, self.digest)

    def check(self, review, active=False):
        expected = self.revision if active else self.live
        pins = CONTROL["check_pins"]
        with patch.dict(pins.__globals__, GITHUB=str(self.remote), live=lambda _: expected):
            pins(self.revision, expected, expected, "world-xmu", checkout=self.app, review=review)

    def test_offline_application_plan_uses_older_checkout_and_locked_installer(self):
        deploy = runpy.run_path(str(SCRIPTS / "deploy-blob.py"))
        # Build a disposable earlier tree with the actual reviewed host controls.
        host = deploy["CONTROL"]["RX"]["Target"]("world-xmu").host
        controls = ["nginx-routing/nginx/sites-available/" + host,
                    "nginx-routing/systemd/world-xmu.service", "nginx-routing/systemd/world-xmu-social.service",
                    "deployment/scripts/reload-certificate.sh", "deployment/scripts/activate-release.sh"]
        for name in [*controls, "nginx-routing/production.json"]:
            local = self.app / name
            local.parent.mkdir(parents=True, exist_ok=True)
            local.write_bytes((SCRIPTS.parents[1] / name).read_bytes())
        self.git(self.app, "add", "-A")
        self.git(self.app, "commit", "-qm", "previous controls")
        self.args.previous = self.live = self.git(self.app, "rev-parse", "HEAD")
        (self.app / "game").write_text("application-only")
        self.git(self.app, "commit", "-qam", "new application")
        self.args.revision = self.revision = self.git(self.app, "rev-parse", "HEAD")
        self.args.service, self.args.siming = "world-xmu", self.live
        self.args.push_main_from = None
        self.patch = REVIEW["scope"](self.app, self.live, self.revision, "single")
        self.approve()
        archive = self.args.archive = self.home / f"world-xmu-{self.revision}.tar.gz"
        with tarfile.open(archive, "w:gz") as package:
            for name in controls:
                package.add(self.app / name, arcname="deploy/" + Path(name).name)
            for name, obj in [("package", {"name": "world-xmu"}), ("version", {"commitId": self.revision})]:
                data = json.dumps(obj).encode()
                member = tarfile.TarInfo("release/" + name + ".json")
                member.size = len(data)
                package.addfile(member, io.BytesIO(data))
        digest = sha256(archive.read_bytes()).hexdigest()
        archive.with_name(archive.name + ".sha256").write_text(f"{digest}  {archive.name}\n")
        identity = REVIEW["build_identity"](self.args, digest, self.patch)
        archive.with_name(archive.name + ".checks.json").write_text(json.dumps(identity))
        control = deploy["CONTROL"]
        with patch.dict(deploy["TX"], ROOT=self.tools), \
                patch.dict(control["check_checkout"].__globals__, ROOT=self.app):
            native, spec = deploy["plan"](self.args)
            self.assertEqual(native.sha, digest)
            self.assertEqual(spec["revision"], self.revision)
            self.assertNotEqual(self.args.review.tool_id, self.revision)
            self.assertIsNone(self.args.review.last_main)
            self.args.quality_record.write_text("WITHDRAWN")
            with self.assertRaisesRegex(ValueError, "quality"):
                deploy["plan"](self.args)

    def test_later_tools_and_advancing_public_main_never_reselect_the_application(self):
        decision = self.review()
        refs = self.git(self.app, "show-ref")
        self.check(decision)
        self.assertEqual(decision.last_main, self.tool_id)
        later = self.save("feature", "next round")
        self.check(decision)
        self.check(decision, active=True)
        self.assertEqual(decision.last_main, later)
        self.assertEqual(self.git(self.app, "show-ref"), refs)
        self.assertEqual(self.git(self.app, "rev-parse", "HEAD"), self.revision)
        self.assertFalse((self.app / "feature").exists())
        self.assertEqual(self.git(self.tools, "rev-parse", "HEAD"), self.tool_id)
        self.git(self.remote, "checkout", "-q", "-B", "main", self.tool_id)
        with self.assertRaisesRegex(ValueError, "forward"):
            self.check(decision)

    def test_main_can_contain_the_candidate_on_the_second_parent_only(self):
        self.git(self.remote, "checkout", "-q", "-B", "main", self.live)
        first = self.save("unrelated", "separate product")
        self.git(self.remote, "merge", "-q", "--no-edit", self.tool_id)
        self.assertEqual(self.git(self.remote, "rev-parse", "HEAD^1"), first)
        self.check(self.review())

    def test_stale_local_main_cannot_hide_divergence_or_url_rewriting(self):
        self.git(self.remote, "checkout", "-q", "-B", "main", self.live)
        self.save("game", "different")
        self.assertEqual(self.git(self.app, "rev-parse", "origin/main"), self.revision)
        with self.assertRaisesRegex(ValueError, "forward"):
            self.check(self.review())
        self.git(self.app, "config", "url." + str(self.tools) + ".insteadOf", str(self.remote))
        with self.assertRaisesRegex(ValueError, "URL rewrite"):
            self.check(self.review())

    def test_replacement_or_graft_cannot_make_a_sibling_a_descendant(self):
        self.git(self.remote, "checkout", "-q", "-B", "main", self.live)
        other = self.save("other", "sibling")
        self.git(self.app, "fetch", "-q", str(self.remote), "main")
        self.git(self.app, "fetch", "-q", str(self.tools), "main")
        self.git(self.app, "replace", other, self.tool_id)
        with self.assertRaisesRegex(ValueError, "forward"):
            self.check(self.review())
        (self.app / ".git/info/grafts").write_text(f"{other} {self.revision}\n")
        with self.assertRaisesRegex(ValueError, "ungrafted"):
            self.review()

    def test_single_scope_rejects_multiple_commits_and_backwards_deployment(self):
        self.git(self.app, "fetch", "-q", str(self.remote), "main")
        self.git(self.app, "checkout", "-q", "--detach", self.tool_id)
        with self.assertRaisesRegex(ValueError, "direct child"):
            REVIEW["scope"](self.app, self.live, self.tool_id, "single")
        full = REVIEW["scope"](self.app, self.live, self.tool_id, "main")
        self.assertNotEqual(full, self.patch)
        self.git(self.app, "checkout", "-q", "--detach", self.live)
        with self.assertRaisesRegex(ValueError, "forward"):
            REVIEW["scope"](self.app, self.revision, self.live, "main")
        with self.assertRaisesRegex(ValueError, "distinct"):
            REVIEW["scope"](self.app, self.live, self.live, "main")

    def test_wrong_scope_stale_record_or_missing_receipt_stops_before_transfer(self):
        quality = self.args.quality_record
        original = quality.read_text()
        for invalid in (original.replace("PASS", "FAIL"), original.replace("quality", "producer"),
                        original.replace(self.revision, self.tool_id), original.replace(self.patch, "0" * 64),
                        original + original, "Withdrawn\n" + original, ""):
            with self.subTest(invalid=invalid):
                quality.write_text(invalid)
                with self.assertRaisesRegex(ValueError, "quality"):
                    self.review()
        self.approve()
        self.args.producer_record.write_text("No decision")
        with self.assertRaisesRegex(ValueError, "producer"):
            self.review()
        self.approve()
        self.proof.unlink()
        with self.assertRaisesRegex(ValueError, "build receipt"):
            self.review()

    def test_changed_workspace_evidence_or_archive_stops_before_approval(self):
        decision = self.review()
        for checkout in (self.app, self.tools):
            dirty = checkout / "untracked"
            dirty.touch()
            with self.assertRaisesRegex(ValueError, "clean"):
                self.check(decision)
            dirty.unlink()
        self.args.producer_record.write_text(self.args.producer_record.read_text() + "change")
        with self.assertRaisesRegex(ValueError, "evidence changed"):
            self.check(decision)
        self.approve()
        self.args.archive.write_bytes(b"different artifact")
        with self.assertRaisesRegex(ValueError, "Package changed"):
            self.check(decision)

    def test_receipt_binds_build_logs_tree_scope_and_exact_artifact(self):
        original = json.loads(self.proof.read_bytes())
        for key in ("tree", "mode", "previous", "revision", "patch", "sha256"):
            self.proof.write_text(json.dumps({**original, key: "different"}))
            with self.assertRaisesRegex(ValueError, "build receipt"):
                self.review()
        self.proof.write_text(json.dumps(original))
        decision = self.review()
        (self.home / "checks/browser.log").write_text("different run")
        with self.assertRaisesRegex(ValueError, "build receipt"):
            self.review()
        with self.assertRaisesRegex(ValueError, "build receipt"):
            self.check(decision)

    def test_review_cannot_relax_other_sites_pre_push_or_live_pin(self):
        decision = self.review()
        check = CONTROL["check_pins"]
        for service, parent in [("world-xmu", self.live), ("world-xmu-zhangzhou", None)]:
            with self.assertRaisesRegex(ValueError, "published Siming"):
                check(self.revision, self.live, self.live, service, checkout=self.app,
                      push_from=parent, review=decision)
        with patch.dict(check.__globals__, GITHUB=str(self.remote), live=lambda _: self.tool_id):
            with self.assertRaisesRegex(ValueError, "Siming release changed"):
                check(self.revision, self.live, self.live, "world-xmu", checkout=self.app, review=decision)


if __name__ == "__main__":
    unittest.main()
