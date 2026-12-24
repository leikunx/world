---
name: world-deploy-services
description: Select the authorized World deployment or rollback workflow for one or multiple services. Resolve site ownership and preserve the requested scope.
---

# 世界服务部署与回滚

统一入口按实际服务所有者分流。单站按 [单服务操作手册](single.md) 执行，多站按 [多服务协调手册](multiple.md) 选择范围，按需使用 [共享构建](references/shared-build.md)。先用 [离线计划工具](scripts/plan.ts) 核对指定范围。仅检查状态时不打包、不上传、不切换版本。

Resolve the requested service names and hostnames against the [inventory](../../../nginx-routing/production.json). Count owners, including secondary domains with their owning service.

- For one owner, follow [single-service procedure](single.md). It owns packaging, SSH and Blob transfer, verification, activation and recovery.
- For two or more named owners or an explicit request for every service, follow [multi-service procedure](multiple.md). It coordinates one revision, a shared build and serial checks.

Preserve the requested action. An unspecified scope never means every service. Use [pinned, key-only SSH](../../../deployment/docs/azure-blob.md#verify-ssh-access) for World VM commands. The approved source range is all IPv4 addresses. Leave network rules unchanged during deployments.

Track publication to GitHub and activation in production separately. A user can authorize both in one request or across messages in the same task. When a user asks to ship the current changes through a workflow that requires them on main, the normal fast-forward of those reviewed changes is part of that release unless the user limits publication. Do not ask for the same authorization twice. A request to push, build, check status or prepare a package alone never authorizes activation. Keep unrelated edits out of the release and report the two results independently.

Every registered owner uses the same [private Blob cache](../../../deployment/docs/azure-blob.md#adding-a-service). A named deployment includes routine cache use, checks and a compatible in-place worker refresh when required. Registering a site alone requires no worker change or new approval. Keep infrastructure, permissions and other sites outside the requested scope.

## Evolution Contract

Keep results and proposals in private goal state. Change routing only after a later run establishes a measurable improvement or a stable safety or operational requirement. Record the trigger, change, evidence, scope and rollback condition in the task record and [evolution log](references/evolution-log.md). Validate the two routes and incoming links before relying on changes. This entry grants no additional authority.
