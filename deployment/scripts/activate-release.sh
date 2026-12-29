#!/bin/bash
# Called by the receiver, or directly as root to roll back to an installed release.
set -euo pipefail
export PATH=/usr/sbin:/usr/bin:/sbin:/bin LC_ALL=C
umask 022
[[ $EUID == 0 && ( $# == 2 || $# == 3 || ( $# == 4 && $4 == --check-site && $1 == "$2" ) ) ]]
revision=$1
expected=$2
[[ $revision =~ ^[0-9a-f]{40}$ && $expected =~ ^[0-9a-f]{40}$ && ( $# == 4 || $revision != "$expected" ) ]]

root=/srv/world
etc=/etc
lock=/run/lock/world-xmu-deploy
name=world-xmu
host=world-xmu.leikunx.com
board=world-issues.leikunx.com
verification=a535fc15ff8fc233661c047ea66cac62.txt
proof=/var/www/world-xmu/$verification
current=$root/services/$name
prior=$root/services/$name-previous
releases=$root/releases/$name
target=$releases/$revision
previous=$releases/$expected
controls=$releases/.deploy/$revision
unit=$etc/systemd/system/$name.service
social=$name-social.service
companion=$etc/systemd/system/$social
[[ ! -L $companion ]]
if [[ -e $companion ]]; then
  # A process outside the previous release is not ours to replace.
  [[ -f $companion && -s $releases/.deploy/$expected/$social ]]
  cmp "$companion" "$releases/.deploy/$expected/$social"
fi
site=$etc/nginx/sites-available/$host
hook=$etc/letsencrypt/renewal-hooks/deploy/$name
cert=$etc/letsencrypt/live/$host/fullchain.pem

# The receiver passes an already locked descriptor. An explicit rollback
# acquires the same lock and must name the version it expects to replace.
[[ ! -L $lock ]]
if (( $# >= 3 )); then
  fd=$3
else
  exec 9>>"$lock"
  fd=9
fi
[[ $fd =~ ^[0-9]+$ ]]
python3 -I -B - "$fd" "$lock" <<'PY'
import fcntl, os, sys
fd = int(sys.argv[1])
if not os.path.samestat(os.fstat(fd), os.stat(sys.argv[2])):
    sys.exit("Unexpected deployment lock")
fcntl.flock(fd, fcntl.LOCK_EX | fcntl.LOCK_NB)
PY
[[ -L $current && $(readlink "$current") == "$previous" ]]
saved_prior=
if [[ -L $prior ]]; then
  saved_prior=$(readlink "$prior")
  [[ ${saved_prior%/*} == "$releases" && ${saved_prior##*/} =~ ^[0-9a-f]{40}$ ]]
else
  [[ ! -e $prior ]]
fi
[[ -d $previous && ! -L $previous && -d $target && ! -L $target ]]
[[ -d $controls && ! -L $controls && -f $controls/SHA256SUMS ]]
[[ $(realpath "$etc/nginx/sites-enabled/$host") == "$site" ]]
for file in "$site" "$unit" "$hook" "$proof"; do
  [[ -s $file && ! -L $file ]]
done
[[ $(wc -c < "$proof") -eq 40 ]]
openssl x509 -in "$cert" -noout -checkend 3600
openssl x509 -in "$cert" -noout -checkhost "$host" | grep -F 'does match certificate'
if [[ -f "$target/dist/client/issues.html" ]]; then
  boardcert=$etc/letsencrypt/live/$board/fullchain.pem
  openssl x509 -in "$boardcert" -noout -checkend 3600
  openssl x509 -in "$boardcert" -noout -checkhost "$board" | grep -F 'does match certificate'
fi
# Allow a manual rollback when the new API is down.
if (( $# >= 3 )); then systemctl is-active --quiet "$name"; fi
systemctl is-active --quiet nginx

work=$(mktemp -d "$root/services/.activate-XXXXXXXX")
changed=0
point_to() {
  ln -sfn "$1" "$work/link" && mv -Tf "$work/link" "${2:-$current}"
}

requests=0
fetch() {
  local status
  ((++requests))
  status=$(curl -q --noproxy '*' --resolve "$host:443:127.0.0.1" --resolve "$host:80:127.0.0.1" \
    --resolve "$board:443:127.0.0.1" --resolve "$board:80:127.0.0.1" \
    -sS --connect-timeout 2 --max-time 4 --max-filesize 1048576 -H 'Accept-Encoding: identity' \
    -o "$2" -w '%{http_code}%{redirect_url}' "$1") || return 1
  [[ $status == "${3:-200}" ]] || { echo "Unexpected response $status from $1" >&2; return 1; }
}

check_api() {
  fetch "$1/api/health" "$work/health" || return 1
  fetch "$1/api/version" "$work/version" || return 1
  python3 -I -B - "$work" "$releases/$2/version.json" "$2" <<'PY'
import json, sys
from pathlib import Path
work = Path(sys.argv[1])
health = json.loads((work / "health").read_bytes())
live = json.loads((work / "version").read_bytes())
expected = json.loads(Path(sys.argv[2]).read_bytes())
if health != {"service":"world-xmu", "status":"ok"} or live != expected or live["commitId"] != sys.argv[3]:
    sys.exit("Wrong health response or running API version")
PY
}

check_campus() {
  campus_hz=none
  [[ -f $releases/.deploy/$2/$social ]] || return 0
  fetch "$1/api/campus/health" "$work/social" || return 1
  campus_hz=$(python3 -I -B - "$work/social" "$2" <<'PY'
import json, sys
from pathlib import Path
data = json.loads(Path(sys.argv[1]).read_bytes())
if (data.get("service") != "world-xmu-social" or data.get("status") != "ok"
        or data.get("commitId") != sys.argv[2]):
    sys.exit("Wrong live campus revision")
# The guest can shed load during a switch. Report the observed rate for
# workstation follow-up without restarting a healthy service under pressure.
hz = data.get("hz")
if type(hz) is not int or hz not in (0, 1, 2, 3, 5):
    sys.exit("Invalid live campus sync rate")
print(hz)
PY
  )
}

api_port=3022
campus_port=3037

# The two Type=simple services can still be opening their databases when
# systemctl returns. Give both loopback listeners up to two seconds without
# connecting. The HTTP checks remain authoritative even if procfs is absent.
wait_for_listeners() {
  local table=/proc/net/tcp api campus attempt slot address peer state rest
  local api_ready campus_ready
  [[ -r $table ]] || return 0
  printf -v api '0100007F:%04X' "$api_port"
  printf -v campus '0100007F:%04X' "$campus_port"
  for ((attempt=0; attempt<20; attempt++)); do
    api_ready=0
    campus_ready=0
    while read -r slot address peer state rest; do
      [[ $state == 0A ]] || continue
      case $address in
        "$api") api_ready=1 ;;
        "$campus") campus_ready=1 ;;
      esac
      if (( api_ready && campus_ready )); then return 0; fi
    done < "$table" || return 0
    sleep 0.1
  done
}

check_backend() {
  check_api "http://127.0.0.1:$api_port" "$1" || return 1
  check_campus "http://127.0.0.1:$campus_port" "$1" || return 1
  if [[ -f $releases/.deploy/$1/archive.sha256 ]]; then
    # The last release before the migration also served pages from Bun.
    fetch "http://127.0.0.1:$api_port/" "$work/root" 404 || return 1
  fi
}

check_site() {
  local web=$releases/$1/dist/client campus=campus.html protocol query='check=release&v=1'
  if [[ -f $releases/.deploy/$1/archive.sha256 ]]; then
    campus=campus
    fetch "https://$host/campus.html?$query" "$work/redirect" "308https://$host/campus?$query" || return 1
    fetch "https://$host/index.html?$query" "$work/redirect" "308https://$host/?$query" || return 1
  fi
  check_api "https://$host" "$1" || return 1
  check_campus "https://$host" "$1" || return 1
  fetch "https://$host/" "$work/home" && cmp "$work/home" "$web/index.html" || return 1
  fetch "https://$host/$campus" "$work/campus" && cmp "$work/campus" "$web/campus.html" || return 1
  # Older releases have no sky-view entry and must still pass rollback checks.
  if grep -Fq 'id="skyTools"' "$web/campus.html"; then
    local path
    local -a paths=(sky-view)
    # Unchanged workers serve the same HTML for all modes. The browser
    # still exercises both explicit modes after every release.
    if [[ ${2:-full} != app ]]; then
      paths+=('sky-view?mode=whitebox' 'sky-view?mode=sandbox')
    fi
    for path in "${paths[@]}"; do
      fetch "https://$host/$path" "$work/sky" && cmp "$work/sky" "$web/campus.html" || return 1
    done
  fi
  # Pre-board releases remain valid rollback destinations.
  if [[ -f "$web/issues.html" ]]; then
    fetch "https://$board/" "$work/board" && cmp "$work/board" "$web/issues.html" || return 1
    fetch "https://$board/api/issues?limit=1" "$work/issues" || return 1
    fetch "https://$host/api/issues?limit=1" "$work/reports" || return 1
    python3 -I -B - "$work/issues" "$work/reports" <<'PY' || return 1
import json, sys
from pathlib import Path
for path in sys.argv[1:]:
    data = json.loads(Path(path).read_bytes())
    if set(data["counts"]) != {"open", "progress", "resolved"} or not isinstance(data["items"], list):
        sys.exit("Unexpected feedback response")
PY
  fi
  for protocol in http https; do
    fetch "$protocol://$host/$verification" "$work/proof" && cmp "$work/proof" "$proof" || return 1
  done
}

# A reload can leave old workers replying 200. Require consecutive successes
# on fresh connections for reloads and both kinds of rollback.
wait_for() {
  local required=$1 attempt matched=0
  shift
  for ((attempt=1; attempt<=12; attempt++)); do
    if "$@" >"$work/check.log" 2>&1; then
      if (( ++matched >= required )); then return 0; fi
    else
      matched=0
    fi
    sleep 1
  done
  cat "$work/check.log" >&2
  echo "$1 did not converge for $2" >&2
  return 1
}

# The shared site receiver owns the transaction. This mode can only inspect
# the linked revision, using this installer's complete checks under its lock.
if (( $# == 4 )); then
  trap 'rm -rf -- "$work"' EXIT
  wait_for 1 check_backend "$revision"
  backend_hz=$campus_hz
  wait_for 2 check_site "$revision"
  echo "SITE_CHECKS $revision backend_hz=$backend_hz site_hz=$campus_hz"
  exit 0
fi

# Never use the old broad rollback to cross a reviewed site transition.
if [[ -e $releases/.deploy/.site-$expected || -e $releases/.deploy/.site-$revision ]]; then
  if ! cmp -s "$releases/.deploy/$expected/$host" "$site" || ! cmp -s "$controls/$host" "$site"; then
    rm -rf -- "$work"
    exit 1
  fi
fi

# The main service wants the companion. PartOf keeps their restarts in
# the same transaction. A pre-multiplayer target has no companion unit.
sync_companion() {
  if [[ -f $1 ]]; then
    install -m 0644 "$1" "$companion" || return 1
  elif [[ -f $companion ]]; then
    if systemctl is-active --quiet "$social"; then
      systemctl stop "$social" || return 1
    fi
    rm -f -- "$companion" || return 1
  fi
}

cleanup() {
  local code=$? failed=0
  trap - EXIT
  trap '' HUP INT TERM
  set +e
  if (( changed )); then
    echo "Activation failed, restoring $expected" >&2
    cp -p "$work/site.before" "$site" || failed=1
    cp -p "$work/unit.before" "$unit" || failed=1
    cp -p "$work/hook.before" "$hook" || failed=1
    sync_companion "$work/social.before" || failed=1
    if [[ -n $saved_prior ]]; then
      point_to "$saved_prior" "$prior" || failed=1
    else
      rm -f -- "$prior" || failed=1
    fi
    if [[ $(readlink "$current") != "$previous" ]]; then
      point_to "$previous" || failed=1
      systemctl daemon-reload || failed=1
      systemctl restart "$name" || failed=1
    fi
    wait_for 1 check_backend "$expected" || failed=1
    nginx -t && systemctl reload nginx || failed=1
    wait_for 2 check_site "$expected" || failed=1
    if (( failed )); then
      echo "ROLLBACK_FAILED backups retained in $work" >&2
      exit 1
    fi
    echo "ROLLBACK_OK $expected" >&2
    code=1
  fi
  rm -rf -- "$work"
  exit "$code"
}
trap cleanup EXIT
trap 'exit 130' HUP INT TERM

ln -s "$target" "$work/release"
ln -s "$controls" "$work/deploy"
(cd "$work" && sha256sum --check --strict --quiet "$controls/SHA256SUMS")
cp -p "$site" "$work/site.before"
cp -p "$unit" "$work/unit.before"
cp -p "$hook" "$work/hook.before"
if [[ -f $companion ]]; then cp -p "$companion" "$work/social.before"; fi

# An application-only upgrade does not need to wake every systemd unit
# or replace the shared Nginx workers. Require the installed controls, old
# release and new release to agree. A rollback always takes the full path.
unchanged_control() {
  local before=$releases/.deploy/$expected/$1
  [[ -s $before && -s $controls/$1 && -f $2 && ! -L $2 ]] &&
    cmp -s "$before" "$2" && cmp -s "$controls/$1" "$2"
}
same_controls() {
  [[ -s $releases/.deploy/$expected/archive.sha256 ]] &&
    unchanged_control "$host" "$site" &&
    unchanged_control "$name.service" "$unit" &&
    unchanged_control "$social" "$companion" &&
    unchanged_control reload-certificate.sh "$hook" &&
    [[ $(systemctl show -p NeedDaemonReload --value "$name.service") == no ]] &&
    [[ $(systemctl show -p NeedDaemonReload --value "$social") == no ]]
}
reload=1
if (( $# == 3 )) && same_controls; then reload=0; fi

# Keep the receiver lock while the workstation publishes the exact candidate.
# No configuration, symlink or running service has changed at this point.
if [[ ${WORLD_XMU_AWAIT_MAIN+x} == x ]]; then
  (( $# == 3 && reload == 0 )) || exit 1
  [[ $WORLD_XMU_AWAIT_MAIN =~ ^[a-f0-9]{64}$ ]] || exit 1
  [[ $(<"$controls/archive.sha256") == "$WORLD_XMU_AWAIT_MAIN" ]] || exit 1
  nginx -t || exit 1
  pin="$revision $expected $WORLD_XMU_AWAIT_MAIN"
  echo "READY_FOR_MAIN $pin"
  IFS= read -r -t 90 -n 180 approval || exit 1
  [[ $approval == "ACTIVATE $pin" ]] || exit 1
  [[ $(readlink "$current") == "$previous" ]] || exit 1
  [[ $(readlink "$prior" || true) == "$saved_prior" ]] || exit 1
  [[ $(<"$controls/archive.sha256") == "$WORLD_XMU_AWAIT_MAIN" ]] || exit 1
  same_controls || exit 1
  systemctl is-active --quiet nginx || exit 1
  systemctl is-active --quiet "$name" || exit 1
  # Sample again after the network round trip and before touching either link.
  sample() {
    read -r label user nice system idle wait irq softirq steal rest < /proc/stat || exit 1
    [[ $label == cpu ]] || exit 1
    busy=$((user + nice + system + irq + softirq + steal))
    total=$((busy + idle + wait))
  }
  sample
  before_busy=$busy before_total=$total
  sleep 1
  sample
  (( total > before_total && busy >= before_busy )) || exit 1
  usage=$((10000 * (busy - before_busy) / (total - before_total)))
  printf 'VM_CPU %d.%02d%%\n' "$((usage / 100))" "$((usage % 100))"
  (( usage < 7000 )) || exit 1
fi
changed=1
if (( reload )); then
  install -m 0644 "$controls/$host" "$site"
  install -m 0644 "$controls/$name.service" "$unit"
  install -m 0755 "$controls/reload-certificate.sh" "$hook"
fi
if [[ ${WORLD_XMU_AWAIT_MAIN+x} != x ]]; then nginx -t; fi
# An open game can request its first feedback bundle after promotion.
# Never keep serving a deliberately rolled-back version.
if (( $# == 3 )); then
  point_to "$previous" "$prior"
else
  rm -f -- "$prior"
fi
point_to "$target"
if (( reload )); then
  sync_companion "$controls/$social"
  systemctl daemon-reload
else
  echo "Unchanged Siming controls, restarting only the application"
fi
systemctl restart "$name"
if (( reload )); then
  systemctl reload nginx
else
  wait_for_listeners
fi
wait_for 1 check_backend "$revision"
backend_hz=$campus_hz
if (( reload )); then
  wait_for 2 check_site "$revision"
else
  wait_for 1 check_site "$revision" app
fi
changed=0
echo "SIMING_CHECKS requests=$requests backend_hz=$backend_hz site_hz=$campus_hz"
echo "RELEASE_OK $revision"
