# World repository

- Use Bun 1.4.2. Use an isolated `WORLD_XMU_DATA_DIRECTORY` for game tests. Build, compress and package only on a workstation. Publish only with authorization.
- Keep user saves, keys, environment files, virtual environments, local goal history and transient captures out of Git. Do not replace source models, reference media or map data with build output.
- Use commit titles of the form `<type> [<machine>]: [<scope>] [<areas>] <summary>`. Use the configured ClawNet name where available, otherwise the local machine name. Service scopes use the form `services.world-xmu`.

## 工作范围与验证

本文件只记录跨服务约定。尊重只读、讨论和中断要求，不固化一次性要求。范围不清或风险较高时先提议。

**开工前先看整体目标和投入产出。** 找出影响交付的最大缺口，比较各项工作能带来的用户收益、风险和耗时。有分数目标时先估计用时、可能提分、上限和转向条件，区分计分变化与实际改善。优先用最小的可靠验证决定下一步。扩大范围、重试或批量派工前再判断一次。日常修改按影响范围复测，遵守[整体验收条件](.agents/skills/world-verify-and-refine/references/retest.md)，保留必做检查和发布门槛。

## 按任务读取的规则

开始下列工作前，读取并遵守所有适用的规则。

- [服务开发、共享库、依赖、根命令、构建与测试](.agents/rules/services.md)
- [世界服务流程与 Three.js 架构](.agents/rules/world.md)适用于规划、建模、实现、验收和性能优化。新建世界或增改地点时，先建或核验测试集。
- [网页检索、取证、下载、截图、交互测试和本地 HTML 验收](.agents/rules/browser.md)默认先运行 `ego-browser skill`。
- [路由清单、部署、回滚与 Azure 操作](.agents/rules/deployment.md)
- [获准委派后的子代理分工](.agents/rules/delegation.md)

## Client resources and loading

All services must follow the [client loading rules](.agents/rules/services.md#client-resources-and-loading) and keep each splittable file in `dist/client/` **under 100,000 bytes**.
