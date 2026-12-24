# 厦门大学建筑立面核对

[清单](landmarks.json) 包含 15 个单体和 58 张实拍索引。建模前先查[逐楼实拍与待核项](../../not-code/landmark-evidence.md)。新增建筑按 [$world-create-blender-model](../../../../.agents/skills/world-create-blender-model/SKILL.md) 制作白模、即梦 5.5 五视图和 Blender 精模。

## 对照实拍

- `id` 是文件名使用的稳定标识。`name` 指本次核对的单体，可能仅是所属楼群的一部分。
- `lots` 对应 [模型清单](../../models/manifest.json) 的 `entries` 键。通过 `mapping` 反查 OSM 编号。独立手工分组的 `osm_id` 为空。OSM 数据来自 [OpenStreetMap 贡献者](https://www.openstreetmap.org/copyright)，使用 ODbL 1.0 许可。
- `photos` 的路径从 [real-world](../../real-world/) 起算。按数组顺序先查看主体，再查屋顶、转角和细节。逐张来源、授权记录、相机与 SHA-256 见 [照片来源表](../../real-world/sources.json)。清单在本机整理，不上传照片。
- `notes` 的两位数对应同目录照片编号，并标注缺少证据的部分。结合实拍复核窗格节距、楼层对齐和檐口轮廓，侧背面推断需保留来源说明。

海韵园沿街题字山墙对应「海韵教学实验楼 · 2」，OSM 451482426 对应「海韵教学实验楼 · 1」。海韵学生公寓及教工住宅根据项目机位目标选取代表楼，组号仅表示模型序号。法学院仅取旧楼，艺术学院仅取曲墙入口主体。芙蓉隧道选西口，展示洞口后约 6 米处的截面。
