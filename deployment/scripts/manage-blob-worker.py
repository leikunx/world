"""Inspect, install or restore only the World VM's unprivileged artifact cache."""
import argparse
import hashlib
import json
import os
from pathlib import Path
import re
import runpy
import tempfile

HERE = Path(__file__).resolve().parent
SENDER = runpy.run_path(str(HERE / "send-blob.py"))
CONTROL, A = SENDER["CONTROL"], SENDER["A"]
COMMON = A["CONTROL"]
require = A["require"]
UNIT = "world-blob-pull.service"
PREFIX = """#!/bin/bash
set -euo pipefail
export PATH=/usr/sbin:/usr/bin:/sbin:/bin LC_ALL=C
umask 077
test "$(hostname -s)" = vm-world-leikunx
test "$(id -u)" = 0
base=/opt/world-blob
unit=world-blob-pull.service
file=/etc/systemd/system/$unit
previous=none
if test -e "$file" || test -L "$file"; then
  test -f "$file" && test ! -L "$file"
  previous=$(sed -n 's/^# World artifact cache //p' "$file")
  [[ "$previous" =~ ^[a-f0-9]{64}$ ]]
  cmp "$file" "$base/$previous/$unit"
else
  test "$(systemctl show --property=LoadState --value "$unit")" = not-found
fi
"""


def bundle(account):
    require(A["PROTOCOL"]["ACCOUNT"].fullmatch(account), "Invalid account name")
    files = {name: (HERE / name).read_bytes() for name in ("blob-protocol.py", "blob-worker.py", "blob-submit.py")}
    unit = (HERE / (UNIT + ".in")).read_text().replace("@ACCOUNT@", account)
    version = hashlib.sha256(b"\0".join([*files.values(), unit.encode()])).hexdigest()
    unit = f"# World artifact cache {version}\n" + unit.replace("@VERSION@", version)
    require("@" not in unit, "Unresolved placeholders")
    files[UNIT] = unit.encode()
    return version, files


