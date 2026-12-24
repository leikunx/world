---
name: world-verify-test-dataset
description: 审查 World 地点测试数据集，发现遗漏地点、孤立资料、重复机位、坐标和跨地点路线缺口。支持仅有开源模型或少量资料的增量审查。
---

# 核对测试集覆盖范围

在建库前、增量补证后和游戏验收前使用。先读 [地点规范](../world-build-test-dataset/references/place.md) 和 [渐进建库](../world-build-test-dataset/references/incremental.md)。只读审查，不修改原件、索引、参考图或验收阈值。

## 离线检查

在仓库根目录用 Bun 1.4.2 执行，替换服务路径。

```sh
bun .agents/skills/world-verify-test-dataset/scripts/audit.mjs services/world-ujs
bun .agents/skills/world-verify-test-dataset/scripts/audit.mjs services/world-ujs --strict
```

输出中文 JSON。默认缺口不阻塞其他可执行项，结构错误退出 1。严格模式有待补项也退出 1。地点复测沿用建库技能的 check.mjs，故需同时安装。脚本按文件名提取未登记图片的候选线索，核对索引、原件关联、父子关系、机位、坐标声明及路线引用。未收录的文件不等于新地点。没有索引时先输出清单，不推断世界覆盖率。

## 发现遗漏

1. 以服务边界和资料版本固定审查范围。独立整理官方地图、许可允许的地图要素、Blender 集合和对象、图像标题及视频时间段。只读打开模型并禁用自动脚本。记录不可访问或缺授权的来源。不要把建模录屏当成现场录像。
2. 将候选项按别名、空间范围、用途和父地点与索引交叉匹配。核对同名异地、异名同地、入口与独立建筑、缩略图和重复模型。核实前保留原始线索和位置误差，不自动建目录。检查地点资料来源反向对应资料清单，核对许可证、版本及 S–E 等级。
3. 对照 10–20 个常用学习生活场景，沿首版建议的 5–10 条路线逐段找遗漏的路口、过街点、坡道、桥梁和目的地。先核对坐标轴、单位、原点、变换版本和独立控制点。位置未知时只做局部复测。路线文件采用 [格式说明](references/report.md)。
4. 人工打开参考图确认主体、方向和遮挡。至少三种独立视角，优选五种；同一姿态的裁切、单体图和环境图只计一次。检查相机可复现性和断言来源。C 级可启动模型回归，D/E 不证明现实。脚本不会解读模型、媒体内容或核实坐标精度。
5. 按 [报告规则](references/report.md) 区分错误、待补和可执行范围。把候选交给 [建库技能](../world-build-test-dataset/SKILL.md)，把可复测地点交给 [游戏验收](../world-verify-and-refine/SKILL.md)。修订后重跑并逐项解释新增、消除和仍未解决的差异。

## Evolution Contract

任务结果留在本地。建议与已验证经验分开，后续实测或稳定约束支持后才更新。记录[维护依据](references/evolution-log.md)并复测，不扩大授权。
