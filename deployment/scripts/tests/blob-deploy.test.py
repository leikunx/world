"""Exercise the SSH release coordinator locally. No live credential, command or upload."""
from contextlib import ExitStack, redirect_stderr, redirect_stdout
import io
import json
import os
from pathlib import Path
import runpy
import subprocess
import sys
import tempfile
from types import SimpleNamespace
import unittest
from unittest.mock import Mock, patch

DIR = Path(__file__).resolve().parents[1]
M = runpy.run_path(str(DIR / "deploy-blob.py"))


def prior_log(path, states, fields):
    # Create genuine private journals on both ACL and POSIX filesystems.
    path.unlink(missing_ok=True)
    fd = M["TX"]["A"]["CONTROL"]["journal_fd"](path, "new")
    with os.fdopen(fd, "wb") as stream:
        for state in states:
            stream.write((json.dumps(dict(fields, state=state)) + "\n").encode("ascii"))


class Deployment(unittest.TestCase):
    def test_default_is_an_offline_plan(self):
        with patch.object(sys, "argv", ["deploy-blob.py", "--service", "world-suzhou",
                "--previous", "a"*40, "--revision", "b"*40, "--siming", "c"*40, "--archive", "file"]), \
                patch.dict(M["main"].__globals__, plan=Mock(return_value=(None, dict(service="world-suzhou",
                        revision="b"*40, size=1, digest="f"*64))), publish=Mock(side_effect=AssertionError)), \
                patch.object(subprocess, "Popen", side_effect=AssertionError), redirect_stdout(io.StringIO()):
            M["main"]()
        for extra in (["--activate"], ["--logs", "existing"], ["--resume-staged", "cache.jsonl"],
                      ["--push-main-from", "a"*40], ["--push-main-from", "a"*40, "--activate", "--logs", "new"],
                      ["--resume-staged", "cache.jsonl", "--status", "--logs", "inspect"]):
            with patch.object(sys, "argv", ["deploy-blob.py", "--service", "world-suzhou",
                    "--previous", "a"*40, "--revision", "b"*40, "--siming", "c"*40, "--archive", "file", *extra]), \
                    redirect_stderr(io.StringIO()), self.assertRaises(SystemExit):
                M["main"]()

    def test_push_needs_reviewed_parent_and_a_fresh_activation(self):
        options = ["deploy-blob.py", "--service", "world-xmu", "--previous", "a"*40, "--revision", "b"*40,
                   "--siming", "a"*40, "--archive", "file", "--push-main-from"]
        for extra in (["a"*8], ["a"*40, "--activate", "--logs", "no-gate"], ["a"*40, "--status", "--logs", "read"], ["a"*40, "--clean", "--logs", "clean"],
                      ["a"*40, "--activate", "--resume-staged", "cache.jsonl", "--logs", "resume"]):
            with patch.object(sys, "argv", options + extra), redirect_stderr(io.StringIO()), self.assertRaises(SystemExit):
                M["main"]()
        with patch.object(sys, "argv", options + ["a"*40]), redirect_stdout(io.StringIO()), patch.dict(
                M["main"].__globals__, plan=lambda a: (None, dict(service=a.service, revision=a.revision,
                     size=1, digest="f"*64)), publish=Mock(side_effect=AssertionError)):
            M["main"]()

    def test_git_push_is_between_two_different_verified_pins(self):
        args = SimpleNamespace(release_checkout=M["TX"]["ROOT"], push_main_from="a"*40)
        spec = dict(revision="b"*40)
        for fault in ("", "before", "push", "after"):
            events = []
            def healthy(s, checkout, *, push_from=None):
                events.append("before" if push_from else "after")
                self.assertEqual(push_from, args.push_main_from if "push" not in events else None)
                if fault == events[-1]:
                    raise ValueError("stale")
            def push(command, **opts):
                self.assertEqual(command, ["git", "push", "--no-follow-tags", "--recurse-submodules=no",
                                           "https://github.com/leikunx/world.git", "b"*40 + ":refs/heads/main"])
                self.assertTrue(opts["check"])
                self.assertEqual(opts["cwd"], args.release_checkout)
                events.append("push")
                if fault == "push":
                    raise subprocess.CalledProcessError(1, "git")
            journal = SimpleNamespace(write=lambda state, **kw: events.append(state))
            with self.subTest(fault=fault), patch.dict(M["CONTROL"], healthy=healthy), patch.object(subprocess, "run", push):
                if fault:
                    with self.assertRaises((ValueError, subprocess.CalledProcessError)):
                        M["publish_main"](args, spec, journal)
                    self.assertEqual(events[-1], fault)
                    self.assertNotIn("switch_requested", events)
                else:
                    M["publish_main"](args, spec, journal)
                    self.assertEqual(events, ["ready_for_main", "before", "push_requested", "push",
                                              "push_ok", "after", "switch_requested"])

    def test_published_siming_needs_both_reviews_and_cannot_push_or_change_service(self):
        options = ["deploy-blob.py", "--previous", "a"*40, "--revision", "b"*40,
                   "--siming", "a"*40, "--archive", "file", "--activate", "--logs", "new"]
        evidence = ["--reviewed-main", "single", "--quality-record", "quality", "--producer-record", "scope"]
        for service, extra in [("world-xmu", []), ("world-xmu", evidence[:4]),
                               ("world-xmu", evidence[2:]), ("world-xmu-zhangzhou", evidence),
                               ("world-xmu", evidence + ["--push-main-from", "c"*40, "--build-from", "old"])]:
            with patch.object(sys, "argv", [*options, "--service", service, *extra]), \
                    patch.dict(M["main"].__globals__, plan=Mock(side_effect=AssertionError)), \
                    redirect_stderr(io.StringIO()), self.assertRaises(SystemExit):
                M["main"]()

    def run_fake(self, service, fail, *, resume=False, prepared=False, reviewed=False):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        first = "a" * 40
        next_id = "b" * 40
        siming = service == "world-xmu"
        other = first if siming else "c" * 40
        sha = "e" * 64
        spec = dict(service=service, action="stage", site="d"*64, previous=first,
                    revision=next_id, siming=other, digest=sha, size=4)
        args = SimpleNamespace(service=service, previous=first, revision=next_id, siming=other,
                               streams=4, resume_staged=None, logs=Path(tmp.name) / "new", archive=Path(tmp.name) / "archive",
                               release_checkout=M["TX"]["ROOT"])
        native = SimpleNamespace(sha=sha, parts=[b"test"], status=lambda: "verify",
                                 activate=lambda: ("go", ["ok"]) if siming else "go")
        if prepared:
            args.activate = True
            args.push_main_from = "d" * 40
        if reviewed:
            args.activate = True
            args.review = SimpleNamespace(digest=sha, proof={"quality": "proof"}, last_main="e"*40)
        actions = []
        base = "/srv/world/releases/" + service + "/"
        if resume:
            # A disconnected import may have completed on the host. Only the
            # original private journals and the native status can establish this.
            prior = Path(tmp.name) / "original"
            prior.mkdir(mode=0o700)
            args.resume_staged = prior / "cache.jsonl"
            self.prior_journals(prior, spec)
            if fail == "claimed":
                (prior / "promotion.jsonl").touch(mode=0o600)

        def dispatch(native, journal, action, *rest):
            actions.append(action)
            if action == "activate":
                if fail == "lost":
                    raise TimeoutError("SSH receipt lost")
                return
            count = actions.count("status") + int(resume)
            active = count == 3
            current = base + (next_id if active else first)
            lock = "busy" if fail == "busy" and count == 2 else "idle"
            if siming:
                return dict(CURRENT=current, PREVIOUS=base + first, LOCK=lock,
                            RECEIPT=sha if active else "none", PARTS="0" if count == 1 else
                            "X" if fail == "partial" else "1")
            receipt = "RECEIPT " + sha + "\n" if active else ""
            marker = ("MISSING 0\n" if fail == "partial" else "") + "STATUS_OK" if count == 2 else "STAGE_ABSENT"
            prior = ""
            if service in ("world-changsha-mingde", "world-ujs"):
                prior = "PREVIOUS " + (base + first if active and fail != "prior" else "none") + "\n"
            return "CURRENT " + current + "\nLOCK " + lock + "\n" + prior + receipt + marker + "\n"

        def healthy(pin, checkout, *, push_from=None, review=None):
            if reviewed:
                self.assertIs(review, args.review)
                self.assertIsNone(push_from)
                if fail == "withdrawn" and "prepared" in actions:
                    raise ValueError("Approval changed under the release lock")
            if prepared:
                self.assertEqual(push_from, None if "push" in actions else args.push_main_from)
            if args.logs.name == "second":
                # Even if live checks still report the old release, the first
                # attempt owns the switch. Do not send the activation again.
                self.assertEqual(pin["previous"], first)
                return
            self.assertEqual(pin["previous"], next_id if "activate" in actions else first)
            self.assertEqual(pin["siming"], next_id if "activate" in actions and siming else other)
            if fail == "drift" and (resume and "status" in actions or "import" in actions):
                raise ValueError("main changed")

        def prepared_switch(native, controls, authorize):
            self.assertTrue((args.logs / "promotion.jsonl").exists())
            actions.append("prepared")
            authorize()
            actions.append("activate")

        def transfer(send, *rest, planned):
            if reviewed:
                self.assertIs(send.review, args.review)
            if prepared:
                self.assertEqual(send.push_from, "d" * 40)
                send.local_gate(wait=False)
            self.assertEqual(planned, spec)
            actions.append("cache")
            if fail == "slow":
                raise ValueError("deadline")

        def stage(request, *, planned):
            if reviewed:
                self.assertIs(request.review, args.review)
            if prepared:
                self.assertEqual(request.push_from, "d" * 40)
            self.assertEqual(planned, spec)
            actions.append("import")
            if fail == "digest":
                raise ValueError("digest")
            return spec

        def gate(*, wait):
            if wait:
                actions.append("tests")
                if fail == "tests":
                    raise ValueError("tests failed")
        options = {"gate": gate} if prepared else {}
        with ExitStack() as stack:
            stack.enter_context(patch.dict(M["TX"]["A"]["CONTROL"], lock_directory=lambda: Path(tmp.name)))
            stack.enter_context(patch.dict(M["TX"], run=transfer, environment=lambda: ("account", "region"),
                                          verify_worker=Mock()))
            stack.enter_context(patch.dict(M["STAGE"], import_cached=stage, checked_receipt=lambda *_: "id"))
            stack.enter_context(patch.dict(M["CONTROL"], healthy=healthy, check_checkout=lambda *a: None))
            stack.enter_context(patch.dict(M["CONTROL"], dispatch=dispatch))
            stack.enter_context(patch.dict(M["XMU"], dispatch=dispatch, prepared_switch=prepared_switch))
            if prepared:
                stack.enter_context(patch.object(subprocess, "run", lambda *a, **kw: actions.append("push")))
            stack.enter_context(patch.object(subprocess, "Popen", side_effect=AssertionError))
            stack.enter_context(redirect_stdout(io.StringIO()))
            if fail:
                with self.assertRaises((ValueError, TimeoutError, FileExistsError)):
                    M["publish"](args, native, spec, **options)
            else:
                M["publish"](args, native, spec, **options)
            journal = args.logs / "release.jsonl"
            if os.name != "nt":
                self.assertEqual(journal.stat().st_mode & 0o777, 0o600)
            # The reader checks owner and ACL on Windows, mode and uid on POSIX.
            states = [row["state"] for row in M["STAGE"]["private_rows"](journal)]
            self.assertEqual(states[-1], "reconcile" if fail else "active")
            if "activate" in actions:
                owner = prior if resume else args.logs
                self.assertTrue((owner / "promotion.jsonl").is_file())
                self.assertEqual(states.count("switch_requested"), 1)
                if resume:
                    args.logs = Path(tmp.name) / "second"
                    with self.assertRaises((ValueError, FileExistsError)):
                        M["publish"](args, native, spec, **options)
                    self.assertEqual(actions.count("activate"), 1)
            with self.assertRaises(FileExistsError):
                M["publish"](args, native, spec, **options)
        return actions

    def prior_journals(self, folder, spec, cache_id="id"):
        def write(name, states, **extra):
            prior_log(folder / name, states, dict(spec, **extra))
        write("release.jsonl", ["started", "cached", "reconcile"])
        write("import.jsonl", ["in_flight", "uncertain"], cacheId=cache_id)

    def test_interrupted_import_never_reuploads_or_repeats_a_switch(self):
        for service in M["TX"]["SERVICES"]:
            for failure in ("", "partial", "claimed", "drift", "lost"):
                with self.subTest(service=service, failure=failure):
                    actions = self.run_fake(service, failure, resume=True)
                    self.assertNotIn("cache", actions)
                    self.assertNotIn("import", actions)
                    self.assertEqual(actions.count("activate"), int(failure in ("", "lost")))

    def test_resume_needs_an_exact_prior_journal_without_a_switch_request(self):
        spec = dict(service="world-suzhou", revision="a"*40, siming="b"*40, previous="c"*40,
                    site="d"*64, digest="e"*64, action="stage", size=5)
        with tempfile.TemporaryDirectory() as folder, patch.dict(
                M["TX"], environment=lambda: ("account", "region"), verify_worker=Mock()) as tx, patch.dict(
                M["STAGE"], checked_receipt=lambda *_: "id"):
            path = Path(folder) / "cache.jsonl"
            journal = path.with_name("release.jsonl")
            self.prior_journals(path.parent, spec)
            def attempt(states, **changes):
                prior_log(journal, states, dict(spec, **changes))
                return M["resume_stage"](path, spec, tx["ROOT"])
            self.assertEqual(attempt(["started", "cached", "reconcile"]), "id")
            tx["verify_worker"].assert_called_once_with("account")
            for states in (["started"], ["started", "cached", "staged", "switch_requested", "reconcile"],
                           ["started", "cached", "staged", "switch_requested", "active"]):
                with self.assertRaisesRegex(ValueError, "Never replay"):
                    attempt(states)
            with self.assertRaisesRegex(ValueError, "Never replay"):
                attempt(["started", "cached"], previous="a"*40)
            self.prior_journals(path.parent, spec, cache_id="another-job")
            with self.assertRaisesRegex(ValueError, "import journal"):
                attempt(["started", "cached"])

    def test_only_the_exact_public_revision_counts_for_timing(self):
        spec = dict(service="world-xmu", revision="b"*40, previous="a"*40)
        done = Mock()
        done.wait.return_value = False
        with patch.dict(M["CONTROL"], live=Mock(side_effect=[ValueError(), spec["previous"], spec["revision"]])), \
                patch.object(M["time"], "monotonic", return_value=16.25):
            self.assertEqual(M["observe_public"](spec, 10, done), 6.25)
        with patch.dict(M["CONTROL"], live=lambda service: "c"*40):
            self.assertIsNone(M["observe_public"](spec, 10, done))
        done.wait.return_value = True
        with patch.dict(M["CONTROL"], live=Mock(side_effect=AssertionError)):
            self.assertIsNone(M["observe_public"](spec, 10, done))

    def test_reserved_preparation_propagates_the_base_only_until_push(self):
        self.assertEqual(self.run_fake("world-xmu", "", prepared=True),
                         ["status", "cache", "tests", "import", "status", "prepared", "push", "activate", "status"])
        for fail in ("slow", "tests", "digest", "partial", "drift", "busy"):
            actions = self.run_fake("world-xmu", fail, prepared=True)
            self.assertNotIn("push", actions)
            self.assertNotIn("activate", actions)
            if fail == "tests":
                self.assertNotIn("import", actions)

    def test_published_revision_uses_locked_decision_without_pushing(self):
        self.assertEqual(self.run_fake("world-xmu", "", reviewed=True),
                         ["status", "cache", "import", "status", "prepared", "activate", "status"])
        for failure in ("slow", "digest", "busy", "partial", "drift", "withdrawn"):
            actions = self.run_fake("world-xmu", failure, reviewed=True)
            self.assertNotIn("push", actions)
            self.assertNotIn("activate", actions)
            if failure == "withdrawn":
                self.assertIn("prepared", actions)

    def test_native_handoff_and_no_uncertain_replay(self):
        for service in ("world-changsha-mingde", "world-ujs"):
            with self.subTest(service=service, fault="missing previous link"):
                self.assertEqual(self.run_fake(service, "prior").count("activate"), 1)
        for service in M["TX"]["SERVICES"]:
            with self.subTest(service=service):
                self.assertEqual(self.run_fake(service, ""),
                                 ["status", "cache", "import", "status", "activate", "status"])
                for fail in ("slow", "digest", "partial", "drift", "busy", "lost"):
                    actions = self.run_fake(service, fail)
                    self.assertEqual(actions.count("activate"), 1 if fail == "lost" else 0)
                    if fail == "slow":
                        self.assertNotIn("import", actions)


if __name__ == "__main__":
    unittest.main()
