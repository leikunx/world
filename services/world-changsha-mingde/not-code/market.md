# 豹子岭生鲜超市

从[白模](http://localhost:5304/sky-view?place=market)切到[彩色沙盘](http://localhost:5304/sky-view?mode=sandbox&place=market)，或在「周边地点」搜索「生鲜超市」。三个地面机位都在新联路一侧。用[正面入口](http://localhost:5304/?place=market)直走，穿过绿色雨篷与店门，沿两排果蔬摊之间的过道走到冷柜。店内可以转身、横穿过道和读档。回校可点「返回东门」。校外到访不计入校内印记。

## 有地图依据的部分

2026 年 12 月 22 日留存的 [OpenStreetMap 地块 1575637338](https://www.openstreetmap.org/way/1575637338/history/1) 标有 `landuse=retail` 和店名，版本 1 编辑于 2026 年 11 月 5 日。地块在新韶路以北、[新联路](https://www.openstreetmap.org/way/389412054)以西，西边为豹子岭社区。边界取自 [district.json](../data/survey/district.json)，单位为分米。换算到校园网格后面积约 5,417 平方米，重心约为 (−200.83, −394.17) 米。地图数据 © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright)，按 ODbL 1.0 提供。

地图给出了商业用地范围，未标注店铺所在楼层、建筑轮廓、营业状态或出入口。历史高度资料也有分歧。

- [3D-GloBFP](https://doi.org/10.6084/m9.figshare.28904453.v4) 的 2232 分幅中，按文件顺序从 0 起算的第 674166 条轮廓约 2,011 平方米，位于该地块内，模型估高 34.3 米。
- [CNBH-10 m](https://doi.org/10.5281/zenodo.7923866) 估计 2020 年建筑高度。按 EPSG:32649 将该轮廓与 X113Y29 分幅叠合，落入轮廓内的 20 个像元中心对应约 18.9 至 20.4 米。

两个估值都无法确定超市在楼中的位置或现有层数。这里保留可步入的一层卖场设计。若取得近期立面、独立建筑轮廓或楼层资料，需同时复核体量、门向、接地与碰撞。

## 模型的取舍

楼中心放在校园网格 (−202, −392) 米。以地块东侧长边为正立面方向，向新联路留出前场。45 × 30 米的外墙、5 米宽的门洞、约 8.6 米高的中部屋顶、顶窗、卷帘卸货口、招牌、12 座果蔬摊、4 处收银台和冷柜均为漫游设计。店外平台接到街区路网，店内沿用街区局部步行面。未核实真实店面品牌、货架布局和铺面高差。

- [定位与机位](../source-code/frontend-web-ux/src/district/market-location.ts)供地点索引使用。[平面和碰撞](../source-code/frontend-web-ux/src/district/market-plan.ts)与[立体模型](../source-code/frontend-web-ux/src/district/market.ts)按相同的局部坐标定位。正向沿街，进店沿局部负 Z 方向走。
- 构件来自 [Sculta 建筑库](../models/architecture.sculta) 的 `block` 与 `curl`。白模和彩色沙盘共用外部构件，常规视图 160 件，紧凑视图 130 件。沙盘没有室内陈列。街景完整装配为 1,903 件，触控版 901 件。约 60 米以外隐藏单个果蔬，保留摊位。招牌、吊牌和柜内图案合用一张浏览器生成的纹理。
- 网页复用已加载的 Sculta 零件。下方命令在服务目录运行，将完整装配单独导出到 `dist/sculta/market/`，便于复查尺寸和编辑。输出包含实体与颜色，文字和柜内图案由网页绘制。

```sh
bun -e '
import { Color } from "three"
import { assembly } from "./source-code/sculta/assemblies"
import { marketParts } from "./source-code/frontend-web-ux/src/district/market"
const components = marketParts(false, true, false).map(({matrix, tint, round}) => ({
  shape: round ? "curl" : "block", finish: "plain",
  color: new Color(tint).getHexString(), matrix: matrix.toArray()
}))
const {code, glb, maxError} = await assembly("market", components)
await Bun.write("dist/sculta/market/market.sculta", code)
await Bun.write("dist/sculta/market/market.glb", glb)
console.log(components.length, maxError)
'
bun test source-code/frontend-web-ux/tests/market.test.ts
bun run test:e2e market.e2e.ts
```

单元测试检查三个落点、白模与彩色构件位置、店门和横向通道、摊位与收银台碰撞、屋顶起飞限制和读档。浏览器测试在关闭预取时从周边索引进入，切换两种模型，走进店内刷新后从原门退出。
