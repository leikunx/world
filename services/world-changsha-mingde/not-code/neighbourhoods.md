# 明德周边的小区、学校和楼栋

打开[鑫远熙山彩色沙盘](http://localhost:5304/sky-view?mode=sandbox&place=xinyuan-xishan)，或在「周边街区」打开「周边地点」搜索。索引增加了 22 个住宅地块、3 所学校和 23 栋有独立名称的楼。每处有三个落地机位。第一个机位朝向外墙导览牌，另外两个便于从不同方向查看楼群。

| 区位 | 地点         | 彩色沙盘                                                                        |
| ---- | ------------ | ------------------------------------------------------------------------------- |
| 校北 | 鑫远熙山     | [新韶路南侧](http://localhost:5304/sky-view?mode=sandbox&place=xinyuan-xishan)  |
| 东北 | 天城湖光山色 | [书香路东侧](http://localhost:5304/sky-view?mode=sandbox&place=tiancheng)       |
| 校南 | 湘水熙园     | [豹子岭路南侧](http://localhost:5304/sky-view?mode=sandbox&place=xiangshui)     |
| 东南 | 湘园社区     | [书香路弯道](http://localhost:5304/sky-view?mode=sandbox&place=xiangyuan)       |
| 校西 | 天心实验小学 | [田径场对面](http://localhost:5304/sky-view?mode=sandbox&place=tianxin-primary) |
| 西北 | 钱隆学府     | [小学以北](http://localhost:5304/sky-view?mode=sandbox&place=qianlong)          |
| 校东 | 青山小区     | [青山路以北](http://localhost:5304/sky-view?mode=sandbox&place=qingshan-estate) |

## 如何看楼号

校区西南的[住宅地块 1289401757](https://www.openstreetmap.org/way/1289401757) 在地图上没有小区名。其中 23 栋楼的建筑轮廓分别标了 `1` 至 `13` 和 `A` 至 `J`。可从[1 号楼前](http://localhost:5304/?place=building-1)步行，或在[A 栋白模](http://localhost:5304/sky-view?place=building-a)查看楼间关系。每栋的地图编号与[第一栋](https://www.openstreetmap.org/way/651691428)至[最后一栋](https://www.openstreetmap.org/way/651691450)逐一对应。

「号楼」「栋」「幢」「座」是浏览和搜索时使用的后缀。地图没有给出这些楼的正式门牌、单元、归属小区名称或通行许可。鑫远·御文台 1 期和鑫远御文台 2 期中的数字表示开发期数。搜索「鑫远御文台一期」也可以找到对应地块。

## 位置与模型依据

- [街区地图](../data/survey/district.json)保存了 2026 年 12 月 22 日获取的地块名、建筑名、用途、版本和轮廓，坐标按校园网格以分米记录。地图数据 © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright)，采用 ODbL 1.0。
- [三维轮廓及高度数据](../data/survey/urban-height.json)包含 2020 年的 [Che 等人 3D-GloBFP](https://doi.org/10.5281/zenodo.15487037) 和 [Wu 等人 CNBH 10 m](https://doi.org/10.5281/zenodo.7923866) 局部数据，采用 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)。轮廓经过裁剪、简化、坐标转换和地块匹配。街区保留 75 个原有地图建筑轮廓，补入 853 个历史建筑轮廓。模型高度包含估算，不能据此确定现状楼层。
- [地点索引](../source-code/frontend-web-ux/src/district/neighbourhoods.ts)以各地块或楼栋的平面重心定位。标记高度用于让文字露出屋顶。地面机位按模型中的道路、楼体和树木选取。
- [外墙导览牌](../source-code/frontend-web-ux/src/district/signs.ts)仅在地面漫游时绘制。26 块依附地图建筑轮廓，22 块依附历史三维轮廓。绿底标小区、红底标学校、蓝底标楼栋。颜色、安装位置与式样均为本场景设计。牌托复用 Sculta 的 `block` 构件，所有牌面共用一张浏览器生成的纹理。

在服务目录运行下列测试，检查来源轮廓、楼号别名、144 个机位的读档和移动、外墙安装误差、朝向及纹理边界。

```sh
bun test source-code/frontend-web-ux/tests/neighbourhoods.test.ts
```
