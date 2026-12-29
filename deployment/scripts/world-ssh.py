"""Pinned SSH control for World. Release bytes travel through Blob Storage."""
import base64
from contextlib import contextmanager
from hashlib import sha256
import os
if os.name != "nt":
    import fcntl
from pathlib import Path
import signal
import stat
import subprocess
import sys
import tempfile

VM = "vm-world-leikunx"
PART = 128 * 1024
# Every transient release unit shares one cap, including its child processes.
# Keep this independent of the host CPU guard and long-running service units.
DEPLOYMENT_LIMITS = "-p CPUQuota=80% -p Nice=19 -p IOSchedulingClass=idle"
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


def stage_parts(data):
    # Keep a single immutable workstation snapshot, including for a full archive.
    view = memoryview(data)
    return [view[i:i + PART] for i in range(0, len(data), PART)]


def stage_checks(parts):
    """One verifier and at most 43,692 ASCII bytes for the 1,024 SHA-256s.

    The fixed heredoc leaves the original stdin free for the final decision.
    Only the local hashes and lengths enter the program, never a remote path.
    """
    checks = base64.b64encode(b"".join(sha256(data).digest() for data in parts)).decode("ascii")
    return f"""bits=$(python3 -I -B - <<'WORLD_PARTS'
import base64, hashlib, os, stat
checks = base64.b64decode("{checks}", validate=True)
def check(i):
    name = f"{{i:04}}"
    size = {PART} if i < {len(parts)-1} else {len(parts[-1])}
    try:
        info = os.lstat(name)
    except FileNotFoundError:
        return "0"
    if not stat.S_ISREG(info.st_mode) or info.st_size != size:
        return "X"
    fd = os.open(name, os.O_RDONLY | os.O_NOFOLLOW | os.O_NONBLOCK)
    with os.fdopen(fd, "rb") as src:
        if not os.path.samestat(info, os.fstat(fd)):
            return "X"
        block = src.read(size + 1)
    expected = checks[32*i:32*i+32]
    return "1" if len(block) == size and hashlib.sha256(block).digest() == expected else "X"
print("".join(check(i) for i in range({len(parts)})))
WORLD_PARTS
)
test "${{#bits}}" -eq {len(parts)}
"""


def journal_fd(path, mode):
    """Open an exclusive new, append-only or read-only private journal."""
    flags = {"new": os.O_WRONLY | os.O_CREAT | os.O_EXCL,
             "append": os.O_WRONLY | os.O_CREAT | os.O_APPEND,
             "read": os.O_RDONLY}[mode]
    if os.name != "nt":
        fd = os.open(path, flags | os.O_NOFOLLOW | os.O_NONBLOCK, 0o600)
    else:
        import msvcrt
        import win32file as wf
        import win32security as sec
        import win32api
        import win32con as c
        token = sec.OpenProcessToken(win32api.GetCurrentProcess(), c.TOKEN_QUERY)
        user = sec.GetTokenInformation(token, sec.TokenUser)[0]
        acl = sec.ACL()
        acl.AddAccessAllowedAce(sec.ACL_REVISION, c.GENERIC_ALL, user)
        sa = sec.SECURITY_ATTRIBUTES()
        sa.SECURITY_DESCRIPTOR.SetSecurityDescriptorDacl(True, acl, False)
        sa.SECURITY_DESCRIPTOR.SetSecurityDescriptorControl(0x1000, 0x1000)
        access = c.GENERIC_READ if mode == "read" else c.GENERIC_WRITE
        disposition = {"new": c.CREATE_NEW, "append": c.OPEN_ALWAYS, "read": c.OPEN_EXISTING}
        h = wf.CreateFile(str(path), access | c.READ_CONTROL, c.FILE_SHARE_READ, sa,
                          disposition[mode], 0x00200000, None)
        sd = sec.GetSecurityInfo(h, sec.SE_FILE_OBJECT,
                                 sec.OWNER_SECURITY_INFORMATION | sec.DACL_SECURITY_INFORMATION)
        dacl = sd.GetSecurityDescriptorDacl()
        if (sd.GetSecurityDescriptorOwner() != user or dacl is None or
                dacl.GetAceCount() != 1 or dacl.GetAce(0)[2] != user or
                wf.GetFileInformationByHandle(h)[0] & c.FILE_ATTRIBUTE_REPARSE_POINT):
            raise ValueError("Unsafe Windows journal permissions")
        fd = msvcrt.open_osfhandle(h.Detach(), os.O_BINARY | (flags & (os.O_WRONLY | os.O_APPEND)))
    try:
        info = os.fstat(fd)
        if not stat.S_ISREG(info.st_mode) or info.st_nlink != 1 or (
                os.name != "nt" and (info.st_uid != os.geteuid() or stat.S_IMODE(info.st_mode) != 0o600)):
            raise ValueError("Unsafe journal")
        return fd
    except BaseException:
        os.close(fd)
        raise


