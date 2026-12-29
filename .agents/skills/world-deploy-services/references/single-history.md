# Deployment skill changes

## Review and recover one Nginx file

Broad installers can replace systemd units and hooks during a reload. Use [the locked site transaction](../../../../deployment/docs/reviewed-site.md) for an authorized primary-site difference. It binds both installed receipts, independent decisions and the reviewed read-only checks. [Offline regression](../../../../deployment/scripts/tests/site-release.test.py) covers older installations, interrupted approval, reload and restart failures, and restoration without writing unrelated controls. On a regression, reconcile the journals and withdraw only the recorded change with fresh authority.

## Siming application-only verification

The first live run reached the companion before it was listening, and preparation briefly closed multiplayer admission. The VM now waits passively for both listeners before starting the checks. The workstation checks admission before publishing. [Stream tests](../../../../deployment/scripts/tests/siming-control.test.py) verify that a blocked campus cannot authorize the switch. Keep the existing approval deadline and reconcile a failed release without replaying activation.

Unchanged Nginx workers served identical HTML for all three sky URLs. The [activation checks](../../../../nginx-routing/README.md#siming-activation-checks) now use one site pass and record sync rates from existing responses. [Receiver tests](../../../../deployment/scripts/tests/receive-release.test.py) cover the 17 requests, retries, reduced and invalid rates, reloads and both rollback paths. Keep the browser mode checks. Restore the full site checks if mode routing diverges or a stale worker escapes detection.

## Deployment CPU limit

Use the [shared 80% single-CPU cap](evolution-log.md#shared-deployment-cpu-limit) for each temporary deployment unit. Preserve the VM load checks, release lock and service-specific verification. Pause further writes if service health or host load degrades.

## Delay the link switch until local and remote checks agree

A serialized release left the public revision behind the pushed commit during reconstruction. The [parallel path](../single.md#parallel-siming-release) runs local tests during private delivery and holds the installed candidate behind the existing release lock. [Build tests](../../../../deployment/scripts/tests/siming-build.test.py) cover concurrent checks and failed-candidate removal. [Receiver tests](../../../../deployment/scripts/tests/receive-release.test.py) reject wrong approvals, incomplete input, busy CPU and a changed unit. The previous standalone procedure remains available for other scopes. On an uncertain switch inspect the exact operation before any recovery. Roll back a regression to the compatible installed version.

## One local gate for one owner

The standalone checklist and site guides duplicated the packager's full build. Use [one scoped gate](../single.md#build-locally), including shared checks, and reuse a receipt-matched local baseline. Offline Siming trials compared serial and parallel test lists and the complete reconstructed client. If coverage, file digests or service identity differ, stop and repeat the affected checks in a full checkout before any transfer.

## Siming receiver checks during packaging

The standalone receiver suite spent much of its time starting simulated host commands. Each [local test fixture](../../../../deployment/scripts/tests/receive-release.test.py) now reuses one interpreter. The [Siming example](../single.md#siming-example) overlaps those tests with packaging and requires both results. Local replay preserved all 12 rollback scenarios and a failed command blocked handoff. If a fixture becomes concurrent or command responses differ, restore per-command isolation and verify the suite before using its result. Live activation stays serial.

## Retired transport evidence

Earlier Zhangzhou and Suzhou trials qualified temporary HTTPS uploads. Those measurements belong to the previous transport and cannot qualify Blob delivery. The former runbook, verification evidence and rollback conditions remain in the Git history before this migration.

## Direct SSH and regional Blob delivery

- **Trigger** — Azure guest commands queued unrelated work. The operator chose direct SSH for World VM operations and asked for downloads to overlap uploads with no cloud polling.
- **Change** — Use the pinned SSH host for status, commands, delivery signals, activation and rollback. For [verified archives](../single.md#same-region-blob-delivery), use private same-region Blob storage and notify the worker immediately after each piece commits. Check the full readback, size, time and receipt before staging. Keep staging and activation separately authorized.
- **Evidence** — On the World VM, the first complete qualification after SSH preflight verified 20 distinct 10 MiB uploads across four five-trial runs. All ten streaming trials confirmed a VM write before another upload started. Earlier tests included network and receipt delays outside the limits. Keep all samples, including failures, in private task records and [retest on a changed link](../single.md#same-region-blob-delivery).
- **Scope** — Default to SSH for all World VM commands. The original private cache accepted approved upgrades of at most 16 MiB and synthetic probes. The first workstation tests covered six receiver layouts. A successful probe grants no site access or activation authority.
- **Rollback condition** — Stop on an unexpected host key, missing reply, changed release, stale worker, degraded health, digest mismatch or missed deadline. [Reconcile](../single.md#verify-or-recover) the journal, lock, links and receipts. Restore a verified worker if needed and authorized. Never replay a guest command automatically through Azure Run Command.

## First transfer after an idle interval

- **Trigger** — A verified continuous run missed a failure on the first transfer after inactivity. Azure had closed a reused TLS connection. The cache returned no successful receipt and left no files.
- **Change** — [Test the first request after an idle period](../single.md#same-region-blob-delivery). Replace idle Blob connections on demand. Allow one new connection for an interrupted read. Do not retry a certificate or permission failure. Check the SSH worker version, record setup and whole-command time separately, and require both cleanup and final CPU checks.
- **Evidence** — The new worker passed two independent five-trial groups in each mode on the World VM. An isolated SSH start after more than 30 seconds of inactivity refreshed five idle storage connections. The 10 MiB probe, full readback, cleanup and CPU check succeeded without repeating a read. Tests also rejected stale receipts, failed authentication and incomplete cleanup.
- **Scope** — Connection reuse applies to authenticated World storage requests. It introduces no idle network traffic and grants no permission to retry a deployment.
- **Rollback condition** — On a missing receipt or failed check, stop, inspect the worker journal and reconcile cache and stage. Keep proof of failed trials. Requalify a compatible, verified worker before reuse.

## One owner per handoff

- **Trigger** — A named group could repeat clean builds and publication when each owner restarted the whole standalone procedure.
- **Change** — [Accept one verified group artifact](../single.md#coordinated-handoff), retain the site's own checks, transfer limits and recovery, and return its observed result before another site starts.
- **Evidence** — The [scope and package tests](../tests/plan.test.ts) distinguish owners from secondary routes and verify that a single unfinished site can be selected on its own.
- **Scope** — Applies to a standalone service and to each selected owner in a group. Authorization remains specific to the operation and service.
- **Rollback condition** — A mismatched baseline, target, archive or receipt stops transfer. Reconcile the active release with the recorded state and use the site's compatible rollback only when authorized.

## Larger archives and the previous worker

The 32 MiB limit rejected larger deltas and 128 one-MiB indexes would overflow the bounded SSH plan. [Choose the format and worker](../../../../deployment/docs/azure-blob.md#archive-size-and-worker-identity) by compressed length for every owner. [Offline capacity tests](../../../../deployment/scripts/tests/archive-capacity.test.py) cover the earlier worker identity and wire bytes, the exact 128 MiB boundary, native replay and the bounded preparation request. Keep full readback, qualification, staging and rollback gates. If verification fails, reconcile the pinned installation and original logs. A restored v1-only worker accepts at most 32 MiB.

## Full packages and recovery across nine services

- Full Siming, Zhangzhou and Malaysia packages exceeded the original 16 MiB ceiling. The v1 [Blob protocol](../../../../deployment/scripts/blob-protocol.py) and the private stage then accepted up to 32 MiB, retaining the bounded SSH request, CPU quota, 1 MiB pieces and receipt deadlines.
- [Local transport tests](../../../../deployment/scripts/tests/blob-delivery.test.py) covered the v1 boundary and rejection of an extra byte. [Coordinator tests](../../../../deployment/scripts/tests/blob-deploy.test.py) check all owners, including busy locks, stage mismatches and a lost SSH response. The original command and recovery must acquire the same exclusive promotion reservation.
- A changed worker requires fresh network qualification. See the current [shared cache procedure](../../../../deployment/docs/azure-blob.md#adding-a-service) for upgrade scope. Stop on a failed limit, receipt or version check. Follow [recovery](../../../../deployment/docs/azure-blob.md#status-cleanup-and-recovery) and leave an uncertain reservation intact.

## Builder connections

The [shared SSH policy change](evolution-log.md#ssh-source-policy) applies to standalone and coordinated releases. Both paths use the same host pin, key-only authentication, receipt and activation checks.

## One cache for new service owners

The original VM cache bound its digest to six service names. Adding a seventh required a new unit despite identical transport. The [workstation inventory check](../../../../deployment/scripts/blob-owners.py) now selects owners. An independent native receiver check scopes each privileged import to that one owner. [Transport tests](../../../../deployment/scripts/tests/blob-delivery.test.py) send a future campus through an unchanged worker and reject unknown owners. [Staging tests](../../../../deployment/scripts/tests/blob-stage.test.py) reject a substituted target. If the worker fails verification, preserve all active sites and use the pinned prior cache version. Requalify after a worker change.

## Dashboard scope

The [release checks](../single.md#verify-or-recover) used to prompt for an Analytics login during routine Siming upgrades. The [runbook](../../../../nginx-routing/README.md#page-view-collection) now places dashboard verification at the first production launch of a new service. In a mixed rollout, verify the new service only. An existing site still needs the public health and gameplay checks. Revisit the scope if the onboarding policy changes.

## Fixed Siming revision

Concurrent pushes during review previously required replacing an already tested application. The [published release procedure](../../../../deployment/docs/azure-blob.md#deploy-a-published-siming-application) binds the old live revision, full delta, producer and quality decisions, build and archive. The [coordinator tests](../../../../deployment/scripts/tests/blob-deploy.test.py) check a withdrawal under the lock and confirm no second push. Reconcile changed evidence before any retry. Use the installed rollback target for a confirmed regression under the applicable authorization.
