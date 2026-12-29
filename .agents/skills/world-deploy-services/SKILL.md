---
name: world-deploy-services
description: Select the authorized World deployment or rollback workflow for one or multiple services. Resolve site ownership and preserve the requested scope.
---

# 世界服务部署与回滚

统一入口按实际服务所有者分流。单站按 [单服务操作手册](single.md) 执行，多站按 [多服务协调手册](multiple.md) 选择范围，按需使用 [共享构建](references/shared-build.md)。先用 [离线计划工具](scripts/plan.ts) 核对指定范围。仅检查状态时不打包、不上传、不切换版本。

正式发布只为仍需打包的服务安装依赖和执行完整测试。由打包器在干净副本内跑一次根目录 `bun run build:dev`，每个待打包服务传一个 `--service NAME`。跳过重复的手动全仓构建。共享代码变更需另验受影响的其他服务，发布范围保持不变。

**所有服务的发布进程统一使用单核 80% 的 CPU 上限。** 单站和多站均沿用[同一组部署参数](../../../deployment/scripts/world-ssh.py)。VM 上的临时发布单元使用 `CPUQuota=80%`、`Nice=19` 和空闲 I/O 优先级，涵盖暂存、激活、复核、清理和回滚。整机负载保护、发布锁、串行切换规则、常驻应用和 Blob 下载进程的限制保持不变。

**已安装站点先核对控制文件。** 单个所有者的主站 Nginx 文件有差异时，只有明确授权的变更才能进入[本站申报、原件双签与持锁切换](../../../deployment/docs/reviewed-site.md)。按原有流程核实应用，额外固定本站差异和实装回执。禁止提前修改在服站点，禁止沿用普通安装或回退命令跨过此变更。无差异、首次安装和多站流程保持各自范围。

**思明单站先定版。** 已授权的发布默认以开始验收时的 GitHub main 最新提交为候选，对话指定的版本和范围优先。固定在服基线、应用 SHA、树、累计差异与产物。按[已发布版本流程](single.md#published-siming-application)核实独立质量签出、制作人范围和全部门槛，通过后在原授权内直接执行并复验。仅主线自然前进时继续发布原件，后到提交留待下一轮。禁止自动改选、回退或夹带其他功能。其他服务和未推送候选的主线校验不变。

**未推送的思明单站版本可并行准备。** 思明单站同时获准推送和上线、候选是远端 main 的一个直接子提交且主机配置未变时，优先执行[思明并行发布](single.md#parallel-siming-release)。Mac 完成构建、资产校验和增量回放后，完整测试与私有 Blob 上传、VM 下载并行。测试与回执均通过才允许导入。VM 持锁准备就绪后再推送，复核远端 main、在服版本、健康与 CPU，最后通过同一 SSH 连接授权切换。任何一项未通过都不得切换。主机配置变更、多站和恢复任务按其各自流程处理。

Resolve the requested service names and hostnames against the [inventory](../../../nginx-routing/production.json). Count owners, including secondary domains with their owning service.

- For one owner, follow [single-service procedure](single.md). It owns packaging, SSH and Blob transfer, verification, activation and recovery.
- For two or more named owners or an explicit request for every service, follow [multi-service procedure](multiple.md). It coordinates one revision, a shared build and serial checks.

Preserve the requested action. An unspecified scope never means every service. Use [pinned, key-only SSH](../../../deployment/docs/azure-blob.md#verify-ssh-access) for World VM commands. The approved source range is all IPv4 addresses. Leave network rules unchanged during deployments.

Track publication to GitHub and activation in production separately. A user can authorize both in one request or across messages in the same task. When a user asks to ship the current changes through a workflow that requires them on main, the normal fast-forward of those reviewed changes is part of that release unless the user limits publication. Do not ask for the same authorization twice. A request to push, build, check status or prepare a package alone never authorizes activation. Keep unrelated edits out of the release and report the two results independently.

Every registered owner uses the same [private Blob cache](../../../deployment/docs/azure-blob.md#adding-a-service). A named deployment includes routine cache use, checks and a compatible in-place worker refresh when required. Registering a site alone requires no worker change or new approval. Keep infrastructure, permissions and other sites outside the requested scope.

For each owner, [match the archive and installed worker](../../../deployment/docs/azure-blob.md#archive-size-and-worker-identity) before uploading. The compressed ceiling is 128 MiB. Archives over 32 MiB require the current worker. For smaller archives an explicitly pinned, verified v1 installation can continue serving the same wire format. Honor any restriction on replacing or restarting the cache unit.

## Evolution Contract

Keep results and proposals in private goal state. Change routing only after a later run establishes a measurable improvement or a stable safety or operational requirement. Record the trigger, change, evidence, scope and rollback condition in the task record and [evolution log](references/evolution-log.md). Validate the two routes and incoming links before relying on changes. This entry grants no additional authority.
