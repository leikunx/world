# 目录入口与游戏落脚点

复核[目录快照](../test/dataset/索引.json)中的 381 个入口键。保留原地点归组，并用[增补索引](../test/dataset/增补索引.json)区分另立的地点。按 [cac31ce6e](https://github.com/leikunx/world/commit/cac31ce6e3abc0fe337b28af4fd43d82b092ebe5) 的游戏位置比较，7 条仅供查资料，374 条有起步点。合并别名后得到 372 个目标键，按完全相同的 X,Z 去重有 358 个位置。数量以这批目录入口为限。

坐标采用 [SIM-1](../test/dataset/坐标系统.json)，X 向东、Z 向南、Y 向上，单位游戏米。[校图来源](../data/survey/xmu-map/sources.json)为厦门大学思明校区公开目录，采集于 2026-12-21 UTC，无道路高程。只比较仓库内已有的键及坐标，不附媒体或授予校图素材复用权。快照步行点均为 D 级。现有代码的落脚读数为 C 级。**无现场测量，位置和高程误差未知。**

## 先看哪一个位置

1. `raw` 是[项目静态目录](../data/survey/xmu-map/places.json)的 walk，349 个键可查。缺项用空值。`snapshot` 是地点文件里的步行入口。两列都不能直接当作现实门心。
2. [运行目录](../source-code/frontend-web-ux/src/pages/home/campus-index.ts)经别名解析后，`current.start` 是 walkStart，`guided` 是导航终点，`direct` 是直接访问目标。资料卡整列为空。`reference` 提示外观等参照用途。对照[芙蓉设施](../source-code/frontend-web-ux/src/pages/home/furong-facilities.ts)和[海韵餐厅](../source-code/frontend-web-ux/src/pages/home/haiyun-dining-address.ts)核对同名记录。
3. `placements` 只复核直接放置。按[测试场景](../source-code/frontend-web-ux/tests/campus-fixture.ts)两种细节各查 372 次，[预览和实际落点](../source-code/frontend-web-ux/src/pages/home/game.ts)的水平位置都和起步点一致。两档高度和支撑层逐键相同。初始放置成功不证明可连续步行、已进楼、门在该处或实际开放。

| 地点                | 需分辨的情况                                                                                                                                                                                    |
| ------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 080 芙蓉餐厅        | b389962 与 p389982 归为同一目标。静态点至快照相距 51.316，当前起步在 (−256.8995, −103.2870)，脚下 Y 为 14.139。尚未进入任何餐厅楼层。三楼公厕 p390038 仅为资料卡，p391212 另归 357 电信外观参照 |
| 023 与 317 科艺中心 | b382415 和 science-side 的起步点分属西阶和侧梯，未合并。p395602 是另一个图签，不能替代梯口                                                                                                      |
| 099 海韵第二餐厅    | b390043、p389992 两键仍分立。共同快照 (1271, −438)，当前均在 (1271, −435.09)，向南相差 2.91。不能算两处独立入口                                                                                 |
| 097 公寓教学楼      | b390034 引导至约 (1121.187, −284.865)，直接访问约 (1128.402, −287.252)，相距 7.600。两种访问方式须分别复验                                                                                      |

在 374 条记录中，快照至起步点的平距超过内部比较值 0.0001 的有 115 条，超过 1 米、10 米、20 米的分别为 103、38、22 条。最大为 015 经济楼 b382397 的 64.494 米。这些差值用于查找版本和用途差异，无法据此认定门位错误。

直接访问与起步点一致。引导位置不同的有 6 条，包括 097 和五个银行、超市入口。后五个目标 p389957、p389959、p391225、p389958、p391226 直接落在支撑层 1。落脚高度与底层地形差超过 0.01 米的共 9 个独立键，最大为 p389958 的约 1.055 米。取高时应保留独立支撑层。`deckLevel` 为空表示未命中该类支撑，需结合地面、隧道和天桥状态判断。

## 同一平面位置能查到几层

用 [412d850bb 的游戏场景](https://github.com/leikunx/world/tree/412d850bb/services/world-xmu/source-code/frontend-web-ux)复核两种细节。按 374 条可定位记录逐项检查，保留别名，跳过 7 张资料卡。下表的多层指同一 X,Z 有两个或更多不同层号的返回值。最后一列只对多层结果按 X,Z 去重。

| 对照位置                                          | 已查记录 | 多层记录 | 仅上层记录 | 多层位置 |
| ------------------------------------------------- | -------: | -------: | ---------: | -------: |
| 图签 label                                        |      374 |        8 |          1 |        6 |
| 静态目录 raw                                      |      342 |        0 |          1 |        0 |
| 快照入口 snapshot                                 |      374 |        0 |          0 |        0 |
| 起步 start、引导终点 guided、直接访问 direct 各自 |      374 |        0 |          0 |        0 |
| 引导目标朝向点 guidedFacing                       |      172 |        3 |          0 |        2 |
| 直接访问朝向点 directFacing                       |      172 |        4 |          0 |        3 |

- 080 的图签高度 15.55 来自地点快照。用它的 X,Z 查游戏支撑，一至三层分别为 16.1745、20.0445、24.2945 游戏米。起步点未命中这些支撑。[实拍中可辨的底层入口和上行近段](思明坡梯实景/芙蓉入口近景.md)另核，不从游戏楼层反推现场高度。
- 074 艺术学院的图签和静态步行点均只查到二层支撑 22.28。起步点在别处。没有命中默认支撑时仍可能有地面。
- 097 的引导朝向点指向室外起点，直接访问的朝向点却能查到一层和二层，分别为 21.21 和 24.89。两个朝向点均取自相应 `walkTarget` 的 `entrance` 字段，不用于放置角色。

`--levels` 按 [WalkSurfaces.sample](../source-code/frontend-web-ux/src/pages/home/walk-surfaces.ts) 的默认查询取室外 0 或首层 1 中的一项，再逐层独立查 [2 至 8](../source-code/backend-service/save.ts)。它只保留每次查询实际命中的支撑，未枚举同层的所有重叠构件。仅上层表示没有默认命中而有上层命中。两档逐项一致才输出。无筛选时默认列出命中上层的点，加地点或 `--all` 可看空结果。此检查无法证明支撑可达、角色已到指定层或某个图签代表现场入口。

## 复核方式

从 `services/world-xmu` 运行[只读脚本](../source-code/terrain/tests/spatial-entrances.mjs)。无参数只报汇总。可按原归组、独立地点编号或入口键筛选。加 `--place` 在内存中核对两档落脚，加 `--all` 输出所有比对行。比对器不写存档，也不更改测试基准。

```sh
bun --no-env-file source-code/terrain/tests/spatial-entrances.mjs
bun --no-env-file source-code/terrain/tests/spatial-entrances.mjs --place 080 097 099 357
bun --no-env-file source-code/terrain/tests/spatial-entrances.mjs --place --all
bun --no-env-file source-code/terrain/tests/spatial-entrances.mjs --levels 074 080 097
bun --no-env-file test './source-code/terrain/tests/spatial-entrances.test.mjs'
```
