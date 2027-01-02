# 海韵公寓至北区田径场的公开测高覆盖

[两轨查询表](../data/survey/spatial/haiyun-altimetry.json)中有 66 个轨号与 UTC 日期组合，目标框内共返回 **0 个光子**。没有足够数据测量坡脚、梯脚和平台的高程或高差。表中这些字段和测量误差保留 `null`。[现场方向和地物顺序](spatial-routes.md)可单独复查，游戏拟合不填入现场栏。

## 位置和检索范围

按[原始地图与来源摘要](../data/survey/spatial/haiyun-context.json)的体育地 w1587334089、住宅地 w1587334090 取合并外包框。WGS84 坐标按西、南、东、北排列，单位为度。原值为 `[118.1091823, 24.4403948, 118.1139689, 24.4443063]`。向外取到五位小数得 `[118.10918, 24.44039, 118.11397, 24.44431]`。外扩只为避免漏查边缘，不能据此确定入场点或水平精度。© [OpenStreetMap contributors](https://www.openstreetmap.org/copyright)，[ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/)。

检索于 2026-12-28 UTC。NASA [CMR 目录](https://cmr.earthdata.nasa.gov/search/granules.json?short_name=ATL03&version=007&bounding_box=118.10918,24.44039,118.11397,24.44431&page_size=200)按 ATL03 第 7 版返回 31 个文件条目。保留 `.h5` 前的文件名，取时间字段的年月日和随后四位轨号，与条目起始 UTC 日期和轨号核对。文件范围相交并不保证框内有光子。

OpenAltimetry 在[项目全框](https://openaltimetry.earthdatacloud.nasa.gov/data/api/icesat2/getTracks?minx=118.078&miny=24.429&maxx=118.117&maxy=24.447&outputFormat=json)的轨道概览返回空列表，[扩大查询范围](https://openaltimetry.earthdatacloud.nasa.gov/data/api/icesat2/getTracks?minx=118.065&miny=24.399&maxx=118.158&maxy=24.486&outputFormat=json)得到 255 和 872。再按两轨日期目录逐日请求 ATL03，未筛选波束或置信等级，取 `sampling=false`。两套目录来自同一卫星任务，按日期分别查证，不能当作独立实测。

| 参考轨                                                                                                       | 目录日期 | 空数组 | 有波束的日期 | 波束记录 | 框内光子 |
| ------------------------------------------------------------------------------------------------------------ | -------: | -----: | -----------: | -------: | -------: |
| [0255](https://openaltimetry.earthdatacloud.nasa.gov/data/api/v2/icesat2/collections/atl03/tracks/255/dates) |       34 |     20 |           14 |       41 |        0 |
| [0872](https://openaltimetry.earthdatacloud.nasa.gov/data/api/v2/icesat2/collections/atl03/tracks/872/dates) |       32 |     16 |           16 |       46 |        0 |

每条 `responses` 为 UTC 日期、返回的波束名称数组、框内选中数。日期覆盖整轨，跨日可能来自同一次过境。31 个目录起日均在这 66 项内，其中 21 项有波束记录，另外 35 项也有 9 项返回波束。统计前逐束比对 `select_photon_count`、置信等级分组合计和实际返回数组长度。取数失败不能填零。服务返回有条数上限，未核全套原始 HDF5，结论仅适用于表中这批请求。[服务说明](https://nsidc.org/data/user-resources/help-center/how-use-openaltimetry-icesat-2-data-products)与[参数定义](https://openaltimetry.earthdatacloud.nasa.gov/data/openapi/v3/api-docs)可查请求条件。

## 改变查询框时看哪一项

2021-04-10 第 255 轨单取 gt3r、high。[全图请求](https://openaltimetry.earthdatacloud.nasa.gov/data/api/icesat2/atl03?date=2021-04-10&trackId=255&minx=118.078&miny=24.429&maxx=118.117&maxy=24.447&beamNames=gt3r&photonConfidence=high&sampling=false&outputFormat=json)返回 3563 个光子，经度在 118.0962233 至 118.0981611 度之间，全在本框西侧。[改为目标框](https://openaltimetry.earthdatacloud.nasa.gov/data/api/icesat2/atl03?date=2021-04-10&trackId=255&minx=118.10918&miny=24.44039&maxx=118.11397&maxy=24.44431&beamNames=gt3r&photonConfidence=high&sampling=false&outputFormat=json)返回 0 个。两次都是第 133929 段，`total_photon_count` 均为 50020。此数覆盖整段，用它计算本框点数会把远处数据误带到场内。对照组的 `photonBounds` 为返回点范围，取七位小数。对照组与逐日请求分别计数。

## 高度、基准和误差

- [ATL03 第 7 版手册](https://nsidc.org/sites/default/files/documents/user-guide/atl03-v007-userguide.pdf)第 7–10、13–16 页说明，沿轨相邻脉冲约隔 0.7 米，每束覆盖宽约 11 米。信号置信等级不能判定回波落在地面，树冠、屋面、墙顶与路面仍需区分。采样间隔不能替代位置误差或可辨的台阶高度。
- [V007](https://nsidc.org/data/atl03/versions/7) 采用 WGS84 与 ITRF2020。光子高度为椭球高，大地水准面 EGM2008 改正另列。只有 CMR 查询固定了产品版本。OpenAltimetry 此响应未报版本，表中 `productVersion` 留空。
- 项目[地形来源和署名](terrain.md#数据来源和署名)列有 Copernicus GLO-30、Mapzen Skadi、DeltaDTM v1.1 的使用条件。三者约 1 角秒，在此处约 28–31 米。DeltaDTM 上游也使用 Copernicus 与卫星激光测高。不可将相互关联的产品计成多次独立地面测量。
- [栅格融合](../source-code/terrain/survey.py)对 Mapzen 加 0.54 米近似换算 EGM96 到 EGM2008。[白城光子复核](../source-code/terrain/check_returns.py)从光子高扣除 9.69 米。二者是区域近似值，不能用作这条路线的水准联测。游戏 4 米格、厘米量化与[分区采样](spatial-sampling.md)均不提供现场垂直精度。

## 离线复核

在 `services/world-xmu` 用 Python 3.9 或更高版本运行。代码只读项目内的地图、来源和查询表。按升序以换行连接每轨的日期，末尾不加换行，用 SHA-256 比对采集时的日期目录。另核对查询框、文件的起日、波束、选中数和对照组。离线一致性检查无法验证服务后续新增的观测。

```sh
python3 -B source-code/terrain/spatial/altimetry.py
```

[旧版复核命令（`83f9f3cf2`）](https://github.com/leikunx/world/blob/83f9f3cf24884958e4b5a7dcd2cef870c05ddf40/services/world-xmu/not-code/spatial-altimetry.md#L35-L38)

[许可元数据](https://cmr.earthdata.nasa.gov/search/collections.umm_json?short_name=ATL03&version=007)要求按 [NSIDC 指引](https://nsidc.org/about/data-use-and-copyright)引用。此表只含公开检索条件、文件标识和统计摘要，不提供原始光子文件或访问凭据。

Neumann, T. A., Hancock III, D. W., Robbins, J., Gibbons, A., Lee, J., Brenner, A., Felikson, D., Harbeck, K., Saba, J., Luthcke, S., Rebold, T., Reese, A., & Sutterley, T. (2025). _ATLAS/ICESat-2 L2A Global Geolocated Photon Data (ATL03, Version 7)_. NASA National Snow and Ice Data Center Distributed Active Archive Center. [DOI 10.5067/ATLAS/ATL03.007](https://doi.org/10.5067/ATLAS/ATL03.007).
