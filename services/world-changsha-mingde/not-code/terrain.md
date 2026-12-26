# 校内高差与周边楼高

在[校园鸟瞰](http://localhost:5304/sky-view)点右上「高程」，选择起点和终点。颜色由蓝至黄表示地面由低至高，黑点表示采样位置。两个地点都使用步行落点的坐标。点「⇄」可交换方向。切到「周边楼高」，轻点楼块查看来源与模型高度，再点「在沙盘定位」查看周边环境。高程图只在需要时载入。

## 校内地势

Yufeng Ho 与 Tom Hengl 的 [GEDTM30 v1.2](https://doi.org/10.5281/zenodo.18887460) 提供约 30 米分辨率的地面高程估计，按 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) 使用。本项目读取[原始高度图](https://s3.opengeohub.org/global/dtm/v1.2/gedtm_rf_m_30m_s_20060101_20151231_go_epsg.4326.3855_v1.2.tif)第 63181 号瓦片，使用 EPSG:4326 经纬度与 EPSG:3855 高程基准。投影和旋转见[建模说明](modeling.md)。

取校界内离已绘建筑轮廓至少 12 米的 42 个栅格中心。先做最小二乘拟合，再按残差迭代降低离群点的权重。保留[样本和系数](../data/survey/campus-levels.json)。在校园局部坐标下，用米计算的拟合高程为 `71.001611 + 0.013028 x + 0.006616 z`。平均坡度等于两落点高差除以水平直线距离，方向随起终点互换。拟合残差的均方根约 1.9 米。单处高差可能小于误差，不能用来判断台阶、无障碍通行或具体路线的最高坡度。

| 落点   | 估计海拔 | 相对东门 |
| ------ | -------: | -------: |
| 东门   |  73.0 米 |     0 米 |
| 图书馆 |  72.2 米 |  −0.8 米 |
| 南门   |  71.4 米 |  −1.6 米 |
| 田径场 |  69.9 米 |  −3.1 米 |
| 膳食堂 |  71.7 米 |  −1.3 米 |
| 主席台 |  68.9 米 |  −4.1 米 |

地形图和步行界面显示的是校内整体趋势。台阶、门槛和走廊的可行走表面保留独立几何，建筑底板没有随拟合平面倾斜。校外没有沿用这条拟合公式。

## 从田径场走到怀求体育馆

鸟瞰的「高程」面板可查看运动区剖面和十二个校内建筑轮廓。从跑道靠馆一侧沿独立双梯的任一梯段上室外高台，再循北翼与球场之间的窄带走到北翼门阶，可从游戏的三个进馆通道之一进入体育馆。南侧停车区的红橙色主入口自有宽阶。 [鸟瞰入口](https://world-changsha-mingde.leikunx.com/sky-view) [跑道旁双梯](https://world-changsha-mingde.leikunx.com/?place=terrace) [入口考证](teaching-sources.md#怀求体育馆南主入口)

1. 在[田径场](https://www.openstreetmap.org/way/470178157)和[篮球场](https://www.openstreetmap.org/way/470178155)的轮廓内按栅格中心重新取 GEDTM30 地面值。分区样本分别为 16 点、6 点，海拔中位数约 69.1 米、70.5 米。将轮廓内缩 5 米，中位数分别为 69.0 米和 70.5 米。30 米像元平滑了挡墙，不宜用两个中位数之差确定踏步数。全校拟合坡度不叠加到场地。
2. [长沙晚报 2026 年 6 月 28 日的校区照片](https://www.icswb.com/h/107279/20260628/983745.html)第二图从田径场向东看，能看到围网、挡土墙、两路台阶和中部休息段。局部约 18 道踏步边缘较清晰，另有两道不确定。以 18 至 20 级、单级 14 至 16 厘米估算，高差范围约 2.52 至 3.20 米。模型采用 20 级、每级 15 厘米，约 3.0 米。[南侧阶道](https://www.openstreetmap.org/way/470178193)与[北侧阶道](https://www.openstreetmap.org/way/470178192)用于核对通路，北侧级数也是推定。
3. 通向北翼三个游戏进馆通道的门阶另有两段，各 11 级，模拟高度合计 3.08 米。北翼与球场间窄带的净宽、坡度和实际通行条件待核。跑道、平台和馆内各有独立支撑面，切换视角、步行、保存和读档共用这些游戏高度。 [北翼门阶](../source-code/frontend-web-ux/src/gym-plan.ts) [窄带铺地](../source-code/frontend-web-ux/src/gym-walk.ts) [运动区参数](../source-code/frontend-web-ux/src/field-plan.ts)

[分区样本和楼高校核](../data/survey/field-measurements.json)保留本地米制坐标和栅格高程。每个校内建筑轮廓另列 CNBH 的有效像元数、四分位数和 3D-GloBFP 交叠面积超过 75 平方米的楼块。交叠率分别用校园轮廓和来源楼块的面积作分母。轮廓错位或跨楼合并时会得到不合比例的高度，面板列出 CNBH 中位数作对照。楼层以[建筑记录](hall-access.md)和[教学楼资料](teaching-stairs.md)单独判断。

## 周边建筑

- Yangzi Che 等的 [3D-GloBFP](https://doi.org/10.5281/zenodo.15487037) 提供 2020 年建筑轮廓与估算高度。局部数据取自[第九分卷](https://doi.org/10.6084/m9.figshare.28904453.v4)的 2232 号图幅。
- Wanben Wu 的 [CNBH-10 m](https://doi.org/10.5281/zenodo.7923866) 提供 2020 年建筑高度栅格。取 `CNBH10m_X113Y29` 瓦片，在 UTM 49N（EPSG:32649）中定位像元中心，转到校区坐标，取楼体内有效值的中位数。两项高度数据均按 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) 使用。
- 底图 © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright)，按 [ODbL](https://opendatacommons.org/licenses/odbl/1-0/) 提供[街区摘录](../data/survey/district.json)与[下载](http://localhost:5304/map-data.json)。保留 75 处原有建筑轮廓，补充 853 处三维图幅轮廓。取数时排除校园、水面、道路、已绘建筑及单独复建的超市，筛去面积不足 42 平方米的补充轮廓。对补充轮廓做 0.45 米容差简化，再按分米记录。[摘录](../data/survey/urban-height.json)保留图幅记录号、地块、两种来源的高度及轮廓。数值 0 表示缺测。

[高度估计](../source-code/frontend-web-ux/src/district/heights.ts)和[建筑布局](../source-code/frontend-web-ux/src/district/plan.ts)供沙盘与步行共用。717 处有两种来源、165 处仅有三维图幅、39 处仅有栅格、7 处有轮廓但缺高度。另有 8 座按地块推定的体量，不列为地图已绘楼块。双源相近时图幅权重 74%，差异较大时取几何平均。按体量与可辨楼群限制异常值，整体限制在 4 至 108 米。这些取值是展示选择。两种来源的年份、天际线推定与街景实拍均可能与现状不同。楼高指相对地面的高度，与校内海拔分开显示。
