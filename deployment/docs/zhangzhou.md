# Publish World XMU Zhangzhou

[Game](https://world-xmu-zhangzhou.leikunx.com/) · [Inventory](../../nginx-routing/production.json) · [Nginx site](../../nginx-routing/nginx/sites-available/world-xmu-zhangzhou.leikunx.com) · [API unit](../../nginx-routing/systemd/world-xmu-zhangzhou.service)

Zhangzhou shares the World VM with Siming and the issue board. Nginx serves `dist/client` and proxies only `/api/` to Bun on `127.0.0.1:3024`. Leave Siming on port 3022 and preserve both existing sites, all domain proofs, user data and certificates. Keep builds, Git, dependencies, asset processing and packaging on the workstation. Use pinned SSH for VM steps and [regional Azure Blob](azure-blob.md) for private packages.

The more specific `/api/campus/` prefix uses the [shared companion](../../nginx-routing/README.md#siming-and-the-issue-board) on loopback port 3037. Before enabling a new room, deploy its server support with Siming. Run `bun run test:companions` from this service after building. After a switch, verify that `/api/campus/health` returns `campus: zhangzhou` and the active **Siming** revision. Check the online list, invitation and chat controls with isolated profiles. Exchange test messages only between your own isolated profiles. Keep feedback submissions local.

## Confirm the target

Run workstation commands in Bash from the reviewed checkout root. Verify the signed-in Azure account and subscription before selecting the existing VM.

```sh
set -euo pipefail
umask 077
az account show --query '{name:name,id:id}' -o table
```

```sh
export AZURE_SUBSCRIPTION_ID="$(az account show --query id -o tsv)"
export AZURE_RESOURCE_GROUP=VM-WORLD-LEIKUNX_GROUP
VM=vm-world-leikunx
az vm show -d -g "$AZURE_RESOURCE_GROUP" -n "$VM" --query '{id:id,ip:publicIps,state:powerState}'
VM_ID=$(az vm show -g "$AZURE_RESOURCE_GROUP" -n "$VM" --query id -o tsv)
check_world_cpu() {
  az monitor metrics list --resource "$VM_ID" --metric "Percentage CPU" \
    --interval PT1M --aggregation Average Maximum --offset 12m \
    --query 'value[0].timeseries[0].data' -o table
}
check_world_cpu
```

Confirm the hostname, free disk space for transfer and extraction, Nginx and service health, installed receipts and current release links through pinned SSH. Check Siming's public health and the [read-only issue list](https://world-issues.leikunx.com/api/issues?limit=1). Check Zhangzhou on upgrades. Watch health and CPU before and during transfer, before activation and until Azure Monitor has reported the activation window. Pause writes at 70% CPU, on missing or stale metrics, or if health or latency deteriorates. Recheck guest load, public health and revision pins before resuming. Leave unrelated processes running.

## Prepare a first installation

Skip this section on upgrades. Use the existing host dependencies, including Bun 1.4.2, Nginx, Python 3, Certbot and the shared ACME webroot. Do not rerun the host bootstrap. Verify port 3024 is free, the Zhangzhou unit is absent and no Zhangzhou service link or renewal hook exists. Investigate any existing configuration before writing files.

1. Confirm the VM's static public IPv4 address. Add only the exact `world-xmu-zhangzhou` A record in `leikunx.com`. Preserve the wildcard and all other records. Check authoritative DNS and public resolution.
2. On the VM, create `/etc/nginx/sites-available/world-xmu-zhangzhou.leikunx.com` with the block below. Create the matching symlink under `/etc/nginx/sites-enabled/` pointing to that absolute file path. Run `nginx -t && systemctl reload nginx`.

```nginx
# Zhangzhou temporary HTTP challenge route
server {
    listen 80;
    listen [::]:80;
    server_name world-xmu-zhangzhou.leikunx.com;
    if ($host != world-xmu-zhangzhou.leikunx.com) { return 404; }
    location ^~ /.well-known/acme-challenge/ { root /var/www/acme; }
    location / { return 404; }
}
```

3. Place a unique temporary file under `/var/www/acme/.well-known/acme-challenge/`. Fetch it from the workstation over HTTP at that hostname and compare the exact bytes. Remove only that probe. Check that `/` returns 404.
4. Use the existing ACME account to issue the dedicated certificate on the VM. Verify its hostname, expiry and renewal timer. Activation installs the scoped hook at `/etc/letsencrypt/renewal-hooks/deploy/world-xmu-zhangzhou`.

```sh
certbot certonly --webroot -w /var/www/acme \
  --cert-name world-xmu-zhangzhou.leikunx.com -d world-xmu-zhangzhou.leikunx.com
systemctl is-active certbot.timer
```

## Build and publish the reviewed commit

Use Bun 1.4.2, Python 3 and a clean workstation checkout. Keep the private output directory, operation log, browser profiles and test data outside Git. Record the full Git IDs of the candidate, GitHub main and live Siming. For an upgrade also record the live Zhangzhou ID and compare it with the VM link and receipt.

```sh
test "$(bun --version)" = 1.4.2
test -z "$(git status --porcelain --untracked-files=all)"
REVISION=$(git rev-parse HEAD)
world_main() {
  git ls-remote https://github.com/leikunx/world.git refs/heads/main | cut -f1
}
world_live() {
  curl -qfsS "https://$1.leikunx.com/api/version" |
    python3 -c 'import json,sys;print(json.load(sys.stdin)["commitId"])'
}
MAIN=$(world_main)
SIMING=$(world_live world-xmu)
OUT=$(mktemp -d)
export WORLD_XMU_DATA_DIRECTORY="$OUT/siming-data"
export WORLD_XMU_ZHANGZHOU_DATA_DIRECTORY="$OUT/zhangzhou-data"
```

Set `EXPECTED=none` only for a verified first installation. On upgrades set `EXPECTED=$(world_live world-xmu-zhangzhou)`. Review changes against main and the installed revision. Run the local checks with Chrome and, on a Mac with Xcode and an iOS 26 or newer simulator, run `bun run --cwd services/world-xmu-zhangzhou test:ios` after the build.

```sh
bun install --cwd services/world-xmu-zhangzhou --frozen-lockfile --ignore-scripts
bun run build --service world-xmu-zhangzhou
bun run --cwd services/world-xmu-zhangzhou test:e2e
for test_script in deployment/scripts/tests/*-zhangzhou.test.py; do
  python3 -I -B "$test_script"
done
bun --no-env-file deployment/scripts/package-zhangzhou.ts "$REVISION" "$OUT"
ARCHIVE="$OUT/world-xmu-zhangzhou-$REVISION.tar.gz"
(cd "$OUT" && shasum -a 256 -c "world-xmu-zhangzhou-$REVISION.tar.gz.sha256")
```

The [packager](../scripts/package-zhangzhou.ts) installs frozen dependencies and runs root `bun run build:dev --service world-xmu-zhangzhou` in a clean checkout. It checks resource reconstruction, compressed bytes and the 100,000-byte client file limit. For an upgrade, an optional third argument points to the previous local service directory containing `dist/client` built from `EXPECTED`. Use it only after comparing with the installed manifest. The receiver verifies every byte-identical file in `REUSE` against the active release. Use a full archive when uncertain.

Publish the exact reviewed commit by fast-forward when authorized. Confirm that `origin` points to the World repository. If main or a live revision moves, reconcile the changes, refresh pins and repeat affected checks. Never force-push.

```sh
test "$(git rev-parse HEAD)" = "$REVISION"
test "$(world_main)" = "$MAIN"
test "$(world_live world-xmu)" = "$SIMING"
if [[ "$EXPECTED" != none ]]; then
  test "$(world_live world-xmu-zhangzhou)" = "$EXPECTED"
fi
git push origin HEAD:main
test "$(world_main)" = "$REVISION"
```

## Stage and activate

Set `SERVICE=world-xmu-zhangzhou` and `PREVIOUS="$EXPECTED"`. Use [SSH and Blob delivery](azure-blob.md) for the verified archive, live Siming pin and Zhangzhou target. Inspect the offline plan and perform the authorized switch once. Check CPU and public health at each phase. For an approved first installation, prepare the empty service release directory as described in the Blob guide.

Expect `RELEASE_OK $REVISION`, `RECEIPT_OK <archive-sha256>`, the new current link, a matching `RECEIPT` and `STAGE_ABSENT`. The controls and receipts are in `/srv/world/releases/world-xmu-zhangzhou/.deploy/$REVISION/`, including `SHA256SUMS` and `archive.sha256`. A receipt alone does not prove the switch succeeded.

## Verify public service

```sh
bun run services:status --public --service world-xmu-zhangzhou
curl -qfsS https://world-xmu-zhangzhou.leikunx.com/api/health
test "$(world_live world-xmu-zhangzhou)" = "$REVISION"
test "$(world_live world-xmu)" = "$SIMING"
curl -qfsS 'https://world-issues.leikunx.com/api/issues?limit=1' -o /dev/null
check_world_cpu
```

Expect service `world-xmu-zhangzhou`, status `ok` and campus `377509`. Verify HTTPS [home](https://world-xmu-zhangzhou.leikunx.com/), [default](https://world-xmu-zhangzhou.leikunx.com/sky-view), [whitebox](https://world-xmu-zhangzhou.leikunx.com/sky-view?mode=whitebox), [sandbox](https://world-xmu-zhangzhou.leikunx.com/sky-view?mode=sandbox) and the [campus alias](https://world-xmu-zhangzhou.leikunx.com/campus). In a fresh browser the default and explicit whitebox must render the same white buildings. Check the colored roofs in sandbox, all four control groups, a landmark link and camera continuity across a mode switch. Browsing the map must leave the walking save unchanged. Check query-preserving 308 redirects from HTTP to HTTPS, `/index.html` to `/` and `/campus.html` to `/campus`. In an isolated profile, move, open the atlas with M, reload a saved position and check idle and hidden-tab behavior. Compare cold and repeat requests for cache reuse. With `?prefetch=0`, confirm optional resources load on demand. Recheck Siming and the board after the change.

## Recover

- Check [private status and recovery](azure-blob.md#status-cleanup-and-recovery), installed receipt, links, service and Siming versions after an interruption. Never replay an uncertain or live activation.
- On failure after switching, `ROLLBACK_OK none` restores the first-install challenge site and removes the newly installed link, unit and hook. On upgrades, `ROLLBACK_OK <previous-id>` restores the prior release and controls. Verify the restored service. For `ROLLBACK_FAILED`, preserve the reported backup directory and inspect `journalctl -u world-xmu-zhangzhou`, `nginx -t` and the current link before further changes.

For an authorized rollback, verify the full Git IDs of the active and previously installed compatible Zhangzhou releases against their links and manifests. Set `ACTIVE` and `PREVIOUS` in the pinned SSH session and use non-interactive sudo. The script acquires the deployment lock itself.

```sh
sudo -n systemd-run --quiet --wait --pipe --collect -p CPUQuota=10% -p Nice=19 \
  -p IOSchedulingClass=idle -- /bin/bash \
  "/srv/world/releases/world-xmu-zhangzhou/.deploy/$ACTIVE/activate-zhangzhou.sh" \
  "$PREVIOUS" "$ACTIVE"
```

Repeat the public checks against `PREVIOUS`. Keep both releases, the shared ACME webroot, certificates and `/var/lib/world-xmu-zhangzhou` intact. The value `none` is valid only as the expected state on first installation.
