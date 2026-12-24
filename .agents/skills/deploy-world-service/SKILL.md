---
name: deploy-world-service
description: Package, transfer, activate, verify, resume or roll back one World service and its domains. Use for one owner or a single step in a coordinated release. Covers SSH, Azure Blob and interrupted transfers.
---

# Deploy one World service

Resolve the requested name or hostname in the [inventory](../../../nginx-routing/production.json). Match a `frontends` entry to its owning `service`. Multiple routes on one owner use one package. For two or more named owners or an explicit request for every service, start with [`$deploy-world-all-services`](../deploy-world-all-services/SKILL.md). When the coordinator hands back one owner, [continue here](#coordinated-handoff) without restarting scope selection.

This skill owns the per-site procedure. Read [AGENTS.md](../../../AGENTS.md), the [runbook](../../../nginx-routing/README.md) and the selected site's guide at the reviewed revision. Work from the repository root on the workstation. Resolve domains, dependencies, data path and a compatible rollback target.

Check the selection before building. Set `SERVICE` to the approved inventory key. For an existing site, run these read-only checks. For status only, compare `commitId` from `/api/version` at the owning origin and check the requested routes. The status command reports health only. Stop after reporting without building, sending or activating. For recovery, use [Verify or recover](#verify-or-recover).

```sh
test -n "${SERVICE:?Set the approved inventory key}"
bun run build:plan --service "$SERVICE"
bun run services:status --public --service "$SERVICE"
```

## Coordinated handoff

Take one selected service, the shared revision, its expected live revision, the current Siming revision and this site's approval, guide and rollback target. During preparation return its packaging requirements, verified baseline if available, and any blockers. Once the coordinator supplies the archive and SHA-256, match them to this service and revision, verify local replay and the required tests. Skip repeat builds, publication and previously confirmed actions.

Before each authorized transfer or switch apply [the SSH and CPU checks](#promote-through-ssh) and the chosen transport's checks below. Return the observed commit, links, receipt, route and saved-state checks, delayed CPU and outcome to the coordinator. On any uncertain result, stop and [reconcile this site](#verify-or-recover). Only the coordinator chooses the next owner.

## Select the release procedure

- **Siming** (`world-xmu`) uses the [Siming example](#siming-example) below. Its issue board shares this release.
- **Zhangzhou** (`world-xmu-zhangzhou`) uses the [Zhangzhou guide](../../../deployment/docs/zhangzhou.md) and `package-zhangzhou.ts`.
- **Suzhou and Changsha** use the [city guide](../../../deployment/docs/cities.md). Package the selected city with `package-city.ts` and pass its exact name to the shared sender. Check the walk, map and `/sky-view` with the default white model and both explicit modes.
- **Malaysia, Xiang’an and NJU Suzhou** use the city packager where supported. Select the exact campus guide in [deployment/docs](../../../deployment/docs/) and verify that campus's routes and save behavior. `world-suzhou-nju` is independent of `world-suzhou`.
- For other campuses and cities, use their own guide in [deployment/docs](../../../deployment/docs/). Check which service names the packager and receiver support at this revision. If the matching tools are missing, find the reviewed checkout that contains them before transfer. Never substitute another site's archive, sender or rollback command.

For a transfer test, use `probe` and keep application links unchanged. Prefer [regional Blob delivery](#same-region-blob-delivery) for eligible upgrades. Keep the site's own activation and rollback procedure. Verify the selected sender actually uses pinned SSH for this service. Older scripts can select Azure Run Command even with the SSH alias set. Use `git worktree list` to locate reviewed SSH tools if necessary. Never use an Azure guest command as a fallback.

## Establish the release

**Use direct SSH for World VM commands.** Verify the pinned host key of `vm-world-leikunx` and the restricted builder address. Reuse the connection for status, logs, delivery signals, staging, activation and rollback. Keep the host release lock. Use Azure CLI for resource management, identity, storage and metrics. If SSH fails, recheck host identity and the allowed source address before resuming. Do not widen access.

- Match the requested scope and existing publication approval. Track GitHub publication and production activation separately. Preserve unrelated edits in a separate checkout. Integrate concurrent main changes and check the diff against the live commit.
- Pin the full Git IDs for the candidate, origin/main and public API. If main or production moves, reconcile the change and repeat affected checks before continuing. If the requested version is already active, verify it and skip activation. For a first install, check the host, links, DNS, port and certificate using the site guide. A failed HTTP request cannot prove absence. Never force-push. Skill selection alone grants no release permission.
- Keep every expensive operation on the workstation, including Git, dependency installation, tests, rendering, asset conversion and splitting, compression, comparison, archive generation and replay. Do not run them on the VM. Use only the protected receiver, essential integrity checks, activation and health checks there. Keep the deployment process at low CPU and I/O priority under a transient quota. Leave the running service's limits alone.

## Build locally

Use Bun 1.4.2 and Python 3.10 or newer. Keep evidence and archives outside Git. Use the selected packager's clean checkout, frozen service installs and root `bun run build:dev` as the build gate. In a standalone release only the selected service is a target. For a group, [build the pending packages together](references/shared-build.md) and return each archive to its owner. The root build covers all services regardless of selection. Use a separate `WORLD_XMU_DATA_DIRECTORY` and browser profile for route tests. For incremental builds pass the verified previous service directory with `--previous-service` for a city or as the final argument for Siming and Zhangzhou.

### Siming example

The commands below apply only to `world-xmu`. Its packager builds a clean checkout with frozen dependencies. For an incremental package, set `PREVIOUS_SERVICE` to the local service directory for the pinned production revision, including `dist/client`. Build it in an isolated checkout with frozen dependencies installed inside the service and run the development build from the root. Compare its manifest with the installed release receipt. For a full archive, skip the directory check and omit the final argument to the packager.

```sh
set -eu
umask 077
test "$SERVICE" = world-xmu
test "$(bun --version)" = 1.4.2
test -z "$(git status --porcelain)"
test -d "$PREVIOUS_SERVICE/dist/client"
REVISION=$(git rev-parse HEAD)
CURRENT=$(curl -qfsS https://world-xmu.leikunx.com/api/version | python3 -c 'import json,sys;print(json.load(sys.stdin)["commitId"])')
OUT=$(mktemp -d)
export WORLD_XMU_DATA_DIRECTORY="$OUT/test-data"
python3 -I -B deployment/scripts/tests/send-release.test.py
python3 -I -B deployment/scripts/tests/receive-release.test.py
bun --no-env-file deployment/scripts/package-release.ts "$REVISION" "$OUT" "$PREVIOUS_SERVICE"
(cd "$OUT" && shasum -a 256 -c "world-xmu-$REVISION.tar.gz.sha256")
```

Check the receiver can reconstruct the incremental package locally. Verify the client stays under 100,000 bytes per splittable file and exercise changed routes, cold and repeat loading, and save/reload. For Siming, keep a pre-upgrade game tab open without opening feedback.

## Same-region Blob delivery

Use `deployment/docs/azure-blob.md` from the reviewed checkout containing `deployment/scripts/deploy-blob.py` for an approved upgrade up to 16 MiB when the dedicated store, role assignments and cache worker are commissioned. Keep the tools together in their clean checkout. For a separate reviewed application checkout use `--release-checkout` where supported and confirm both checkouts agree on the target. Build from the application revision. Check the VM location against the storage account, the service's live revision, its installed site receipt and the current Siming pin. Installing infrastructure, changing permissions and enabling a worker require their own authorization.

1. Build an incremental archive against the verified live service tree when possible. Test local reconstruction and confirm the archive checksum. For a new link, worker or stream count, qualify both modes as described under “Measure before rollout” in that guide with two sets of five fresh 10 MiB objects per mode. Include a first request after an idle period for changes to connection reuse. Keep all failed samples. Require `qualified: true` and use the same number of streams for the actual archive.
2. Start the SSH download command as the workstation begins uploading. Notify the VM over that connection after each 1 MiB piece commits. The worker immediately fetches that piece without polling the cloud. Require a matching SHA-256 readback and `allWithinLimit: true`. The 10-second budget includes upload through verified receipt. Measure the one-second goal from the signal for prepublished objects or from the last manifest commit for a streaming transfer. Report both timings separately from setup and rollout.
3. Use the guide’s “Deploy a reviewed upgrade” procedure for normal upgrades. `deploy-blob.py` runs an offline plan by default. Only after release authorization use `--activate --logs` to transfer, import, recheck status and pins, activate once and verify the live revision. For a transfer-only request use `send-blob.py cache`. Do not activate a site during a transport test.
4. For a manual handoff following that guide, hand the exact archive and private cache journal to `stage-blob.py` once. Verify the complete private stage through the native sender. For Siming use `stage-xmu.py --from-https` to inspect and promote this shared layout. For other targets use `send-zhangzhou.py --service` with the exact name. Keep all CPU, lock, recovery and approval checks below. Skip a second upload.
5. On an interruption reconcile the journal, private stage and live revision first. A cache retry can reuse committed pieces. A time or integrity failure stops promotion. For a site without an eligible worker use its approved [HTTPS](#fast-https-staging) or regular SSH procedure. Never expose storage keys, make an anonymous container or open a new management port.

## Fast HTTPS staging

For any slow release, measure control requests, payload transfer and activation separately. Check the archive size, number of requests and time per request. Reuse verified unchanged files and keep large payloads off a slow control channel when an approved data path exists. A new target needs its own site, staging format, CPU limits, rollback checks and measured transfer results.

Check the reviewed [fast upload guide](../../../deployment/docs/fast-upload.md) and sender for the exact service name. Check support at the reviewed revision. Use this procedure only with a sender that dispatches guest operations over SSH. For an upgrade up to 16 MiB, require an unchanged site receipt, valid HTTPS and permission for temporary upload access and graceful Nginx reloads on this hostname. Start the receiver with one SSH command. Use a private journal, one-use tickets and the existing port 443. Keep staging and activation serial. For a first install, larger package or unapproved listener, use that site's regular SSH procedure.

1. Check the active site, live pins, CPU, health, lock and uplink. With the [sender](../../../deployment/scripts/send-fast.py), run two independent `probe` groups of five 10 MiB trials with fresh fixtures, tickets and journals. Choose `--streams` from 1 to 8, default 4. Use the same value for both groups and the archive. Requalify on a host, site, live pin, network, receiver or parallelism change.
2. Require **10 MiB (10,485,760 bytes) within 10 seconds on every trial** including fresh TLS, all bytes, server `fsync`, complete SHA-256 readback and verified receipts. Include failures in the report. Record the mean, slowest transfer, SSH setup, cleanup and overall time separately from activation and route checks.
3. Follow `status → send-fast.py stage --probes FIRST SECOND → status`. Require a zero exit, `confirmed`, `allWithinLimit: true`, matching VM receipts, original Nginx digest and a fresh 404 after each operation. Require the same time limit on the archive, a complete stage, unchanged active links and no candidate receipt. Recheck pins and health before separate authorized activation.
4. Use `stage-xmu.py --from-https` for Siming with its 3% quota and separate cleanup. Other supported targets use `send-zhangzhou.py --service` with the exact target, 10% quota and automatic stage removal on success. Keep nice 19 and idle I/O.
5. On any timeout, missing receipt, health issue or uncertain result, stop. Confirm cleanup and inspect the lock, original site, fresh 404, live pins, receipt and private stage. A failed group cannot qualify a release. Never reuse a ticket, mix transports on a partial stage or replay an uncertain activation. If main advances, [reconcile the package](#when-main-advances) before continuing. Obtain an explicit exception before accepting a slower transfer when the time limit applies.

## Promote through SSH

Verify the intended subscription and VM with `az account show` and `az vm show`. Check the current release link, deployment receipt, health, available space and load over SSH. The VM's release lock still protects the live switch. Do not change other processes or expose management ports to the internet. Never print credentials or put private data in a command payload.

Measure VM CPU and public health before upload, during transfer, just before activation and after promotion. From the workstation, query `az monitor metrics list --resource "$VM_ID" --metric "Percentage CPU" --interval PT1M --aggregation Average Maximum` with the verified VM resource ID. Check UTC timestamps and gaps through the latest full sample. Pause writes on stale or missing measurements, degraded health or CPU at 70% or higher. The guest also samples live CPU. Siming staging additionally requires three consecutive recent minutes below 8% average and 14% maximum, with its latest sample less than six minutes old.

Prioritize production if CPU is high, responses slow down or health fails. Pause further writes. Compare recent Azure metrics with guest CPU, service health and read-only process observations. Resolve any release-related load first. Do not stop unrelated processes. Recheck stability and both revision pins before resuming. If the new version is already live and causing a regression, follow the recovery procedure. Check delayed metrics through the first full minute after activation before reporting success. Report the peak Azure minute and highest guest sample separately.

Recheck both remote revisions. For a standalone release, publish the exact tested candidate by a normal fast-forward to main if needed and authorized. In a group the coordinator handles publication once. Confirm main equals `REVISION` and the public site still reports `CURRENT`. For the small Siming SSH sender only, check the archive size and run the following commands.

```sh
set -eu
test "$SERVICE" = world-xmu
test "$(wc -c < "$OUT/world-xmu-$REVISION.tar.gz")" -le 2097152
export WORLD_XMU_SSH_HOST=vm-world-leikunx
export AZURE_SUBSCRIPTION_ID="$(az account show --query id -o tsv)"
export AZURE_RESOURCE_GROUP=VM-WORLD-LEIKUNX_GROUP
bash deployment/scripts/deploy-production.sh "$REVISION" "$CURRENT" "$OUT/world-xmu-$REVISION.tar.gz"
bun run services:status --public
curl -qfsS https://world-xmu.leikunx.com/api/version
```

The small Siming staging procedure covers up to 2 MiB. For a larger package through 16 MiB, use the protected staged transfer in `deployment/docs/siming-model-transfer.md` only with a reviewed SSH sender. Apply its stricter CPU limits. Otherwise use a verified protected channel from the runbook. Choose one transport per archive. Keep SSH staging commands serial and private. Check every part and the final digest, the expected active revision, the deployment lock and the activation receipt. If interrupted, inspect the live revision, release links and private staging before retrying the same verified bytes. Never replay an uncertain promotion blindly.

## When main advances

Stop before activation. Check whether a request was sent, then inspect the journal, both release links, public revisions, receipt, deployment lock and private parts. Verify an active target without replaying the switch.

Compare shared libraries, build inputs, receiver and routing as well as the service. Rebuild and replay the exact new candidate if a release is still needed. Even a documentation commit can change version metadata and archive headers. Keep the original archive, digest and journal. Match superseded parts to the prior digest, expected links and journal before removing them. Start each replacement with an empty stage and a fresh journal. Check authorization for the replacement. For HTTPS, retain passing probes only while the site, live pins, receiver, network, stream count and authorization are unchanged. For Blob delivery check the region, worker and connection again, then create a new manifest for the reviewed package. Reuse only pieces whose full digests match.

## Verify or recover

Confirm the public commit, installed receipt, active links and health. Follow every public check for the selected site. For Siming, check the game, campus, training base, isolated save/reload, read-only feedback board, feedback editor in both tabs and Analytics. Confirm that other sites remain healthy and their versions have not changed unexpectedly. Exercise the changed feature with real inputs. Keep test submissions local. Report the live URL, full revision, verified outcomes and any remaining limits.

If activation fails, verify the automatic rollback of both links and configuration. For an authorized rollback to a compatible installed version, follow the runbook with the exact active and previous IDs and check health and routes again. Preserve both releases, user data, certificates and domain proofs. Clean only the current transfer's verified temporary files.

## Evolution Contract

Keep task outcomes and proposed improvements in private goal state, separate from validated guidance. Change this skill only after a later run proves an objective improvement or establishes a stable safety or operational requirement. Record the trigger, exact change, evidence, scope and rollback condition in the task log and [evolution log](references/evolution-log.md). Validate changed instructions, links and executable behavior before relying on them in a later run. Skill updates never expand deployment authority.
