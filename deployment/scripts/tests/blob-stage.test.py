"""Run the exact handoff in a temporary layout with host health checks stubbed."""
import base64
import contextlib
import hashlib
import io
import json
import os
from pathlib import Path
import runpy
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch

DIR = Path(__file__).resolve().parents[1]
API = runpy.run_path(str(DIR / "stage-blob.py"))
CONTROL = API["CONTROL"]
P = API["P"]


def plan(data, service):
    return dict(action="stage", service=service, revision="a" * 40, previous="b" * 40,
                siming="b" * 40, site="9" * 64, size=len(data), digest=hashlib.sha256(data).hexdigest())


class ImportTests(unittest.TestCase):
    def test_importer_only_permits_one_preselected_owner(self):
        data = b"release"
        first, second = "world-changsha-mingde", "world-xmu"
        body, _ = API["stage_command"](data, plan(data, first))
        source = body.split("base64 -d > import.py <<'ZZ_DATA'\n")[1].split("\nZZ_DATA")[0]
        program = base64.b64decode(source).decode().split("job = json.load")[0]
        with tempfile.TemporaryDirectory() as d:
            guest = DIR / "blob-stage-guest.py"
            scope = {}
            exec(program.replace('"receiver.py"', repr(str(guest))), scope)
            self.assertEqual(scope["r"]["SERVICES"], (first,))
            scope["r"]["validate"](API["descriptor"](data, plan(data, first)))
            with self.assertRaises(ValueError):
                scope["r"]["validate"](API["descriptor"](data, plan(data, second)))
            with self.assertRaises(ValueError):
                runpy.run_path(str(guest))["Target"](first)

    def test_only_complete_pinned_control_journal_is_accepted(self):
        spec = plan(b"asset", "world-suzhou")
        common = dict(service=spec["service"], revision=spec["revision"])
        receipt = dict(id="f" * 32, bytes=spec["size"], sha256=spec["digest"])
        version = runpy.run_path(str(DIR / "manage-blob-worker.py"))["bundle"]("store")[0]
        rows = [
            dict(state="started", **common, account="store", region="region", style="pipeline",
                 control="ssh", worker=version,
                 previous=spec["previous"], siming=spec["siming"], site=spec["site"], mode="cache", trials=1),
            dict(state="sending", **receipt),
            dict(state="receipt", **receipt, **common, style="pipeline", tailSeconds=.5, totalSeconds=6, parts=1,
                 withinTen=True, withinOne=True, guest=dict(state="cached", **receipt, **common, partRequests=1)),
            dict(state="confirmed", count=1, allWithinLimit=True),
        ]
        with tempfile.TemporaryDirectory() as t:
            path = Path(t) / "op.jsonl"
            def save(contents):
                path.write_text("".join(json.dumps(r) + "\n" for r in contents))
                path.chmod(0o600)
            def check(**updates):
                return API["checked_receipt"](path, {**spec, **updates}, "store", "region")
            save(rows)
            self.assertEqual(check(), receipt["id"])
            for change in (dict(control="queue"), dict(worker="c"*64)):
                save([dict(rows[0], **change), *rows[1:]])
                with self.assertRaisesRegex(ValueError, "SSH cache receipt"):
                    check()
            ready = [dict(rows[0], style="ready"), rows[1], dict(rows[2], style="ready",
                     triggerToReceiptSeconds=.99, tailSeconds=1.01), rows[3]]
            save(ready)
            with self.assertRaisesRegex(ValueError, "streaming"):
                check()
            save(rows)
            for updates in (dict(service="world-changsha"), dict(site="b" * 64), dict(previous="c" * 40),
                            dict(digest="d" * 64), dict(revision="a" * 39 + "b")):
                with self.assertRaises(ValueError):
                    check(**updates)
            path.chmod(0o644)
            with self.assertRaises(ValueError):
                check()
            for changed in (rows[:-1], rows + rows[-1:], rows[:-1] + [dict(rows[-1], state="uncertain")],
                            rows[:2] + [dict(rows[2], totalSeconds=11), rows[3]],
                            rows[:2] + [dict(rows[2], parts=True), rows[3]],
                            rows[:2] + [dict(rows[2], parts=2), rows[3]],
                            rows[:2] + [dict(rows[2], guest=dict(rows[2]["guest"], partRequests=True)), rows[3]],
                            rows[:2] + [dict(rows[2], guest=dict(rows[2]["guest"], partRequests=2)), rows[3]]):
                save(changed)
                with self.assertRaises(ValueError):
                    check()

    def run_import(self, base, data, service, failure="", *, cached=None, spec=None):
        spec = spec or plan(data, service)
        root = base / service
        root.mkdir()
        cache = cached or base / "isolated-cache"
        src = cache / spec["digest"]
        if cached is None:
            cache.mkdir()
            src.write_bytes(data if failure != "hash" else bytes(len(data)))
            src.chmod(0o600)
        if failure == "symlink":
            target = base / "untrusted"
            src.rename(target)
            src.symlink_to(target)
        if failure == "missing":
            src.unlink()
        job = API["descriptor"](data, spec)
        r = runpy.run_path(str(DIR / "blob-stage-guest.py"), init_globals={"APPROVED_OWNERS": (service,)})
        target = r["Target"]
        gv = target.__init__.__globals__
        gv["RELEASES"] = base
        gv["SITES"] = base
        r.update(RELEASES=base, SITES=base, LOCK=str(base / "lock"),
                 pins=lambda job: None, cpu=lambda: None)
        program = API["IMPORT"].replace('Path("/etc/nginx/sites-enabled")', "Path(" + repr(str(base)) + ")")
        (base / target(service).host).touch()
        program = program.replace('"/var/lib/world-blob"', repr(str(cache)))
        program = program.replace('os.geteuid() == 0', 'True').replace('st.st_uid == 0', 'True')
        program = program.replace('d.stat().st_uid == 0', 'True')
        with patch.object(runpy, "run_path", return_value=r), patch.object(sys, "stdin", io.StringIO(json.dumps(job))):
            with contextlib.redirect_stdout(io.StringIO()):
                exec(compile(program, "<World offline test>", "exec"), {"OWNER": service})
        return root / (target(service).prefix + spec["digest"])

    def test_all_layouts_match_native_receivers(self):
        data = os.urandom(265030)
        for service in API["SEND"]["SERVICES"]:
            with self.subTest(service=service), tempfile.TemporaryDirectory() as tmp:
                spec = plan(data, service)
                body, markers = API["stage_command"](data, spec)
                subprocess.run(["bash", "-n"], input=body.encode("ascii"), check=True)
                self.assertEqual(body.count("CPUQuota="), 1)
                self.assertIn("-p CPUQuota=80% -p Nice=19 -p IOSchedulingClass=idle", body)
                self.assertIn("-p NoNewPrivileges=yes", body)
                self.assertEqual(len(markers), 2)
                root = Path(tmp).resolve()
                dest = self.run_import(root, data, service)
                self.assertEqual((root / "lock").stat().st_mode & 0o777, 0o600)
                self.assertEqual([x.name for x in sorted(dest.iterdir())], ["0000", "0001", "0002"])
                self.assertEqual(b"".join(x.read_bytes() for x in sorted(dest.iterdir())), data)
                self.assertEqual(dest.stat().st_mode & 0o777, 0o700)
                self.assertTrue(all(x.stat().st_mode & 0o777 == 0o600 for x in dest.iterdir()))

    def test_corrupt_missing_or_linked_cache_cannot_stage(self):
        for failure in ("hash", "missing", "symlink"):
            with self.subTest(failure=failure), tempfile.TemporaryDirectory() as tmp:
                root = Path(tmp).resolve()
                with self.assertRaises((ValueError, OSError)):
                    self.run_import(root, b"test", "world-suzhou", failure)
                self.assertFalse(list((root / "world-suzhou").iterdir()))

    def test_first_install_is_excluded_for_siming_and_requires_exact_pins(self):
        for service, previous in (("world-xmu", "none"), ("world-suzhou", "new")):
            with self.assertRaisesRegex(ValueError, "Invalid release"):
                API["SEND"]["review"](service, "a" * 40, previous, "c" * 40, None, None)
        CONTROL["validate_pins"]("world-suzhou", "a" * 40, "none", "c" * 40)


if __name__ == "__main__":
    unittest.main()
