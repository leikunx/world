# Project skills

新建世界先用 [$world-build-test-dataset](skills/world-build-test-dataset/SKILL.md) 建立中文地点目录、视角和验收依据。按地点编号选择入口、地标和返程路线。已有服务先检查受影响地点的证据缺口。实现或优化后用 [$world-verify-and-refine](skills/world-verify-and-refine/SKILL.md) 复测。

用 [$world-verify-test-dataset](skills/world-verify-test-dataset/SKILL.md) 审查地点遗漏、来源覆盖、机位和跨地点路线。资料不足时列出缺口，允许从 C 级模型启动局部回归。

Start with [`$world-setup-project-env`](skills/world-setup-project-env/SKILL.md) to prepare a local checkout for contributions. Invoke it explicitly from the repository or service directory. Its commands run from the repository root.

Invoke [`$world-create-service`](skills/world-create-service/SKILL.md) to build a new service or improve performance and the accuracy of a playable route. Start with the guide for the affected task.

Use [`$world-optimize-performance`](skills/world-optimize-performance/SKILL.md) for high CPU use, heat or fan noise while a page runs. Its [sampling guide](skills/world-optimize-performance/references/sampling.md) covers idle time, repeated input, backgrounding and recovery.

Use [`$world-deploy-services`](skills/world-deploy-services/SKILL.md) for workstation builds, protected Azure CLI releases, production checks and rollback.

Use [`$handoff-world-xmu-xiangan`](skills/handoff-world-xmu-xiangan/SKILL.md) to plan, build or resume the Xiang’an campus service. It includes a local Blender-to-Three.js check with synthetic geometry.

See the [World XMU guide](WORLD-XMU.md) for skill sources, visual validation and campus replay commands.
