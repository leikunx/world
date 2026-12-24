# Independent Xiang’an campus release

The [campus sandbox](https://xmu-xiangan.leikunx.com/campus?mode=sandbox) belongs to `xmu-xiangan`. The [site](../../nginx-routing/nginx/sites-available/xmu-xiangan.leikunx.com) serves static files and forwards the read-only API to the [unit](../../nginx-routing/systemd/xmu-xiangan.service) at `127.0.0.1:3037`. Browser storage holds progress. Keep `world-xmu-xiangan` on port 3023 and `world-sjtu` on port 3036 independent.

## Prepare

Follow the [single-site procedure](../../.agents/skills/world-deploy-services/single.md) and [campus receiver guide](cities.md). Pin origin/main, Siming and the selected service. Check the SSH host key, subscription, active links, receipts, available space, all cohosts and Azure and guest CPU before writes. Stop if health declines, measurements are stale or missing, or CPU reaches 70 percent.

For an authorized first install, verify the dedicated record, unit, service links, port, Nginx site, certificate and hook are unused. Follow the [first-install procedure](zhangzhou.md#prepare-a-first-installation) with the exact name `xmu-xiangan.leikunx.com` and port 3037. Keep the HTTP 404 challenge gate until activation. Verify the ACME probe, certificate, renewal timer and empty root-owned release directory. Only then use `PREVIOUS=none`.

## Build and validate locally

Use Bun 1.4.2 and Python 3.10 or newer on the workstation. Keep output, browser profiles and test data outside Git. Start with a clean checkout of the reviewed revision. Set `OUT` to a private, empty directory outside the checkout.

```sh
SERVICE=xmu-xiangan
REVISION=$(git rev-parse HEAD)
export WORLD_XMU_DATA_DIRECTORY="$OUT/game" XMU_XIANGAN_DATA_DIRECTORY="$OUT/xiangan"
bun .agents/skills/world-deploy-services/scripts/plan.ts --service "$SERVICE" --check-packages
bun run build:plan --service "$SERVICE"
for suite in city-release activate-zhangzhou receive-zhangzhou release-control receive-release blob-delivery blob-stage blob-deploy; do
  python3 -I -B "deployment/scripts/tests/$suite.test.py" || exit 1
done
bun --no-env-file deployment/scripts/package-city.ts "$REVISION" "$OUT" "$SERVICE"
(cd "$OUT" && shasum -a 256 -c "$SERVICE-$REVISION.tar.gz.sha256")
```

The packager installs frozen dependencies and runs root `bun run build:dev`. It checks the ordered resource table, compressed parts, hashes and size limit. Replay through `City("xmu-xiangan").unpack` in a private local directory. Compare the replayed client byte for byte. The runtime includes the built client, API, package and revision metadata. The archive also contains the site's activation and renewal scripts, unit and Nginx configuration. Keep the survey, source models and previews local.

## Publish, activate and recover

Confirm the reviewed revision is on remote main. Recheck the release pins, lock, CPU and health. Use the [verified regional Blob procedure](azure-blob.md#deploy-a-reviewed-release) with `--service xmu-xiangan`. This one label is explicitly supported by the protocol. Verify the installed worker digest and [qualify](azure-blob.md#measure-before-rollout) any update before use. Verify the private receipt before staging. Keep the protected receiver and lock for the switch.

Check `/api/health` for service `xmu-xiangan`, campus 377508 and status `ok`. Compare `/api/version` with the full Git ID, release link and archive receipt. Confirm `/`, `/campus`, `/sky-view`, `/sky_view`, sandbox links, redirects with queries, missing files and both script encodings. Use an isolated browser profile with Do Not Track for production verification.

```sh
XA_URL=https://xmu-xiangan.leikunx.com bun run --cwd services/xmu-xiangan test:e2e
```

Verify movement, saved position, library and arena guides, indoor loading, lake effects, cold and cached visits and disabled prefetch. Check cohost versions and Azure CPU through the first complete minute after activation. On interruption reconcile the private stage, logs, receipt, lock and live links before any other action. A failed first activation restores the HTTP gate. For a compatible installed revision use [city recovery](cities.md#recovery) with `CITY=xmu-xiangan`. Preserve certificates, proofs, data and existing releases.
