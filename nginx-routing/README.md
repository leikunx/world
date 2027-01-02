# World releases

Every service uses [one delivery procedure](../deployment/docs/azure-blob.md). Use [pinned, key-only SSH](../deployment/docs/azure-blob.md#verify-ssh-access) to `vm-world-leikunx` for VM commands. The approved SSH policy allows all IPv4 sources. Use private, same-region Azure Blob Storage for archive bytes. Track Git publication and activation separately. A single release instruction can cover both. New owners [reuse the shared cache](../deployment/docs/azure-blob.md#adding-a-service) without per-site installation or approval. Infrastructure and permission changes need their own authorization.

## Page view collection

Analytics discovers service names from the primary owners in [production.json](production.json) and from valid page views. Inventory entries allow zero-traffic rows. Adding a new World site does not require editing or redeploying Analytics.

1. Add `@libraries/telemetry` to the service package, install it with Bun and commit the owning lockfile. Call `startTelemetry(serviceName, publicPaths)` once the requested scene or map has rendered. The loader checks the HTTPS production origin and pathname and honors Do Not Track. Keep the script asynchronous and independent of saves, input and the first frame.
2. Copy the three self-contained `/_telemetry/` routes, cache exclusion and method and origin maps from [Suzhou](nginx/sites-available/world-suzhou.leikunx.com). Use the new site's hostname and unique map variables. Send `X-Telemetry-Host $host` on the relay for compatibility with older clients. Keep the same-origin guard for browser writes, TLS verification and header stripping. Never forward player credentials or query strings to Analytics.
3. Run `bun test deployment/scripts/tests/telemetry.test.ts` and test the actual site configuration against a local collector. Check cold and repeat visits, one event per pathname change, query and fragment removal, Do Not Track and blocked requests. Only on the first production launch of a new service, verify its row on the [private dashboard](https://analytics.leikunx.com/?timeRange=7d) after Azure ingestion. Never post synthetic visits to production.

Siming keeps its original loader. Its feedback board has no collector. Jiangsu University serves the playable campus without a telemetry relay. The zero count in Analytics does not indicate availability.

## Jiangsu University

The [UJS site](nginx/sites-available/world-ujs.leikunx.com) serves the playable campus HTML and hashed game assets. The [API unit](systemd/world-ujs.service) listens on port 3035. Follow the [UJS packaging guide](../deployment/docs/cities.md#jiangsu-university) for `world-ujs`. Verify `campus: ujs` in health, the linked image bytes, both sky-view aliases and redirects. See [city recovery](../deployment/docs/cities.md#recovery) for the installed activation script. Keep the dataset and review dashboard off the production host. Check that an open tab can fetch missing hashed game resources from the immediately preceding release. Check the current and previous links as described in the packaging guide.

## Changsha Mingde

Follow the [Mingde release and recovery guide](../deployment/docs/mingde.md) for `world-changsha-mingde.leikunx.com`. The [Nginx site](nginx/sites-available/world-changsha-mingde.leikunx.com) serves the walk, `/sky-view` with whitebox as the default, `/sky-view?mode=sandbox` and legacy campus links. The [alternate whitebox](https://world-changsha-mingde.leikunx.com/sky_view) and [alternate sandbox](https://world-changsha-mingde.leikunx.com/sky_view?mode=sandsandbox) use the same entry. Only `/api/` reaches the [unit](systemd/world-changsha-mingde.service) on port 3028.

## Suzhou and Changsha

The [city release guide](../deployment/docs/cities.md) covers [Suzhou](https://world-suzhou.leikunx.com/) and [Changsha](https://world-changsha.leikunx.com/), their independent Nginx sites, private transfers, verification and rollback.

## Shanghai Jiao Tong University Minhang Campus

The [Minhang site](nginx/sites-available/world-sjtu.leikunx.com) serves the [walk](https://world-sjtu.leikunx.com/), [white model](https://world-sjtu.leikunx.com/sky-view) and [sandbox](https://world-sjtu.leikunx.com/sky-view?mode=sandbox) from one entry. The [read-only API](systemd/world-sjtu.service) runs at `127.0.0.1:3036`. Follow the [SJTU release guide](../deployment/docs/sjtu.md) for the first installation, transport, activation and rollback.

## Nanjing University Suzhou Campus

[Walk](https://world-suzhou-nju.leikunx.com/) · [White model](https://world-suzhou-nju.leikunx.com/sky_view) · [Sandbox](https://world-suzhou-nju.leikunx.com/sky_view?mode=sandbox)

The [campus site](nginx/sites-available/world-suzhou-nju.leikunx.com) serves a shared HTML entry, hashed modules and compressed model streams. Only `/api/` reaches the [Bun unit](systemd/world-suzhou-nju.service) at `127.0.0.1:3034`. Follow the [NJU Suzhou release guide](../deployment/docs/suzhou-nju.md) for this site's own DNS, certificate, Blob delivery and rollback over SSH. The city of Suzhou runs separately.

## Xiamen University Malaysia

Use the [Malaysia release guide](../deployment/docs/malaysia.md) for [the walk](https://world-xmu-malaysia.leikunx.com/), [whitebox](https://world-xmu-malaysia.leikunx.com/sky-view) and [sandbox](https://world-xmu-malaysia.leikunx.com/sky-view?mode=sandbox). The [site](nginx/sites-available/world-xmu-malaysia.leikunx.com) serves three static entries. Only `/api/` reaches the [Bun unit](systemd/world-xmu-malaysia.service) on `127.0.0.1:3026`.

## Zhangzhou

Follow the [Zhangzhou release and recovery guide](../deployment/docs/zhangzhou.md) for `world-xmu-zhangzhou.leikunx.com`, including first-time DNS and TLS setup, private Azure transfer and rollback.

## Siming and the issue board

[Inventory](production.json) · [Site](nginx/sites-available/world-xmu.leikunx.com) · [Unit](systemd/world-xmu.service) · [Host setup](../deployment/docs/azure-vm-dependencies.md)

Nginx serves the static game, campus viewer and [public feedback board](https://world-issues.leikunx.com/), selects precompressed Brotli or gzip files and forwards the save, version and feedback API to Bun at `127.0.0.1:3022`. The three `/_telemetry/` routes go directly to Analytics. The HTTP listener redirects to HTTPS except for ACME and the domain verification file. Keep both verification routes and the file in `/var/www/world-xmu` across upgrades.

The four Xiamen University game hosts each send the more specific `/api/campus/` prefix to [world-xmu-social.service](systemd/world-xmu-social.service) at `127.0.0.1:3037`. Keep the WebSocket upgrade and browser Origin, secure cookie and separate state directory. The primary unit starts the companion. `PartOf` coordinates their restarts. The workstation generates the shared site table before packaging. The receiver installs the companion and verifies its captured revision on loopback and through Nginx. The existing activation command restores or removes its unit when returning to an older release. Do not remove the companion database during a rollback. See the [live play operating notes](../services/world-xmu/not-code/live-campus.md) for CPU shedding and local preview guidance.

The `world-xmu.social.campuses` entries in [production.json](production.json) map service owners to rooms. Deploy Siming first when a companion change adds a room or protocol. Check the host's `/api/campus/health` for the expected `campus`, `status`, shared Siming `commitId` and `hz` after each activation. Each site's `/api/version` still reports its own game revision. Keep the four site-local rate zones and upgrade maps independent so each Nginx configuration can be rolled back on its own. For a coordinated rollback to a Siming version that lacks these rooms, restore the dependent campus clients first. Keep all contents of `/var/lib/world-xmu-social` intact. If multiplayer is unavailable, solo play and local saves continue.

### Siming accounts

Before deploying accounts, verify that the release packager and installed receiver both accept `source-code/backend-service/accounts.ts`. Validate the matched Siming site with `nginx -t`. Keep the 8 KiB default and allow 96 KiB only under `/api/account/` for complete passports. The public `/api/account/member` must return 404. Only the companion on this host may resolve an account through the loopback API on 3022. This feature needs no new public listener, unit or environment secret.

Use a consistent SQLite backup of `/var/lib/world-xmu/game.sqlite` before activation. The API adds `members`, `member_sessions` and `member_turns` alongside the existing `saves` table. Preserve the database and its WAL on rollback. An older build can resume guest play while account saves remain on disk. Keep backups, credentials, cookies and player data out of release artifacts and logs. Exercise registration, cross-device recovery, logout and stale writes against isolated workstation storage. A public check without cookies should return 401 for `GET /api/account` and leave no new record.

The board uses a separate TLS virtual host in the same site file, with its own certificate and no access to player saves. It serves `issues.html` at `/` and proxies read-only list, detail and image requests to the same API process. The game accepts submissions at `POST /api/submit_issue`. Only this game route allows a 5 MiB multipart body. Nginx allows 96 KiB for account progress and keeps the other APIs at 8 KiB. The Bun API accepts images as part of a report and serves them only while the report is public. Keep both certificates available before activating a release containing the board. Both use the same ACME webroot and renewal hook.

The game loads the feedback form on demand. During promotion, `/srv/world/services/world-xmu-previous` points to the outgoing release. When an open tab asks for a missing, content-hashed JavaScript or CSS file, Nginx checks that one release for the same filename. The game also checks it for missing recital playlists and segments matching the exact track name and 16-digit content hash. The feedback board only falls back for scripts and styles. Keep both linked releases installed. HTML, models and API requests always use the active version. A failed promotion restores both links. An explicit rollback clears the extra link so a withdrawn version stops serving files.

Xiang’an, Zhangzhou and Malaysia also keep one previous client at `/srv/world/services/<service>-previous`. During a normal upgrade the installer points it at the outgoing release before switching the live link. A failed switch restores both links. Manual rollback clears this fallback. Only a missing hashed JS or CSS path can fall back. Verify one such path against the prior client after an upgrade, along with a missing file that must still return 404. Retain the referenced release while the link is active.

## Xiamen University Xiang’an

[Walk through Xiang’an](https://world-xmu-xiangan.leikunx.com/), [inspect the white model](https://world-xmu-xiangan.leikunx.com/sky_view) or [open the full-color sandbox](https://world-xmu-xiangan.leikunx.com/sky_view?mode=sandsandbox). The [Xiang’an site](nginx/sites-available/world-xmu-xiangan.leikunx.com) serves one client with route-specific modules. Existing `/sky-view` and `/campus?mode=sandbox` links remain available. Only `/api/` reaches the [Bun service](systemd/world-xmu-xiangan.service) on `127.0.0.1:3023`. Follow the [Xiang’an release guide](../deployment/docs/xiangan.md).

## Build on the workstation

For a single new Siming commit with unchanged host configuration and approval to publish and activate, use [parallel preparation](../deployment/docs/azure-blob.md#parallel-siming-release). The local tests and VM cache download overlap. The final link switch requires a verified archive, passing tests, a confirmed GitHub push and healthy pinned services. For a published application use the [fixed Siming revision and recorded checks](../deployment/docs/azure-blob.md#select-the-revision-once). The following example covers local archive reconstruction only.

Use a clean checkout of the reviewed commit, Bun 1.4.2 and Python 3.10 or newer. Run these commands from the repository root. Pushing source and activating a release are separate actions. Never run builds or dependency installation on the Azure host.

```sh
REVISION=$(git rev-parse HEAD)
CURRENT=$(curl -fsS https://world-xmu.leikunx.com/api/version | python3 -c 'import json,sys;print(json.load(sys.stdin)["commitId"])')
OUT=$(mktemp -d)
python3 -I -B deployment/scripts/tests/receive-release.test.py
bun --no-env-file deployment/scripts/package-release.ts "$REVISION" "$OUT"
```

The packager creates a clean local checkout, installs frozen dependencies, runs the development build and validates the compressed assets. The resulting archive and SHA-256 file contain only the static client, API modules, version, package metadata and activation files. Keep the output outside the repository.

To send a smaller update, append a previous local service directory containing `dist/client` to the package command. An incremental archive lists byte-identical assets in `REUSE`. The receiver copies them from the specified active release and verifies all hashes before switching. Missing or different files stop the upgrade. Build a full package if the previous local assets differ from production.

## Transfer and check

For an existing owner's primary Nginx difference use [reviewed single-site delivery](../deployment/docs/reviewed-site.md). Declare the exact site and installed receipt, preserve both original approvals and verify the old and incoming applications before one locked switch. Do not preinstall the site, units or renewal hook.

Follow the [release skill](../.agents/skills/world-deploy-services/SKILL.md) for the selected service. For a published Siming application confirm the public and installed baseline, select the authorized revision once and use [the reviewed build and offline plan](../deployment/docs/azure-blob.md#deploy-a-published-siming-application). Verify the full change, quality and scope records, application, archive, worker, network, health and CPU. A later GitHub tip must still contain that same candidate. Keep the installed rollback target intact. Only with release authorization use `deploy-blob.py --activate` with those pins and a fresh external log directory.

The worker verifies every committed piece and the complete file before staging. The receiver validates the private stage and switches under the VM release lock. All services use `CPUQuota=80%` of one CPU with nice 19 and idle I/O for transient deployment and rollback commands. Stop writes for missing or stale metrics, degraded public health or CPU at or above 70%. For Siming require three consecutive recent minutes below 8% average and 14% maximum with the latest less than six minutes old. Measure guest CPU as well as Azure Monitor through the first full minute after the switch. Keep the app, save data, proofs and both linked releases intact.

### Siming activation checks

After the VM prepares a parallel release, the workstation checks the outgoing campus revision and sync rate before pushing. At 0 or 1 Hz the server refuses new players. The workstation allows up to three rechecks eight seconds apart, then withholds publication if admission is still closed. This runs within the existing approval timeout.

On an application-only restart, the VM waits up to about two seconds for both Bun listeners to appear in the kernel socket table. This avoids early HTTP requests during startup. A missing table or a timeout still leads to the normal HTTP checks.

When the installed, outgoing and incoming controls match and neither unit needs a reload, [activation](../deployment/scripts/activate-release.sh) checks Bun directly 4 times and Nginx once with 13 requests. The 17 requests include one copy of the shared `/sky-view` HTML. The browser still verifies each mode. Reloads and rollbacks require two consecutive successful Nginx rounds with every supported mode. Failed checks still retry and can trigger restoration. The `SIMING_CHECKS` line counts actual requests including retries.

Read `backend_hz` and `site_hz` from the existing campus health responses. An invalid rate fails the check. A reduced rate can reflect load shedding. Compare with the pre-release rate and recheck all four campuses from the workstation before cleanup. Pause further writes and investigate if sync remains degraded. A healthy HTTP status alone cannot confirm normal multiplayer updates.

Check that the public revision matches. Verify [the issue list](https://world-issues.leikunx.com/api/issues?limit=1) and the game feedback dialog. Use a local database for test submissions. Visit [the game](https://world-xmu.leikunx.com/), [default whitebox](https://world-xmu.leikunx.com/sky-view), [explicit whitebox](https://world-xmu.leikunx.com/sky-view?mode=whitebox), [campus sandbox](https://world-xmu.leikunx.com/sky-view?mode=sandbox), [legacy sandbox](https://world-xmu.leikunx.com/campus?mode=sandbox) and [training base](https://world-xmu.leikunx.com/?place=情人谷水上训练基地&angle=3). Check save and reload with an isolated profile.

To check an upgrade, leave a game tab open without using feedback. After activation, open feedback in that tab and a fresh tab. Both should show the in-game editor without a reload. Tabs that span more than one deployment may need a refresh.

## Recover

For a reviewed site transition follow [its reconciliation and withdrawal procedure](../deployment/docs/reviewed-site.md#reconcile-or-withdraw). It preserves the existing units, hooks, certificates and databases. The standalone commands below do not apply across this transition.

After an interruption, reconcile [the private status, receipt and links](../deployment/docs/azure-blob.md#status-cleanup-and-recovery). Verify the public version, `journalctl -u world-xmu` and `nginx -t` through pinned SSH. Never retry an uncertain switch. An activation failure restores the original site, certificate hook, systemd unit and release link. After all checks pass use the documented `--clean` action for Siming only.

For a deliberate rollback to an installed compatible release, set `ACTIVE` and `PREVIOUS` to their full Git IDs on the host via pinned SSH and run the following.

```sh
sudo -n systemd-run --quiet --wait --pipe --collect -p CPUQuota=80% -p Nice=19 \
  -p IOSchedulingClass=idle -- /bin/bash \
  "/srv/world/releases/world-xmu/.deploy/$ACTIVE/activate-release.sh" "$PREVIOUS" "$ACTIVE"
```

The databases `game.sqlite` and `issues.sqlite` in `/var/lib/world-xmu` use WAL. See [feedback maintenance](../services/world-xmu/not-code/feedback.md). Use the SQLite backup API for a consistent backup. Never replace a production database with development data.
