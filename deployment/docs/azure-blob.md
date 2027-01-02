# World delivery over SSH and Azure Blob Storage

Use **pinned SSH for VM commands and same-region Azure Blob Storage for release files** for every service in the [inventory](../../nginx-routing/production.json). [deploy-blob.py](../scripts/deploy-blob.py) plans offline by default. A live release streams committed pieces over private storage and signals each index over one SSH session. The worker verifies bytes and has no permission to switch services. The service receiver holds the deployment lock during activation and rollback. Never switch transports after an error.

Keep builds, dependencies, compression, packaging and archive replay on the workstation. Only verified artifacts and the reviewed control commands go to the VM. No public upload route, temporary Nginx configuration for transfer, storage polling or command queue is needed.

Before an upgrade compare the installed and candidate controls. A change to one owner's primary Nginx file requires the [reviewed single-site procedure](reviewed-site.md), including a separate offline declaration and both original decisions. Retain the normal build and transfer gates below. Leave the active file in place until the locked decision. The ordinary commands cannot authorize a site difference.

## Verify SSH access

Use the reviewed OpenSSH alias `vm-world-leikunx` and a host key verified through an independent administrative channel. Store the pin in `~/.ssh/vm-world-leikunx.known_hosts`. Set the following options on that alias in `~/.ssh/config` so manual checks use the same pin as the release tools. Keep the approved host address, user and identity in that alias.

```sshconfig
Host vm-world-leikunx
    HostKeyAlias vm-world-leikunx
    UserKnownHostsFile ~/.ssh/vm-world-leikunx.known_hosts
    GlobalKnownHostsFile /dev/null
    StrictHostKeyChecking yes
    UpdateHostKeys no
    IdentitiesOnly yes
    BatchMode yes
    ForwardAgent no
    ForwardX11 no
    ClearAllForwardings yes
```

Use `ssh -G vm-world-leikunx` to verify the effective settings before connecting. Use a private `~/.ssh` directory. [The SSH helper](../scripts/world-ssh.py) shares a connection for 90 seconds and accepts only this alias. Verify the VM, key, user and non-interactive sudo before any change.

The approved World VM policy allows inbound TCP 22 from all IPv4 addresses (`0.0.0.0/0`). Builders can change networks without editing the security group. Keep SSH public-key authentication mandatory and password and keyboard-interactive login disabled. Check the host key and approved login identity on every connection. Investigate host key changes or failed handshakes before proceeding. Network rule changes require separate authorization. Never issue a guest command through Azure CLI.

```bash
ssh -T -o BatchMode=yes -o StrictHostKeyChecking=yes -o HostKeyAlias=vm-world-leikunx \
  -o UserKnownHostsFile=~/.ssh/vm-world-leikunx.known_hosts -o GlobalKnownHostsFile=/dev/null \
  -o IdentitiesOnly=yes -o ForwardAgent=no vm-world-leikunx \
  'test "$(hostname -s)" = vm-world-leikunx && test "$(sudo -n id -u)" = 0 && echo WORLD_SSH_OK'
python3 -I -B deployment/scripts/manage-blob-worker.py status
```

## Prepare the environment

On macOS the SSH command lock and Blob transfer lock use the per-user directory returned by `/usr/bin/getconf DARWIN_USER_TEMP_DIR`. A private build `TMPDIR` must not split either lock across checkouts. Run `python3 -IB deployment/scripts/tests/workstation.test.py` offline to check exclusion and release across processes. If the system directory is unavailable, resolve that failure before delivery. Leave existing locks in place.

Use a clean workstation checkout with Python 3.10 or newer, OpenSSH, Bun 1.4.2 and Azure CLI. Follow the [release workflow](../../.agents/skills/world-deploy-services/SKILL.md) and [runbook](../../nginx-routing/README.md). Prefer the application and toolchain in the same reviewed checkout. If they differ, pass `--release-checkout "$RELEASE_ROOT"` to the release commands. Both trees must be clean and agree on the site. Use the verified application revision for packaging. For every upgrade, keep the exact live commit available in the application checkout. The import checks the previously published Nginx site against the installed receipt. The local review separately checks the incoming site against the new release.

