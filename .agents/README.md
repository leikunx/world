# Project skills

新建世界先用 [$world-build-test-dataset](skills/world-build-test-dataset/SKILL.md) 建立中文地点目录、视角和验收依据。按地点编号选择入口、地标和返程路线。已有服务先检查受影响地点的证据缺口。实现或优化后用 [$world-verify-and-refine](skills/world-verify-and-refine/SKILL.md) 复测。

用 [$world-verify-test-dataset](skills/world-verify-test-dataset/SKILL.md) 审查地点遗漏、来源覆盖、机位和跨地点路线。资料不足时列出缺口，允许从 C 级模型启动局部回归。

建筑建模用 [$world-create-blender-model](skills/world-create-blender-model/SKILL.md)。先用 Blender 建白模，只有机器性能确实不足时才改用 Sculta 做白模。再按[明德五视图方法](skills/world-create-blender-model/references/seedream.md)用即梦 5.5 生成设计参考，回到 Blender 精建并核对同一模型的五向正交投影。

Start with [`$world-setup-project-env`](skills/world-setup-project-env/SKILL.md) to prepare a local checkout for contributions. Invoke it explicitly from the repository or service directory. Its commands run from the repository root.

Invoke [`$world-create-service`](skills/world-create-service/SKILL.md) to build a new service or improve performance and the accuracy of a playable route. Start with the guide for the affected task.

Use [`$world-optimize-performance`](skills/world-optimize-performance/SKILL.md) for high CPU use, heat or fan noise while a page runs. Its [sampling guide](skills/world-optimize-performance/references/sampling.md) covers idle time, repeated input, backgrounding and recovery.

Use [`$world-deploy-services`](skills/world-deploy-services/SKILL.md) for workstation builds, protected Azure CLI releases, production checks and rollback.

Use [`$handoff-world-xmu-xiangan`](skills/handoff-world-xmu-xiangan/SKILL.md) to plan, build or resume the Xiang’an campus service. It includes a local Blender-to-Three.js check with synthetic geometry.

Use [`$make-video`](skills/make-video/SKILL.md) to plan a Blender flythrough, estimate render time from a short trial, resume verified frames or finish an MP4. The skill includes the City Sandbox Astra tools and the XMU film workflow.

See the [World XMU guide](WORLD-XMU.md) for skill sources, visual validation and campus replay commands.

## Orca Bot 截图预览

[$transform-orca-screenshot-to-preview](skills/transform-orca-screenshot-to-preview/SKILL.md) 用于 Orca 中需要连续看图的 Codex Bot。Bot 的主目录在仓库外。每位使用者从仓库根目录运行一次安装命令，新建 Bot 无需逐个修改 `SOUL.md`。

```sh
python3 .agents/skills/transform-orca-screenshot-to-preview/scripts/install.py
```

使用 Python 3.9 或更高版本。macOS 使用系统的 `sips`，可选用 Homebrew 安装的 `cjpeg` 保留更多色彩细节。其他系统需要运行脚本的 Python 已安装 Pillow 9.1 或更高版本。

安装器把当前版本复制到 `~/.agents/skills/transform-orca-screenshot-to-preview/`，给 Codex 用户指令文件加入一段仅适用于 Orca Bot 的规则。默认文件为 `~/.codex/AGENTS.md`，遵循 `CODEX_HOME` 和非空的 `AGENTS.override.md`。新会话启动时加载规则，不重启进行中的任务。预览缓存保存在各自 Bot 的 `.codex/preview-cache/`，不会写入仓库。

更新仓库后重跑安装命令即可升级。加 `--check` 只核对本机状态，加 `--uninstall` 移除安装副本和这段规则，保留原图、缓存及其他指令。安装器遇到未托管的同名技能或手工修改过的副本会停止。验证时用带 Pillow 的 Python 运行 `python3 -B -m unittest discover -s .agents/skills/transform-orca-screenshot-to-preview/tests`。
