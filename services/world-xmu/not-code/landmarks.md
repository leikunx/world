# 从上弦场进建南大会堂，沿三家村找自钦楼

在漫游的取景菜单选择「建南大会堂 · 会堂内外」或「自钦楼 · 转角与广场」。也可直接用 `/?scene=jiannan-inside` 和 `/?scene=ziqin-corner`。每页下方的步行入口会把人放到相应的地面通道。高机位有单独的步行起点。

## 建南的九个游戏入口

从上弦场沿中央通道向上，走过外五级、内三级台阶，面向门厅。左边是西、右边是东。三道正拱之间有两扇落地较高的矩窗，矩窗和石柱均不得穿越。门厅两边有楼梯，登到二楼可沿前排横向走道转入木阶。舞台两侧的小阶通台面。

| 部位 | 依据 | 模型中的位置 |
|---|---|---|
| 正面 | [厦大建筑资料](https://news.xmu.edu.cn/info/1771/473241.htm)的正立面，四柱三拱，门厅两侧有翼楼 | 距门廊基准线向内 1.84 米，距中轴左右各 7.96 米及中轴 |
| 侧面 | 同文侧立面展示三个双扇开口，门槛随地面下降。[入场通知](https://xsc.xmu.edu.cn/info/1017/95571.htm)出现东二、东三门。校图 p395592 指向西二门附近 | 距门廊基准线向内 21.55、33.25、44.95 米，距中轴左右各 20.22 米 |
| 楼座 | 2014 年一、二楼座次图与[修缮实拍](https://news.xmu.edu.cn/info/1003/14718.htm) | 一楼 3,130 席。楼上用木长凳，后部 14 排，沿两翼向前延伸 |
| 舞台 | 同次修缮资料及[校内演出照片](https://guoguan.xmu.edu.cn/info/1042/1708.htm) | 中屏 9 × 5 米，左右各一块小屏，使用空场状态 |

以上米数中只有中屏尺寸由该报道直接给出。开口间距和踏步高度为模型值。三道侧门在另一面按对称关系布置，未逐门测量。暂不将现实门号分配给游戏门，也不推断现实门禁状态。后部低位拱券缺少通行证据，留作实墙。二楼表注 961 席，逐排可辨 912 席，差 49 席，保留机房区域。座位图是历史资料。

[门槛坐标与分级](../test/dataset/020-建南大会堂/03-建筑结构/会堂门位.json) · [21 个视角](../test/dataset/020-建南大会堂/02-标准视图/会堂内外.json) · [入口与楼层实走](../test/dataset/020-建南大会堂/05-交互场景/会堂内部.json)

## 自钦楼的门朝哪里

从三家村广场向东北侧街角走，长翼在门的左手，东翼转向另一条路。校图 b382472 是楼名图签。通过[方向证据](../test/dataset/048-自钦楼/01-真实资料/转角证据.json)中的屋顶轮廓与道路交叉校核，沿街轴相对地图向东逆时针偏 0.252 弧度。入口按两翼夹角的平分线开向东南的街角。楼体局部原点在游戏 X、Z 的 (−490.4, −151.1) 米，入口相对长翼坐标为 (10.1, 7.3) 米。精确位置仍需实测。

实拍 084 可辨认两根独立圆柱、玻璃门厅和右侧带圆窗的红砖弧墙，085 可见长翼的挑板、柱列和树列。按 084 保留直排「自钦楼」与横排「厦门大学学生活动中心」。086 的横排三字属于哪一处曲面仍待确认。模型中玻璃门关闭，站上入口台阶后可沿原路返回。

[方位与翼楼](../test/dataset/048-自钦楼/03-建筑结构/方位与翼楼.json) · [7 个视角](../test/dataset/048-自钦楼/02-标准视图/转角与广场.json)

## 模型和复核

[白模与精模](../models/)以米为单位，Z 向上。用 [Blender 脚本](../source-code/blender/landmarks/)生成白模，再以白模为输入构建细节。白模导出共同的外壳和通行面，加载精模时保持门洞及碰撞不变。游戏只在接近地标时加载装饰和座椅。下载文件分块处理，客户端不包含母版和对照图。

| 地点 | 工程 | 固定正交投影 | 网页近景 |
|---|---|---|---|
| 建南 | [白模](../models/020-建南大会堂/jiannan-white.blend) · [精模](../models/020-建南大会堂/jiannan-detail.blend) | [白模](建模/建南与自钦/020-建南大会堂/white/) · [精模](建模/建南与自钦/020-建南大会堂/detail/) | [GLB](../source-code/frontend-web-ux/public/assets/jiannan-hall.glb) |
| 自钦 | [白模](../models/048-自钦楼/ziqin-white.blend) · [精模](../models/048-自钦楼/ziqin-detail.blend) | [白模](建模/建南与自钦/048-自钦楼/white/) · [精模](建模/建南与自钦/048-自钦楼/detail/) | [GLB](../source-code/frontend-web-ux/public/assets/ziqin-centre.glb) |

[即梦核对表](建模/建南与自钦/index.json)记录 11 张五视图的提示词、校验和和取舍。均为 D 级设计参考。[原图](建模/即梦原图/index.html)随工程归档。完整 GLB 存在制作者本机的 `not-code/runtime/思明建模`。两套正交图有相同的相机和取景尺寸，供检查白模与精模相对变化，不能代替实拍。

在服务目录设定 BLENDER、OUT、SITE、REV 和独立的 WORLD_XMU_DATA_DIRECTORY。OUT 指向空的临时目录，REV 用完整 Git 提交号。以下以会堂为例，另一栋将键名替换为 ziqin，集合改为 048-自钦楼，偏航角为 45 度。正交图采用同一比例，俯视正面朝下。

```sh
set -eu
L=source-code/blender/landmarks
R=source-code/frontend-web-ux/tests/reality
FIVE=../../.agents/skills/world-create-blender-model/scripts/five_views.py
build_model() {
  "$BLENDER" -b --factory-startup --disable-autoexec --python-exit-code 1 "$@"
}
build_model -P "$L/build.py" -- jiannan --out "$OUT"
build_model "$OUT/jiannan-white.blend" -P "$L/verify_openings.py" -- "$OUT/white-rays.json"
build_model "$OUT/jiannan-white.blend" -P "$L/build.py" -- jiannan --out "$OUT" --detail
build_model "$OUT/jiannan-detail.blend" -P "$L/verify_openings.py" -- "$OUT/detail-rays.json"
build_model "$OUT/jiannan-detail.blend" -P "$FIVE" -- --collection 020-建南大会堂 --yaw 0 --size 1440 --out "$OUT/detail"
build_model "$OUT/jiannan-white.blend" -P "$FIVE" -- --collection 020-建南大会堂 --frame "$OUT/detail/views.json" --out "$OUT/white"
bun test source-code/frontend-web-ux/tests/{hall,landmark-shells}.test.ts
node "$R/guided.mjs" "$SITE" "$REV" "$OUT/hall" jiannan-inside jiannanHall 21
node "$R/guided.mjs" "$SITE" "$REV" "$OUT/ziqin" ziqin-corner ziqinCentre 7
python3 -B "$R/tours.py" "$REV" "$OUT/hall" "$OUT/ziqin"
```

在 guided.mjs 命令末尾追加 portrait 或 landscape 并另设输出目录，可核对窄屏按钮及侧屏、外侧门洞和题字。相机检验对照[新增专项](../test/dataset/专项索引.json)，不能代替逐张目视判定。原有导览机位和[首测规则](思明验收.md)不作改动。
