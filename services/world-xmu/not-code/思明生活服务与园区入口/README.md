# 思明校区生活服务与园区入口

[离线建库报告](../../test/dataset-status.html) · [增补索引](../../test/dataset/增补索引.json) · [校方资料](校方资料.json)

生活服务与住宅园区入口初次登记于 `SIM-20261226.1`。编号 350–410 共 61 处，含 44 处生活服务和 17 处住宅园区入口。合并后的增补索引还收录 411–430 的艺术学院地点，与原有 349 处合计 430 处。每处可按编号找资料、周边、识别动作、判据与回归用例。增补共引用 16 份资料，登记 296 条断言。校方资料文件汇集 22 条文献。

## 按编号查找

| 编号 | 地点 | 复核重点 |
|---|---|---|
| 350–352 | 中国银行、建设银行、工商银行 | 三家村的两个不同银行网点，支行名与实际楼栋 |
| 353–355、389 | 芙蓉 5、芙蓉 6、克立楼及夏商民兴超市 | 店铺入口、相邻楼体、营业年代 |
| 356–363 | 药店、三家通信营业厅、两家文创商店、书店、学生事务大厅 | 同楼不同用途的服务点 |
| 364–369、390–394 | 11 家咖啡厅 | 经济楼五楼三味咖啡屋与一楼王亚南书院分列，历史名称和现状分期核实 |
| 370–375 | 芙蓉、凌云、海滨新区共 6 处学生宿舍园区门 | 公共一侧的门柱、门槛、邻路和服务楼栋 |
| 376–385 | 丰庭、国光、大南、海滨等 10 处住宅园区门 | 住宅使用类别待核。381 与 382 各有两条门扇线，每对只计一处 |
| 386 | 海韵教工住宅二期西里车道门 | 单列车行用途 |
| 387–388、395、410 | 三处鸟箱驿站及西门快递服务点 | 收寄口、格柜与相邻信箱 |
| 396–404 | 9 处便民服务站 | 片区、楼号与服务位置，和入住办理点分开核实 |
| 405–409 | 茶饮店、两处外卖点、两处餐厅 | 外卖点和供餐餐厅分开登记 |