def azure_cli():
    if os.name != "nt":
        return ["az"]
    # Invoke the official CLI interpreter directly, avoiding cmd.exe quoting.
    python = Path(os.environ["ProgramFiles"]) / "Microsoft SDKs/Azure/CLI2/python.exe"
    return [str(python), "-IBm", "azure.cli"]


@contextmanager
def windows_slot(suffix, wait=0):
    """A named kernel event exists only while the owning process holds its handle."""
    import ctypes
    from ctypes import wintypes
    import time

    if not 0 <= wait <= 900:
        raise ValueError("Invalid setup wait")
    api = ctypes.WinDLL("kernel32", use_last_error=True)
    create = api.CreateEventW
    create.argtypes = (wintypes.LPVOID, wintypes.BOOL, wintypes.BOOL, wintypes.LPCWSTR)
    create.restype = wintypes.HANDLE
    close = api.CloseHandle
    close.argtypes = (wintypes.HANDLE,)
    deadline = time.monotonic() + wait
    while True:
        ctypes.set_last_error(0)
        handle = create(None, True, False, "Global\\World-" + VM + suffix)
        error = ctypes.get_last_error()
        if not handle:
            raise ctypes.WinError(error)
        if error != 183:  # ERROR_ALREADY_EXISTS
            break
        close(handle)
        if not wait:
            if suffix == "-blob":
                raise RuntimeError("A World cache transfer is active. Recheck its result first.")
            raise RuntimeError("World VM command busy. Recheck its result first.")
        if time.monotonic() >= deadline:
            raise TimeoutError("Timed out before contacting the VM")
        time.sleep(0.1)
    try:
        yield
    finally:
        close(handle)


def lock_directory():
    """Keep Mac locks in the user's system directory across build-specific TMPDIRs."""
    if sys.platform != "darwin":
        return Path(tempfile.gettempdir())
    # Match existing default Mac locks. Never fall back to a build's private directory.
    output = subprocess.run(["/usr/bin/getconf", "DARWIN_USER_TEMP_DIR"], check=True,
                            stdout=subprocess.PIPE, text=True, timeout=5).stdout
    directory = Path(output.removesuffix("\n"))
    if not directory.is_absolute() or len(output.splitlines()) != 1 or not directory.is_dir():
        raise ValueError("Expected the macOS user temporary directory for World locks")
    return directory


@contextmanager
def command_slot(*, setup_wait=0):
    if os.name == "nt":
        with windows_slot("-command", setup_wait):
            yield
        return
    # Serialize infrastructure changes across workstation checkouts.
    path = lock_directory() / f"world-{os.getuid()}-{VM}.lock"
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
            *([] if os.name == "nt" else ["-o", "ControlMaster=auto", "-o", "ControlPersist=90s",
            "-o", "ControlPath=~/.ssh/world-%C"]), VM, command]


def remote(script, *, before=None):
    """Send one reviewed script via SSH. Never retry a write after an uncertain reply."""
    if before:
        before()
    command = ssh_command('test "$(hostname -s)" = vm-world-leikunx && exec sudo -n /bin/bash -s')
    with script.open("rb") as source:
        return subprocess.check_output(command, stdin=source, text=True, timeout=600)
