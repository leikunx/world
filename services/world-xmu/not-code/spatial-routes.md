# 分层通行路线与海韵现场依据

[海韵公寓至北区田径场](../data/survey/spatial/haiyun-track.json)只记录有依据的方向、地物和待测属性。路线能按节点连通，不代表现实允许通行或游戏已经可以走完。资料供离线核对，不用作现实导航、工程测量或无障碍判定。

## 海韵路线的方向与缺口

口述的相对高低和实拍能辨认的部分分别记录。由学生公寓生活区 330 内的海韵 9 号楼 306 和第二餐厅 099 之间面向田径场 321，左宿舍、右餐厅。沿同一路下坡，经过低处，再上阶至田径场平台。回程经过同一处，先下阶再上坡。坡脚和梯脚均低于平台。起坡处与平台谁高未知。

| 环节     | 可复查资料                                                                                                                                                                                                      | 判断限度                                                            |
| -------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| 楼间方向 | [校方就餐指南](https://hqjt.xmu.edu.cn/info/1023/285532.htm)思明第 7 项写第二餐厅在 9 号宿舍对面。[走访视频](https://www.bilibili.com/video/BV1sb4y1m7CG/?t=562) 562.310–564.110 秒可按金字门额、山墙和蓝牌转向 | 两扇门未必正对。门廊短阶和 16 号楼下外卖点不属于上场阶              |
| 低处     | [沿横路](https://www.bilibili.com/video/BV1sb4y1m7CG/?t=820)看坡口格栅、灰低房和石墙。[反向看高网](https://www.bilibili.com/video/BV1Nz4y1f7cL/?t=361) 361.633 秒可辨横路、场侧路缘、方砖树带和宽阶             | 坡脚和梯脚之间另有一段。未确定经过哪两棵树、跨路点和路缘落差        |
| 宽阶     | [正面](https://www.bilibili.com/video/BV1o34y1t78Z/?t=22) 22.833 秒可见三道深绿立面、浅灰压边及两块中间石面。[侧向](https://www.bilibili.com/video/BV1sb4y1m7CG/?t=817) 817.976 秒见最低石条在树撑旁收头        | 22.767 到 22.800 秒已切镜。画面仅支持局部截面，实际通路的总级数未知 |
| 平台     | 阶顶有铺地、蓝绿外带和红道。[基建处竣工说明](https://jjc.xmu.edu.cn/info/1021/1548.htm)和西北侧相邻球场可用于辨址                                                                                               | 不能从跑道规格推算阶高。尚未取得完整连续穿越影像或现状竣工剖面      |

影片按播放器实际媒体时间复查，发布日期与拍摄日分列。只引用公开页面、观察位置和地物关系，未附原帧或获得素材复用许可。

[原始地图](../data/osm/raw/siming.osm)以 r20294581 检索跑道，外圈 w1486219853，内圈 w1486219854。w479151598 与沿场 w479151597 的交点 n4723005357 只定位图上路口。图签、步行目标、门心、坡脚和梯脚不能合并。详见[全图辨址、底图裁口与门前视向](spatial-haiyun.md)。[来源与快照摘要](../data/osm/raw/source.json)注明 © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright)，[ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/)。

## 待测属性与不确定性

[SIM-1](../test/dataset/坐标系统.json)采用米，X 东、Y 上、Z 南。由 WGS84 经纬度取 X = (经度 − 118.100) × 101390，Z = (24.437 − 纬度) × 110760。Y 的游戏海岸零面缺少与实测垂直基准的联系。[地形资料](terrain.md)的原始栅格约 28–31 米，游戏格距 4 米。插值间隔、厘米编码和数据校差均不能用作测量精度。

这条路线缺实测位置、断面高程、净宽、坡率、实际踏深和踏高、水平及垂直误差。相应数值一律为 `null`。[公开测高覆盖](spatial-altimetry.md)列出两轨查询、正对照和基准限制。通行权限与行走方向分别核对。外观资料不能给几何升为实测级别。

## 数据格式

[JSON Schema](../data/survey/spatial/route.schema.json)限定字段和版本，[只读校验器](../source-code/terrain/spatial/validate.mjs)再核对来源、层级、接缝、投影及拓扑。当前格式 1.2.0 不接收现场实测成果或开放结论。数据更新另记 `dataVersion`。

- `evidence` 表达次序。口述不设等级，A 为实拍可见，B 为官方资料，C 为模型，D 为估算，E 为未知。每条边的 `basis` 指向可复查资料，节点和边的 `source` 约束米制几何等级。此模式几何一律 E。每段至少要有口述、实拍或官方资料之一。模型索引和 D 级地图可辅助辨址。推算来源 `inference` 只能记为 D，A 级只用于 `observation`。校验器能查来源类型和引用，是否同址、能否支持具体属性仍需逐条复核。
- `model` 仅供核算有完整坐标的 C、D 级模型。`fixture` 是独立坐标系内的[合成测试](../source-code/terrain/tests/fixtures/spatial-route.json)，数值无现场对应。
- `background` 区分地形、楼面、桥面和水面断面，不参与步行连通。节点以 ID 区分，即使 X、Z 同位也不能自动跨层。`edges` 的两端分别引用节点，层号有序。门槛表示同 XZ 两侧的连接，水平里程为零。平台与楼面自身平整。层号必须是可精确表示的安全整数。
- `heightChange` 是正向升降，`directions` 为可计算数据中允许的走向。`traversals` 按边编号排列，反向沿原边逆序。证据模式不据此给出可通行结论。
- 直梯水平投影按踢面数乘均一进深，或从上端起逐项累计 `runsFromTopM`。净高差绝对值按级数乘正踏高再扣除低侧室外遮覆量 `toeOverlapM`。直坡沿起止点的水平连线前进，横向偏离和高度分别验算，转向或变坡处应拆分。0.0001 米是数据内部校差，用于端点闭合、直坡和踏步核对。不能据此把齐平的两端标成升降梯段。

## 离线检查

从 `services/world-xmu` 运行 Bun 1.4.2。无需网络，命令只读取指定数据。校验器无参数时检查海韵样例，也支持依次传入多份 JSON。

```sh
bun --no-env-file source-code/terrain/spatial/validate.mjs
bun --no-env-file test ./source-code/terrain/tests/spatial-route.test.mjs
```

退出码 0 表示当前模式下结构和关联有效，1 表示校验不通过，2 表示输入文件读取或解析失败。`planConnected` 只检查记录的连通关系。现场复测及游戏实走需分别另验。

## 查询已知几何的支撑面

查现有地点时先[区分目录入口、导航终点与游戏落脚点](spatial-entrances.md)。

[支撑面查询](../source-code/terrain/spatial/support.mjs)只接收通过校验的合成数据和模型数据。现场证据中没有米制坐标时直接拒绝查询，防止把缺资料误判为空地。

- `supportIndex(data).supportsAt(x, z, level)` 返回该点命中的所有通行面。省略层号时保留不同楼层和同层重叠。零个命中只表示当前模型的带状通行面没有覆盖该点。背景断面不参与。
- `station(id, distance, offset, reverse)` 的 `reverse` 取布尔值，默认正向。距离从所选行进方向的起点算，正偏移在右侧。返回的 `at` 总是从记录正向起点计量。折线按直段的矩形并集查询，不补拐角圆弧或碰撞体。
- 梯段自上向下读取各踏面进深，阶鼻共边取较高的踏面，低端平台与第一踏面分别返回。异层段的两个端点沿用节点层号，中途层号为空。门槛只在接驳点返回两侧高度。层号不能代替对实际脚下支撑的判断。

下例以合成路线的交接处为输入，结果含坡面和第一踏面。坐标和高度只用于[回归测试](../source-code/terrain/tests/spatial-support.test.mjs)。连续地形的来源、缺值和块间边界另见[分区采样](spatial-sampling.md)。

```sh
bun --no-env-file source-code/terrain/spatial/support.mjs source-code/terrain/tests/fixtures/spatial-route.json 4 0
bun --no-env-file test ./source-code/terrain/tests/spatial-support.test.mjs
```