在本机报告选“增补地点”，按编号或用途搜索。可先看[银行 350](../../test/dataset-status.html#350)、[三味咖啡屋 368](../../test/dataset-status.html#368)、[芙蓉东路院门 370](../../test/dataset-status.html#370)和[转角茶饮店 405](../../test/dataset-status.html#405)。

## 能确认什么

- 原批次本机核验中，13 处新增地点有可辨实拍。照片能证明相应时期画面中的主体。公告和招租结果只能证明所载事项，校图图签、静态目录步行点、游戏步行点分别记录，均不能代替实测门位。位置未知时保留空值。
- 入口与楼栋独立编号。19 条门线对应 17 处门址。门线中点、宽度和朝向按游戏几何估绘，标 D。住宿性别、适用学期和门禁开放情况缺有效依据，保持未知。凌云疏散照片不足以区分具体院门，留在待核组。
- 405 可辨独立门脸。红底招牌疑似“茶话弄”，现有像素不足以核实完整店名，未作为正式名称。另有 9 条待定位或待消歧线索，见增补索引，未计入 410 处。
- 350–354、370–386 共 22 处各有五个可复现的 C 级模型机位，共 110 张 WebP。模型图只用于校验同一场景的几何和取景。实拍、即梦设计图和模型投影分栏，实拍张数不等于已标定相机数。
- 其余 39 处尚缺独立标准机位。其中 27 处还缺三维位置。优先补店门与邻路的定位证据、不同方位的公共侧实拍，再标定至少三个独立机位。保留旧资料和未选原图。

## 范围和复现

原评分版本 `SIM-20261224.1` 沿用 349 处、237 个实景评分机位和 1,229 个模型机位。[离线测试](https://github.com/leikunx/world/blob/83f9f3cf24884958e4b5a7dcd2cef870c05ddf40/services/world-xmu/source-code/frontend-web-ux/tests/reality/test_additions.py)逐字节核对 `索引.json`、`断言清单.json`、`评分约定.json`、`沙盘取景.json` 和 `路线.json` 的 SHA-256。增补仅在建库报告和审查时与原索引合并，未改变评分范围。原有 5 个角色、12 个日常场景、12 条路线保留。

从仓库根目录用 Bun 1.4.2 运行。离线 Python 测试使用装有 Pillow 和 NumPy 的 Python 3.13 环境。

```sh
bun .agents/skills/world-build-test-dataset/scripts/report.mjs services/world-xmu --check
bun .agents/skills/world-verify-test-dataset/scripts/audit.mjs services/world-xmu
bun .agents/skills/world-build-test-dataset/scripts/check.mjs services/world-xmu/test/dataset
bun .agents/skills/world-verify-test-dataset/scripts/audit.mjs services/world-xmu --strict
```

350–410 中有 39 处缺独立机位，其中 27 处缺三维定位。严格审查会把这些缺口与艺术学院缺口一并列出。去掉 `--check` 后可在本机生成离线报告。受限原图、本地补录、待核影像、判读批次与生成的 HTML 仅留本机，其他工作站缺少原图时实景统计会不同。

本机复用起点在服务内的 `not-code/runtime/实景证据/判读任务/SIM-20261226.1/`。用 `全量清单.json` 的副本追加新原图，按需更新受影响行的判读版本。把 `增量/` 传给 `--reuse`，另选新任务目录。该清单记录的是已复核的图片批次，未涵盖报告中的所有文献、图板或模型。首批 355 条去重为 349 张，追加 39 张后共 388 张。按相同清单重跑时全部复用，120 张仍带候选、置信度或类型等复核提示。提示可包含已决定排除的图片，与离线报告中待定位的 7 组影像分别统计。

从服务目录启动[模型机位查看器](https://github.com/leikunx/world/blob/83f9f3cf24884958e4b5a7dcd2cef870c05ddf40/services/world-xmu/source-code/frontend-web-ux/tests/reality/place-references.ts)，仅监听本机。浏览器打开终端输出的地址，将 `place` 换成上述 22 个编号之一，`view` 取 1–5。完成后用 Ctrl+C 停止。

[旧版复核命令（`83f9f3cf2`）](https://github.com/leikunx/world/blob/83f9f3cf24884958e4b5a7dcd2cef870c05ddf40/services/world-xmu/not-code/思明生活服务与园区入口/README.md#L52-L55)

固定晴天、光照预设 0，画幅 1536 × 960。350–354 使用商铺连廊和地形，370–386 使用园区静态场景。机位保存在各自的 `02-标准视图` 下。原采集版复渲染时，108 张压缩前 PNG 字节一致，350-02 和 350-05 分别有 1 和 2 个像素的单通道相差 1 级。归档 WebP 为有损压缩。查看器调用当前检出的场景，背景和材质会随游戏版本变化。

## 历史来源快照

以下五份来源的原始字节可从提交 `601e84cf5f733f3d86f116c80fbae114a9296de8` 读取，与初次登记的 SHA-256 一致。增补地点的证据索引指向本目录的离线快照。快照的 `.txt` 文件保留原行号及原始字节，现有游戏继续使用服务源码。

| 游戏或文档原路径 | SHA-256 |
| --- | --- |
| [not-code/residence-walls.md](来源快照/residence-walls.md.txt) | `57ae0b93e1693bbc4d6fd06b2620ee5e851400b9df687c9b6222b09afc5598cc` |
| [source-code/frontend-web-ux/src/pages/home/public-places.ts](来源快照/public-places.ts.txt) | `946ebd5b65f1caa3b2d3b565457b77091623a1ed87ccd2eb387411d28adc23de` |
| [source-code/frontend-web-ux/src/pages/home/residence-lines.ts](来源快照/residence-lines.ts.txt) | `3a44955a09e7f2d549070b9fe02c507a5232a84465afd864a39e833c6b70889d` |
| [source-code/frontend-web-ux/src/pages/home/residence-walls.ts](来源快照/residence-walls.ts.txt) | `d7f91bb1fd71306d8f1d56e8e87a3a600497cb51a9ae04c5f2680d550f202d7a` |
| [source-code/frontend-web-ux/src/pages/home/wall-geometry.ts](来源快照/wall-geometry.ts.txt) | `32f8a219f1b3bf2098f1bc8db1915a3bcf813f4a2662f8744cdf534883cc3f1f` |

本次只检查静态引用与模型机位。活动路线在每个版本获准上线后回放，记录闪退、白屏、卡死、输入无响应和最后正常位置。未验证线上稳定性、实际门禁通行、商铺当前营业情况或住宿分配。