Confirm the selected subscription, VM and SSH identity. Use Azure CLI for resource metadata, permissions, Entra tokens, Blob access and CPU metrics. Storage must match the VM's actual region. Keep `OUT` set to the external directory holding verified archives.

```bash
set -euo pipefail
umask 077
export AZURE_RESOURCE_GROUP=VM-WORLD-LEIKUNX_GROUP
export AZURE_SUBSCRIPTION_ID="$(az account show --query id -o tsv)"
export WORLD_BLOB_ACCOUNT="$(az storage account list -g "$AZURE_RESOURCE_GROUP" \
  --query "[?tags.worldPurpose=='world-release-store-v1'].name" -o tsv)"
test -n "$WORLD_BLOB_ACCOUNT"
OUT="${OUT:-$(mktemp -d)}"
LOGS="$(mktemp -d "$OUT/blob-XXXXXXXX")"
python3 -I -B deployment/scripts/blob-storage.py
python3 -I -B deployment/scripts/manage-blob-worker.py version
```

Compare the local worker version with `WORKER_VERSION` from status. Use the [compatible worker](#archive-size-and-worker-identity) for the whole attempt. Require an active, enabled service. The sender verifies the installed files, systemd unit and versioned socket over SSH before sending any bytes. This also establishes the reusable connection. The storage check verifies the dedicated account, private container and scoped roles. The account uses authenticated public Azure HTTPS endpoints. Private Link requires its own network design.

## Archive size and worker identity

The compressed `.tar.gz` must contain 1 through **134,217,728 bytes**. A full build and a delta use the same limit for every owner. Prefer a verified delta. The workstation selects the only permitted manifest layout from the exact byte length.

| Compressed bytes | Manifest | Blob pieces | Compatible cache |
| --- | --- | --- | --- |
| 1–33,554,432, including the 10 MiB probe | v1 | 1 MiB | Current or pinned previous worker |
| 33,554,433–134,217,728 | v2 | 4 MiB | Current worker only |

The last piece may be shorter. Both formats use at most 32 indexes (0–31), one plan of at most 3,072 bytes and at most 4,096 input bytes including indexes and seal. The storage namespace and content addresses stay unchanged. The private stage retains its 128 KiB blocks. One bounded checksum list covers up to 1,024 blocks, including the prepared switch. Entry counts, per-resource limits and the 768 MiB unpacked ceiling apply independently.

Use `python3 -IB deployment/scripts/manage-blob-worker.py version` locally for the current digest and `version --legacy` for the reviewed v1-only installation. The latter reads four pinned Git blobs from local history and verifies their SHA-256 hashes. Keep a complete tool checkout. The default selects the current worker. Only for a confirmed matching previous installation and an archive through 32 MiB, use the following in the same shell as qualification, transfer, journal checks and recovery. Set `INSTALLED` from the independently verified status.

```bash
test "$INSTALLED" = "$(python3 -IB deployment/scripts/manage-blob-worker.py version --legacy)"
export WORLD_BLOB_WORKER_VERSION="$INSTALLED"
python3 -IB deployment/scripts/manage-blob-worker.py verify
```

`verify` is read-only over pinned SSH. It checks the selected account-specific files, active unit copy, enabled state and versioned socket. An unknown digest, incompatible size or failed check stops delivery. Never retry with another identity or split a release across cache jobs. For the current worker unset `WORLD_BLOB_WORKER_VERSION` in a fresh attempt and repeat verification. Changing a pin cannot convert a prior qualification or receipt.

For local regression on a POSIX workstation run `python3 -IB deployment/scripts/tests/archive-capacity.test.py` and `python3 -IB deployment/scripts/tests/blob-delivery.test.py`. The first uses an isolated Blob directory and real Unix sockets. Its measured process memory and timings do not qualify a VM or network.

## Adding a service

1. Register its API owner, hostname, service unit, loopback port and static root in the [production inventory](../../nginx-routing/production.json). Keep frontend aliases under their existing owner. The [workstation check](../scripts/blob-owners.py) rejects missing or conflicting records before transfer. Use a unique lower-case `world-` DNS label of up to 63 characters with single hyphens between words. The issues frontend and the `-previous` link suffix are reserved.
2. Supply the matching package collector, native receiver, Nginx site, unit, operating guide and tests. The [controller](../scripts/release-control.py) requires a matching native listener before staging. The privileged importer receives only the selected name from the controller. A cache receipt alone cannot create or activate a site.
3. Reuse the installed worker. It checks the service key, revision, bounded manifest and every digest, stores by content hash and has no site inventory. Adding an owner does not change its digest, require a restart or prompt for additional approval. Validate the release with the offline plan and the same site-specific health, pin, lock, receipt and rollback checks.

A request to deploy a named site covers use and qualification of this shared cache and any required compatible in-place refresh within its existing account, permissions, isolation and resource limits. Check for other transfers first. Keep the old version available, pin the expected digest, use the release lock and qualify a changed worker before delivery. Recover the pinned prior version if needed. Changes to infrastructure or permissions and activation of unrelated sites remain outside that scope.

## How the transfer works

1. Build locally. [package-world.ts](../scripts/package-world.ts) installs only the pending services, runs one scoped root `bun run build:dev` and collects independent packages. Repeat `--service NAME` for each pending owner. Use `--all` only for an explicit full rollout where every owner needs a new package. An optional `--previous service=directory` must point to the verified previous service build including `dist/client/assets`. The receiver reuses only byte-identical assets and checks the reconstructed release.
2. [send-blob.py](../scripts/send-blob.py) checks GitHub main, the live pins, target, package identity, public health and CPU for a real release. It uploads immutable [1 or 4 MiB pieces](#archive-size-and-worker-identity) in parallel. Matching pieces can be reused within that service. Concurrent writes cannot replace existing objects. A stalled connection has a 2.75-second socket timeout. After a connection failure, the sender checks the object and retries a missing conditional write once. It records `retriedObjects`, `slowestPartSeconds` and `attemptedPutBytes`, including the manifest and retries. These retries remain inside the original timer. SSH commands are never retried automatically.
3. In `pipeline` mode SSH sends a bounded plan immediately and each index after its Blob is committed. The [worker](../scripts/blob-worker.py) fetches just those pieces using the VM's managed identity. The publisher sends a seal after committing the manifest last. For a probe only, `ready` mode opens SSH during upload and sends the plan only once everything is ready. No per-part shell command or storage queue is needed. On the next request after 30 seconds of inactivity the worker opens a fresh storage connection. If Azure closes an earlier connection, the worker can retry a single interrupted GET once. Authentication and certificate failures stop the job.
4. The worker verifies every piece and reads back the complete SHA-256 after `fsync`. Readback overlaps final manifest delivery. A matching manifest, size and checksum are required before atomic cache publication. A probe discards the file. The workstation checks the receipt on the same SSH session.
5. [stage-blob.py](../scripts/stage-blob.py) imports the cache entry through a separate trusted SSH command. It rechecks the live pins, site receipt, host, lock, digest and CPU. It uses a private file descriptor to prepare the existing 128 KiB staged layout. The normal receiver handles activation and rollback with the shared release lock. Time these operations separately from payload delivery.

## Measure before rollout

Set `SERVICE` to the exact approved service name. On a new link or worker, run both modes twice with five fresh, incompressible 10 MiB files each. Use unique, private logs. Serialize transfer tests against this VM. A per-user workstation lock rejects overlapping cache jobs without blocking other SSH commands. Retain all failures and inspect cleanup before a new run.

```bash
test -n "${SERVICE:?Select the approved service}"
for style in ready pipeline; do
  for run in 1 2; do
    python3 -I -B deployment/scripts/send-blob.py probe --service "$SERVICE" \
      --style "$style" --streams 4 --trials 5 --journal "$LOGS/$style-$run.jsonl"
  done
done
python3 -I -B deployment/scripts/report-blob.py \
  "$LOGS/ready-1.jsonl" "$LOGS/ready-2.jsonl" \
  "$LOGS/pipeline-1.jsonl" "$LOGS/pipeline-2.jsonl"
```

Require `qualified: true` and confirm the worker digest, account, service and region. The offline report checks unique IDs and hashes, fresh bytes, targets and deadlines. Each streaming run needs proof of overlap. The slowest trial must pass. After changing the worker or its connection handling, also test the first job after an idle interval. Leave the Blob data path idle for over 30 seconds, use a new private journal and run one more `pipeline` probe with `--trials 1`. Check the expired connection count and receipt. Never close another operator’s SSH session to test a cold start. Report setup, Azure CLI preflight, probe cleanup, activation and public verification separately. The last CPU check starts after a verified probe receipt and runs alongside the workstation’s cleanup of its own Blob objects. Both must succeed.

| Journal field | Interpretation |
| --- | --- |
| `preflightSeconds` | Per-run setup including Azure checks, SSH identity and worker files before the timed transfers |
| `postflightSeconds` | Final verified receipt through cleanup and completion of the last health or CPU checks |
| `runSeconds` | All trials together, including preflight, local preparation, receipts and cleanup |
| `uploadSeconds` | Start of upload work through acknowledgment of the final manifest |
| `signalAckSeconds` | Sending the plan to receiving the worker's acknowledgment |
| `firstWriteAckSeconds` | Start of upload to the first verified piece acknowledged by the VM |
| `overlapObserved` | The workstation started another part request after receiving that acknowledgment |
| `guest.pullSeconds` | Worker receipt to verified bytes on disk, including waits for pieces |
| `guest.expiredConnections` | Idle storage connections replaced on demand during this job |
| `guest.retriedReads` | Interrupted Blob GETs retried once on a fresh TLS connection |
| `guest.cpuSeconds` | VM process CPU spent on this pull |
| `triggerToReceiptSeconds` | Signal to verified reply over SSH, at most one second in `ready` mode |
| `lastDataToReceiptSeconds` | Last payload part through manifest publication and receipt |
| `tailSeconds` | Final manifest acknowledgment to verified receipt, at most one second in `pipeline` mode |
| `totalSeconds` | Upload start to verified receipt on one monotonic clock, at most 10 seconds for every probe or release |

## Check one Siming change on a moving main

`--service world-xmu` selects Siming and its issue board. The [packager](../scripts/package-release.ts) also consumes shared multiplayer modules, generated data, client inputs and deployment controls. Check every change since the verified installed and public revision. A commit at the tip of main can contain earlier product changes outside the request.

### Select the revision once

Use a clean tool checkout with the canonical GitHub origin. Confirm the live receipt, links and working rollback target. Set `PREVIOUS` to the full public and installed commit. At the start of review select the current GitHub main by default. A specific instruction takes precedence. For a single scoped change, use its original full commit ID even when it was merged as a second parent. Never substitute a merge result. Use a new application checkout and a private external `OUT`.

```bash
set -euo pipefail
umask 077
TOOLS=$(pwd -P)
GITHUB=https://github.com/leikunx/world.git
test "$(git ls-remote --get-url "$GITHUB")" = "$GITHUB"
git fetch --no-tags "$GITHUB" refs/heads/main
SELECTED=$(git rev-parse --verify FETCH_HEAD)
case "${MODE:-main}" in
  main) MODE=main; REVISION=$SELECTED ;;
  single) REVISION=${REQUESTED:?Set the authorized full commit ID} ;;
  *) exit 1 ;;
esac
test "$(git --no-replace-objects rev-parse --verify "$REVISION^{commit}")" = "$REVISION"
git --no-replace-objects merge-base --is-ancestor "$REVISION" "$SELECTED"
git worktree add --detach "${APP:?Set a new application path}" "$REVISION"
git -C "$APP" --no-replace-objects diff --binary --no-ext-diff --no-textconv --no-renames \
  --no-relative --ignore-submodules=none --abbrev=9 --no-color --src-prefix=a/ --dst-prefix=b/ \
  "${PREVIOUS:?Set the verified live ID}" "$REVISION" -- > "${OUT:?Set a new private directory}/review.patch"
shasum -a 256 "$OUT/review.patch"
```

Preserve `SELECTED`, `REVISION`, both trees, the patch and its digest. Do not rerun selection during an attempt. `single` requires exactly one direct child of `PREVIOUS`. `main` reviews the complete cumulative diff to the selected tip. Account for each changed dependency and package input, compare the replay with the installed manifest and verify shared consumers separately. Reject any extra product change. Later commits belong to a subsequent release.

For a single change, [siming-scope.py](../scripts/siming-scope.py) also compares both object IDs and file modes per path. From the application root run `python3 -IB "$TOOLS/deployment/scripts/siming-scope.py" --live "$PREVIOUS" --reviewed "$REVISION"` after refreshing the local tracking ref. `extra`, `missing` and `different` identify discrepancies. Exit 0 recognizes the local tip, a reviewed ancestor or the unpublished direct child. Exit 1 requires scope or history reconciliation. Exit 2 means the comparison could not run. This local diagnostic never authorizes activation.

### Deploy a published Siming application

Use this single-site path for unchanged host controls. The tool checkout may be newer than the reviewed application. Both must remain clean and agree on the target and gated installer. Run from `TOOLS` with the pinned variables above. Match `PREVIOUS_SERVICE` to the verified local replay of the installed receipt. Keep the old game tab open. Install the service dependencies only on the workstation.

```bash
test "$(bun --version)" = 1.4.2
(cd "$APP/services/world-xmu" && bun install --frozen-lockfile --ignore-scripts)
ARCHIVE="$OUT/package/world-xmu-$REVISION.tar.gz"
python3 -IB deployment/scripts/siming-build.py --reviewed-main "$MODE" \
  --release-checkout "$APP" --revision "$REVISION" --previous "$PREVIOUS" \
  --build-from "$PREVIOUS_SERVICE" --archive "$ARCHIVE"
```

The [local coordinator](../scripts/siming-build.py) runs the application's packager, including root `bun run build:dev --service world-xmu`, receiver tests, native replay and an isolated browser preview. The preview checks the API revision and compares the initial HTML response and a reload with the archived page. Keep the checksum, `.checks.json`, logs and replay together. Verify the affected routes and isolated saves, remaining consumers, rollback readiness, worker qualification, health and CPU separately.

Use the original independent quality and producer scope records. Each reviewer places one decision line at the beginning of their own report, optionally after its title. Replace the placeholders with the two full IDs and the SHA-256 of the **entire** `review.patch`. Verify the reviewers and their supporting results before using the records. Never create approval on their behalf. Withdraw an obsolete line when the decision changes.

```text
SIMING_REVIEW quality PASS <previous> <revision> <patch-sha256>
SIMING_REVIEW producer PASS <previous> <revision> <patch-sha256>
```

After both decisions, run the offline plan. Set `QUALITY` and `PRODUCER` to the corresponding original files. Keep the same arguments and immutable inputs for activation.

```bash
SERVICE=world-xmu
target=(--service "$SERVICE" --revision "$REVISION" --previous "$PREVIOUS" --siming "$PREVIOUS"
        --release-checkout "$APP" --archive "$ARCHIVE")
common=("${target[@]}" --reviewed-main "$MODE" --quality-record "$QUALITY" --producer-record "$PRODUCER")
python3 -IB deployment/scripts/deploy-blob.py "${common[@]}"
```

After all gates pass within the authorized release, run once with a fresh log directory. No additional confirmation or Git push is needed.

```bash
python3 -IB deployment/scripts/deploy-blob.py "${common[@]}" --activate --logs "$LOGS/$SERVICE"
```

The [review checks](../scripts/siming-review.py) read the canonical GitHub ref and fetch missing objects without moving either checkout. The live commit must strictly precede the candidate, which must equal or precede current main. Subsequent observations must advance or stay unchanged. A missing commit, rewritten history, changed live baseline, different checkout, altered receipt or failed check stops the operation. The worker returns a verified receipt for the streamed parts. Under the receiver lock the workstation checks the evidence, public version, campus, GitHub and CPU again before one bound approval on that same SSH connection. Postflight expects the exact application revision, even when main has advanced.

Complete the [Siming verification and recovery checks](../../nginx-routing/README.md#siming-activation-checks) before [cleanup](#status-cleanup-and-recovery). For read-only reconciliation after a withdrawal use `--status` with `"${target[@]}"` and a new log directory. Do not replay an uncertain switch. A rollback uses the verified installed previous release and its own authorization.

## Parallel Siming release

For a single authorized **push and deployment**, prepare the Siming candidate under the guest lock before GitHub publication. Keep the old game tab open and complete the SSH, worker, baseline, public health, metrics and qualification checks above. Use the same clean checkout for tools and application. Match `PREVIOUS_SERVICE` to the live receipt, including all files named by its manifest. Use an installed local Chrome and Node for the browser checks. The preview uses an isolated data directory and loopback ports.

Use an external, private `OUT` and a new package directory and log directory for each attempt. The command below **publishes and activates**. It checks the parent, creates one clean checkout, runs root `bun run build:dev --service world-xmu`, validates and replays the candidate, and runs its offline plan. The checkout also needs the service's frozen dependencies for preview. Reuse a matching install.

```bash
set -euo pipefail
umask 077
test "$(bun --version)" = 1.4.2
test -z "$(git status --porcelain)"
SERVICE=world-xmu
REVISION=$(git rev-parse HEAD)
PARENT=$(git ls-remote https://github.com/leikunx/world.git refs/heads/main | cut -f1)
test "$(git show -s --format=%P "$REVISION")" = "$PARENT"
test -d "${PREVIOUS_SERVICE:?Set the verified live replay}/dist/client"
test -n "${PREVIOUS:?Set the full verified public and installed commit ID}"
SIMING="$PREVIOUS"
PYTHON=${PYTHON:-python3}
(cd services/world-xmu && bun install --frozen-lockfile --ignore-scripts)
for test_name in siming-build siming-control blob-deploy release-control; do
  "$PYTHON" -IB "deployment/scripts/tests/$test_name.test.py"
done
ARCHIVE="${OUT:?Set the external output directory}/package/world-xmu-$REVISION.tar.gz"
common=(--service "$SERVICE" --revision "$REVISION" --previous "$PREVIOUS"
        --siming "$SIMING" --archive "$ARCHIVE")
"$PYTHON" -IB deployment/scripts/deploy-blob.py "${common[@]}" \
  --activate --logs "$LOGS/$SERVICE" --push-main-from "$PARENT" --build-from "$PREVIOUS_SERVICE"
```

The pending archive becomes eligible for private caching after integrity checks and local replay. Deployment tests, type and format checks, receiver tests and the isolated browser preview must succeed before import. The preview verifies the API revision and the archived page on initial load and reload. Inspect `$OUT/package/checks` for results. The build and receiver execute only on the workstation. A failed check discards the private local candidate and prevents staging, publication and activation. Shared immutable Blob pieces and worker cache entries follow the existing retention policy.

The installed receiver checks the exact gated installer, receipt, lock, control files and Nginx, then waits up to 90 seconds. The publisher rechecks the old pins, performs one normal fast-forward and requires the new GitHub SHA, original live SHA and fresh health and CPU results before approving the switch on that SSH session. The private journal distinguishes `ready_for_main`, `push_requested`, `push_ok`, `switch_requested`, `host_confirmed` and `active`. The first healthy public observation and host confirmation are measured in seconds after push. A missing observation stays unknown. Browser, route, rollback readiness and delayed CPU checks remain required.

Run [status or cleanup](#status-cleanup-and-recovery) with the same `common` arguments, omitting both pipeline flags. A receipt or a push alone does not establish activation. If contact was lost, reconcile the actual GitHub ref, stage, receipt, both links and public version. A promotion reservation forbids an automatic retry even if no approval was observed. Leave any inactive release intact for reconciliation. Use the [published Siming procedure](#deploy-a-published-siming-application) for a reviewed application already on main. Keep configuration changes and group operations separate.

## Deploy a reviewed release

For published Siming applications use [the fixed revision and review records](#deploy-a-published-siming-application) above. The commands below cover the other service owners with their existing exact main requirement.

Check scope, live site, CPU, free space, private stage, links, receipts and rollback target. Set `SERVICE` to the exact inventory name and use full Git IDs for `REVISION`, `PREVIOUS` and `SIMING`. For Siming the two live pins must match. Require a locally replayed archive [within the selected worker's limit](#archive-size-and-worker-identity). Prefer a delta from the verified installed tree. If the archive exceeds this limit or the site differs from its receipt or candidate, stop and reconcile the package or site before any switch.

For an authorized first installation of a service other than Siming, use a full archive and `PREVIOUS=none` only after [preparing the challenge site](zhangzhou.md#prepare-a-first-installation) with the selected hostname. Under the VM release lock verify absence of the service, related links, receipt, unit, port listener and hook. Prepare the empty, root-owned `/srv/world/releases/$SERVICE` directory with mode 0755. The staging check accepts only the dedicated HTTP challenge block. The activation script checks the certificate, service and port again. Never interpret a failed health check as an empty site.

```bash
ARCHIVE="$OUT/$SERVICE-$REVISION.tar.gz"
(cd "$OUT" && shasum -a 256 -c "$SERVICE-$REVISION.tar.gz.sha256")
common=(--service "$SERVICE" --revision "$REVISION" --previous "$PREVIOUS"
        --siming "$SIMING" --archive "$ARCHIVE")
python3 -I -B deployment/scripts/deploy-blob.py "${common[@]}"
```

The default command is an offline plan. Once the release is approved, the required GitHub pin matches, checks pass and the transfer is qualified, run the following once. Use a fresh directory name below `LOGS`.

```bash
python3 -I -B deployment/scripts/deploy-blob.py "${common[@]}" \
  --activate --logs "$LOGS/$SERVICE"
```

The command checks the native status, streams and caches the package, imports and verifies the stage, rechecks the pins, activates once, then checks the link, receipt and public revision. Complete all service-specific route, save, prior-tab and delayed CPU checks. For Siming retain the verified stage until those checks pass, then run its documented cleanup.

## Status, cleanup and recovery

For an explicitly declared change use [site status and withdrawal](reviewed-site.md#reconcile-or-withdraw) with the original declaration and journals. The import recovery checks below still apply. Never use standalone rollback across that change.

Use the same archive and pinned arguments and a new log directory for each command. `--status` reads the native stage, receipt and links. After all Siming checks pass, `--clean` verifies both links, the public release and receipt again before removing that exact private stage. The other receivers remove their own stages after success.

```bash
python3 -I -B deployment/scripts/deploy-blob.py "${common[@]}" --status --logs "$LOGS/status-$SERVICE"
# Only after the Siming release and its route checks are confirmed.
if [[ $SERVICE == world-xmu ]]; then
  python3 -I -B deployment/scripts/deploy-blob.py "${common[@]}" --clean --logs "$LOGS/clean-$SERVICE"
fi
```

- For a transfer-only request, run `python3 -I -B deployment/scripts/send-blob.py cache "${common[@]}" --journal "$LOGS/cache.jsonl"`. This populates the verified cache only. A subsequent approved release can reuse immutable Blobs.
- After an interrupted import inspect the live pins, native status and private journals. Keep the original `cache.jsonl`, `release.jsonl` and `import.jsonl` together. When the original process has stopped and the stage is complete, confirm the cache receipt and import ID match. A `promotion.jsonl` reservation or a `switch_requested` entry means the switch might already have been sent. Keep the reservation and inspect the live links and receipt. Never repeat an uncertain activation.
- Only for a fully verified stage with no reservation or prior switch request, verify the existing release scope and set `CACHE_JOURNAL` to the original private `cache.jsonl` path. Run `python3 -I -B deployment/scripts/deploy-blob.py "${common[@]}" --activate --resume-staged "$CACHE_JOURNAL" --logs "$LOGS/resumed-$SERVICE"`. This rechecks the journals, full stage, pins, worker, health and CPU. The original command and recovery share one exclusive reservation. A partial stage or an existing reservation stops the command.
- Stop on missing receipts, a timing violation, a digest mismatch, a changed pin, CPU pressure or degraded health. Inspect the worker and journal. For an unconfirmed transfer use `ssh -T vm-world-leikunx 'sudo -n journalctl -u world-blob-pull.service --since "10 minutes ago" --no-pager -n 30'`. Confirm the installed version and check the private cache and probe cleanup. A cache-only retry with a fresh journal can reuse immutable pieces. Never replace a conflicting object.
- Lost SSH replies during import or promotion require the native status, installed receipt, deployment lock, links and public revision. Never blindly replay an activation. Roll back only to a verified compatible installed release over SSH.
- The sender removes its probe objects with ETag conditions. Inspect incomplete probes by journal ID. The 256 MiB VM cache evicts entries older than a day on new requests. Retained cloud release pieces and manifests incur storage charges. Check references before removal.
- On worker failure stop delivery. Reconcile any partial state and verify the approved worker before proceeding. Anonymous containers, account keys and alternate transports are excluded.

## Infrastructure operators

Authorized setup uses a dedicated Standard LRS StorageV2 account with HTTPS and Entra ID. Select a unique `WORLD_BLOB_ACCOUNT` for initial provisioning. `blob-storage.py --apply` enables the system-assigned identity when needed. It grants the VM Storage Blob Data Reader and the publisher Storage Blob Data Contributor at the private `world-artifacts` container. Verify both identities, the subscription, region and role propagation. No queue permissions are required.

The digest covers the protocol, relay, worker and account-specific systemd unit. It is independent of the production inventory. Migrate a legacy fixed-list installation once using the [shared cache procedure](#adding-a-service). Verify the installed digest before changing it and skip installation when it matches. Keep the 128 MiB archive ceiling, 10 MiB probes, 10-second total and one-second final receipt limits. The isolated cache still allows 256 MiB including the incoming file and requires free space greater than that budget plus the incoming size. A 128 MiB transfer requires at most 128 MiB retained and more than 384 MiB free, plus space for private staging, extraction and rollback.

Inspect with `python3 -I -B deployment/scripts/manage-blob-worker.py status`. On an approved first install use `install --expected none`. For an update, replace `none` with the installed worker digest. Use `version` to compute the local identity. To restore a compatible installed version use `restore --expected "$ACTIVE_WORKER" --restore-version "$PREVIOUS_WORKER"`. A failed start restores the prior unit or removes a first installation.

The v2 update changes `blob-protocol.py` and `blob-worker.py`. It also installs the unchanged `blob-submit.py` and a generated `world-blob-pull.service` under `/opt/world-blob/<digest>/`. The unit contains the new digest and executable path. Verify authorization for replacing `/etc/systemd/system/world-blob-pull.service`, reloading systemd, enabling and restarting this cache service and restoring it if needed. A restriction on unit changes blocks this update. Keep the prior version directory. Exclude other transfers and use the locked manager. After update or restoration recheck status, select the matching digest, run `verify` and [qualify again](#measure-before-rollout) including the idle check. Stop and reconcile an uncertain outcome.

The dynamic worker listens only on a private Unix socket in `/run/world-blob`. It accepts the local SSH relay from the verified installation. No cloud polling or public worker port is needed. The unit excludes application directories and Nginx, checks guest CPU and uses idle scheduling with a 96 MiB memory limit. Its sustained budget is 3% of one core with a maximum of 200 ms per one-second scheduling period for short bursts. All services use [shared transient deployment limits](../scripts/world-ssh.py) for staging, activation, verification, cleanup and rollback. Each such unit has `CPUQuota=80%` of one CPU with nice 19 and idle I/O. The worker budget, application units and host load checks apply independently.

An authorized operator can stop the service over SSH with `sudo -n systemctl disable --now world-blob-pull.service`. Keep cached objects, application links and databases intact. Removing storage, roles or the VM identity is a separate operation.

## Windows workstation

Use Git for Windows with Bash on PATH, Windows OpenSSH and the standard Azure CLI
installation. Use a private virtual environment with Python 3.10+ and install
`pywin32==312` there for owner-only journal ACLs. Run the Python commands
with that environment's interpreter. Use a clean Git checkout with
`core.autocrlf=false` so archive contents match committed Linux files.
Run `python -IB deployment/scripts/tests/workstation.test.py` before delivery.
Windows uses named kernel events for workstation exclusion and a single SSH
process per pipeline without ControlMaster. The VM still uses flock.
