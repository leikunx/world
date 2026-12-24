# World repository

- Each service owns its `package.json` and `bun.lock` in `services/<name>`. Use Bun 1.4.2. Keep frontend, backend and build adapters in `source-code/frontend-web-ux`, `source-code/backend-service` and `source-code/development-automation`. Place tests in the owning area's `tests/` directory. Keep service docs under `not-code/`.
- Put reusable packages in `services-libraries/<name>` with an `@libraries/<name>` package name. Install dependencies from the owning service after changing a local package. Keep the root commands dependency-free.
- Run `bun run build:dev` from the root before publication. Choose browser tests from the affected routes and their shared dependencies. Use an isolated `WORLD_XMU_DATA_DIRECTORY` for game tests. Build output is `services/<name>/dist/client/`. Build, compress and package only on a workstation. The Azure host receives verified artifacts and runs Nginx plus the Bun API. Never build, install project dependencies or check out source there.
- Maintain the inventory in `nginx-routing/production.json`, matching Nginx sites and systemd units, and the root README together. Keep release scripts in `deployment/scripts/` and host guidance in `deployment/docs/`. Use [`$world-deploy-services`](.agents/skills/world-deploy-services/SKILL.md) and the [runbook](nginx-routing/README.md) for release and rollback. Keep CPU-intensive work on the workstation. Limit Azure VM work to receiving verified artifacts, activation and health checks.
- Keep user saves, keys, environment files, virtual environments, local goal history and transient captures out of Git. Do not replace source models, reference media or map data with build output.
- Use commit titles of the form `<type> [<machine>]: [<scope>] [<areas>] <summary>`. Use the configured ClawNet name where available, otherwise the local machine name. Service scopes use the form `services.world-xmu`.

## 世界服务的核心流程

1. **先建测试数据集**。新建世界先用 [$world-build-test-dataset](.agents/skills/world-build-test-dataset/SKILL.md) 清点服务的 `not-code/resources/` 等证据，在 `services/<name>/test/dataset/` 下按 `001-三江楼/02-标准视图/01-正面/` 组织中文地点与视角。这里只放测试数据，可执行测试仍在所属区域的 `tests/`。尽可能覆盖所有可区分的地点，不设数量上下限。每处至少三个不同视角，优选五个或更多，按类型选取。缺证据时登记待补项，不能重复计数。按[地点规范](.agents/skills/world-build-test-dataset/references/place.md)组织真实资料、标准视图、建筑结构、周边环境、交互场景、验收标准和测试用例。逐属性区分 S 实测、A 实拍、B 官方资料、C 模型、D 估算、E 未知，保留来源和使用许可。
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
