# Publish Changsha Mingde

[East gate](https://world-changsha-mingde.leikunx.com/) · [Campus](https://world-changsha-mingde.leikunx.com/sky-view) · [Sandbox](https://world-changsha-mingde.leikunx.com/sky-view?mode=sandbox) · [District](https://world-changsha-mingde.leikunx.com/sky-view?mode=sandbox&view=district) · [White model](https://world-changsha-mingde.leikunx.com/white.html) · [Nginx](../../nginx-routing/nginx/sites-available/world-changsha-mingde.leikunx.com) · [Unit](../../nginx-routing/systemd/world-changsha-mingde.service)

Nginx serves the client, the compressed build and the [ODbL extracts](https://world-changsha-mingde.leikunx.com/map-data.json). Only the read-only API uses Bun on 127.0.0.1 port 3028. Player progress stays in the browser. The release excludes raw research, work files, account data, project dependencies, render caches and the film.

## Review and build locally

Use a clean checkout on a workstation with Bun 1.4.2 and Python 3.10 or later. Follow the [World host checks](zhangzhou.md#confirm-the-target) for the shared VM and verify the exact subscription, VM, site, service link and prior receipt. Check public Siming and issue-board health before changes. Also check other installed sites. Preserve their routes, hooks and data. Preparations for a new host are below.

```sh
set -euo pipefail
umask 077
test "$(bun --version)" = 1.4.2
test -z "$(git status --porcelain --untracked-files=all)"
SERVICE=world-changsha-mingde
REVISION=$(git rev-parse HEAD)
OUT=$(mktemp -d)
export WORLD_XMU_DATA_DIRECTORY="$OUT/siming"
export WORLD_XMU_ZHANGZHOU_DATA_DIRECTORY="$OUT/zhangzhou"
export WORLD_CHANGSHA_MINGDE_DATA_DIRECTORY="$OUT/mingde"
bun install --cwd "services/$SERVICE" --frozen-lockfile --ignore-scripts
# Preview only. The packager runs the complete Mingde checks.
bun run build --service "$SERVICE"
bun run --cwd "services/$SERVICE" test:e2e
bun run --cwd "services/$SERVICE" test:webkit
for test in deployment/scripts/tests/*-mingde.test.py; do python3 -I -B "$test"; done
bun --no-env-file deployment/scripts/package-mingde.ts "$REVISION" "$OUT"
ARCHIVE="$OUT/$SERVICE-$REVISION.tar.gz"
(cd "$OUT" && shasum -a 256 -c "$SERVICE-$REVISION.tar.gz.sha256")
```

Run the service's `test:ios` on an equipped Mac. Check the new third-person arrival in Changfeng Frostblade, all three paint schemes with K and the previous characters with X. Confirm the new arrival requests just two character parts and a saved first-person arrival requests none. Repeat with a saved Egret or Lanyu outfit, holding back its detailed geometry. The visible player should run and cycle before the high-resolution geometry arrives. Switching to first person should stop unused downloads. Reload a saved suit and check that the other suit stays deferred. Keep the release checkout, checksums, archive and private journal for recovery. The packager repeats the build from a clean local clone. It verifies both entry points, the map data, every content-hashed part, all 18 reconstructed assets (including the ordered gallery cast segments and the lossless Zstandard and geometry transforms on Changfeng) and the compression variants. For updates, a third argument may point at the previous verified local service directory containing `dist/client`. Use a full archive if the previous bytes are uncertain.

## First install only

Verify no prior release, unit, hook, Nginx site or port 3028 listener exists. Follow the [shared webroot procedure](zhangzhou.md#prepare-a-first-installation) using only the exact hostname `world-changsha-mingde.leikunx.com`, port 3028, service `world-changsha-mingde` and its own files. Add the exact A record with a 300 second TTL at the verified static World VM address. Keep the wildcard intact. Use a create-only operation. Check authoritative and public DNS.

Under the shared deployment lock, create a dedicated HTTP-only challenge site, symlink it from sites-enabled and test before reloading Nginx. Its root returns 404. Verify a unique probe over HTTP and remove only that probe. Use the existing Certbot account and /var/www/acme webroot to issue a dedicated certificate. Check the name, expiry and renewal timer. The first activation requires that temporary site. Skip this preparation for all upgrades.

## Pin and promote

Use the [World release procedure](../../nginx-routing/README.md) with the exact Mingde archive, its SHA-256 and the pinned live revisions of Mingde and Siming. The [shared cache](azure-blob.md#adding-a-service) covers registered sites without per-site installation or approval. The locked Mingde receiver verifies the site, unit and model parts. Use [SSH and Blob delivery](azure-blob.md) with `SERVICE=world-changsha-mingde` and the verified live pins. If Git smart HTTP is unavailable, `WORLD_MINGDE_GITHUB_API=1` checks the same main ref through the GitHub API. A mismatch stops the release. Check the full current release, stage, CPU and active lock before requesting a switch. When asked to deploy the current Mingde changes, include the required fast-forward of the reviewed changes to main unless the user limits publication. A combined instruction to push to main and deploy covers both steps. Carry that scope across the task without asking twice. Verify the published revision before activating only Mingde. A push alone does not authorize a live switch. Honor any request to keep changes local or to deploy an already published revision. Report the published and active revisions separately. Retain the reviewed release commit for recovery. Mingde version metadata keeps the source link empty.

Check RELEASE_OK, RECEIPT_OK, the new CURRENT link, the exact archive digest and STAGE_ABSENT. Confirm trusted HTTPS, canonical 308 redirects with queries, the campus name 长沙市明德中学, the exact commit and a 404 for missing files. Compare the model and camera on `/sky-view`, `/sky-view?mode=whitebox` and `/sky_view`. Match the shared arrival view with pose `79.83258,0,-43.53431,2.15196,0.47407,245.0464`. Check `/sky_view?mode=sandsandbox` against `/sky-view?mode=sandbox`. Switch between third and first person, ride a bicycle, drive, visit the hall entrances, walk from the track up to the terrace, shoot a basket and read a board in a classroom. Exercise all four corners, `/sky-view?mode=sandbox`, shared camera links, the previous `/campus` route, the drawing gallery and a walk followed by a reload in an isolated browser. Enter a classroom, walk both flights to a landing, refresh and follow a guide back to ground level. Check the gym projection and all five views of the south bend annex (080). Walk the north path from the western junction through the gallery and back. Inspect cache reuse, lazy downloads with prefetch disabled, content encodings and delayed Azure CPU across the switch. Verify the other services still respond.

### Open tabs during upgrades

An open whitebox can request the sandbox JavaScript for the first time after promotion. Before switching, activation points `/srv/world/services/world-changsha-mingde-previous` at the outgoing release and loads the site's new rules. Nginx checks that one release only when the exact hashed JavaScript, CSS, Sculta GLB or model projection part name is missing in the active client. The GLB fallback only accepts the architecture, mingde, sports and lakeside kits, each with its original eight-character hash. A tab loading a different model must receive the bytes referenced by its own manifest. For the four Sculta projections, only numbered parts of `ortho-gate`, `ortho-clock`, `ortho-library` and `ortho-gym` with an eight-character hash may use the previous release. All other binary parts, HTML, API and map requests use the active release. Keep both linked releases installed. On failure verify both original links and the original site. Deliberate rollback clears the extra link.

Keep a whitebox tab open with prefetch disabled, switch it to the sandbox after activation and verify that the camera stays fixed in that tab. Check the new arrival pose separately in a fresh tab. Leave the library and gym whitebox tabs open without viewing their drawings. After promotion open both projection sheets and confirm the images decode. Test the previous and current script, style, projection part and Sculta kit URLs with identity, Brotli and gzip. Direct sidecar requests and unknown files must still return 404.

## Recovery

After interruption check the journal, CURRENT, RECEIPT and the live version before repeating a request. Wait for any running operation. Reconcile the private stage and retain the original verified archive and receipt. Never replay a live activation. The receiver holds the shared lock through promotion. If a first install fails, ROLLBACK_OK none restores the challenge site. Later failures restore the prior release, unit, hook and Nginx configuration. Preserve the reported backup on ROLLBACK_FAILED.

For a deliberate rollback, verify both installed release IDs and stored hashes. Set ACTIVE and PREVIOUS to the full installed IDs, then use the same pinned SSH connection and non-interactive sudo.

```sh
sudo -n systemd-run --quiet --wait --pipe --collect -p CPUQuota=10% -p Nice=19 \
  -p IOSchedulingClass=idle -- /bin/bash \
  "/srv/world/releases/world-changsha-mingde/.deploy/$ACTIVE/activate-mingde.sh" \
  "$PREVIOUS" "$ACTIVE"
```

Repeat the public and host checks against PREVIOUS. Keep certificate files, shared webroot, data directories and both installed releases.
