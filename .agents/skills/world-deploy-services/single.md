# Deploy one World service

Resolve the requested name or hostname in the [inventory](../../../nginx-routing/production.json). Match a `frontends` entry to its owning `service`. Multiple routes on one owner use one package. For two or more named owners or an explicit request for every service, start with [multi-service procedure](multiple.md). When the coordinator hands back one owner, [continue here](#coordinated-handoff) without restarting scope selection.

This skill owns the per-site procedure. Read [AGENTS.md](../../../AGENTS.md), the [runbook](../../../nginx-routing/README.md) and the selected site's guide at the reviewed revision. Work from the repository root on the workstation. Resolve domains, dependencies, data path and a compatible rollback target.

Check the selection before building. Set `SERVICE` to the approved inventory key. For an existing site, run these read-only checks. For status only, compare `commitId` from `/api/version` at the owning origin and check the requested routes. The status command reports health only. Stop after reporting without building, sending or activating. For recovery, use [Verify or recover](#verify-or-recover).

```sh
test -n "${SERVICE:?Set the approved inventory key}"
bun run build:plan --service "$SERVICE"
bun run services:status --public --service "$SERVICE"
```

## Coordinated handoff

Take one selected service, the shared revision, its expected live revision, the current Siming revision and this site's approval, guide and rollback target. During preparation return its packaging requirements, verified baseline if available, and any blockers. Once the coordinator supplies the archive and SHA-256, match them to this service and revision, verify local replay and the required tests. Skip repeat builds, publication and previously confirmed actions.

Before each authorized transfer or switch apply [the SSH and CPU checks](#promote-through-ssh) and the Blob receipt checks below. Return the observed commit, links, receipt, route and saved-state checks, delayed CPU and outcome to the coordinator. On any uncertain result, stop and [reconcile this site](#verify-or-recover). Only the coordinator chooses the next owner.

## Select the release procedure

- **Siming** (`world-xmu`) uses the [Siming example](#siming-example) below. Its issue board shares this release.
- **Zhangzhou** (`world-xmu-zhangzhou`) uses the [Zhangzhou guide](../../../deployment/docs/zhangzhou.md) and `package-zhangzhou.ts`.
- **Suzhou and Changsha** use the [city guide](../../../deployment/docs/cities.md). Package the selected city with `package-city.ts` and pass its exact name to the shared sender. Check the walk, map and `/sky-view` with the default white model and both explicit modes.
- **Malaysia, Xiang’an and NJU Suzhou** use the city packager. Select the exact campus guide in [deployment/docs](../../../deployment/docs/) and verify that campus's routes and save behavior. `world-suzhou-nju` is independent of `world-suzhou`.
- **Mingde** follows the [school guide](../../../deployment/docs/mingde.md). Use `world-changsha-mingde` and its dedicated receiver. Verify the current and previous links, old tabs, mobile controls and the classroom board.
- **Jiangsu University** uses `world-ujs` and the [playable campus checks](../../../nginx-routing/README.md#jiangsu-university). Keep the local review dashboard outside the archive.

Use [SSH and regional Blob Storage](#same-region-blob-delivery) for every registered owner. An unknown service or missing receiver needs a reviewed integration first. A transport-only request uses `probe` or `cache` and leaves application links unchanged.

## Establish the release

**Use direct SSH for World VM commands.** Verify the pinned host key of `vm-world-leikunx` and authenticate with the approved SSH key. The [SSH policy](../../../deployment/docs/azure-blob.md#verify-ssh-access) permits all IPv4 sources (`0.0.0.0/0`). Reuse the connection for status, logs, delivery signals, staging, activation and rollback. Keep the host release lock. Use Azure CLI for resource management, identity, storage and metrics. If SSH fails, check reachability, host identity and the approved login before resuming. Leave network rules unchanged during releases.

- Match the requested scope and existing publication approval. Track GitHub publication and production activation separately. Preserve unrelated edits in a separate checkout. Integrate concurrent main changes and check the diff against the live commit.
- Pin the full Git IDs for the candidate, origin/main and public API. If main or production moves, reconcile the change and repeat affected checks before continuing. If the requested version is already active, verify it and skip activation. For a first install, check the host, links, DNS, port and certificate using the site guide. A failed HTTP request cannot prove absence. Never force-push. Skill selection alone grants no release permission.
- Keep every expensive operation on the workstation, including Git, dependency installation, tests, rendering, asset conversion and splitting, compression, comparison, archive generation and replay. Do not run them on the VM. Use only the protected receiver, essential integrity checks, activation and health checks there. Keep the deployment process at low CPU and I/O priority under a transient quota. Leave the running service's limits alone.

## Build locally

Use Bun 1.4.2 and Python 3.10 or newer. Keep evidence and archives outside Git. Use the selected packager's clean checkout, frozen service installs and root `bun run build:dev` as the build gate. In a standalone release only the selected service is a target. For a group, [build the pending packages together](references/shared-build.md) and return each archive to its owner. The root build covers all services regardless of selection. Use a separate `WORLD_XMU_DATA_DIRECTORY` and browser profile for route tests. For incremental builds pass the verified previous service directory with `--previous-service` for a city or as the final argument for Siming, Zhangzhou and Mingde. For a group, supply one `--previous name=path` per verified baseline.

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
python3 -I -B deployment/scripts/tests/siming-control.test.py
python3 -I -B deployment/scripts/tests/blob-deploy.test.py
python3 -I -B deployment/scripts/tests/receive-release.test.py
bun --no-env-file deployment/scripts/package-release.ts "$REVISION" "$OUT" "$PREVIOUS_SERVICE"
(cd "$OUT" && shasum -a 256 -c "world-xmu-$REVISION.tar.gz.sha256")
```

Check the receiver can reconstruct the incremental package locally. Verify the client stays under 100,000 bytes per splittable file and exercise changed routes, cold and repeat loading, and save/reload. For Siming, keep a pre-upgrade game tab open without opening feedback.

## Same-region Blob delivery

Follow [the Azure Blob guide](../../../deployment/docs/azure-blob.md) for a verified archive up to 32 MiB. Require a private same-region store, scoped Entra permissions and the reviewed worker. [Adding registered services](../../../deployment/docs/azure-blob.md#adding-a-service) reuses the worker without a new installation or approval. A requested release covers a necessary, reviewed in-place cache refresh within the existing permissions and resource limits. Check for other transfers, hold the release lock, pin the old version, preserve rollback and qualify the updated worker before use. New infrastructure and permission changes need separate authorization. Confirm the target and Siming pins. On upgrades verify the installed site receipt. On an approved first install follow the service's challenge-site preparation with a full archive. Siming requires an existing installation.

1. Build an incremental archive against the verified live service tree when possible. Test local reconstruction and confirm the archive checksum. For a new link, worker or stream count, qualify both modes as described under “Measure before rollout” in that guide with two sets of five fresh 10 MiB objects per mode. Include a first request after an idle period for changes to connection reuse. Keep all failed samples. Require `qualified: true` and use the same number of streams for the actual archive.
2. Start the SSH download command as the workstation begins uploading. Notify the VM over that connection after each 1 MiB piece commits. The worker immediately fetches that piece without polling the cloud. Require a matching SHA-256 readback and `allWithinLimit: true`. The 10-second budget includes upload through verified receipt. Measure the one-second goal from the signal for prepublished objects or from the last manifest commit for a streaming transfer. Report both timings separately from setup and rollout.
3. Run the [offline plan](../../../deployment/docs/azure-blob.md#deploy-a-reviewed-release). Only for an authorized release, use `deploy-blob.py --activate --logs` to transfer, stage, check the pinned revisions, activate once and verify the public version. For Siming the VM quota is 3% with separate cleanup. Other receivers use 10% and remove their stage after success. Keep nice 19 and idle I/O.
4. If any step fails, [reconcile the private stage](../../../deployment/docs/azure-blob.md#status-cleanup-and-recovery), original logs, receipt, lock and live links. Never retry an uncertain switch. A late or incomplete receipt stops promotion. Do not expose a public receiver or use another upload path.

## Promote through SSH

Verify the intended subscription and VM with `az account show` and `az vm show`. Check the current release link, deployment receipt, health, available space and load over SSH. The VM's release lock still protects the live switch. Leave other processes and network rules unchanged. Never print credentials or put private data in a command payload.

Measure VM CPU and public health before upload, during transfer, just before activation and after promotion. From the workstation, query `az monitor metrics list --resource "$VM_ID" --metric "Percentage CPU" --interval PT1M --aggregation Average Maximum` with the verified VM resource ID. Check UTC timestamps and gaps through the latest full sample. Pause writes on stale or missing measurements, degraded health or CPU at 70% or higher. The guest also samples live CPU. Siming staging additionally requires three consecutive recent minutes below 8% average and 14% maximum, with its latest sample less than six minutes old.

Prioritize production if CPU is high, responses slow down or health fails. Pause further writes. Compare recent Azure metrics with guest CPU, service health and read-only process observations. Resolve any release-related load first. Do not stop unrelated processes. Recheck stability and both revision pins before resuming. If the new version is already live and causing a regression, follow the recovery procedure. Check delayed metrics through the first full minute after activation before reporting success. Report the peak Azure minute and highest guest sample separately.

Recheck both remote revisions. Publish the exact tested candidate by normal fast-forward only when authorized. The group coordinator handles publication once. Verify main equals the selected `REVISION` and the public site still reports the expected current revision. Use the same [release command and journal procedure](../../../deployment/docs/azure-blob.md#deploy-a-reviewed-release) for the exact service. Run `--status` after any interruption. After all Siming checks pass use `--clean` on its verified active stage.

## When main advances

Stop before activation. Check whether a request was sent, then inspect the journal, both release links, public revisions, receipt, deployment lock and private parts. Verify an active target without replaying the switch.

Compare shared libraries, build inputs, receiver and routing as well as the service. Rebuild and replay the exact new candidate if a release is still needed. Even a documentation commit can change version metadata and archive headers. Keep the original archive, digest and journal. Match superseded parts to the prior digest, expected links and journal before removing them. Start each replacement with an empty stage and a fresh journal. Check authorization for the replacement. Check the region, worker and connection again, then create a new manifest for the reviewed package. Reuse only pieces whose full digests match.

## Verify or recover

Confirm the public commit, installed receipt, active links and health. Follow the public checks for the selected site. Only on a new service's first production launch, follow the [Analytics dashboard check](../../../nginx-routing/README.md#page-view-collection). For an existing service, skip the dashboard and any Analytics login request, including during a coordinated release. For Siming, check the game, campus, training base, isolated save/reload, read-only feedback board and feedback editor in both tabs. Confirm that other sites remain healthy and their versions have not changed unexpectedly. Exercise the changed feature with real inputs. Keep test submissions local. Report the live URL, full revision, verified outcomes and any remaining limits.

If activation fails, verify the automatic rollback of both links and configuration. For an authorized rollback to a compatible installed version, follow the runbook with the exact active and previous IDs and check health and routes again. Preserve both releases, user data, certificates and domain proofs. Clean only the current transfer's verified temporary files.

## Evolution Contract

Keep task outcomes and proposed improvements in private goal state, separate from validated guidance. Change this skill only after a later run proves an objective improvement or establishes a stable safety or operational requirement. Record the trigger, exact change, evidence, scope and rollback condition in the task log and [evolution log](references/single-history.md). Validate changed instructions, links and executable behavior before relying on them in a later run. Skill updates never expand deployment authority.
