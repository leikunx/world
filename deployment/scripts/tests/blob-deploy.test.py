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
                      ["--resume-staged", "cache.jsonl", "--status", "--logs", "inspect"]):
            with patch.object(sys, "argv", ["deploy-blob.py", "--service", "world-suzhou",
                    "--previous", "a"*40, "--revision", "b"*40, "--siming", "c"*40, "--archive", "file", *extra]), \
                    redirect_stderr(io.StringIO()), self.assertRaises(SystemExit):
                M["main"]()

    def run_fake(self, service, fail, *, resume=False):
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

        def healthy(pin, checkout):
            if args.logs.name == "second":
                # Even if live checks still report the old release, the first
                # attempt owns the switch. Do not send the activation again.
                self.assertEqual(pin["previous"], first)
                return
            self.assertEqual(pin["previous"], next_id if "activate" in actions else first)
            self.assertEqual(pin["siming"], next_id if "activate" in actions and siming else other)
            if fail == "drift" and (resume and "status" in actions or "import" in actions):
                raise ValueError("main changed")

        def transfer(*args, planned):
            self.assertEqual(planned, spec)
            actions.append("cache")
            if fail == "slow":
                raise ValueError("deadline")

        def stage(args, *, planned):
            self.assertEqual(planned, spec)
            actions.append("import")
            if fail == "digest":
                raise ValueError("digest")
            return spec

        with ExitStack() as stack:
            stack.enter_context(patch.object(tempfile, "gettempdir", return_value=tmp.name))
            stack.enter_context(patch.dict(M["TX"], run=transfer, environment=lambda: ("account", "region"),
                                          verify_worker=Mock()))
            stack.enter_context(patch.dict(M["STAGE"], import_cached=stage, checked_receipt=lambda *_: "id"))
            stack.enter_context(patch.dict(M["CONTROL"], healthy=healthy, check_checkout=lambda *a: None))
            stack.enter_context(patch.dict(M["CONTROL"], dispatch=dispatch))
            stack.enter_context(patch.dict(M["XMU"], dispatch=dispatch))
            stack.enter_context(patch.object(subprocess, "Popen", side_effect=AssertionError))
            stack.enter_context(redirect_stdout(io.StringIO()))
            if fail:
                with self.assertRaises((ValueError, TimeoutError, FileExistsError)):
                    M["publish"](args, native, spec)
            else:
                M["publish"](args, native, spec)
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
                        M["publish"](args, native, spec)
                    self.assertEqual(actions.count("activate"), 1)
            with self.assertRaises(FileExistsError):
                M["publish"](args, native, spec)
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
