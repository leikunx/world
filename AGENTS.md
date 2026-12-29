# World repository

- Each service owns its `package.json` and `bun.lock` in `services/<name>`. Use Bun 1.4.2. Keep frontend, backend and build adapters in `source-code/frontend-web-ux`, `source-code/backend-service` and `source-code/development-automation`. Place tests in the owning area's `tests/` directory. Keep service docs under `not-code/`.
- Put reusable packages in `services-libraries/<name>` with an `@libraries/<name>` package name. Install dependencies from the owning service after changing a local package. Keep the root commands dependency-free.
- Run `bun run build:dev` from the root before publication. Choose browser tests from the affected routes and their shared dependencies. Use an isolated `WORLD_XMU_DATA_DIRECTORY` for game tests. Build output is `services/<name>/dist/client/`. Build, compress and package only on a workstation. The Azure host receives verified artifacts and runs Nginx plus the Bun API. Never build, install project dependencies or check out source there.
- Maintain the inventory in `nginx-routing/production.json`, matching Nginx sites and systemd units, and the root README together. Keep release scripts in `deployment/scripts/` and host guidance in `deployment/docs/`. Use [`$world-deploy-services`](.agents/skills/world-deploy-services/SKILL.md) and the [runbook](nginx-routing/README.md) for release and rollback. Keep CPU-intensive work on the workstation. Limit Azure VM work to receiving verified artifacts, activation and health checks.
- Use direct, key-only SSH to `vm-world-leikunx` for VM operations. Verify the pinned host key. The approved SSH rule allows all IPv4 sources. Leave network rules unchanged during releases. Use Azure CLI for cloud resources, identity, Blob access and metrics. Deliver verified artifacts through [same-region Azure Blob Storage](deployment/docs/azure-blob.md). Signal each committed piece on the same SSH connection and require a verified receipt before staging. Preserve the release lock and verify activation authorization. A single request can cover publication and activation. Fail closed on interruption.
- Keep user saves, keys, environment files, virtual environments, local goal history and transient captures out of Git. Do not replace source models, reference media or map data with build output.
- Use commit titles of the form `<type> [<machine>]: [<scope>] [<areas>] <summary>`. Use the configured ClawNet name where available, otherwise the local machine name. Service scopes use the form `services.world-xmu`.

## 让用户少重复提醒

主代理每次收到用户输入（包括任务中的追加消息）先按 [`$world-improve-workflow`](.agents/skills/world-improve-workflow/SKILL.md) 静默检查一次。项目 hook 已提醒时合并执行，未启用时仍按此约定。明确、低风险且可复用的改进优先修正脚本、测试或所属技能并验证。仅跨服务约定写入本文件。尊重只读和讨论模式，不固化一次性要求。范围不清或风险较高时先提议。

**开工前先看整体目标和投入产出。** 找出影响交付的最大缺口，比较各项工作能带来的用户收益、风险和耗时。有分数目标时先估计用时、可能提分、上限和转向条件，区分计分变化与实际改善。优先用最小的可靠验证决定下一步。扩大范围、重试或批量派工前再判断一次。日常修改按影响范围复测，遵守[整体验收条件](.agents/skills/world-verify-and-refine/references/retest.md)，保留必做检查和发布门槛。

主代理每次最终回复前按 [`$world-review-turn`](.agents/skills/world-review-turn/SKILL.md) 静默复盘整轮，包括普通问答。逐条核对用户提醒，保留有效做法，检查重复工作、测试价值与可避免的等待。只在本机保存脱敏统计和改进验证结果。追加消息合并处理，子代理不单独复盘。Hook 未启用时仍执行复盘，遵守只读、讨论和中断要求。

## 子代理分工

已获准委派时，先用脚本完成清点、去重和可重复的检查，再按独立工作量和当前并发上限分批。能单独说明的任务只传必要文件、约束、验收条件和独立输出位置，避免复制整段历史。要求开满时也不重复派工。结果落盘，消息只报结论和异常。主代理统一核对覆盖，只重派缺项或有争议的部分，保留既定验收要求。

## 浏览器操作优先使用 ego-browser

**本项目默认使用 `$plugin-shared:ego-browser`（ego lite）进行网页检索、取证与下载、截图、交互测试和本地 HTML 报告验收。** 开始前运行 `ego-browser skill`，按本机指南通过 `ego-browser nodejs` 操作。即使工具列表没有浏览器 MCP，也先检查 ego 的 CLI。用户明确指定其他工具时遵从用户选择。保留仓库已有的自动化测试和 iOS 模拟器验证。

同一目标在一个独立任务空间中完成，优先复用本任务的页面。常规确认在授权内自行完成。可替代来源遇到登录或真人验证时，放弃该来源，改查独立公开资料或本地原件，避免反复打断用户。不得代做或绕过真人验证。只有确实依赖该步骤且没有替代路径时，才按工具指南交还控制权。完成后在新一轮调用 `await task.finish({ keep: [] })`，仅在用户要求或结果必须留给用户操作时保留相应页面。不要关闭用户或其他任务的页面。

### 使用 Playwright Extension 时的标签页管理

使用 Playwright Extension（playwright-extension）访问网页时，逐页收集并保存所需信息。确认该页没有待获取的内容、未完成的下载或后续操作后，立即关闭本次任务打开的标签页，避免标签页堆积和持续占用内存。任务结束前再检查一次，只清理本任务的标签页，保留用户原有和其他任务正在使用的页面。

清理时也要通过 MCP 查找并关闭本次 Playwright 会话创建、已不再使用的 `about:blank` 空白页，包括连接或重连时留下的页面。扩展断连或列表不全时，可通过浏览器 MCP 核对 Playwright 标签组和实际地址。关闭后复查标签列表。不要仅凭标题关闭页面，保留归属不明、正在加载或仍有任务依赖的空白页。

