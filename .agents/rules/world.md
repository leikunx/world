# 世界服务的核心流程

1. **先建测试数据集，再做游戏实现**。新建世界和已有世界新增、重做或精修地点时，先建立或补齐受影响地点的测试数据，核对机位、证据与验收用例并记录检查结果，再开始建模或修改游戏。已有合格基准可复用，缺证项单列。用 [$world-build-test-dataset](../skills/world-build-test-dataset/SKILL.md) 清点服务的 `not-code/resources/` 等证据，在 `services/<name>/test/dataset/` 下按 `001-三江楼/02-标准视图/01-正面/` 组织中文地点与视角。这里只放测试数据，可执行测试仍在所属区域的 `tests/`。尽可能覆盖所有可区分的地点，不设数量上下限。建库时依据地标、角色、路线和关键动作[逐地点定权](../skills/world-build-test-dataset/references/weights.md)，全部正式地点以正权重共同分配 100 分。保留未经加权的地点覆盖率、独立通行要求和既有冻结基准。每处至少三个不同视角，优选五个或更多，按类型选取。缺证据时登记待补项，不能重复计数。按[地点规范](../skills/world-build-test-dataset/references/place.md)组织真实资料、标准视图、建筑结构、周边环境、交互场景、验收标准和测试用例。逐属性区分 S 实测、A 实拍、B 官方资料、C 模型、D 估算、E 未知，保留来源和使用许可。
2. **按证据构建**。从用户角色和日常场景选择路线，沿途道路、桥梁、楼梯、花坛和标识按所经路线的最高优先级复核。保留证据历史，自动发现的候选与正式地点分开统计。用 [$world-verify-test-dataset](../skills/world-verify-test-dataset/SKILL.md) 审查地点遗漏、来源覆盖、机位和跨地点路线。资料不足时列出缺口，允许从 C 级模型启动局部回归。用 [$world-create-service](../skills/world-create-service/SKILL.md) 选择有验收依据的首条路线，按地点编号连接 Blender、Three.js 和交互测试。保留原始素材，测试集不进入客户端构建。
3. **逐地点验收与精修**。用 [$world-verify-and-refine](../skills/world-verify-and-refine/SKILL.md) 复现机位和玩家动作，检查结构、材质、环境、交互和空间，输出中文差异报告、得分和覆盖率。区分现实还原与模型一致性。修复后同条件复测，检查相邻地点和共享依赖。不得修改基准来消除失败。
4. **性能回归**。用 [$world-optimize-performance](../skills/world-optimize-performance/SKILL.md) 测冷启动、移动、停稳、后台恢复和网络开销。优化后回到相同场景验收。
5. **授权发布**。按 [$world-deploy-services](../skills/world-deploy-services/SKILL.md) 在工作站验证和打包，按授权上线、检查和回滚。分别记录本地验证、Git 推送和线上结果。

## 统一 Three.js 世界架构

所有 3D 世界以 Three.js 为主渲染引擎。未经用户明确批准不得另建原生 WebGL 引擎。建筑建模按 [$world-create-blender-model](../skills/world-create-blender-model/SKILL.md) 执行。所有世界服务先根据真实照片推理，用 Sculta 建白模，现实相似度至少 99%。再用即梦网页 Seedream 5.5 生成五视图，现实匹配度至少 98%。两项均按[实景验收](../skills/world-create-blender-model/references/reality.md)逐方向对照，取最差方向。缺证待核，关键结构错误直接判退。错误图板纠错后在即梦重新生成，保留各版，报告分别统计已生成和合格覆盖。后续回到 Blender 精建，核对同一模型的五向正交投影并导出 GLB。保留原始工程。以 world-xmu 为最低功能与品质基线，逐项对照漫游、白模、沙盘、人物动画、第一与第三人称、步行跑步骑行驾驶、碰撞地形、天空光照阴影、触控、存档、加载与设备分级。记录差异与未验证项。

先记录厦大版本、路线截图、操作和性能，再由第二个消费者推动提取 services-libraries 下的 @libraries 包。两校分别安装依赖，保留独立坐标、资产和存档。浏览器测试和网页检索默认使用 `$ego-browser`，按 world-verify-and-refine 和 world-optimize-performance 复测两校。功能、画质或性能退化时回退对应提取，证据不足不得宣称对齐。

## 一个游戏引擎，多个真实世界

所有世界共享最新引擎源码，独立构建与发布。默认继承厦大三个视图和交互，允许定制 UI。按真实环境配置特色玩法。公共模块每次提取保留回退点，复测所有受影响服务。交互和快捷键一致性目标 100%，核心玩法至少 99%。保留未测项，未通过前不得宣称达标。
