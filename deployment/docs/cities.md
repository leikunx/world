# Suzhou and Changsha releases

| Service        | Public walk                                                 | Atlas                                         | Sky view                                                                                                                         | Bun API        |
| -------------- | ----------------------------------------------------------- | --------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- | -------------- |
| world-suzhou   | [Pingjiang Road](https://world-suzhou.leikunx.com/)         | [Map](https://world-suzhou.leikunx.com/map)   | [White model](https://world-suzhou.leikunx.com/sky-view) · [Sandbox](https://world-suzhou.leikunx.com/sky-view?mode=sandbox)     | 127.0.0.1:3032 |
| world-changsha | [Du Fu River Pavilion](https://world-changsha.leikunx.com/) | [Map](https://world-changsha.leikunx.com/map) | [White model](https://world-changsha.leikunx.com/sky-view) · [Sandbox](https://world-changsha.leikunx.com/sky-view?mode=sandbox) | 127.0.0.1:3030 |

The canonical city overview is `/sky-view`. The default and `?mode=whitebox` show the same white model. The viewer loads the full landscape only with `?mode=sandbox` or an explicit mode switch. Nginx serves all three from the existing `white.html` entry and retains its old URL.

Each service has its own TLS certificate, Nginx site, unit, release link, static root and state directory in the [inventory](../../nginx-routing/production.json). Saves stay in the browser on the corresponding origin. Nginx serves the assets, including precompressed variants. Bun only handles the API.

## Prepare on the workstation

Use the [world-deploy-services checklist](../../.agents/skills/world-deploy-services/SKILL.md) and the Azure CLI account, VM and CPU checks in [Confirm the target](zhangzhou.md#confirm-the-target). Review the requested changes in a clean checkout with Bun 1.4.2. Pin GitHub main and the active releases. Check disk, deployment receipts and public service health. Keep Git, dependency installation, build, compression, tests, archive generation and reconstruction on the workstation.

For a verified first install only, follow the [HTTP challenge procedure](zhangzhou.md#prepare-a-first-installation) with the exact city hostname, port and unit above. Check for conflicting records, a listening port, an existing service, links, hook and certificates before changing anything. Create only its dedicated A record on the existing World VM address. Keep the wildcard and other sites. Match the public challenge bytes before obtaining the exact certificate via the existing Certbot webroot. Keep the HTTP gate with its 404 fallback until activation. The receiver checks that gate and restores it on first-install failure.

The commands below illustrate a Suzhou release in Bash. Set `CITY=world-changsha` for Changsha. For a coordinated release, list both approved names at the end of the package command to build once and obtain two independent archives. Select each city in turn for the checks, transfer and activation.

```sh
set -euo pipefail
umask 077
CITY=world-suzhou
REVISION=$(git rev-parse HEAD)
MAIN=$(git ls-remote origin refs/heads/main | cut -f1)
OUT=$(mktemp -d)
export WORLD_XMU_DATA_DIRECTORY="$OUT/isolated"
live_world() {
  curl -qfsS "https://$1.leikunx.com/api/version" |
    python3 -c 'import json,sys; print(json.load(sys.stdin)["commitId"])'
}
SIMING=$(live_world world-xmu)
EXPECTED=$(live_world "$CITY")
```

For the first installation use `EXPECTED=none` in place of the final command after checking the service is absent. A failed HTTP request alone cannot establish this.

```sh
bun install --cwd "services/$CITY" --frozen-lockfile --ignore-scripts
# Skip the preview build when a verified client matches this revision and origin.
bun run build --service "$CITY"
bun run --cwd "services/$CITY" test:e2e
# Use a disposable iPhone simulator on a Mac with Xcode.
bun run --cwd "services/$CITY" test:ios
for suite in deployment/scripts/tests/{city-release,*-zhangzhou}.test.py; do
  python3 -I -B "$suite"
done
bun --no-env-file deployment/scripts/package-city.ts "$REVISION" "$OUT" "$CITY"
```

The packager runs the root development build once for the selected cities in a fresh local checkout, checks entry points, lazy modules, models and precompressed files, and rejects unexpected files and client files of 100,000 bytes or more. Compare the archive with the local build. Publish the reviewed commit by a normal fast-forward when authorized. Check main, the live city and Siming again first. Reconcile any concurrent changes and refresh checks and pins before continuing.

## Incremental package

For a single upgrade, the packager can compare the new assets with the verified previous service on this workstation. Set `PREVIOUS_SERVICE` to that service directory with its own `package.json` and `dist/client/assets`. Check the previous commit and manifest against the live receipt. Use a fresh output directory. The same option supports Malaysia, Xiang’an, NJU Suzhou and Jiangsu University.

```sh
bun --no-env-file deployment/scripts/package-city.ts "$REVISION" "$OUT" "$CITY" \
  --previous-service "$PREVIOUS_SERVICE"
```

The archive lists byte-identical assets in `REUSE`. Rehearse `City(CITY).unpack(archive, stage, revision, previous)` locally with the old release directory and compare the entire client against the fresh build. The receiver checks the active revision, service identity and every copied digest. Use a full package for a first install or an uncertain baseline. The [shared packager](../../.agents/skills/world-deploy-services/references/shared-build.md) accepts an independent verified baseline for each selected service.

## Jiangsu University

For the playable campus select `CITY=world-ujs` before looking up the current revision. Its origin is [world-ujs.leikunx.com](https://world-ujs.leikunx.com/) and its API listens on port 3035. Use the same clean build and `package-city.ts` command with this name. Replay the full archive with `City("world-ujs").unpack` or supply the verified previous service as the fourth argument for an incremental package. Verify the entry HTML and its referenced, hashed JavaScript, WebP and binary assets. Confirm the installed receiver supports the playable UJS format before transfer. Replay the walk, both overview modes and /sky_view. Keep the local survey dashboard and test dataset on the workstation.

Follow [delivery](#deliver-one-city) with the UJS pins. Replace the city game checks with [the UJS checks](../../nginx-routing/README.md#jiangsu-university). Verify the image matches the package, the version is exact and the health response identifies the campus as `ujs`. Follow [recovery](#recovery) with `CITY=world-ujs` for an authorized rollback.

Keep a game tab open with prefetch disabled. After promotion, verify that the current link points to the new revision and that `/srv/world/services/world-ujs-previous` points to the outgoing revision. In the open tab, travel to an uncached area and compare a newly fetched tile against the outgoing package. Reopen the saved position in a fresh page. Only the previous client’s hashed JavaScript, binary chunks and WebP images are eligible for fallback. A failed switch restores the prior link state. Run a manual rollback using the active release’s script below and confirm the previous link is absent so the withdrawn assets are no longer offered.

## Deliver one city

Follow [SSH and Azure Blob delivery](azure-blob.md) with `SERVICE="$CITY"`, `PREVIOUS="$EXPECTED"` and the verified `SIMING` pin. Select a single service per command. Check the offline plan, the receipt and the complete private stage. Activation requires separate authorization. The VM runs the receiver under a quota of 80% of one CPU, nice 19 and idle I/O. The shared lock protects the switch. Check service health, Azure metrics and guest samples through the first full minute after activation.

Verify the active link, matching archive receipt, absent temporary stage, valid HTTPS, health identity, query-preserving redirects, `/`, `/map`, `/sky-view`, both explicit modes, `/white.html`, immutable compressed assets and missing-file 404s. In a fresh browser profile, switch models, zoom, select a landmark, enter the walk there, check each corner control, use the map, reopen a saved position and check repeat transfer size. With `?prefetch=0`, confirm that a new destination loads on demand. Check existing sites again before switching another city.

## Recovery

Inspect the private operation journal, public version, VM links and stage after an interruption. Never repeat a live or uncertain activation. Follow [stage recovery](azure-blob.md#status-cleanup-and-recovery) for the identical checked archive. The shared lock serializes promotion. On a failed switch the installer restores the previous site, hook, unit and release link and checks health. Confirm `ROLLBACK_OK` and both public and loopback responses. Keep both releases, data, proofs and certificates.

For an authorized rollback between compatible installed releases, use the exact full active and previous IDs under the same low-priority quota through pinned SSH. Check both receipts first. Validate `CITY` against the [inventory](../../nginx-routing/production.json) and its service guide, then run the following on the VM and repeat the public checks.

```sh
sudo -n systemd-run --quiet --wait --pipe --collect -p CPUQuota=80% -p Nice=19 \
  -p IOSchedulingClass=idle -- /bin/bash \
  "/srv/world/releases/$CITY/.deploy/$ACTIVE/activate-$CITY.sh" "$PREVIOUS" "$ACTIVE"
```