## 世界服务的核心流程

1. **先建测试数据集，再做游戏实现**。新建世界和已有世界新增、重做或精修地点时，先建立或补齐受影响地点的测试数据，核对机位、证据与验收用例并记录检查结果，再开始建模或修改游戏。已有合格基准可复用，缺证项单列。用 [$world-build-test-dataset](.agents/skills/world-build-test-dataset/SKILL.md) 清点服务的 `not-code/resources/` 等证据，在 `services/<name>/test/dataset/` 下按 `001-三江楼/02-标准视图/01-正面/` 组织中文地点与视角。这里只放测试数据，可执行测试仍在所属区域的 `tests/`。尽可能覆盖所有可区分的地点，不设数量上下限。建库时依据地标、角色、路线和关键动作[逐地点定权](.agents/skills/world-build-test-dataset/references/weights.md)，全部正式地点以正权重共同分配 100 分。保留未经加权的地点覆盖率、独立通行要求和既有冻结基准。每处至少三个不同视角，优选五个或更多，按类型选取。缺证据时登记待补项，不能重复计数。按[地点规范](.agents/skills/world-build-test-dataset/references/place.md)组织真实资料、标准视图、建筑结构、周边环境、交互场景、验收标准和测试用例。逐属性区分 S 实测、A 实拍、B 官方资料、C 模型、D 估算、E 未知，保留来源和使用许可。
2. **按证据构建**。从用户角色和日常场景选择路线，沿途道路、桥梁、楼梯、花坛和标识按所经路线的最高优先级复核。保留证据历史，自动发现的候选与正式地点分开统计。用 [$world-verify-test-dataset](.agents/skills/world-verify-test-dataset/SKILL.md) 审查地点遗漏、来源覆盖、机位和跨地点路线。资料不足时列出缺口，允许从 C 级模型启动局部回归。用 [$world-create-service](.agents/skills/world-create-service/SKILL.md) 选择有验收依据的首条路线，按地点编号连接 Blender、Three.js 和交互测试。保留原始素材，测试集不进入客户端构建。
3. **逐地点验收与精修**。用 [$world-verify-and-refine](.agents/skills/world-verify-and-refine/SKILL.md) 复现机位和玩家动作，检查结构、材质、环境、交互和空间，输出中文差异报告、得分和覆盖率。区分现实还原与模型一致性。修复后同条件复测，检查相邻地点和共享依赖。不得修改基准来消除失败。
4. **性能回归**。用 [$world-optimize-performance](.agents/skills/world-optimize-performance/SKILL.md) 测冷启动、移动、停稳、后台恢复和网络开销。优化后回到相同场景验收。
5. **授权发布**。按 [$world-deploy-services](.agents/skills/world-deploy-services/SKILL.md) 在工作站验证和打包，按授权上线、检查和回滚。分别记录本地验证、Git 推送和线上结果。

## Client resources and loading

These rules apply to every service.

- Keep each splittable file in `dist/client/` **under 100 KB (100,000 bytes)**, including JavaScript, styles, models, textures, map data and precompressed variants. Split generated assets at build time and preserve the source files. Document any file that must remain whole and why.
- Load only the JavaScript and assets required for the current route, scene, device and saved position. Load optional features on demand. Keep unrelated downloads out of the path to the first interactive frame.
- Once the page is interactive and required resources are ready, prefetch likely nearby resources at low priority with limited concurrency. Pause speculative downloads on hidden tabs, offline or slow connections, and with Data Saver enabled. Give explicit actions priority and reuse in-flight requests and cached chunks.
- Use content hashes for cacheable chunks. Check file sizes and reconstruction in the build. Verify cold and repeat visits in a browser, including request order, cache reuse and on-demand loading with prefetch disabled.

## 统一 Three.js 世界架构

所有 3D 世界以 Three.js 为主渲染引擎。未经用户明确批准不得另建原生 WebGL 引擎。建筑建模按 [$world-create-blender-model](.agents/skills/world-create-blender-model/SKILL.md) 执行。所有世界服务先根据真实照片推理，用 Sculta 建白模，现实相似度至少 99%。再用即梦网页 Seedream 5.5 生成五视图，现实匹配度至少 98%。两项均按[实景验收](.agents/skills/world-create-blender-model/references/reality.md)逐方向对照，取最差方向。缺证待核，关键结构错误直接判退。错误图板纠错后在即梦重新生成，保留各版，报告分别统计已生成和合格覆盖。后续回到 Blender 精建，核对同一模型的五向正交投影并导出 GLB。保留原始工程。以 world-xmu 为最低功能与品质基线，逐项对照漫游、白模、沙盘、人物动画、第一与第三人称、步行跑步骑行驾驶、碰撞地形、天空光照阴影、触控、存档、加载与设备分级。记录差异与未验证项。

先记录厦大版本、路线截图、操作和性能，再由第二个消费者推动提取 services-libraries 下的 @libraries 包。两校分别安装依赖，保留独立坐标、资产和存档。浏览器测试和网页检索默认使用 `$plugin-shared:ego-browser`，按 world-verify-and-refine 和 world-optimize-performance 复测两校。功能、画质或性能退化时回退对应提取，证据不足不得宣称对齐。

## 一个游戏引擎，多个真实世界

所有世界共享最新引擎源码，独立构建与发布。默认继承厦大三个视图和交互，允许定制 UI。按真实环境配置特色玩法。公共模块每次提取保留回退点，复测所有受影响服务。交互和快捷键一致性目标 100%，核心玩法至少 99%。保留未测项，未通过前不得宣称达标。
