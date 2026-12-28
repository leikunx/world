# Shanghai Jiao Tong University Minhang release

Use the [World runbook](../../nginx-routing/README.md), [city packager](cities.md), [shared delivery guide](azure-blob.md) and [game checks](../../services/world-sjtu/not-code/README.md). Select only `world-sjtu`. The [site](../../nginx-routing/nginx/sites-available/world-sjtu.leikunx.com) owns `world-sjtu.leikunx.com` and the [unit](../../nginx-routing/systemd/world-sjtu.service) owns port 3036 on loopback. Browser saves remain local. The reserved service state directory is `/var/lib/world-sjtu`.

## Prepare

Verify Azure account, VM identity, pinned direct SSH, the release lock, disk space, cohost health and recent one-minute CPU averages and maxima before writes. Pause if metrics are stale or missing, guest health is degraded or CPU reaches 70 percent. Pin GitHub main, the current campus version and Siming. On a first installation verify absence of conflicting links, unit, listener, hook, TLS certificate, site and dedicated DNS. Follow the [first installation procedure](zhangzhou.md#prepare-a-first-installation) using this site's hostname. Keep the HTTP challenge gate returning 404 for other paths. Preserve all unrelated records and sites. Only a verified new installation may set `EXPECTED=none`.

## Workstation checks

Use Bun 1.4.2 and Python 3.10 or later. Work in a clean checkout at the reviewed revision. Use a private output directory outside Git and isolated save directories.

```sh
set -eu
umask 077
SERVICE=world-sjtu
REVISION=$(git rev-parse HEAD)
export WORLD_XMU_DATA_DIRECTORY="$OUT/isolated" WORLD_SJTU_DATA_DIRECTORY="$OUT/sjtu"
bun run build:plan --service "$SERVICE"
bun --no-env-file test ./.agents/skills/world-deploy-services/tests/plan.test.ts
for suite in city-release activate-zhangzhou receive-zhangzhou release-control receive-release blob-deploy blob-delivery blob-stage; do
  python3 -I -B "deployment/scripts/tests/$suite.test.py"
done
bun install --cwd "services/$SERVICE" --frozen-lockfile --ignore-scripts
bun run build --service "$SERVICE"
bun run --cwd "services/$SERVICE" test:e2e
bun --no-env-file deployment/scripts/package-city.ts "$REVISION" "$OUT" "$SERVICE"
(cd "$OUT" && shasum -a 256 -c "$SERVICE-$REVISION.tar.gz.sha256")
```

The packager runs root `bun run build:dev --service world-sjtu` in a clean workstation clone, including the deployment tests. Replay the verified archive locally through `City("world-sjtu").unpack`. Compare every client file. Exclude the survey, models, source project, caches and saves. Test the three public routes in Chromium and WebKit. Use the iOS Simulator checks on macOS.

## Open tabs during an upgrade

The SJTU site keeps the preceding generation of hashed scripts, styles and model fragments reachable for tabs that were already open. Before each upgrade, verify the live release link, archive receipt and local replay. Set `$sjtu_prior` in the [SJTU site](../../nginx-routing/nginx/sites-available/world-sjtu.leikunx.com) to the exact verified `/srv/world/releases/world-sjtu/<40-character-live-revision>/dist/client` path. Retain that installed release. The main site always serves the current entry document and API. Only a miss for an immutable asset can use the preceding tree. Never reuse a different campus or an arbitrary release directory.

Before packaging, run this check against the workstation replay of the live version. It needs a local Nginx binary, Node.js and Chrome. Set `NGINX_PATH` if Nginx is outside PATH.

```sh
export SJTU_PREVIOUS_ROOT="$PREVIOUS_REPLAY/release"
bun run --cwd services/world-sjtu test:upgrade
```

The test checks the pinned ID, swaps two local static trees on loopback and compares superseded assets byte for byte, including precompressed responses. It loads another character and starts navigation in the old tab, then reloads to verify the new entry and saved paint. Use the same verified prior directory for the packager's `--previous-service` option. After activation, check an old hashed module and character fragment, a missing asset, the latest entry and a saved choice. Rollback restores the selected release's own Nginx configuration.

## Activation and recovery

Publish through a normal fast-forward when authorized. Reconfirm the release pins, cohosts and CPU. Use the [same-region Blob release procedure](azure-blob.md) with the approved service, archive, Siming revision and verified `PREVIOUS`. Preserve the pinned SSH connection, protected receiver and lock throughout staging and activation. Each part requires a verified receipt. Check release identity and activation authorization again before switching. Use the rollback steps in [city recovery](cities.md#recovery) for a known installed revision. A failed first install restores the HTTP gate. Reconcile any interrupted operation using the receipt, journal, service links, stage and API before continuing.

Check the active SHA at `/api/version` and the `world-sjtu`, `sjtu-minhang` identity at `/api/health`. Compare public HTML, JS and CSS with the local package. Check both encodings and identity model chunks. Test `/`, `/sky-view`, both modes, `/campus`, redirects with queries, missing assets and browser saves. Check cohost health, the read-only issue board and delayed CPU through the first full minute after activation.
