"""Exercise the workstation lock, SSH failure handling and VM CPU guard offline."""
import os
from pathlib import Path
import runpy
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import Mock, patch

SCRIPT = Path(__file__).resolve().parents[1] / "world-ssh.py"
control = runpy.run_path(str(SCRIPT))


class WorldSSH(unittest.TestCase):
    def test_timeout_does_not_repeat_a_vm_command(self):
        before = Mock()
        with tempfile.TemporaryDirectory() as directory, patch.dict(os.environ, WORLD_XMU_SSH_HOST=""):
            script = Path(directory) / "check.sh"
            script.write_text("hostname -s\n")
            with patch.object(subprocess, "check_output", side_effect=subprocess.TimeoutExpired("ssh", 600)) as ssh:
                with self.assertRaises(subprocess.TimeoutExpired):
                    control["remote"](script, before=before)
            before.assert_called_once_with()
            ssh.assert_called_once()
            self.assertEqual(ssh.call_args.args[0][-2], "vm-world-leikunx")

    def test_infrastructure_lock_is_shared_and_released_on_interruption(self):
        other = runpy.run_path(str(SCRIPT))
        with (tempfile.TemporaryDirectory() as directory,
              patch.object(tempfile, "gettempdir", return_value=directory),
              patch.object(subprocess, "run", return_value=Mock(stdout=directory + "\n"))):
            with self.assertRaises(InterruptedError):
                with control["command_slot"]():
                    with self.assertRaisesRegex(RuntimeError, "command busy"):
                        with other["command_slot"]():
                            self.fail("Concurrent VM setup")
                    raise InterruptedError
            with other["command_slot"]():
                # Windows uses a named kernel event. Exercise exclusion again
                # after ownership changes, including the interrupted caller.
                with self.assertRaisesRegex(RuntimeError, "command busy"):
                    with control["command_slot"]():
                        self.fail("Interrupted caller acquired the new owner's lock")
                files = list(Path(directory).glob("*.lock"))
                self.assertEqual(len(files), 0 if os.name == "nt" else 1)

    def test_darwin_lock_directory_rejects_missing_or_invalid_system_directory(self):
        with patch.object(sys, "platform", "darwin"), patch.object(subprocess, "run") as getconf:
            for value in ("", "relative\n", "/tmp\n/other\n"):
                getconf.return_value.stdout = value
                with self.subTest(value=value), self.assertRaises(ValueError):
                    control["lock_directory"]()
            getconf.side_effect = subprocess.CalledProcessError(1, "getconf")
            with self.assertRaises(subprocess.CalledProcessError):
                control["lock_directory"]()

    def test_guest_cpu_guard_stops_at_seventy_percent_or_without_a_fresh_sample(self):
        # Use synthetic /proc/stat deltas for the actual guest shell guard.
        guard = control["CPU_GUARD"].replace(" < /proc/stat", "").replace("sleep 1", ":")
        script = "set -euo pipefail\n" + guard + "echo proceed"
        for busy, idle, allowed in [(5, 95, True), (6999, 3001, True), (70, 30, False),
                                    (91, 9, False), (0, 0, False)]:
            with self.subTest(busy=busy, idle=idle):
                rows = f"cpu 0 0 0 0 0 0 0 0 0 0\ncpu {busy} 0 0 {idle} 0 0 0 0 0 0\n"
                result = subprocess.run(["bash", "-c", script], input=rows, text=True, capture_output=True)
                self.assertEqual(result.returncode == 0, allowed, result.stderr)
                self.assertEqual("proceed" in result.stdout, allowed)
                if busy + idle:
                    self.assertIn(f"VM_CPU {100 * busy / (busy + idle):.2f}%", result.stdout)


if __name__ == "__main__":
    unittest.main()
