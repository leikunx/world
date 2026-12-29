# Deployment skill changes

## Route an approved site difference

An application-only workflow cannot authorize Nginx changes. Resolve a single existing owner first and use [the site declaration](../../../../deployment/docs/reviewed-site.md) only for its explicitly approved primary file. [Offline tests](../../../../deployment/scripts/tests/site-release.test.py) exercise two owners, undeclared differences and withdrawal. If ownership, scope or recovery is uncertain, stop writes and reconcile the exact operation. Keep unchanged sites and coordinated releases on their existing paths.

## Bound larger releases across service owners

The [delivery procedure](../single.md#same-region-blob-delivery) now covers compressed archives up to 128 MiB for one owner or each member of a group. The [capacity record](single-history.md#larger-archives-and-the-previous-worker) documents the transport and preparation limits, offline checks and worker rollback boundary. Stop if the installed identity, size, receipt or authorization differs.

## Shared deployment CPU limit

The requested single-CPU cap for transient deployment processes is 80% across the inventory. [One definition](../../../../deployment/scripts/world-ssh.py) covers private staging, the standalone receivers, the prepared Siming switch and their checks. The rollback examples use the same limit. [Staging tests](../../../../deployment/scripts/tests/blob-stage.test.py) and [receiver tests](../../../../deployment/scripts/tests/release-control.test.py) verify the generated commands. The separate Blob worker and application limits stay in effect. Pause on degraded health or excess host load and reconcile before continuing. Restore the previous deployment limits if a confirmed regression requires it.

## Coordinate verified Siming preparation with local tests

Serial preparation consumed time after GitHub publication. The [combined Siming procedure](../single.md#parallel-siming-release) overlaps local testing and the private cache transfer. The [coordinator tests](../../../../deployment/scripts/tests/blob-deploy.test.py) check the two Git pins and the independent test gate. Retain the existing routes for status, group releases and published revisions. A mismatched gate, receipt or public version requires reconciliation before further writes.

## Scope local verification to pending owners

Single-site releases used to install and build every service. The [single-site gate](../single.md#build-locally) and [coordinated gate](shared-build.md) now share the ordered owner list with the packager. [Release tests](../../../../deployment/scripts/tests/package-world.test.ts) cover single, grouped and explicit full selections. Stop if the planned owners, test output or archives differ. Verify missing consumers separately and reconcile before handoff.

## Retired transport evidence

Earlier Zhangzhou and Suzhou trials qualified temporary HTTPS uploads. Those measurements belong to the previous transport and cannot qualify Blob delivery. The former runbook, verification evidence and rollback conditions remain in the Git history before this migration.

## Preserve earlier checklist links

- **Trigger** — Existing site guides still link to the original checklist after the single-site and coordinated workflows split.
- **Change and scope** — Route the legacy invocation by the number of distinct requested owners. Keep release mechanics with [one service](../single.md) and ordering with [the coordinator](../multiple.md).
- **Evidence** — [Scope tests](../tests/plan.test.ts) cover a secondary hostname, a named pair and the whole inventory.
- **Rollback condition** — If a destination moves, repair and validate the references before reusing the route. Never infer permission for a broader deployment.

## 世界服务统一入口

按仓库约定统一使用 `world-` 前缀，更新 world-deploy-services 的入口、提示和引用。按 AGENTS.md 从地点证据开始，性能优化后复测，发布权限不变。复核目录名、元数据、调用路径和相对链接。若入口无法发现，成组回退命名和引用并重测。

## 仓库规范细化

按统一命名约定合并单站和多站流程。保留各自的历史、范围与授权边界，迁移离线计划与测试。复查链接和计划测试。若分流规则或路径失效，成组回退入口、手册和调用路径。

## One delivery procedure for all inventory owners

- The repository now requires direct SSH for guest commands and same-region Blob Storage for package bytes. A per-service choice of transports could bypass the pinned connection or private receipt.
- [The single-service procedure](../single.md#same-region-blob-delivery) and [shared build](shared-build.md) use one planner and one coordinator. Each site keeps its receiver, checks and rollback under the shared deployment cap.
- [Scope tests](../tests/plan.test.ts), [offline coordinator tests](../../../../deployment/scripts/tests/blob-deploy.test.py) and [stage checks](../../../../deployment/scripts/tests/blob-stage.test.py) cover inventory agreement, interrupted commands and digest binding. Qualify a new worker separately on the intended network.
- If the worker, plan, receipt or host identity differs, stop the rollout. Use verified installed releases for authorized rollback. Use the [shared cache procedure](../../../../deployment/docs/azure-blob.md#adding-a-service) to restore a compatible worker within the same upgrade scope.

## SSH source policy

- **Trigger** — The owner confirmed that the World VM accepts SSH from all IPv4 addresses. The earlier single-address check blocked authorized builders on other networks.
- **Change and scope** — Follow the [SSH access policy](../../../../deployment/docs/azure-blob.md#verify-ssh-access) for both release paths. Verify the host pin and SSH key, and leave network rules unchanged.
- **Evidence** — The effective inbound rule and the key-only SSH configuration matched the policy. A pinned connection verified the host and release identity.
- **Rollback condition** — If the owner changes the source policy, update the shared guidance and verify access again. Stop on an identity mismatch.

## Publication and activation in one release request

The earlier wording caused a repeated confirmation during a named service release. [The entry point](../SKILL.md) and [Mingde guide](../../../../deployment/docs/mingde.md) now distinguish the two outcomes and accept a combined instruction. A release of current edits includes only the required reviewed fast-forward. A publication limit still applies. A push request alone grants no live action. Check owner selection with the [scope tests](../tests/plan.test.ts) and verify main and the public version separately. Revisit this wording if a receiver stops requiring main or if an operation would include unrequested changes.

## Site-independent artifact cache

A new campus exposed an installation dependency on the VM's list of sites. The [shared cache procedure](../../../../deployment/docs/azure-blob.md#adding-a-service) applies to both release paths. The owner requested reuse without repeated approval. [The single-site record](single-history.md#one-cache-for-new-service-owners) covers tests and rollback. Revisit this boundary if the cache ever needs service filesystem access or activation rights.

## Concurrent GitHub publication during Siming review

Independent main pushes can add unrelated gameplay after selection. The [single-site rule](../single.md#published-siming-application) fixes the application before testing. [History regressions](../../../../deployment/scripts/tests/siming-review.test.py) exercise second-parent merges, a newer tool checkout, divergence and stale evidence. Keep the exact main rule for other sites and the pre-push phase. If forward history cannot be established, withhold approval and reconcile the original release.

## Activity checks at release

The owner requested a playback check for application crashes at each release. The [per-site verification step](../single.md#verify-or-recover) applies to both single and coordinated world releases with registered activities. Local dataset audits check references without playing routes. Verify the handoff in both procedures and run the offline scope tests. Live stability remains unverified until an authorized release. Revisit the step if a service changes its activity registry or release verification procedure.
