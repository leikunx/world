# Nanjing University Suzhou Campus releases

[Walk](https://world-suzhou-nju.leikunx.com/) · [White model](https://world-suzhou-nju.leikunx.com/sky_view) · [Sandbox](https://world-suzhou-nju.leikunx.com/sky_view?mode=sandbox) · [Nginx site](../../nginx-routing/nginx/sites-available/world-suzhou-nju.leikunx.com) · [Bun unit](../../nginx-routing/systemd/world-suzhou-nju.service)

Select only `world-suzhou-nju`. The Suzhou city service and the Xiamen campuses have separate releases. Nginx serves the shared page, content-addressed modules and binary parts. The unit listens on `127.0.0.1:3034` for the read-only API. The reserved state directory is `/var/lib/world-suzhou-nju`. Saves and postcards stay in the player's browser.

## Prepare the site

Use the [release runbook](../../nginx-routing/README.md), [city packaging guide](cities.md) and [campus guide](../../services/world-suzhou-nju/not-code/README.md). Use pinned SSH to `vm-world-leikunx` for guest commands. Use Azure CLI for resource identity, DNS and Monitor. Keep Git, builds, conversion, installation, compression, tests and archive replay on the workstation.

Record the full main, live service and Siming revisions. Confirm the approved Azure account, VM resource, guest identity, cohost health, deployment lock, free space and release links. Before transfer, during staging, before activation and after activation, check one-minute Azure Monitor CPU averages and maxima along with guest CPU. Pause writes for degraded health, stale or missing data, or CPU at or above 70 percent. Confirm the dedicated A record, TLS certificate, renewal timer, Nginx site, systemd unit and port. For a verified first installation only, follow the [HTTP challenge procedure](zhangzhou.md#prepare-a-first-installation) with this site's own hostname and port. Keep the 404 gate until activation. Set `EXPECTED=none` only when the host has no installed release or conflicting unit.

## Verify and package

Use a clean checkout, Bun 1.4.2 and Python 3.10 or newer. Set `PYTHON` to the interpreter and `OUT` to a new private directory outside Git. The packager installs frozen dependencies in all services and runs root `bun run build:dev` in a clean local clone. Run browser tests in the service with frozen dependencies and a verified local build. Use the same revision for the checks and archive.

```sh
set -eu
umask 077
CITY=world-suzhou-nju
REVISION=$(git rev-parse HEAD)
export WORLD_XMU_DATA_DIRECTORY="$OUT/isolated" WORLD_SUZHOU_NJU_DATA_DIRECTORY="$OUT/nju"
bun run build:plan --service "$CITY"
for suite in city-release activate-zhangzhou receive-zhangzhou send-zhangzhou receive-release send-release; do
  "$PYTHON" -I -B "deployment/scripts/tests/$suite.test.py"
done
bun run --cwd "services/$CITY" build:dev
bun run --cwd "services/$CITY" test:e2e
bun run --cwd "services/$CITY" test:play
bun run --cwd "services/$CITY" test:loading
bun run --cwd "services/$CITY" test:power
bun --no-env-file deployment/scripts/package-city.ts "$REVISION" "$OUT" "$CITY"
ARCHIVE="$OUT/$CITY-$REVISION.tar.gz"
(cd "$OUT" && shasum -a 256 -c "$CITY-$REVISION.tar.gz.sha256")
```

Run `test:ios` from the service on a Mac with Xcode and a simulator runtime. For upgrades, use [incremental packaging](cities.md#incremental-package) only with a verified previous tree. Replay the archive locally through `City(CITY).unpack` from `receive-city.py` and compare every client file with the local build. The JS and CSS have independent gzip and Brotli encodings. The model and texture streams already contain gzip or WebP data. Their ordered chunks travel as identity bytes, with no second HTTP compression layer.

## Release and recover

Publish the reviewed revision by fast-forward when authorized. Recheck main, the live site and Siming pins. Set `SIMING` to the verified public Siming revision and `EXPECTED` to the current campus revision or the confirmed first-install value. Review each result before the next command. The shared sender uses SSH for this target. The guest receiver runs under a transient 10 percent CPU quota, nice 19 and idle I/O.

```sh
export WORLD_XMU_SSH_HOST=vm-world-leikunx
export AZURE_RESOURCE_GROUP=VM-WORLD-LEIKUNX_GROUP
export AZURE_SUBSCRIPTION_ID="$(az account show --query id -o tsv)"
deliver_nju() {
  "$PYTHON" -I -B deployment/scripts/send-zhangzhou.py --service "$CITY" "$@" \
    "$REVISION" "$EXPECTED" "$SIMING" "$ARCHIVE" "$OUT/nju-journal.jsonl"
}
deliver_nju status
deliver_nju stage --batch-parts 8
deliver_nju status
```

If Git smart HTTP is unavailable but the public GitHub API works, set `WORLD_NJU_GITHUB_API=1` for the NJU sender. This selects a fresh HTTPS lookup of the [main reference](https://api.github.com/repos/leikunx/world/git/ref/heads/main) for each revision check. The repository, branch, commit type and full ID must match. Stop on any failed check or mismatch. Leave the variable unset for `git ls-remote`. VM operations still require pinned SSH.

Require the correct current link, a complete stage, `STATUS_OK`, no missing parts and no candidate receipt. Repeat pins, CPU and health before a separately authorized activation. Run `deliver_nju activate` once, then `deliver_nju status`. Check the new active link, receipt digest, absent transfer stage and API identity. Confirm `/api/health` returns status `ok`, service `world-suzhou-nju` and campus `nju-suzhou`. Compare `/api/version` with the full commit.

Verify all three public entries, HTTP and trailing-slash redirects with queries intact, `/sky-view`, `/campus?mode=sandbox`, the legacy `sandsandbox` spelling, cache headers, compressed scripts, identity model parts and 404 responses. Use fresh profiles and set `NJU_BASE_URL=https://world-suzhou-nju.leikunx.com` for `test:e2e` and `test:play`. Check movement, camera changes, a route, both tours, progress, saves and cold and repeat visits. Confirm unchanged cohost revisions and health, including the issue list. Check delayed CPU through the first complete minute after activation.

For an interruption, reconcile the private journal, installed receipt, links and stage before resuming missing parts of the same verified archive. Never repeat an uncertain activation. Check automatic recovery for `ROLLBACK_OK` and verify the previous site or first-install gate. For an authorized rollback between compatible installed revisions, follow [city recovery](cities.md#recovery) over the same pinned SSH channel with this campus's own active and previous IDs, receipts and activation script. Preserve certificates, data and both installed releases.
