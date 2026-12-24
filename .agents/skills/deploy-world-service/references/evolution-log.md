# Deployment skill changes

## Verified HTTPS staging for Zhangzhou

- **Trigger** — Serialized VM commands add a full control operation for every small part. The upload requirement is 10 MiB within 10 seconds, including integrity verification.
- **Change** — [Fast HTTPS staging](../SKILL.md#fast-https-staging) uses a single control operation and four bounded HTTPS streams. Require at least five successful timed transfers, full receipts, private staging, restored Nginx configuration and separate activation checks. Keep Azure control time and transfer time distinct.
- **Evidence** — Two independent runs on the intended host with different random fixtures passed the per-transfer limit and restored the original route. [Local checks](../../../../deployment/scripts/tests/fast-upload.test.py) cover real TLS, rejection of incomplete or slow transfers, configuration restoration and compatibility with the existing receiver. Store individual results in private goal records.
- **Scope** — Only approved Zhangzhou upgrades of at most 16 MiB on the existing listener. Other service procedures and release authorizations stay unchanged.
- **Rollback condition** — Suspend this path on a timing, identity, integrity, health or cleanup failure. Reconcile the stage and original site using the [recovery guide](../../../../deployment/docs/fast-upload.md#check-cleanup-and-recover). Require a successful new benchmark before reuse. Apply the standard service procedure if compatible with the required timing and scope.

## Shared service uploads and Suzhou verification

- **Trigger** — The regular uploader would have needed 107 Azure Run Commands for the Suzhou archive. A change to another service advanced main while the first complete archive waited for activation.
- **Change** — [Fast HTTPS staging](../SKILL.md#fast-https-staging) now maps six services to their existing receivers. Choose a verified delta when practical. Check available upload bandwidth, wait for the shared VM slot and use the same stream count for both independent five-trial groups and the archive. Report the wait, setup, transfer, cleanup, activation and public checks separately. Reconcile the journal, live receipt and staged digest [when main advances](../SKILL.md#when-main-advances). Monitor both guest readings and the full Azure CPU window.
- **Evidence** — The first Suzhou run with four streams timed out on its second trial. After cleanup and approval, two independent groups with eight streams passed all ten 10 MiB trials. The mean was 4.641 s and the slowest took 9.675 s.
  - The first upload verified 14,006,365 bytes in 2.949 s (45.144 s including Azure setup and postflight). The check against GitHub main stopped activation before dispatch. We reconciled and retired all 107 staged parts. A new local build matched all 794 client files but had different release metadata and a new archive digest.
  - With explicit replacement approval and unchanged qualification conditions, the second upload verified 14,006,457 bytes in 3.426 s (47.397 s including Azure setup and postflight). The highest guest CPU reading during that upload was 16.82%. Across 127 complete minutes, the highest Azure CPU reading was 37.24%. The peak during the switch was 11.46%.
  - A public connection timeout and a later slow health response paused activation. We confirmed recovery on the host and public endpoints, then verified all parts again and activated the existing stage once. The archive receipt, stage removal, original Nginx digest and 404 checks passed. Public tests covered 37 walks, existing saves and iOS Safari. Keep individual receipts in the private release log.
- **Scope** — The measured production paths are Suzhou and the earlier Zhangzhou release. All six have local evidence for full packages, deltas, receiver reconstruction and TLS delivery with configuration restoration. Each upgrade still requires its own authorization, matching site and receiver, fresh CPU and health checks, and [qualification](../../../../deployment/docs/fast-upload.md#verify-the-link) on the intended network. The eight-stream result is specific to the tested Suzhou connection.
- **Rollback condition** — Suspend this path on a timeout, identity or integrity mismatch, high CPU, degraded service or incomplete cleanup. [Reconcile](../../../../deployment/docs/fast-upload.md#check-cleanup-and-recover) the active release, lock, site and private stage before continuing. Requalify within the approved scope or use the regular authorized procedure where compatible. Follow the service recovery guide for a failed activation.

## Direct SSH and regional Blob delivery

- **Trigger** — Azure guest commands queued unrelated work. The operator chose direct SSH for World VM operations and asked for downloads to overlap uploads with no cloud polling.
- **Change** — Use the pinned SSH host for status, commands, delivery signals, activation and rollback. On [eligible upgrades](../SKILL.md#same-region-blob-delivery), use private same-region Blob storage and notify the worker immediately after each piece commits. Check the full readback, size, time and receipt before staging. Keep staging and activation separately authorized.
- **Evidence** — On the World VM, the first complete qualification after SSH preflight verified 20 distinct 10 MiB uploads across four five-trial runs. All ten streaming trials confirmed a VM write before another upload started. Earlier tests included network and receipt delays outside the limits. Keep all samples, including failures, in private task records and [retest on a changed link](../SKILL.md#same-region-blob-delivery).
- **Scope** — Default to SSH for all World VM commands. The private cache accepts approved upgrades of at most 16 MiB and synthetic probes. Workstation tests covered all six receiver layouts. A successful probe grants no site access or activation authority.
- **Rollback condition** — Stop on an unexpected host key, missing reply, changed release, stale worker, degraded health, digest mismatch or missed deadline. [Reconcile](../SKILL.md#verify-or-recover) the journal, lock, links and receipts. Restore a verified worker if needed and authorized. Never replay a guest command automatically through Azure Run Command.

## First transfer after an idle interval

- **Trigger** — A verified continuous run missed a failure on the first transfer after inactivity. Azure had closed a reused TLS connection. The cache returned no successful receipt and left no files.
- **Change** — [Test the first request after an idle period](../SKILL.md#same-region-blob-delivery). Replace idle Blob connections on demand. Allow one new connection for an interrupted read. Do not retry a certificate or permission failure. Check the SSH worker version, record setup and whole-command time separately, and require both cleanup and final CPU checks.
- **Evidence** — The new worker passed two independent five-trial groups in each mode on the World VM. An isolated SSH start after more than 30 seconds of inactivity refreshed five idle storage connections. The 10 MiB probe, full readback, cleanup and CPU check succeeded without repeating a read. Tests also rejected stale receipts, failed authentication and incomplete cleanup.
- **Scope** — Connection reuse applies to authenticated World storage requests. It introduces no idle network traffic and grants no permission to retry a deployment.
- **Rollback condition** — On a missing receipt or failed check, stop, inspect the worker journal and reconcile cache and stage. Keep proof of failed trials. Requalify a compatible, verified worker before reuse.

## One owner per handoff

- **Trigger** — A named group could repeat clean builds and publication when each owner restarted the whole standalone procedure.
- **Change** — [Accept one verified group artifact](../SKILL.md#coordinated-handoff), retain the site's own checks, transfer limits and recovery, and return its observed result before another site starts.
- **Evidence** — The [scope and package tests](../../deploy-world-all-services/tests/plan.test.ts) distinguish owners from secondary routes and verify that a single unfinished site can be selected on its own.
- **Scope** — Applies to a standalone service and to each selected owner in a group. Authorization remains specific to the operation and service.
- **Rollback condition** — A mismatched baseline, target, archive or receipt stops transfer. Reconcile the active release with the recorded state and use the site's compatible rollback only when authorized.