def script(action, account, expected=None, restore=None):
    if action == "status":
        return PREFIX + """
echo "WORKER_VERSION $previous"
if test "$previous" != none; then
  systemctl show "$unit" -p ActiveState -p SubState -p CPUUsageNSec -p MemoryCurrent -p NRestarts \
    -p CPUQuotaPerSecUSec -p CPUWeight -p ActiveEnterTimestampMonotonic -p MemoryPeak
  awk '{print "HOST_UPTIME_SECONDS", $1}' /proc/uptime
  echo "CACHE_FILES $(find -H /var/lib/world-blob -mindepth 1 -maxdepth 1 -type f -printf . | wc -c)"
  systemctl is-enabled "$unit" || :
fi
echo WORKER_STATUS_OK
""", "WORKER_STATUS_OK"
    version, files = bundle(account)
    require(action in ("install", "restore") and
            re.fullmatch(r"(?:none|[0-9a-f]{64})", expected or ""), "Set the expected worker version")
    require((action == "restore") == bool(restore), "Provide --restore-version only for restore")
    if restore:
        require(re.fullmatch("[0-9a-f]{64}", restore), "Invalid restore version")
        version = restore
    require(expected != version, "Already installed. Check status instead")
    setup = PREFIX + f"""
test "$previous" = {expected}
test ! -L /run/lock/world-xmu-deploy
exec 9<>/run/lock/world-xmu-deploy
flock -n 9
systemctl is-active --quiet nginx
systemctl is-active --quiet world-xmu
{COMMON['CPU_GUARD']}
test "$(stat -f -c '%a' /var/lib)" -gt 65536
test "$(awk '/MemAvailable:/ {{print $2}}' /proc/meminfo)" -gt 98304
test ! -L "$base"
if test ! -e "$base"; then mkdir -m 755 "$base"; fi
test "$(realpath "$base")" = "$base"
test "$(stat -c '%u:%a' "$base")" = 0:755
version={version}
dest=$base/$version
scratch=$(mktemp -d "$base/.install-XXXXXXXX")
trap 'rm -f -- "$scratch/blob-protocol.py" "$scratch/blob-worker.py" "$scratch/blob-submit.py" "$scratch/$unit" "$scratch/new"; rmdir "$scratch"' EXIT
"""
    if not restore:
        for name, data in files.items():
            setup += CONTROL["encode"]('"$scratch/' + name + '"', data)
        setup += """
chmod 644 "$scratch/"*
if test -e "$dest"; then
  for name in blob-worker.py blob-protocol.py blob-submit.py "$unit"; do cmp "$scratch/$name" "$dest/$name"; done
else
  test ! -L "$dest"
  install -d -m 755 "$dest"
  install -m 644 "$scratch/"* "$dest/"
fi
"""
    else:
        setup += f'grep -Fxq "Environment=WORLD_BLOB_ACCOUNT={account}" "$dest/$unit"\n'
    setup += """
test "$(realpath "$dest")" = "$dest"
test "$(stat -c '%u:%a' "$dest")" = 0:755
grep -Fxq "# World artifact cache $version" "$dest/$unit"
for name in blob-worker.py blob-protocol.py "$unit"; do
  test "$(stat -c '%u:%a' "$dest/$name")" = 0:644
done
systemd-analyze verify "$dest/$unit" >/dev/null
switch_unit() {
  install -m 644 "$1/$unit" "$scratch/new"
  mv -Tf "$scratch/new" "$file"
  systemctl daemon-reload
  systemctl enable "$unit"
  systemctl restart "$unit"
}
undo() {
  trap - ERR
  if test "$previous" = none; then
    systemctl disable --now "$unit" || :
    if cmp -s "$file" "$dest/$unit"; then rm "$file"; fi
    systemctl daemon-reload
  else
    switch_unit "$base/$previous"
  fi
  echo WORKER_RESTORED "$previous"
  exit 1
}
set -E
trap undo ERR
switch_unit "$dest"
invocation=$(systemctl show -p InvocationID --value "$unit")
for i in {1..24}; do
  if journalctl --quiet --no-pager -o cat "_SYSTEMD_INVOCATION_ID=$invocation" -n 10 | grep -Fxq WORLD_BLOB_ONLINE; then
    systemctl is-active --quiet "$unit"
    systemctl is-enabled --quiet "$unit"
    trap - ERR
    echo "WORKER_INSTALLED $version"
    exit 0
  fi
  sleep 1
done
false
"""
    require(len(setup) < 150000, "Installation command too large")
    return setup, "WORKER_INSTALLED " + version


def main():
    cli = argparse.ArgumentParser(description=__doc__, allow_abbrev=False)
    cli.add_argument("action", choices=("version", "status", "install", "restore"))
    cli.add_argument("--expected", help="Current worker digest or none on the first install")
    cli.add_argument("--restore-version")
    args = cli.parse_args()
    if args.action == "version":
        print(bundle(os.environ["WORLD_BLOB_ACCOUNT"])[0])
        return
    account, region = (None, None) if args.action == "status" else SENDER["environment"]()
    body, marker = script(args.action, account, args.expected, args.restore_version)
    if args.action != "status":
        require(not CONTROL["local"]("git", "status", "--porcelain", "--untracked-files=all"),
                "Install from a clean reviewed checkout")
        A["setup"]()
    print(json.dumps({"region": region, "action": args.action, "expectedReply": marker}), flush=True)
    with tempfile.TemporaryDirectory(prefix="world-blob-install-") as folder:
        path = Path(folder) / "control.sh"
        path.write_text(body, encoding="ascii", newline="\n")
        def check_host():
            if args.action != "status":
                CONTROL["health"]("world-xmu")
                CONTROL["XMU"]["cpu"]()
                vm = A["machine"]()
                require(vm["region"] == region and vm["identity"] and vm["state"] in ("Succeeded", "Updating"),
                        "World VM metadata changed. Recheck the host")
                A["verify_store"](account, region)
        reply = COMMON["remote"](path, before=check_host)
    print(reply[-1800:])
    require(reply.splitlines().count(marker) == 1, "Run status and reconcile the worker before retrying")
    if args.action != "status":
        CONTROL["health"]("world-xmu")


if __name__ == "__main__":
    main()
