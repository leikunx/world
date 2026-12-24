"""Pinned SSH control for World. Release bytes travel through Blob Storage."""
from contextlib import contextmanager
import fcntl
import os
from pathlib import Path
import signal
import stat
import subprocess
import tempfile

VM = "vm-world-leikunx"
PART = 128 * 1024
# Azure Monitor samples arrive a few minutes late. Check current guest CPU
# immediately before each write as well, including the promotion command.
CPU_GUARD = """cpu_sample() {
    read -r label user nice system idle wait irq softirq steal rest < /proc/stat
    test "$label" = cpu
    busy=$((user + nice + system + irq + softirq + steal))
    total=$((busy + idle + wait))
}
cpu_sample
before_busy=$busy
before_total=$total
sleep 1
cpu_sample
test "$total" -gt "$before_total"
test "$busy" -ge "$before_busy"
usage=$((10000 * (busy - before_busy) / (total - before_total)))
printf 'VM_CPU %d.%02d%%\\n' "$((usage / 100))" "$((usage % 100))"
if (( usage >= 7000 )); then
    echo "High VM CPU. Pause deployment and check the live service." >&2
    exit 1
fi
"""


@contextmanager
def command_slot(*, setup_wait=0):
    # Serialize infrastructure changes across workstation checkouts.
    path = Path(tempfile.gettempdir()) / f"world-{os.getuid()}-{VM}.lock"
    flags = os.O_CREAT | os.O_RDWR | os.O_NOFOLLOW | os.O_NONBLOCK
    with os.fdopen(os.open(path, flags, 0o600), "r+b") as lock:
        info = os.fstat(lock.fileno())
        if not (stat.S_ISREG(info.st_mode) and info.st_uid == os.getuid() and
                info.st_nlink == 1 and stat.S_IMODE(info.st_mode) == 0o600):
            raise ValueError("Unsafe World command lock")
        if setup_wait:
            # Infrastructure setup can wait in the kernel's lock queue. Promotion
            # commands still fail immediately rather than acting on stale pins.
            if not (0 < setup_wait <= 900) or signal.getitimer(signal.ITIMER_REAL)[0]:
                raise ValueError("Invalid setup wait or existing process alarm")
            def expired(*_):
                raise TimeoutError("Timed out before contacting the VM")
            previous = signal.signal(signal.SIGALRM, expired)
            try:
                signal.setitimer(signal.ITIMER_REAL, setup_wait)
                fcntl.flock(lock, fcntl.LOCK_EX)
            finally:
                signal.setitimer(signal.ITIMER_REAL, 0)
                signal.signal(signal.SIGALRM, previous)
        else:
            try:
                fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
            except BlockingIOError as error:
                raise RuntimeError("World VM command busy. Recheck status and pins before retrying.") from error
        yield


def ssh_command(command):
    """Require the reviewed alias, host pin and identity. No alternate VM destinations."""
    if os.environ.get("WORLD_XMU_SSH_HOST") not in (None, "", VM):
        raise ValueError("Use the pinned vm-world-leikunx alias")
    return ["ssh", "-T", "-o", "BatchMode=yes", "-o", "StrictHostKeyChecking=yes",
            "-o", f"HostKeyAlias={VM}", "-o", "IdentitiesOnly=yes", "-o", "UpdateHostKeys=no",
            "-o", f"UserKnownHostsFile=~/.ssh/{VM}.known_hosts", "-o", "GlobalKnownHostsFile=/dev/null",
            "-o", "ForwardAgent=no", "-o", "ForwardX11=no", "-o", "ClearAllForwardings=yes",
            "-o", "ConnectTimeout=8", "-o", "ServerAliveInterval=10", "-o", "ServerAliveCountMax=3",
            "-o", "ControlMaster=auto", "-o", "ControlPersist=90s",
            "-o", "ControlPath=~/.ssh/world-%C", VM, command]


def remote(script, *, before=None):
    """Send one reviewed script via SSH. Never retry a write after an uncertain reply."""
    if before:
        before()
    command = ssh_command('test "$(hostname -s)" = vm-world-leikunx && exec sudo -n /bin/bash -s')
    with script.open("rb") as source:
        return subprocess.check_output(command, stdin=source, text=True, timeout=600)
