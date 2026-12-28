"""Install one verified, non-executable Siming invitation. No application switch."""
import fcntl
import hashlib
import json
import os
from pathlib import Path
import re
import secrets
import stat
import subprocess
import time

FILE = "player-group.bin"
LOCK = "/run/lock/world-xmu-deploy"
READ = os.O_RDONLY | os.O_NOFOLLOW | os.O_NONBLOCK


def require(condition, message):
    if not condition:
        raise ValueError(message)


def checksum(data):
    return hashlib.sha256(data).hexdigest()


def validate(job):
    require(set(job) == {"revision", "site", "expected", "digest", "expires", "size"},
            "Invalid invitation fields")
    require(re.fullmatch("[0-9a-f]{40}", job["revision"]), "Invalid active revision")
    for field in ("site", "digest", "expected"):
        if field != "expected" or job[field] != "none":
            require(re.fullmatch("[0-9a-f]{64}", job[field]), "Invalid digest")
    require(job["expected"] != job["digest"], "Already current")
    require(type(job["size"]) is int and 81 <= job["size"] <= 65536, "Invalid size")
    left = job["expires"] - int(time.time() * 1000)
    require(type(job["expires"]) is int and 0 < left <= 604800000, "Invalid lifetime")


def read(directory, name, private=False):
    with os.fdopen(os.open(name, READ, dir_fd=directory), "rb") as f:
        st = os.fstat(f.fileno())
        require(stat.S_ISREG(st.st_mode) and st.st_nlink == 1 and 0 < st.st_size <= 65536
                and not st.st_mode & (0o077 if private else 0o027), "Unsafe invitation file")
        data = f.read(65537)
        require(len(data) == st.st_size, "File changed")
        return data


def install(cache, state, job):
    validate(job)
    data = read(cache, job["digest"], private=True)
    header = str(job["expires"]).encode("ascii") + b"\n\x89PNG\r\n\x1a\n"
    require(checksum(data) == job["digest"] and len(data) == job["size"]
            and data.startswith(header), "Invitation does not match the verified receipt")
    temp = ".player-group-" + secrets.token_hex(16)
    fd = os.open(temp, os.O_WRONLY | os.O_CREAT | os.O_EXCL | os.O_NOFOLLOW, 0o600, dir_fd=state)
    try:
        with os.fdopen(fd, "wb") as f:
            require(f.write(data) == len(data), "Short write")
            f.flush()
            os.fchown(fd, -1, os.fstat(state).st_gid)
            os.fchmod(fd, 0o640)
            os.fsync(fd)
        try:
            previous = checksum(read(state, FILE))
        except FileNotFoundError:
            previous = "none"
        require(previous == job["expected"], "Invitation changed since review")
        os.replace(temp, FILE, src_dir_fd=state, dst_dir_fd=state)
        os.fsync(state)
        require(read(state, FILE) == data, "Readback failed")
    finally:
        try:
            os.unlink(temp, dir_fd=state)
        except FileNotFoundError:
            pass


def directory(name):
    real = (Path("/var/lib") / name).resolve(strict=True)
    require(real == Path("/var/lib/private") / name, "Unexpected state directory")
    fd = os.open(real, READ | os.O_DIRECTORY)
    require(not os.fstat(fd).st_mode & 0o027, "Unexpected directory permissions")
    return fd


def activate(job):
    validate(job)
    require(os.geteuid() == 0, "Root receiver required")
    with os.fdopen(os.open(LOCK, os.O_RDWR | os.O_NOFOLLOW | os.O_NONBLOCK), "r+b") as lock:
        st = os.fstat(lock.fileno())
        require(stat.S_ISREG(st.st_mode) and st.st_uid == 0 and st.st_nlink == 1
                and os.path.samestat(st, os.lstat(LOCK)), "Invalid deployment lock")
        fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        base = Path("/srv/world/releases/world-xmu")
        link = Path("/srv/world/services/world-xmu")
        pin = job["revision"]
        receipt = base / ".deploy" / pin
        site = Path("/etc/nginx/sites-available/world-xmu.leikunx.com")
        require(link.is_symlink() and link.readlink() == base / pin == link.resolve(strict=True)
                and json.loads((link / "version.json").read_bytes())["commitId"] == pin,
                "Active release changed")
        require(receipt.resolve(strict=True) == receipt
                and re.fullmatch(rb"[0-9a-f]{64}\n", (receipt / "archive.sha256").read_bytes())
                and site.resolve(strict=True) == site
                and (Path("/etc/nginx/sites-enabled") / site.name).resolve(strict=True) == site
                and (receipt / site.name).read_bytes() == site.read_bytes()
                and checksum(site.read_bytes()) == job["site"], "Check the active site receipt")
        subprocess.run(["systemctl", "is-active", "--quiet", "world-xmu"], check=True, timeout=8)
        subprocess.run(["systemctl", "is-active", "--quiet", "nginx"], check=True, timeout=8)
        cache = directory("world-blob")
        try:
            state = directory("world-xmu")
            try:
                install(cache, state, job)
            finally:
                os.close(state)
        finally:
            os.close(cache)
        print("GROUP_OK", pin, job["digest"], job["expires"])
