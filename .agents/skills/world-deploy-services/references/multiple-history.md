# Coordinated deployment guidance

## Deployment CPU limit

Use the [shared 80% single-CPU cap](evolution-log.md#shared-deployment-cpu-limit) for each temporary deployment unit. Preserve the VM load checks, release lock and service-specific verification. Pause further writes if service health or host load degrades.

## Preserve pending owners through the root build

Repeated service flags previously retained only the final name. The [shared build](shared-build.md) installs and verifies the ordered pending subset once. [CLI tests](../../../../deployment/scripts/tests/inventory.test.ts) cover order and invalid names. [Packaging tests](../../../../deployment/scripts/tests/package-world.test.ts) cover dataset retention and one root gate. If an owner is missing or added, stop and rebuild the affected pending packages from the reviewed selection.

## Shared build and direct SSH control

- **Trigger** — Repeating a complete build for each site is costly. Azure guest commands also caused waits unrelated to upload speed.
- **Change** — Use [one verified build](../multiple.md#prepare-one-revision), one archive and rollback target per service, and a reusable pinned SSH connection. On eligible upgrades deliver committed pieces through a private regional container. Preserve host locks and activate one authorized site at a time.
- **Evidence** — The workstation built six independent incremental packages from one revision. All six matched their checksums and replayed through their own receiver layouts locally. SSH tests on the shared host verified overlapping delivery and complete readback. Synthetic tests did not switch sites.
- **Scope** — The inventory-wide workflow shares only build and infrastructure checks. Keep live pins, receipts, readiness and authorization specific to the selected service. See the [single-site evidence](single-history.md#direct-ssh-and-regional-blob-delivery).
- **Rollback condition** — Pause remaining switches on drift, failed verification, timing misses, degraded health or an uncertain receipt. [Reconcile each site](../multiple.md#recover-and-report) before resuming. Retain working versions and use the affected site's approved rollback when necessary.

## Named groups and explicit inventory coverage

- **Trigger** — Repeating one deployment per requested site duplicated the clean build. A six-service packager and a larger inventory also disagreed on which sites could be packaged.
- **Change** — [Resolve exact owners](../multiple.md#resolve-the-requested-scope) for a named group or an explicit full selection. Keep secondary domains with their owners. Check pending packages before the shared build and leave every per-site action with the [single-site procedure](../single.md#coordinated-handoff).
- **Evidence** — [Offline tests](../tests/plan.test.ts) exercise ordered selections, aliases, invalid input, a one-site retry and the current inventory against the available packager. A missing collector blocks packaging while a read-only scope can still include its owner.
- **Scope** — The coordinator owns revision, ordering, interruption and reporting across the requested owners. Health observations never authorize changes elsewhere.
- **Rollback condition** — On a scope, revision or archive mismatch, stop the handoff. Reconcile receipts and links before retrying only the remaining approved owners.
