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

Before each authorized transfer or switch apply [the SSH and CPU checks](#promote-through-ssh) and the Blob receipt checks below. After [public verification](#verify-or-recover), return the observed commit, links, receipt, route and saved-state checks, delayed CPU and outcome to the coordinator. On any uncertain result, stop and [reconcile this site](#verify-or-recover). Only the coordinator chooses the next owner.

## Select the release procedure

Compare the installed receipt and controls with the exact candidate before selecting an upgrade path. For an authorized change to one owner's existing primary Nginx site, use the [reviewed site procedure](../../../deployment/docs/reviewed-site.md) for declaration, delivery, locked approval and recovery. Keep the owner's build, original review, shared consumer and acceptance checks below. A site difference excludes parallel publication, ordinary activation and coordinated handoffs. Stop for changes to units, certificate hooks, other sites or ownership.

- **Siming** (`world-xmu`) uses the [Siming example](#siming-example) below. Its issue board shares this release.
- **Zhangzhou** (`world-xmu-zhangzhou`) uses the [Zhangzhou guide](../../../deployment/docs/zhangzhou.md) and `package-zhangzhou.ts`.
- **Suzhou and Changsha** use the [city guide](../../../deployment/docs/cities.md). Package the selected city with `package-city.ts` and pass its exact name to the shared sender. Check the walk, map and `/sky-view` with the default white model and both explicit modes.
- **[Malaysia](../../../deployment/docs/malaysia.md), [Xiang’an](../../../deployment/docs/xiangan.md), [NJU Suzhou](../../../deployment/docs/suzhou-nju.md) and [SJTU](../../../deployment/docs/sjtu.md)** use the city packager. Verify the selected campus's routes and save behavior. `world-suzhou-nju` is independent of `world-suzhou`.
- **Mingde** follows the [school guide](../../../deployment/docs/mingde.md). Use `world-changsha-mingde` and its dedicated receiver. Verify the current and previous links, old tabs, mobile controls and the classroom board.
- **Jiangsu University** uses `world-ujs` and the [playable campus checks](../../../nginx-routing/README.md#jiangsu-university). Keep the local review dashboard outside the archive.

Use [SSH and regional Blob Storage](#same-region-blob-delivery) for every registered owner. An unknown service or missing receiver needs a reviewed integration first. A transport-only request uses `probe` or `cache` and leaves application links unchanged.

## Establish the release

**Use direct SSH for World VM commands.** Verify the pinned host key of `vm-world-leikunx` and authenticate with the approved SSH key. The [SSH policy](../../../deployment/docs/azure-blob.md#verify-ssh-access) permits all IPv4 sources (`0.0.0.0/0`). Reuse the connection for status, logs, delivery signals, staging, activation and rollback. Keep the host release lock. Use Azure CLI for resource management, identity, storage and metrics. If SSH fails, check reachability, host identity and the approved login before resuming. Leave network rules unchanged during releases.

- Match the requested scope and existing publication approval. Track GitHub publication and production activation separately. Preserve unrelated edits in a separate checkout. Check the full diff against the live commit before selecting the application.
- Pin the full Git IDs for the candidate, origin/main and public API. If production moves, reconcile before continuing. For changes to main follow [the applicable revision check](#when-main-advances). If the requested version is already active, verify it and skip activation. For a first install, check the host, links, DNS, port and certificate using the site guide. A failed HTTP request cannot prove absence. Never force-push. Skill selection alone grants no release permission.
- Keep every expensive operation on the workstation, including Git, dependency installation, tests, rendering, asset conversion and splitting, compression, comparison, archive generation and replay. Do not run them on the VM. Use only the protected receiver, essential integrity checks, activation and health checks there. Use the [shared deployment limits](../../../deployment/scripts/world-ssh.py) for every temporary release unit, including rollback. Set `CPUQuota=80%` of one CPU, nice 19 and idle I/O. The VM load checks and limits for the running services and Blob worker apply independently.

## Published Siming application

For an authorized Siming application release, select the latest commit from GitHub main at the start of review unless the user specifies a narrower scope, a revision or a hold. Use the [selection and delivery commands](../../../deployment/docs/azure-blob.md#select-the-revision-once). Keep a clean detached application checkout and an independently clean tool checkout. An older application can use newer controls. Freeze the live baseline, candidate SHA, tree, cumulative patch and replayed archive. Use `single` for an authorized direct child of live, including a second parent later merged into main. Use `main` only when the complete diff to the selected tip is in scope.

Verify both original decisions for that exact delta, the handoff, shared consumers, isolated saves and browser checks, backup and rollback target. Once all gates pass in the existing authorization, run the reviewed activation once. It checks the published ancestry under lock, sends one bound approval and never pushes. Finish [public verification](#verify-or-recover). Reconcile an interrupted attempt before any further write.

## Parallel Siming release

Use this path when publication and activation of **one** Siming commit are both authorized. It requires a clean workstation checkout directly above the observed GitHub main, the installed version’s verified local replay, the existing qualified Blob worker and unchanged Nginx, service units and certificate hook. Confirm receipt, SSH pin, CPU and site health as below. Leave the old game tab open without opening feedback. Use [the combined command](../../../deployment/docs/azure-blob.md#parallel-siming-release) once. It invokes the scoped packager and performs the offline plan internally. Skip the standalone build, separate push and second activation.

1. Build and verify the client locally, construct the delta and replay it through the native unpacker. The fresh private directory binds the package, logs and checks to this attempt.
2. **Run local tests and VM preparation concurrently before the symlink switch.** Once the bytes pass local integrity checks, overlap the remaining full Bun, type, format, receiver and browser checks with the authenticated Blob upload and VM download. The workstation sends each committed index on the same SSH stream. The host can only cache the candidate at this point.
3. Require every local check and a matching, timely cache receipt before import. On test failure discard this attempt’s local candidate. Leave shared, immutable cache entries to their normal retention policy. Never import a failed build.
4. Hold the guest release lock through reconstruction, full verification and the final decision. The receiver pauses **before** either link, any installed configuration or running service changes. Recheck the parent and live pins, fast-forward the exact commit to GitHub and recheck main, live health and CPU. Send one bound approval on that same connection. A missing message, wrong pin, disconnect or timeout before approval leaves the old version active.
5. Finish [public checks and recovery](#verify-or-recover) and the delayed CPU check. Report build start, upload, verified receipt, any [pre-push campus wait](../../../nginx-routing/README.md#siming-activation-checks), push completion, first healthy public version, host confirmation and full acceptance separately. Measure the 20-second target from a successful push to the first healthy public response for that commit. Never shorten acceptance to satisfy it.

For a published application use the [fixed revision](#published-siming-application). Keep host configuration changes and group deployments on their own coordinated procedures. Reconstruct a missing baseline from its exact installed revision before using the application workflow. If an attempt has begun, reconcile its journals and installed state before changing procedures.

## Build locally

Use Bun 1.4.2 and Python 3.10 or newer. Keep evidence and archives outside Git. Use the canonical owner from the plan, including `world-xmu` for the issue board.

- Run the selected packager once. Its [clean build](../../../deployment/scripts/package-release.ts) keeps the selected datasets, all sources and shared libraries. It installs the owner's frozen dependencies and runs root `bun run build:dev --service "$SERVICE"`. This covers deployment and shared tests once and the owner's full checks, build, tests and asset verification.
- Skip separate manual checks already run by the packager. For published Siming the application packager runs all root checks and verifies assets before the receiver and browser tests finish. An unscoped root build covers every service. Local `test:changed` can select zero files in a clean checkout and cannot replace release checks.
- For shared changes, verify other affected consumers separately. If impact is unclear, verify all remaining consumers. Keep this extra verification outside the package and activation selection. For a group, [build the pending packages together](references/shared-build.md).
- Reuse a verified client for the same revision and origin for route tests. If needed, install frozen dependencies only in the selected service and run `bun run build --service "$SERVICE"` for a local preview. Use an isolated `WORLD_XMU_DATA_DIRECTORY` and browser profile. Keep the receiver, archive replay, browser and rollback checks in the site guide.

For incremental builds pass the verified previous service directory with `--previous-service` for a city or as the final argument for Siming, Zhangzhou and Mingde. For a group, supply one `--previous name=path` per verified baseline.

### Siming example

For a published application use the [reviewed workstation build](../../../deployment/docs/azure-blob.md#deploy-a-published-siming-application) instead of the manual archive example below. The example is for local reconstruction. An archive alone cannot authorize an application release.

The standalone commands below apply only to `world-xmu`. Skip this block for a [parallel release](#parallel-siming-release). For a delta, reuse the local replay of the pinned live revision as `PREVIOUS_SERVICE`, including `package.json` and `dist/client`. Match its service, full revision and manifest to the installed receipt. If missing, reconstruct just that service in a separate checkout of the live revision with a frozen install and root `bun run build:dev --service world-xmu`. If the baseline cannot be verified, use a full archive within the transfer limit. Skip the directory check and omit the final package argument for a full archive.

Run this block once for the reviewed revision. It covers the runbook's local receiver and packaging example. The receiver tests simulate activation and rollback in temporary directories, so they can overlap the clean build. Wait for both results before accepting a checksum or starting any transfer. On failure or interruption, keep the log and treat the archive as unverified.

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
PYTHON=${PYTHON:-python3}
"$PYTHON" -I -B deployment/scripts/tests/siming-control.test.py
"$PYTHON" -I -B deployment/scripts/tests/blob-deploy.test.py
"$PYTHON" -I -B deployment/scripts/tests/receive-release.test.py >"$OUT/receiver.log" 2>&1 &
RECEIVER_PID=$!
PACKAGE_STATUS=0
bun --no-env-file deployment/scripts/package-release.ts "$REVISION" "$OUT" "$PREVIOUS_SERVICE" || PACKAGE_STATUS=$?
wait "$RECEIVER_PID" || { cat "$OUT/receiver.log" >&2; exit 1; }
test "$PACKAGE_STATUS" -eq 0
(cd "$OUT" && shasum -a 256 -c "world-xmu-$REVISION.tar.gz.sha256")
```

Check the receiver can reconstruct the incremental package locally. Verify the client stays under 100,000 bytes per splittable file and exercise changed routes, cold and repeat loading, and save/reload. For Siming, keep a pre-upgrade game tab open without opening feedback.

## Same-region Blob delivery

Follow [the Azure Blob guide](../../../deployment/docs/azure-blob.md#archive-size-and-worker-identity) for a verified compressed archive up to 128 MiB (134,217,728 bytes). Keep the same verified worker digest for qualification, transfer, import and recovery. A pinned previous worker can accept up to 32 MiB. For larger archives stop before upload unless the v2 worker is installed and qualified. Require a private same-region store, scoped Entra permissions and the reviewed worker. [Adding registered services](../../../deployment/docs/azure-blob.md#adding-a-service) reuses the worker without a new installation or approval. A requested release covers a necessary, reviewed in-place cache refresh within the existing permissions and resource limits unless the authorization excludes unit changes or restarts. Check for other transfers, hold the release lock, pin the old version, preserve rollback and qualify the updated worker before use. New infrastructure and permission changes need separate authorization. Confirm the target and Siming pins. On upgrades verify the installed site receipt. On an approved first install follow the service's challenge-site preparation with a full archive. Siming requires an existing installation.

1. Build an incremental archive against the verified live service tree when possible. Test local reconstruction and confirm the archive checksum. For a new link, worker or stream count, qualify both modes as described under “Measure before rollout” in that guide with two sets of five fresh 10 MiB objects per mode. Include a first request after an idle period for changes to connection reuse. Keep all failed samples. Require `qualified: true` and use the same number of streams for the actual archive.
2. Start the SSH download command as the workstation begins uploading. Notify the VM over that connection after each committed piece. Use 1 MiB pieces through 32 MiB, including probes, and 4 MiB pieces above 32 MiB. The worker immediately fetches that piece without polling the cloud. Require a matching SHA-256 readback and `allWithinLimit: true`. The 10-second budget includes upload through verified receipt for every size. Measure the one-second goal from the signal for prepublished objects or from the last manifest commit for a streaming transfer. Report both timings separately from setup and rollout.
3. For a standalone package run the [offline plan](../../../deployment/docs/azure-blob.md#deploy-a-reviewed-release). Only for an authorized release, use `deploy-blob.py --activate --logs` to transfer, stage, check the pinned revisions, activate once and verify the public version. Every receiver uses the same 80% single-CPU cap for staging, activation and verification. Siming has separate cleanup. Other receivers remove their stage after success.
4. If any step fails, [reconcile the private stage](../../../deployment/docs/azure-blob.md#status-cleanup-and-recovery), original logs, receipt, lock and live links. Never retry an uncertain switch. A late or incomplete receipt stops promotion. Do not expose a public receiver or use another upload path.

## Promote through SSH

Verify the intended subscription and VM with `az account show` and `az vm show`. Check the current release link, deployment receipt, health, available space and load over SSH. The VM's release lock still protects the live switch. Leave other processes and network rules unchanged. Never print credentials or put private data in a command payload.

Measure VM CPU and public health before upload, during transfer, just before activation and after promotion. From the workstation, query `az monitor metrics list --resource "$VM_ID" --metric "Percentage CPU" --interval PT1M --aggregation Average Maximum` with the verified VM resource ID. Check UTC timestamps and gaps through the latest full sample. Pause writes on stale or missing measurements, degraded health or CPU at 70% or higher. The guest also samples live CPU. Siming staging additionally requires three consecutive recent minutes below 8% average and 14% maximum, with its latest sample less than six minutes old.

Prioritize production if CPU is high, responses slow down or health fails. Pause further writes. Compare recent Azure metrics with guest CPU, service health and read-only process observations. Resolve any release-related load first. Do not stop unrelated processes. Recheck stability and both revision pins before resuming. If the new version is already live and causing a regression, follow the recovery procedure. Check delayed metrics through the first full minute after activation before reporting success. Report the peak Azure minute and highest guest sample separately.

For the [published Siming path](#published-siming-application), keep the reviewed arguments through cleanup. For other standalone releases, recheck both remote revisions. Publish the exact tested candidate by normal fast-forward only when authorized. The group coordinator handles publication once. Verify main equals the selected `REVISION` and the public site still reports the expected current revision. Use the same [release command and journal procedure](../../../deployment/docs/azure-blob.md#deploy-a-reviewed-release) for the exact service. Run `--status` after any interruption. After all Siming checks pass use `--clean` on its verified active stage.

## When main advances

During a published Siming release, allow later commits only while the actual GitHub main advances from its previous observation and still contains the exact candidate. The candidate must strictly descend from the original live revision. Do not reselect HEAD, rebuild for later work or widen scope. Stop for rewritten history, pin drift, an altered receipt or a changed live baseline. Other owners, groups and the unpublished pre-push path retain their exact main checks.

On such a stop, reconcile before activation. A prepared Siming release can have an installed receipt while the previous version is still active. Check both links, the GitHub ref and the approval journal. Check whether a request was sent, then inspect the journal, both release links, public revisions, receipt, deployment lock and private parts. Verify an active target without replaying the switch.

Only for an authorized replacement, compare shared libraries, build inputs, receiver and routing as well as the service. Review, rebuild and replay the exact replacement. Even a documentation commit can change version metadata and archive headers. Keep the original archive, digest and journal. Match superseded parts to the prior digest, expected links and journal before removing them. Start each replacement with an empty stage and a fresh journal. Check authorization for the replacement. Check the region, worker and connection again, then create a new manifest for the reviewed package. Reuse only pieces whose full digests match.

## Verify or recover

For a reviewed site change retain the private journals and consistent host backup. Use [site reconciliation and withdrawal](../../../deployment/docs/reviewed-site.md#reconcile-or-withdraw) with the original pins. Do not run a standalone installer across the change. Require both full site rounds on activation and recovery, followed by the checks below.

For Siming, record the pre-release campus sync rate and follow the [activation checks](../../../nginx-routing/README.md#siming-activation-checks). Expect 17 host requests on a clean application-only switch. Keep both complete Nginx rounds on reload and rollback. Review the reported rates and confirm recovery across all four campuses before cleanup. Exercise both explicit sky modes in the browser even when they share the same HTML.

Confirm the public commit, installed receipt, active links and health. Follow the public checks for the selected site. Only on a new service's first production launch, follow the [Analytics dashboard check](../../../nginx-routing/README.md#page-view-collection). For an existing service, skip the dashboard and any Analytics login request, including during a coordinated release. For Siming, check the game, campus, training base, isolated save/reload, read-only feedback board and feedback editor in both tabs. Confirm that other sites remain healthy and their versions have not changed unexpectedly. Exercise the changed feature with real inputs. Keep test submissions local. Report the live URL, full revision, verified outcomes and any remaining limits.

For each newly activated world version with [activity routes](../world-build-test-dataset/references/incremental.md#地点增补与版本发布), replay those routes against the verified public revision from the workstation. Use an isolated test session. Check for a crash, a blank screen, a hang or lost input throughout each route. Record the platform, route ID, last responsive location and any untested segments. A health check alone cannot establish that the app stayed responsive. Dataset updates and status requests do not trigger this replay.

If activation fails, verify the automatic rollback of both links and configuration. For an authorized rollback to a compatible installed version, follow the runbook with the exact active and previous IDs and check health and routes again. Preserve both releases, user data, certificates and domain proofs. Clean only the current transfer's verified temporary files.

## Evolution Contract

Keep task outcomes and proposed improvements in private goal state, separate from validated guidance. Change this skill only after a later run proves an objective improvement or establishes a stable safety or operational requirement. Record the trigger, exact change, evidence, scope and rollback condition in the task log and [evolution log](references/single-history.md). Validate changed instructions, links and executable behavior before relying on them in a later run. Skill updates never expand deployment authority.
