# 漳州校区室外验收

[改进前正式版逐地点报告](afe801074ef6/README.md) · [版本及 24 个入口资源](afe801074ef6/正式版.json) · [逐地点对照](#逐地点对照) · [全校索引](../../test/dataset/索引.json) · [验收口径](../../test/dataset/验收口径.json) · [跨地点路线](../../test/dataset/路线.json)

## 发布记录

[75 档](0c6ecc94d9a5/正式版.json)于北京时间 2026 年 12 月 25 日 07:01 上线。[提交 d56f98ee](https://github.com/leikunx/world/commit/d56f98ee4a5ec8ead6378769cb35eb51ab9a42d7)，保守分 **75.145**，跨过 75 档。[安装校验和六段往返](75档复测.md#正式站复核)记录激活及线上复测。

[70 档](dc6407486314/正式版.json)于北京时间 2026 年 12 月 25 日 04:24 上线。[提交 bd321168](https://github.com/leikunx/world/commit/bd321168916b5959d42fc5282c3687ad071e8e6c)，保守分 **70.652**，只跨过 70 档。[七处门厅和线上复测](70档复测.md)记录浏览器、正式站和安装结果。

[60 档](9bdea89323f5/正式版.json)于北京时间 2026 年 12 月 25 日 02:51 上线。对应 [Git 提交 66cd8be8](https://github.com/leikunx/world/commit/66cd8be84aa605d697dee8e6d1bbf11feb6cf3d0)，运行源码摘要为 9bdea89323f5，保守分 **67.029**。本次只跨过 60 档，激活一次。[本机、推送与线上检查](60档复测.md)分开记录。后续在同一分母下比较新旧版本，证据有调整时先复算旧版。

## 第四轮室外改进

[教学区、运动区与生活区建模](教学生活区和运动设施建模.md) · [75 档同口径复测](0c6ecc94d9a5-v5.1/README.md) · [第四轮逐地点复核](4b09ab5fd489/README.md) · [80 档性能、操作和存档](80档复测.md) · [275 项缺口与各档最低通过数](80档缺口.md)

| 版本                                       | 证据版本 | 通过 / 1,380 | 保守分 | 证据覆盖率 | 测试覆盖率 | 说明                   |
| ------------------------------------------ | -------- | -----------: | -----: | ---------: | ---------: | ---------------------- |
| [75 档原报告](0c6ecc94d9a5/README.md)      | v4       |        1,037 | 75.145 |    84.783% |    83.043% | 原发布成绩             |
| [75 档增补后](0c6ecc94d9a5-v5/README.md)   | v5       |        1,043 | 75.580 |    87.464% |    85.725% | 后有勘误               |
| [首次改进](1442f7814abb/README.md)         | v5       |        1,099 | 79.638 |    87.464% |    86.232% | 未过线，后有勘误       |
| [75 档订正后](0c6ecc94d9a5-v5.1/README.md) | v5.1     |        1,042 | 75.507 |    87.246% |    85.435% | 同证据对照             |
| [681c1571fcf2](681c1571fcf2/README.md)     | v5.1     |        1,105 | 80.072 |    87.246% |    85.942% | 冷启动超时，木栈穿草   |
| [a5e92dba0b2a](a5e92dba0b2a/README.md)     | v5.1     |        1,105 | 80.072 |    87.246% |    85.942% | 触屏一次超时           |
| [1bc4468e328f](1bc4468e328f/README.md)     | v5.1     |        1,105 | 80.072 |    87.246% |    85.942% | 切回标签后滑行         |
| [4b09ab5fd489](4b09ab5fd489/README.md)     | v5.1     |        1,105 | 80.072 |    87.246% |    85.942% | 关键动作与关键路线通过 |

[实景来源登记](../resources/校园风光/教学生活区和运动设施复核.json)收录 57 条来源记录，去重后 55 个页面，附 271 个照片或视频帧引用。Playwright Extension 访问公开网页，登记来源、日期、署名、使用限制及摘要。同源视频的相近帧不重复计为独立视角。照片所示年份、方位、遮挡及更新情况限制了可核属性。

[第五版复核](../../test/supplements/v5/证据复核.json)在 25 处补充 37 个原有属性。[增补机位](../../test/supplements/v5/补充视角.json)增加 232 个，累计 115 处、416 个。[第五版勘误](../../test/supplements/v5.1/证据复核.json)同时撤回两版游戏的三项依据。011 的黄褐拼带在西侧临湖平台，不能证明正门前阶的全部接缝。084 日夜实拍的球场底色冲突，围网和篮架也不能证明多色场线。另外，083 的地景被遮挡，两版都列为待核。同一程序从 1,037 到 1,042 的五项变化来自复核，单独列出。

| 每维 276 项     | 结构 | 材质 | 环境 | 交互 | 空间 |
| --------------- | ---: | ---: | ---: | ---: | ---: |
| 75 档同口径通过 |  216 |  107 |  249 |  203 |  267 |
| 第四轮通过      |  227 |  135 |  264 |  211 |  268 |
| 变化            |  +11 |  +28 |  +15 |   +8 |   +1 |
| 本轮失败        |    5 |    6 |    6 |   63 |    1 |
| 本轮缺证        |   41 |  126 |    2 |    2 |    5 |
| 有证据但未确认  |    3 |    9 |    4 |    0 |    2 |

共增加 63 项通过，其中 56 项原为失败、7 项原为待核，没有原通过项丢分。同证据提升 **4.565 分**，只跨 80 档。81 项失败、176 项缺证、18 项待核，全部保留在分母中。85 档需要至少 1,173 项，目前还差 68 项。现有证据至多支持 87.246 分，仅材质就有 126 项缺证。

### 复测范围与限制

- 32 个关键地点动作及 R01 至 R03 往返通过。276 个地点动作和 10 条路线中，234 组通过机械往返检查，核对路面和沿途设施后，211 个地点动作与 3 条关键路线通过。R04 至 R07 能走通，但没有按要求逐一经过路面或设施。R08 至 R10 未完成往返。详见[路线记录](4b09ab5fd489/路线.tsv)。
- 同一批 3,248 张图包含主种子 826 张、第二种子 136 张、分区图 125 张、局部补拍 416 张、动作帧 727 张、路线帧 328 张和中性投影 690 张。两种子在 074、113 均缺玩家机位。028、063、070、114、116 的起点分别偏移 6、2.25、4.5、2.25、2.25 米，保留缺口，不把替代落脚点当成原点通过。
- 054、055 桥板上穿出的草修复后，8 张动作帧和 4 张 R03 路线帧改变，轨迹未变。重编地表和修复暂停滑行后，每次重跑所有视图和动作，3,248 张图及 287 份动作、路线与汇总文件的逐文件摘要均与修草后相同。
- 对照旧模型的投影交并比达标 **441 / 690**，比同口径旧版少 97 张。教学楼、连廊和场地轮廓变化会影响相邻选区。独立保留五面投影回归与逐项差异。以上保守分只适用于冻结的全校室外验收项，不能外推到未辨认的背面、室内、当前商户或现场测量精度。

## 第三轮室外改进

[道路与西区建模](道路与西区建模.md) · [70 档同口径复测](dc6407486314-v4/README.md) · [加载优化前](401cf5b1cff9/README.md) · [第三轮逐地点复核](0c6ecc94d9a5/README.md) · [75 档复测](75档复测.md)

| 版本                       | 证据 | 通过 / 1,380 | 保守分 | 证据覆盖率 | 测试覆盖率 | 关键阻断                 |
| -------------------------- | ---- | -----------: | -----: | ---------: | ---------: | ------------------------ |
| 70 档原报告 dc6407486314   | v3   |          975 | 70.652 |    84.348% |    82.609% | 无                       |
| 70 档同版复测 dc6407486314 | v4   |          976 | 70.725 |    84.783% |    83.043% | 无                       |
| 401cf5b1cff9               | v4   |        1,037 | 75.145 |    84.783% |    83.043% | 限速触屏两次超时，未发布 |
| 0c6ecc94d9a5               | v4   |        1,037 | 75.145 |    84.783% |    83.043% | 未发现关键动作或路线阻断 |

[第四次证据复核](../../test/supplements/v4/证据复核.json)新增六项可定位的参照，[局部机位](../../test/supplements/v4/补充视角.json)增加 102 个，累计 84 处、184 个。70 档原版只多确认了北区林坡的林冠颜色，支持同条件比较的起点为 976 项。两版均使用固定 138 处、690 个模型视角、276 个地点动作和十条跨地点路线。

| 每维 276 项     | 结构 | 材质 | 环境 | 交互 | 空间 |
| --------------- | ---: | ---: | ---: | ---: | ---: |
| 70 档同口径通过 |  195 |  100 |  217 |  205 |  259 |
| 第三轮通过      |  216 |  102 |  249 |  203 |  267 |
| 变化            |  +21 |   +2 |  +32 |   −2 |   +8 |

本轮新增 65 项通过，其中 62 项来自失败、3 项来自待核。中区食堂与幼儿园各有两条原动作失去原来的墙体参照，四项由通过变为失败。**净增 61 项，4.420 分**，越过 75 档。80 档至少需要 1,104 项，尚差 67 项。现有 109 项失败，210 项缺证，24 项有证据但未能确认。单材质维度缺证 159 项。现有来源若全部有效且对应检查都通过，最多支撑 84.783 分。

### 保留原动作与差异

- 32 个关键地点动作和 R01 至 R03 均通过。286 组回放中 229 组完成机械往返，逐段看过沿途后 203 个地点动作、3 条路线通过。R04 至 R10 仍未通过，原因见[路线表](0c6ecc94d9a5/路线.tsv)。穿过草地捷径、跳过目标或偏离道路没有得到通行分。
- 同一地面坐标可分别落在洞内和山顶。新通行检查验证了完整隧道，088 两条原轨迹仍然失败。原墙体消失处未放隐形障碍。新墙面接触和退回另测。便利店铺位与幼儿园两项材质仍待核，原因见[证据边界](道路与西区建模.md#证据边界)。
- 采集主种子图 826 张、第二种子图 136 张、分区图 125 张、动作帧 711 张、路线帧 328 张、补拍 184 张、中性投影 690 张。074 的旧采样点落在校正后的食堂内，113 起点仍无支撑，两个起点缺玩家图。028、063、070、114、116 仍有起点偏移。保留原机位及缺口。
- 模型选区交并比达标 **538 / 690**，比对照减少 38。变化在 021、048、062、064、074、088、091、092、093、111、112。新楼体、街路、山坡和相邻植被使投影偏离旧模型。原投影基准未改，差异单列。
- 加载优化后重新采集，3,000 张图和 287 份动作及汇总文件与优化前逐文件摘要相同。两次评分相同，仅最后一次进入发布检查。

## 第二轮室外改进

[七座门厅与五组屋面构件](园区建模.md) · [同口径对照](9bdea89323f5-v3/README.md) · [第二轮逐地点复核](dc6407486314/README.md) · [70 档复测](70档复测.md)

| 版本                       | 证据口径 | 通过 / 1,380 | 保守分 | 证据覆盖率 | 测试覆盖率 | 关键阻断 |
| -------------------------- | -------- | -----------: | -----: | ---------: | ---------: | -------- |
| 60 档原报告 9bdea89323f5   | v2       |          925 | 67.029 |    84.275% |    82.826% | 无       |
| 60 档同版复测 9bdea89323f5 | v3       |          926 | 67.101 |    84.348% |    82.971% | 无       |
| 第二轮 dc6407486314        | v3       |          975 | 70.652 |    84.348% |    82.609% | 无       |

[第三次证据复核](../../test/supplements/v3/证据复核.json)保留 v2，并撤回 004 双手在胸前的判据依据。照片上铜像一手在腰边。厦大新闻网的航拍补足 007、008 各一处窗墙颜色，游戏均未通过。保留前一版机位，在 49 个地点共提供 [82 张局部视图的机位](../../test/supplements/v3/补充视角.json)。同一版游戏多确认了镜池的旗杆倒影，仅计作观测变化。校区 2023 年的[示意图](../resources/校方地图/学工部示意图.json)没有逐楼标注，不用于改写楼号。

| 每维 276 项     | 结构 | 材质 | 环境 | 交互 | 空间 |
| --------------- | ---: | ---: | ---: | ---: | ---: |
| 60 档同口径通过 |  183 |   80 |  202 |  205 |  256 |
| 第二轮通过      |  195 |   99 |  217 |  205 |  259 |
| 变化            |  +12 |  +19 |  +15 |    0 |   +3 |

同一口径共新增 50 项，47 项来自失败项，3 项来自待核。109 北侧花坛独立底缘由通过改为待核。净增 **49 项，3.551 分**。本次只越过 70 档，距 75 档还差 60 项。证据索引中仍有 216 项无依据，另有 24 项因遮挡、实景指向存疑等未确认，均为零分。若现有来源全部有效且逐项通过，分数上限为 84.348。材质一项缺证 164，实际可核程度最低。

镜池岸边、广场南北花坛展开二次核对。J04-04 中两个红色长条实际是标语座。J04-01 证实了碑前金字和碑座分层盆栽，未能证明两侧独立花坛的完整布置。南侧的成排花盆和花台高度、北侧的红盆颜色和底缘等按待核处理。两侧可通行的空隙及实体阻挡另用动作复核。勤业北端长翼更改园区标注并接通步行道，楼体未搬动，043 结构 01 与 123 空间 01 仍失败。

两版沿用相同的 827 张场景及玩家图、137 张另一种子视图、125 张区域图、716 张动作帧、328 张路线帧、690 张中性投影和 82 张补拍的采样规则。113 的玩家视角仍无支撑。028、061、063、070、114、116 的起点偏移仍在。231 组回放能到达并返回。205 个单项动作与 R01 至 R03 通过沿途复查。R04 至 R10 未通过，特别是 R08 经过湖面，R09 遇楼翼与围网，R10 遇公寓。保留这些失败，未改动轨迹或关闭碰撞。

模型轮廓交并比达标 576 / 690，较上轮少 84。新增差异来自 004、023、024、037 至 042、046、047、058、084、124、125 及 127 至 138。中性视图包含邻接地物，新增门厅、坡顶、山墙、斜架和地表等会改变投影。全部保留原对照图和差异，不用这部分分数触发发布。

## 第一轮室外改进

| 运行版本                                           | 证据口径    | 通过 / 1,380 | 保守分 | 证据覆盖率 | 测试覆盖率 | 关键阻断        |
| -------------------------------------------------- | ----------- | -----------: | -----: | ---------: | ---------: | --------------- |
| [玩家正式版 afe80107](afe801074ef6/README.md)      | v1 首测口径 |          724 | 52.464 |    84.638% |    83.188% | 006/交互02、R03 |
| [同一正式版复算](afe801074ef6-v2/README.md)        | v2          |          722 | 52.319 |    84.275% |    82.826% | 006/交互02、R03 |
| [分包故障版 073ac3e554aa](073ac3e554aa/README.md)  | v2          |          925 | 67.029 |    84.275% |    82.826% | 无              |
| [分包修复版 bc68f4dc3f17](bc68f4dc3f17/README.md)  | v2          |          925 | 67.029 |    84.275% |    82.826% | 无              |
| [60 档正式版 9bdea89323f5](9bdea89323f5/README.md) | v2          |          925 | 67.029 |    84.275% |    82.826% | 无              |

[60 档复测记录](60档复测.md)对照冷启动、操作、流量、复访缓存、CPU、存档与后台恢复。9bdea89323f5 在几何组装时并行解码初始贴图，并收拢了部分必需模块。重新取证后，2,847 对画面和 287 对轨迹文件与 bc68f4dc3f17 一致。

073ac3e554aa 的打包产物存在静态导入环，Chrome 无法进入游戏，禁止发布。修复版 bc68f4dc3f17 加入分包检查并重跑取证。两次共对照 2,847 对图像和 287 对轨迹文件，逐字节一致。修复版通过 103 项服务测试、41 项 Chrome 回归及 1 项 iPhone 17 模拟器 Safari 测试。一次限速触屏冷启动耗时 2,340 毫秒，超过 2,000 毫秒门槛，暂缓发布。

首轮改进在相同证据下净增 203 项，保守分提高 14.710 分。首轮达到 60 档，当时距 70 档的 966 项还差 41 项。分档只决定发布资格的一部分。版本号为游戏输入文件的 SHA-256 前十二位，完整摘要在[取证文件](9bdea89323f5/取证.json)。关键路线按步行验收，R03 桥间有两段经过草地，六跨均走桥面。其余七条路线的沿途设施、转弯或运动尚有缺口，仍计失败。

[首版索引原件](../../test/supplements/v1/冻结索引.json)的所有字段保持原样。[现行索引](../../test/dataset/索引.json)在 v2 中追加了[后勤设施图集](../resources/校园风光/后勤设施图集.json)的 94 条校方实拍信息。v2 按[九项复核](../../test/supplements/v2/证据复核.json)撤回七项不充分证据，其中两项旧版曾判通过。另补两条可定位到同一属性的证据。新旧清单都保留原判据、690 个模型机位、276 个动作和 10 条路线。图集只用于复核，客户端不包含校方原图。未从生成图或白模取得现实得分。

改进版重新取样 827 张主视图、137 张第二种子玩家视图、125 张区域图、716 张动作帧、328 张沿途帧与 690 张中性投影。[新增 24 张局部视角](../../test/supplements/v2/补充视角.json)只用于解除遮挡。113 玩家起点仍无支撑。028、061、063、070、114、116 附近落脚偏差分别是 6、3.75、2.25、4.5、2.25、2.25 游戏米。231 组回放能走到并返回，其中 205 个动作和 3 条跨地点路线同时通过沿途复核。

[七处白模与建模依据](室外建模.md)及道路、连廊、桥面、树池、球场和登山阶梯改变了部分旧模型轮廓。旧投影的交并比达到 0.98 的有 660 / 690。差异位于 030（5）、033（5）、065（2）、066（4）、073（1）、078（1）、082（4）、105（5）、107（2）、111（1）。保留所有差异，未用新画面替换对照图。仍缺证 217 项，其中材质 166、结构 42、空间 5、环境 2、交互 2。另有证据但待核 20 项。即使已获证的条件全部通过，现有证据上限也只有 84.275 分。

## 正式版复测

2026 年 12 月 24 日 16:51 UTC，Playwright Extension 读取的[线上版本](afe801074ef6/正式版.json)变为 afe801074ef6786ef36bef436ba66aebb2c070c5。校区编号 377509，健康状态正常。此版引入校区切换、短屏布局以及切换菜单开启时的移动暂停。工作站按新提交隔离安装和构建，24 个入口资源全部匹配，原有 66 项测试通过，客户端最大单文件 96,048 字节。

[首轮改进前正式版逐地点复测](afe801074ef6/README.md)使用冻结 v1。重新采集 827 张主视图、137 张第二种子视图、125 张分区图、712 张动作帧、272 张路线帧及 690 张中性模型投影。逐文件 SHA-256 与首测全部相同。286 组轨迹、汇总和逐地点取证摘要完全一致，因此对照原图逐项沿用相同画面和动作判定。保守分仍为 **52.464**，两项关键阻断仍在。该结果仅覆盖室外场景和移动，菜单操作另测。

## 首测存档

2026 年 12 月 24 日 15:33 UTC 复核 [漳州站](https://world-xmu-zhangzhou.leikunx.com/)，版本 4adb55033a8dab8c518b4645266f858c07765bc9，服务正常，校区 377509。首次查询的 01b49442 在采样前已被替换。两版的世界模块与首版模型投影所用代码一致，入口脚本有变化。基线采用后一次线上提交。改动前本机 1a40adb4 的漳州运行代码与该提交一致，不重复计分。

通过 Playwright Extension 核对线上版本、健康状态和资源标识。在工作站按同一 Git 提交隔离构建并复测，入口列出的 24 个资源名全部对应。逐地点采样使用该提交的游戏渲染器和实际移动代码。网站上的玩家存档未参与。复测依据包括版本、运行条件、每处截图组与动作轨迹的 SHA-256、逐项判断、原始判据和缺证记录。摘要用于核对已有采样，重新运行时须复查画面，不能直接继承旧版本通过项。

**52.464 分**，724 项通过，424 项失败，212 项缺证，20 项暂时无法判定。1,380 项中已测 1,148 项，已测部分通过率 63.066%。首档 60 分须通过 828 项。关键阻断为 006 连廊横穿和 R03 湖畔往返。旧版沙盘对插画颜色的 94.304% 仅作历史参考。

## 资料和范围

- 原 50 条校园风光索引迁至 [共享资料](../resources/校园风光/照片索引.json)，保留照片编号、原链接与游戏说明的对应关系，补入摘要、日期与用途。去除了失效的 Python 字节码和上次运行的测试状态。旧测绘网格和两级哈希表仍由地面分类与回归工具读取，保留原路径。保留创作工程、历史验证记录和未能定位的来源。
- 通过 Playwright Extension 逐页复核校区风光、[嘉庚学院图集](../resources/校园风光/嘉庚学院图集.json)、[校区平面图](../resources/校方地图/平面图配准.json)及校方地图。地图以 377509 单校区为界。18 级 112 张、19 级 398 张瓦片与原哈希表逐一相符。无再分发许可的原图仅在本机核对，仓库只存来源与观察记录。上传日期、访问日期和拍摄日期分开。
- [相对坐标](../../test/dataset/坐标系统.json)以游戏米为单位，+X 向北，+Z 向东。[平面图](../resources/校方地图/平面图配准.json)33 个独立检查点的中心偏差中位约 8.69 米，P90 约 20.97 米，最大约 67.24 米。建筑组范围与图上中心存在差异，不作测绘精度承诺。平面图、斜图与实拍年份冲突时分别保留，动作起点或转向属于复测位置，不证明实际准入或道路宽度。
- 冻结版本为漳州室外-20261224-v1，138 处、8 种角色、16 个日常场景假设、10 条跨地点路线，另存 [12 个候选地点](../../test/dataset/候选地点.json) 和 [2 条候选路线](../../test/dataset/候选路线.json)。地块中已有模型与目标实物可能不同。每处五个独立正交机位都是 C 级模型对照，690 个机位不等于实拍覆盖。候选不参与首版分母。
- 属性按 S 实测、A 可定位的实拍、B 校方图文、C 原模型、D 推测、E 未知区分。分源反查可打开各地点的 01-真实资料。修订只追加有依据的版本和理由。缺证项需为原属性补证，不能删项、调低要求或把新场景倒填为参考图。

## 复测与计分

下列采样数量对应首测，后续各轮的缺失机位、补拍和轨迹帧数分别记录在上方。浏览器 Chrome 159.0.8154.113，1152 × 720，DPR 1，日间，时间固定为 0，关闭预取。主种子 517 的 827 张图含 690 张场景方向图和 137 张玩家图。113 南侧便桥无法落脚，保留缺失。028、061、063、070、114 的玩家视角由引擎在附近找到落点，位移见取证文件，不能证明原起点可达。941 的玩家视角用于检查另一组植被。16 个大区域补拍 125 张分区图。相机和光线不能与实拍精确配准时，仅按原先明确的相对关系、色带和可见造型核验，远处遮挡保留待核。

276 条动作及 10 条路线各用两个种子，从起点开始以 60 Hz 调用玩家移动、支撑与碰撞逻辑。只有起点允许放置角色。主种子另抽取 712 帧动作、272 帧路线画面，逐帧对应轨迹时间和眼位。空地可行走而缺少所验桥面、台阶、场线或入口的用例判失败。操控、读档、性能、手机和发布另行执行。参考投影采用固定的中性光和遮罩，交并比阈值为 0.98，仅作原模型回归。

在服务目录使用 Bun 1.4.2。已保存的报告可直接重算，完整 JSON 中含每条原文、等级、来源、状态与证据摘要。不指定 `--dir` 时返回最初留存的正式站报告。

```sh
bun run fidelity:check
bun run fidelity:report
bun run fidelity:report --format full
bun run fidelity:report --dir not-code/现实复核/afe801074ef6-v2
bun run fidelity:report --dir not-code/现实复核/073ac3e554aa
bun run fidelity:report --dir not-code/现实复核/bc68f4dc3f17
bun run fidelity:report --dir not-code/现实复核/9bdea89323f5
bun run fidelity:report --dir not-code/现实复核/9bdea89323f5-v3
bun run fidelity:report --dir not-code/现实复核/dc6407486314
bun run fidelity:report --dir not-code/现实复核/dc6407486314-v4
bun run fidelity:report --dir not-code/现实复核/401cf5b1cff9
bun run fidelity:report --dir not-code/现实复核/0c6ecc94d9a5
bun run fidelity:report --dir not-code/现实复核/0c6ecc94d9a5-v5
bun run fidelity:report --dir not-code/现实复核/1442f7814abb
bun run fidelity:report --dir not-code/现实复核/0c6ecc94d9a5-v5.1
bun run fidelity:report --dir not-code/现实复核/681c1571fcf2
bun run fidelity:report --dir not-code/现实复核/a5e92dba0b2a
bun run fidelity:report --dir not-code/现实复核/1bc4468e328f
bun run fidelity:report --dir not-code/现实复核/4b09ab5fd489
bun source-code/frontend-web-ux/tests/fidelity/source-digest.ts
bun test source-code/frontend-web-ux/tests/fidelity
```

在临时目录重采样。历史版本先在工作站准备同一提交的独立服务和锁定依赖，设置 target 为该服务绝对路径。运行脚本始终使用本服务的冻结清单。revision 为已核实的 Git 提交或运行源码摘要。

```sh
run=$(mktemp -d)
export WORLD_XMU_DATA_DIRECTORY="$run/saves/siming"
export WORLD_XMU_ZHANGZHOU_DATA_DIRECTORY="$run/saves/zhangzhou"
target="$PWD"
revision=$(bun source-code/frontend-web-ux/tests/fidelity/source-digest.ts "$target" | bun -e 'console.log((await Bun.stdin.json()).revision)')
bun run fidelity:replay --service "$target" --out "$run/contacts-review"
bun run fidelity:views --service "$target" --out "$run/player-review"
bun run fidelity:views --service "$target" --out "$run/player-stress-review" --views player --seed 941
bun run fidelity:views --service "$target" --out "$run/sections-review" --sections
bun run fidelity:views --service "$target" --out "$run/extras-review" --supplement
bun run fidelity:views --service "$target" --out "$run/trails-review" --trails "$run/contacts-review"
bun run fidelity:views --service "$target" --out "$run/actions-review" --trails "$run/contacts-review" --actions
bun run fidelity:models --service "$target" --out "$run/studio-review"
bun run fidelity:receipts --input "$run" --tag review --revision "$revision" > "$run/取证.json"
```

历史 v1 复跑时跳过增补机位。默认补拍和取证使用 v5.1。重跑 v2 至 v5 的历史记录时，补拍和取证两步都传入对应的 `--edition`，使用归档时的运行源码摘要，再把同版的 `证据版本.json` 复制到新目录，重算时核对登记摘要。增补机位的每张原始画面都通过 PNG 哈希校验，相机与每组摘要也参与核对。在新目录结合证据填写复核.tsv 与路线.tsv。逐地点四列分别是地点、结构材质环境空间各两项、交互两项和说明，逐路线三列为路线、判定和说明。用 + 表示通过，x 表示失败，? 表示待核，- 表示缺证。重新运行以下命令，确保被判通过的动作具有两组成功往返记录。

```sh
bun run fidelity:report --dir "$run" --format markdown
bun run fidelity:report --dir "$run" --format rows > "$run/结果.json"
bun ../../.agents/skills/world-verify-and-refine/scripts/score.mjs "$run/结果.json"
bun ../../.agents/skills/world-build-test-dataset/scripts/check.mjs test/dataset
bun ../../.agents/skills/world-verify-test-dataset/scripts/audit.mjs . --strict
```

技能通用评分器按可验等级和已测项输出，未测完时可返回空值。上线用五个维度各 276 项的保守分等权平均，比较时使用未舍入分数。模型投影、候选和路线检查均不额外加分。

## 分档与发布

上线档位依次为 60、70、75、80、85、87、90、91、92、93、94、95、96、97、98、99、99.1、99.2、99.3、99.4、99.5、99.6、99.7、99.8、99.9。一次跨档全部登记，一个实质版本只发布最高新档一次。达到 99.9 至少需要 1,379 项通过。

发布前另核关键动作和路线、沿途设施、存档、碰撞、构建、按需加载与性能。上线仅针对漳州服务，记录本机验证、Git 推送、激活、线上复验和回滚版本。改进前的正式版低于首档，保留原版本与首测结果。

## 逐地点对照

每处固定检查 10 项。点地点名查看原始资料与机位，点通过数查看该版复测。地点页保留首测时的证据状态，本表两版均按 v5.1 补证和勘误。实测失败、待核、缺证之和等于该处还未通过的项数。模型投影单独统计。

| 地点                                                                                                 |                                75 档对照 |                           80 档候选 | 变化 | 失败 | 待核 | 缺证 |
| ---------------------------------------------------------------------------------------------------- | ---------------------------------------: | ----------------------------------: | ---: | ---: | ---: | ---: |
| <a id="zz-001"></a>[001-正大门](../../test/dataset/001-正大门/README.md)                             |  [9](0c6ecc94d9a5-v5.1/README.md#zz-001) |  [9](4b09ab5fd489/README.md#zz-001) |    0 |    0 |    1 |    0 |
| <a id="zz-002"></a>[002-镜池](../../test/dataset/002-镜池/README.md)                                 |  [9](0c6ecc94d9a5-v5.1/README.md#zz-002) |  [9](4b09ab5fd489/README.md#zz-002) |    0 |    0 |    1 |    0 |
| <a id="zz-003"></a>[003-图书馆](../../test/dataset/003-图书馆/README.md)                             |  [9](0c6ecc94d9a5-v5.1/README.md#zz-003) |  [9](4b09ab5fd489/README.md#zz-003) |    0 |    0 |    1 |    0 |
| <a id="zz-004"></a>[004-陈嘉庚铜像](../../test/dataset/004-陈嘉庚铜像/README.md)                     |  [9](0c6ecc94d9a5-v5.1/README.md#zz-004) |  [9](4b09ab5fd489/README.md#zz-004) |    0 |    0 |    0 |    1 |
| <a id="zz-005"></a>[005-嘉庚广场](../../test/dataset/005-嘉庚广场/README.md)                         | [10](0c6ecc94d9a5-v5.1/README.md#zz-005) | [10](4b09ab5fd489/README.md#zz-005) |    0 |    0 |    0 |    0 |
| <a id="zz-006"></a>[006-图书馆至四号楼连廊](../../test/dataset/006-图书馆至四号楼连廊/README.md)     |  [6](0c6ecc94d9a5-v5.1/README.md#zz-006) |  [6](4b09ab5fd489/README.md#zz-006) |    0 |    0 |    0 |    4 |
| <a id="zz-007"></a>[007-主楼群1号楼](../../test/dataset/007-主楼群1号楼/README.md)                   |  [9](0c6ecc94d9a5-v5.1/README.md#zz-007) | [10](4b09ab5fd489/README.md#zz-007) |   +1 |    0 |    0 |    0 |
| <a id="zz-008"></a>[008-主楼群2号楼](../../test/dataset/008-主楼群2号楼/README.md)                   |  [9](0c6ecc94d9a5-v5.1/README.md#zz-008) | [10](4b09ab5fd489/README.md#zz-008) |   +1 |    0 |    0 |    0 |
| <a id="zz-009"></a>[009-主楼群4号楼](../../test/dataset/009-主楼群4号楼/README.md)                   |  [9](0c6ecc94d9a5-v5.1/README.md#zz-009) |  [9](4b09ab5fd489/README.md#zz-009) |    0 |    0 |    0 |    1 |
| <a id="zz-010"></a>[010-主楼群5号楼](../../test/dataset/010-主楼群5号楼/README.md)                   |  [9](0c6ecc94d9a5-v5.1/README.md#zz-010) |  [9](4b09ab5fd489/README.md#zz-010) |    0 |    0 |    0 |    1 |
| <a id="zz-011"></a>[011-图书馆前台阶](../../test/dataset/011-图书馆前台阶/README.md)                 |  [8](0c6ecc94d9a5-v5.1/README.md#zz-011) |  [9](4b09ab5fd489/README.md#zz-011) |   +1 |    0 |    0 |    1 |
| <a id="zz-012"></a>[012-栖霞湖](../../test/dataset/012-栖霞湖/README.md)                             |  [9](0c6ecc94d9a5-v5.1/README.md#zz-012) | [10](4b09ab5fd489/README.md#zz-012) |   +1 |    0 |    0 |    0 |
| <a id="zz-013"></a>[013-湖畔荷塘](../../test/dataset/013-湖畔荷塘/README.md)                         |  [8](0c6ecc94d9a5-v5.1/README.md#zz-013) |  [8](4b09ab5fd489/README.md#zz-013) |    0 |    0 |    1 |    1 |
| <a id="zz-014"></a>[014-水上音乐广场](../../test/dataset/014-水上音乐广场/README.md)                 |  [7](0c6ecc94d9a5-v5.1/README.md#zz-014) |  [8](4b09ab5fd489/README.md#zz-014) |   +1 |    2 |    0 |    0 |
| <a id="zz-015"></a>[015-公共教学楼1号楼](../../test/dataset/015-公共教学楼1号楼/README.md)           |  [6](0c6ecc94d9a5-v5.1/README.md#zz-015) |  [9](4b09ab5fd489/README.md#zz-015) |   +3 |    0 |    1 |    0 |
| <a id="zz-016"></a>[016-理工大楼](../../test/dataset/016-理工大楼/README.md)                         |  [6](0c6ecc94d9a5-v5.1/README.md#zz-016) | [10](4b09ab5fd489/README.md#zz-016) |   +4 |    0 |    0 |    0 |
| <a id="zz-017"></a>[017-人文大楼](../../test/dataset/017-人文大楼/README.md)                         |  [7](0c6ecc94d9a5-v5.1/README.md#zz-017) | [10](4b09ab5fd489/README.md#zz-017) |   +3 |    0 |    0 |    0 |
| <a id="zz-018"></a>[018-经管大楼](../../test/dataset/018-经管大楼/README.md)                         |  [9](0c6ecc94d9a5-v5.1/README.md#zz-018) | [10](4b09ab5fd489/README.md#zz-018) |   +1 |    0 |    0 |    0 |
| <a id="zz-019"></a>[019-生化大楼](../../test/dataset/019-生化大楼/README.md)                         | [10](0c6ecc94d9a5-v5.1/README.md#zz-019) | [10](4b09ab5fd489/README.md#zz-019) |    0 |    0 |    0 |    0 |
| <a id="zz-020"></a>[020-学生活动中心](../../test/dataset/020-学生活动中心/README.md)                 |  [8](0c6ecc94d9a5-v5.1/README.md#zz-020) |  [8](4b09ab5fd489/README.md#zz-020) |    0 |    2 |    0 |    0 |
| <a id="zz-021"></a>[021-中区食堂](../../test/dataset/021-中区食堂/README.md)                         |  [5](0c6ecc94d9a5-v5.1/README.md#zz-021) |  [6](4b09ab5fd489/README.md#zz-021) |   +1 |    2 |    0 |    2 |
| <a id="zz-022"></a>[022-中区超市](../../test/dataset/022-中区超市/README.md)                         |  [0](0c6ecc94d9a5-v5.1/README.md#zz-022) |  [6](4b09ab5fd489/README.md#zz-022) |   +6 |    0 |    0 |    4 |
| <a id="zz-023"></a>[023-丰庭园区](../../test/dataset/023-丰庭园区/README.md)                         | [10](0c6ecc94d9a5-v5.1/README.md#zz-023) | [10](4b09ab5fd489/README.md#zz-023) |    0 |    0 |    0 |    0 |
| <a id="zz-024"></a>[024-若谷园区](../../test/dataset/024-若谷园区/README.md)                         |  [8](0c6ecc94d9a5-v5.1/README.md#zz-024) |  [8](4b09ab5fd489/README.md#zz-024) |    0 |    1 |    0 |    1 |
| <a id="zz-025"></a>[025-翠湖](../../test/dataset/025-翠湖/README.md)                                 |  [8](0c6ecc94d9a5-v5.1/README.md#zz-025) |  [8](4b09ab5fd489/README.md#zz-025) |    0 |    0 |    1 |    1 |
| <a id="zz-026"></a>[026-北区田径场](../../test/dataset/026-北区田径场/README.md)                     |  [7](0c6ecc94d9a5-v5.1/README.md#zz-026) |  [7](4b09ab5fd489/README.md#zz-026) |    0 |    0 |    1 |    2 |
| <a id="zz-027"></a>[027-风雨球馆](../../test/dataset/027-风雨球馆/README.md)                         |  [7](0c6ecc94d9a5-v5.1/README.md#zz-027) |  [8](4b09ab5fd489/README.md#zz-027) |   +1 |    0 |    0 |    2 |
| <a id="zz-028"></a>[028-游泳馆](../../test/dataset/028-游泳馆/README.md)                             |  [7](0c6ecc94d9a5-v5.1/README.md#zz-028) |  [8](4b09ab5fd489/README.md#zz-028) |   +1 |    2 |    0 |    0 |
| <a id="zz-029"></a>[029-北区东侧球场](../../test/dataset/029-北区东侧球场/README.md)                 |  [7](0c6ecc94d9a5-v5.1/README.md#zz-029) |  [7](4b09ab5fd489/README.md#zz-029) |    0 |    1 |    0 |    2 |
| <a id="zz-030"></a>[030-北区西侧球场](../../test/dataset/030-北区西侧球场/README.md)                 |  [7](0c6ecc94d9a5-v5.1/README.md#zz-030) |  [9](4b09ab5fd489/README.md#zz-030) |   +2 |    0 |    0 |    1 |
| <a id="zz-031"></a>[031-中区篮球场](../../test/dataset/031-中区篮球场/README.md)                     | [10](0c6ecc94d9a5-v5.1/README.md#zz-031) | [10](4b09ab5fd489/README.md#zz-031) |    0 |    0 |    0 |    0 |
| <a id="zz-032"></a>[032-中区网球场](../../test/dataset/032-中区网球场/README.md)                     |  [8](0c6ecc94d9a5-v5.1/README.md#zz-032) | [10](4b09ab5fd489/README.md#zz-032) |   +2 |    0 |    0 |    0 |
| <a id="zz-033"></a>[033-高尔夫球练习场](../../test/dataset/033-高尔夫球练习场/README.md)             |  [9](0c6ecc94d9a5-v5.1/README.md#zz-033) |  [9](4b09ab5fd489/README.md#zz-033) |    0 |    0 |    0 |    1 |
| <a id="zz-034"></a>[034-北区食堂](../../test/dataset/034-北区食堂/README.md)                         |  [8](0c6ecc94d9a5-v5.1/README.md#zz-034) | [10](4b09ab5fd489/README.md#zz-034) |   +2 |    0 |    0 |    0 |
| <a id="zz-035"></a>[035-北区超市](../../test/dataset/035-北区超市/README.md)                         |  [7](0c6ecc94d9a5-v5.1/README.md#zz-035) |  [9](4b09ab5fd489/README.md#zz-035) |   +2 |    0 |    0 |    1 |
| <a id="zz-036"></a>[036-校区宾馆](../../test/dataset/036-校区宾馆/README.md)                         |  [8](0c6ecc94d9a5-v5.1/README.md#zz-036) |  [8](4b09ab5fd489/README.md#zz-036) |    0 |    0 |    0 |    2 |
| <a id="zz-037"></a>[037-芙蓉园区](../../test/dataset/037-芙蓉园区/README.md)                         | [10](0c6ecc94d9a5-v5.1/README.md#zz-037) | [10](4b09ab5fd489/README.md#zz-037) |    0 |    0 |    0 |    0 |
| <a id="zz-038"></a>[038-凌云园区](../../test/dataset/038-凌云园区/README.md)                         | [10](0c6ecc94d9a5-v5.1/README.md#zz-038) | [10](4b09ab5fd489/README.md#zz-038) |    0 |    0 |    0 |    0 |
| <a id="zz-039"></a>[039-映雪园区](../../test/dataset/039-映雪园区/README.md)                         | [10](0c6ecc94d9a5-v5.1/README.md#zz-039) | [10](4b09ab5fd489/README.md#zz-039) |    0 |    0 |    0 |    0 |
| <a id="zz-040"></a>[040-笃行园区](../../test/dataset/040-笃行园区/README.md)                         | [10](0c6ecc94d9a5-v5.1/README.md#zz-040) | [10](4b09ab5fd489/README.md#zz-040) |    0 |    0 |    0 |    0 |
| <a id="zz-041"></a>[041-囊萤园区](../../test/dataset/041-囊萤园区/README.md)                         | [10](0c6ecc94d9a5-v5.1/README.md#zz-041) | [10](4b09ab5fd489/README.md#zz-041) |    0 |    0 |    0 |    0 |
| <a id="zz-042"></a>[042-博学园区](../../test/dataset/042-博学园区/README.md)                         | [10](0c6ecc94d9a5-v5.1/README.md#zz-042) | [10](4b09ab5fd489/README.md#zz-042) |    0 |    0 |    0 |    0 |
| <a id="zz-043"></a>[043-勤业园区](../../test/dataset/043-勤业园区/README.md)                         |  [7](0c6ecc94d9a5-v5.1/README.md#zz-043) |  [7](4b09ab5fd489/README.md#zz-043) |    0 |    1 |    0 |    2 |
| <a id="zz-044"></a>[044-南区食堂、超市](../../test/dataset/044-南区食堂、超市/README.md)             |  [6](0c6ecc94d9a5-v5.1/README.md#zz-044) | [10](4b09ab5fd489/README.md#zz-044) |   +4 |    0 |    0 |    0 |
| <a id="zz-045"></a>[045-南区田径场](../../test/dataset/045-南区田径场/README.md)                     |  [8](0c6ecc94d9a5-v5.1/README.md#zz-045) |  [9](4b09ab5fd489/README.md#zz-045) |   +1 |    1 |    0 |    0 |
| <a id="zz-046"></a>[046-南安园区](../../test/dataset/046-南安园区/README.md)                         | [10](0c6ecc94d9a5-v5.1/README.md#zz-046) | [10](4b09ab5fd489/README.md#zz-046) |    0 |    0 |    0 |    0 |
| <a id="zz-047"></a>[047-南光园区](../../test/dataset/047-南光园区/README.md)                         |  [8](0c6ecc94d9a5-v5.1/README.md#zz-047) |  [9](4b09ab5fd489/README.md#zz-047) |   +1 |    1 |    0 |    0 |
| <a id="zz-048"></a>[048-幼儿园](../../test/dataset/048-幼儿园/README.md)                             |  [6](0c6ecc94d9a5-v5.1/README.md#zz-048) |  [6](4b09ab5fd489/README.md#zz-048) |    0 |    2 |    2 |    0 |
| <a id="zz-049"></a>[049-教师公寓](../../test/dataset/049-教师公寓/README.md)                         | [10](0c6ecc94d9a5-v5.1/README.md#zz-049) | [10](4b09ab5fd489/README.md#zz-049) |    0 |    0 |    0 |    0 |
| <a id="zz-050"></a>[050-西汊步桥](../../test/dataset/050-西汊步桥/README.md)                         |  [7](0c6ecc94d9a5-v5.1/README.md#zz-050) |  [7](4b09ab5fd489/README.md#zz-050) |    0 |    0 |    0 |    3 |
| <a id="zz-051"></a>[051-东汊步桥](../../test/dataset/051-东汊步桥/README.md)                         |  [7](0c6ecc94d9a5-v5.1/README.md#zz-051) |  [7](4b09ab5fd489/README.md#zz-051) |    0 |    0 |    0 |    3 |
| <a id="zz-052"></a>[052-西汊木栈一](../../test/dataset/052-西汊木栈一/README.md)                     |  [7](0c6ecc94d9a5-v5.1/README.md#zz-052) |  [7](4b09ab5fd489/README.md#zz-052) |    0 |    0 |    0 |    3 |
| <a id="zz-053"></a>[053-西汊木栈二](../../test/dataset/053-西汊木栈二/README.md)                     |  [7](0c6ecc94d9a5-v5.1/README.md#zz-053) |  [7](4b09ab5fd489/README.md#zz-053) |    0 |    0 |    0 |    3 |
| <a id="zz-054"></a>[054-西汊木栈三](../../test/dataset/054-西汊木栈三/README.md)                     |  [7](0c6ecc94d9a5-v5.1/README.md#zz-054) |  [7](4b09ab5fd489/README.md#zz-054) |    0 |    0 |    0 |    3 |
| <a id="zz-055"></a>[055-西汊木栈四](../../test/dataset/055-西汊木栈四/README.md)                     |  [7](0c6ecc94d9a5-v5.1/README.md#zz-055) |  [7](4b09ab5fd489/README.md#zz-055) |    0 |    0 |    0 |    3 |
| <a id="zz-056"></a>[056-嘉庚大道](../../test/dataset/056-嘉庚大道/README.md)                         |  [7](0c6ecc94d9a5-v5.1/README.md#zz-056) |  [8](4b09ab5fd489/README.md#zz-056) |   +1 |    2 |    0 |    0 |
| <a id="zz-057"></a>[057-至善广场](../../test/dataset/057-至善广场/README.md)                         | [10](0c6ecc94d9a5-v5.1/README.md#zz-057) | [10](4b09ab5fd489/README.md#zz-057) |    0 |    0 |    0 |    0 |
| <a id="zz-058"></a>[058-至善大道](../../test/dataset/058-至善大道/README.md)                         |  [9](0c6ecc94d9a5-v5.1/README.md#zz-058) | [10](4b09ab5fd489/README.md#zz-058) |   +1 |    0 |    0 |    0 |
| <a id="zz-059"></a>[059-南洋路](../../test/dataset/059-南洋路/README.md)                             |  [6](0c6ecc94d9a5-v5.1/README.md#zz-059) |  [6](4b09ab5fd489/README.md#zz-059) |    0 |    2 |    0 |    2 |
| <a id="zz-060"></a>[060-学人路](../../test/dataset/060-学人路/README.md)                             |  [8](0c6ecc94d9a5-v5.1/README.md#zz-060) |  [8](4b09ab5fd489/README.md#zz-060) |    0 |    0 |    0 |    2 |
| <a id="zz-061"></a>[061-南侨路](../../test/dataset/061-南侨路/README.md)                             |  [9](0c6ecc94d9a5-v5.1/README.md#zz-061) |  [9](4b09ab5fd489/README.md#zz-061) |    0 |    0 |    0 |    1 |
| <a id="zz-062"></a>[062-凌波路](../../test/dataset/062-凌波路/README.md)                             |  [7](0c6ecc94d9a5-v5.1/README.md#zz-062) |  [7](4b09ab5fd489/README.md#zz-062) |    0 |    2 |    0 |    1 |
| <a id="zz-063"></a>[063-栖霞路](../../test/dataset/063-栖霞路/README.md)                             |  [6](0c6ecc94d9a5-v5.1/README.md#zz-063) |  [6](4b09ab5fd489/README.md#zz-063) |    0 |    2 |    0 |    2 |
| <a id="zz-064"></a>[064-自强大道](../../test/dataset/064-自强大道/README.md)                         |  [6](0c6ecc94d9a5-v5.1/README.md#zz-064) |  [6](4b09ab5fd489/README.md#zz-064) |    0 |    4 |    0 |    0 |
| <a id="zz-065"></a>[065-至善亭](../../test/dataset/065-至善亭/README.md)                             | [10](0c6ecc94d9a5-v5.1/README.md#zz-065) | [10](4b09ab5fd489/README.md#zz-065) |    0 |    0 |    0 |    0 |
| <a id="zz-066"></a>[066-至善亭登山阶梯](../../test/dataset/066-至善亭登山阶梯/README.md)             | [10](0c6ecc94d9a5-v5.1/README.md#zz-066) | [10](4b09ab5fd489/README.md#zz-066) |    0 |    0 |    0 |    0 |
| <a id="zz-067"></a>[067-至善大道湖上通道](../../test/dataset/067-至善大道湖上通道/README.md)         |  [7](0c6ecc94d9a5-v5.1/README.md#zz-067) |  [7](4b09ab5fd489/README.md#zz-067) |    0 |    0 |    0 |    3 |
| <a id="zz-068"></a>[068-月亮桥](../../test/dataset/068-月亮桥/README.md)                             |  [8](0c6ecc94d9a5-v5.1/README.md#zz-068) |  [8](4b09ab5fd489/README.md#zz-068) |    0 |    2 |    0 |    0 |
| <a id="zz-069"></a>[069-月亮桥路](../../test/dataset/069-月亮桥路/README.md)                         |  [7](0c6ecc94d9a5-v5.1/README.md#zz-069) |  [7](4b09ab5fd489/README.md#zz-069) |    0 |    2 |    0 |    1 |
| <a id="zz-070"></a>[070-翠湖路](../../test/dataset/070-翠湖路/README.md)                             |  [6](0c6ecc94d9a5-v5.1/README.md#zz-070) |  [6](4b09ab5fd489/README.md#zz-070) |    0 |    2 |    0 |    2 |
| <a id="zz-071"></a>[071-南强路](../../test/dataset/071-南强路/README.md)                             |  [7](0c6ecc94d9a5-v5.1/README.md#zz-071) |  [8](4b09ab5fd489/README.md#zz-071) |   +1 |    1 |    0 |    1 |
| <a id="zz-072"></a>[072-凌云路](../../test/dataset/072-凌云路/README.md)                             |  [8](0c6ecc94d9a5-v5.1/README.md#zz-072) |  [8](4b09ab5fd489/README.md#zz-072) |    0 |    0 |    0 |    2 |
| <a id="zz-073"></a>[073-体育路](../../test/dataset/073-体育路/README.md)                             |  [8](0c6ecc94d9a5-v5.1/README.md#zz-073) |  [8](4b09ab5fd489/README.md#zz-073) |    0 |    2 |    0 |    0 |
| <a id="zz-074"></a>[074-紫荆路](../../test/dataset/074-紫荆路/README.md)                             |  [6](0c6ecc94d9a5-v5.1/README.md#zz-074) |  [7](4b09ab5fd489/README.md#zz-074) |   +1 |    2 |    0 |    1 |
| <a id="zz-075"></a>[075-北校门](../../test/dataset/075-北校门/README.md)                             |  [7](0c6ecc94d9a5-v5.1/README.md#zz-075) |  [7](4b09ab5fd489/README.md#zz-075) |    0 |    0 |    0 |    3 |
| <a id="zz-076"></a>[076-南校门](../../test/dataset/076-南校门/README.md)                             |  [7](0c6ecc94d9a5-v5.1/README.md#zz-076) |  [7](4b09ab5fd489/README.md#zz-076) |    0 |    0 |    0 |    3 |
| <a id="zz-077"></a>[077-敬贤门](../../test/dataset/077-敬贤门/README.md)                             |  [7](0c6ecc94d9a5-v5.1/README.md#zz-077) |  [7](4b09ab5fd489/README.md#zz-077) |    0 |    0 |    0 |    3 |
| <a id="zz-078"></a>[078-五人制足球场](../../test/dataset/078-五人制足球场/README.md)                 |  [7](0c6ecc94d9a5-v5.1/README.md#zz-078) |  [7](4b09ab5fd489/README.md#zz-078) |    0 |    1 |    0 |    2 |
| <a id="zz-079"></a>[079-棒球场](../../test/dataset/079-棒球场/README.md)                             |  [9](0c6ecc94d9a5-v5.1/README.md#zz-079) |  [9](4b09ab5fd489/README.md#zz-079) |    0 |    1 |    0 |    0 |
| <a id="zz-080"></a>[080-南区排球场](../../test/dataset/080-南区排球场/README.md)                     |  [7](0c6ecc94d9a5-v5.1/README.md#zz-080) |  [7](4b09ab5fd489/README.md#zz-080) |    0 |    1 |    0 |    2 |
| <a id="zz-081"></a>[081-射艺场](../../test/dataset/081-射艺场/README.md)                             |  [7](0c6ecc94d9a5-v5.1/README.md#zz-081) |  [8](4b09ab5fd489/README.md#zz-081) |   +1 |    0 |    0 |    2 |
| <a id="zz-082"></a>[082-网球馆](../../test/dataset/082-网球馆/README.md)                             |  [8](0c6ecc94d9a5-v5.1/README.md#zz-082) |  [8](4b09ab5fd489/README.md#zz-082) |    0 |    2 |    0 |    0 |
| <a id="zz-083"></a>[083-南强广场](../../test/dataset/083-南强广场/README.md)                         |  [8](0c6ecc94d9a5-v5.1/README.md#zz-083) |  [9](4b09ab5fd489/README.md#zz-083) |   +1 |    0 |    1 |    0 |
| <a id="zz-084"></a>[084-南区篮球场](../../test/dataset/084-南区篮球场/README.md)                     |  [7](0c6ecc94d9a5-v5.1/README.md#zz-084) |  [8](4b09ab5fd489/README.md#zz-084) |   +1 |    0 |    0 |    2 |
| <a id="zz-085"></a>[085-中区林间花园](../../test/dataset/085-中区林间花园/README.md)                 |  [7](0c6ecc94d9a5-v5.1/README.md#zz-085) |  [7](4b09ab5fd489/README.md#zz-085) |    0 |    2 |    0 |    1 |
| <a id="zz-086"></a>[086-南光路](../../test/dataset/086-南光路/README.md)                             |  [5](0c6ecc94d9a5-v5.1/README.md#zz-086) |  [8](4b09ab5fd489/README.md#zz-086) |   +3 |    2 |    0 |    0 |
| <a id="zz-087"></a>[087-桂花山路](../../test/dataset/087-桂花山路/README.md)                         |  [6](0c6ecc94d9a5-v5.1/README.md#zz-087) |  [6](4b09ab5fd489/README.md#zz-087) |    0 |    2 |    0 |    2 |
| <a id="zz-088"></a>[088-隧道](../../test/dataset/088-隧道/README.md)                                 |  [7](0c6ecc94d9a5-v5.1/README.md#zz-088) |  [8](4b09ab5fd489/README.md#zz-088) |   +1 |    2 |    0 |    0 |
| <a id="zz-089"></a>[089-敬贤东路](../../test/dataset/089-敬贤东路/README.md)                         |  [5](0c6ecc94d9a5-v5.1/README.md#zz-089) |  [5](4b09ab5fd489/README.md#zz-089) |    0 |    3 |    0 |    2 |
| <a id="zz-090"></a>[090-敬贤南路](../../test/dataset/090-敬贤南路/README.md)                         |  [8](0c6ecc94d9a5-v5.1/README.md#zz-090) |  [8](4b09ab5fd489/README.md#zz-090) |    0 |    0 |    0 |    2 |
| <a id="zz-091"></a>[091-敬贤西路](../../test/dataset/091-敬贤西路/README.md)                         |  [6](0c6ecc94d9a5-v5.1/README.md#zz-091) |  [6](4b09ab5fd489/README.md#zz-091) |    0 |    2 |    0 |    2 |
| <a id="zz-092"></a>[092-敬贤北路](../../test/dataset/092-敬贤北路/README.md)                         |  [6](0c6ecc94d9a5-v5.1/README.md#zz-092) |  [6](4b09ab5fd489/README.md#zz-092) |    0 |    2 |    0 |    2 |
| <a id="zz-093"></a>[093-群贤园区](../../test/dataset/093-群贤园区/README.md)                         |  [6](0c6ecc94d9a5-v5.1/README.md#zz-093) |  [6](4b09ab5fd489/README.md#zz-093) |    0 |    2 |    0 |    2 |
| <a id="zz-094"></a>[094-敬贤临街配楼](../../test/dataset/094-敬贤临街配楼/README.md)                 |  [7](0c6ecc94d9a5-v5.1/README.md#zz-094) |  [7](4b09ab5fd489/README.md#zz-094) |    0 |    0 |    0 |    3 |
| <a id="zz-095"></a>[095-生化附楼](../../test/dataset/095-生化附楼/README.md)                         |  [7](0c6ecc94d9a5-v5.1/README.md#zz-095) |  [7](4b09ab5fd489/README.md#zz-095) |    0 |    1 |    0 |    2 |
| <a id="zz-096"></a>[096-若谷园区配楼](../../test/dataset/096-若谷园区配楼/README.md)                 |  [6](0c6ecc94d9a5-v5.1/README.md#zz-096) |  [6](4b09ab5fd489/README.md#zz-096) |    0 |    0 |    0 |    4 |
| <a id="zz-097"></a>[097-一号楼至二号楼连廊](../../test/dataset/097-一号楼至二号楼连廊/README.md)     |  [7](0c6ecc94d9a5-v5.1/README.md#zz-097) |  [7](4b09ab5fd489/README.md#zz-097) |    0 |    0 |    0 |    3 |
| <a id="zz-098"></a>[098-二号楼至图书馆连廊](../../test/dataset/098-二号楼至图书馆连廊/README.md)     |  [7](0c6ecc94d9a5-v5.1/README.md#zz-098) |  [7](4b09ab5fd489/README.md#zz-098) |    0 |    0 |    0 |    3 |
| <a id="zz-099"></a>[099-四号楼至五号楼连廊](../../test/dataset/099-四号楼至五号楼连廊/README.md)     |  [7](0c6ecc94d9a5-v5.1/README.md#zz-099) |  [7](4b09ab5fd489/README.md#zz-099) |    0 |    0 |    0 |    3 |
| <a id="zz-100"></a>[100-主校门南侧林荫草坪](../../test/dataset/100-主校门南侧林荫草坪/README.md)     |  [8](0c6ecc94d9a5-v5.1/README.md#zz-100) |  [8](4b09ab5fd489/README.md#zz-100) |    0 |    1 |    0 |    1 |
| <a id="zz-101"></a>[101-主校门北侧林荫草坪](../../test/dataset/101-主校门北侧林荫草坪/README.md)     |  [7](0c6ecc94d9a5-v5.1/README.md#zz-101) |  [7](4b09ab5fd489/README.md#zz-101) |    0 |    2 |    0 |    1 |
| <a id="zz-102"></a>[102-南洋路至善大道路口](../../test/dataset/102-南洋路至善大道路口/README.md)     |  [7](0c6ecc94d9a5-v5.1/README.md#zz-102) |  [7](4b09ab5fd489/README.md#zz-102) |    0 |    1 |    0 |    2 |
| <a id="zz-103"></a>[103-至善大道南侨路口](../../test/dataset/103-至善大道南侨路口/README.md)         |  [8](0c6ecc94d9a5-v5.1/README.md#zz-103) |  [8](4b09ab5fd489/README.md#zz-103) |    0 |    0 |    0 |    2 |
| <a id="zz-104"></a>[104-至善大道体育路口](../../test/dataset/104-至善大道体育路口/README.md)         |  [9](0c6ecc94d9a5-v5.1/README.md#zz-104) |  [9](4b09ab5fd489/README.md#zz-104) |    0 |    0 |    0 |    1 |
| <a id="zz-105"></a>[105-南强路至善大道路口](../../test/dataset/105-南强路至善大道路口/README.md)     |  [8](0c6ecc94d9a5-v5.1/README.md#zz-105) |  [8](4b09ab5fd489/README.md#zz-105) |    0 |    0 |    0 |    2 |
| <a id="zz-106"></a>[106-嘉庚广场旗台](../../test/dataset/106-嘉庚广场旗台/README.md)                 | [10](0c6ecc94d9a5-v5.1/README.md#zz-106) | [10](4b09ab5fd489/README.md#zz-106) |    0 |    0 |    0 |    0 |
| <a id="zz-107"></a>[107-水上音乐广场观众席](../../test/dataset/107-水上音乐广场观众席/README.md)     |  [4](0c6ecc94d9a5-v5.1/README.md#zz-107) |  [9](4b09ab5fd489/README.md#zz-107) |   +5 |    1 |    0 |    0 |
| <a id="zz-108"></a>[108-嘉庚广场南侧花坛](../../test/dataset/108-嘉庚广场南侧花坛/README.md)         |  [4](0c6ecc94d9a5-v5.1/README.md#zz-108) |  [4](4b09ab5fd489/README.md#zz-108) |    0 |    0 |    5 |    1 |
| <a id="zz-109"></a>[109-嘉庚广场北侧花坛](../../test/dataset/109-嘉庚广场北侧花坛/README.md)         |  [5](0c6ecc94d9a5-v5.1/README.md#zz-109) |  [5](4b09ab5fd489/README.md#zz-109) |    0 |    1 |    2 |    2 |
| <a id="zz-110"></a>[110-玉兰广场](../../test/dataset/110-玉兰广场/README.md)                         |  [8](0c6ecc94d9a5-v5.1/README.md#zz-110) |  [8](4b09ab5fd489/README.md#zz-110) |    0 |    0 |    0 |    2 |
| <a id="zz-111"></a>[111-桂花山](../../test/dataset/111-桂花山/README.md)                             |  [9](0c6ecc94d9a5-v5.1/README.md#zz-111) |  [9](4b09ab5fd489/README.md#zz-111) |    0 |    0 |    1 |    0 |
| <a id="zz-112"></a>[112-北区林坡](../../test/dataset/112-北区林坡/README.md)                         |  [8](0c6ecc94d9a5-v5.1/README.md#zz-112) |  [8](4b09ab5fd489/README.md#zz-112) |    0 |    1 |    0 |    1 |
| <a id="zz-113"></a>[113-水上音乐广场南侧便桥](../../test/dataset/113-水上音乐广场南侧便桥/README.md) |  [7](0c6ecc94d9a5-v5.1/README.md#zz-113) |  [7](4b09ab5fd489/README.md#zz-113) |    0 |    2 |    0 |    1 |
| <a id="zz-114"></a>[114-水上音乐广场北侧便桥](../../test/dataset/114-水上音乐广场北侧便桥/README.md) |  [7](0c6ecc94d9a5-v5.1/README.md#zz-114) |  [7](4b09ab5fd489/README.md#zz-114) |    0 |    2 |    0 |    1 |
| <a id="zz-115"></a>[115-南侨路跨水段](../../test/dataset/115-南侨路跨水段/README.md)                 |  [6](0c6ecc94d9a5-v5.1/README.md#zz-115) |  [6](4b09ab5fd489/README.md#zz-115) |    0 |    1 |    0 |    3 |
| <a id="zz-116"></a>[116-月亮桥路跨渠段](../../test/dataset/116-月亮桥路跨渠段/README.md)             |  [5](0c6ecc94d9a5-v5.1/README.md#zz-116) |  [6](4b09ab5fd489/README.md#zz-116) |   +1 |    2 |    0 |    2 |
| <a id="zz-117"></a>[117-学人路至善大道路口](../../test/dataset/117-学人路至善大道路口/README.md)     |  [8](0c6ecc94d9a5-v5.1/README.md#zz-117) |  [8](4b09ab5fd489/README.md#zz-117) |    0 |    0 |    0 |    2 |
| <a id="zz-118"></a>[118-嘉庚大道南侨路口](../../test/dataset/118-嘉庚大道南侨路口/README.md)         |  [8](0c6ecc94d9a5-v5.1/README.md#zz-118) |  [9](4b09ab5fd489/README.md#zz-118) |   +1 |    1 |    0 |    0 |
| <a id="zz-119"></a>[119-嘉庚大道学人路口](../../test/dataset/119-嘉庚大道学人路口/README.md)         |  [8](0c6ecc94d9a5-v5.1/README.md#zz-119) |  [9](4b09ab5fd489/README.md#zz-119) |   +1 |    1 |    0 |    0 |
| <a id="zz-120"></a>[120-嘉庚大道南洋路口](../../test/dataset/120-嘉庚大道南洋路口/README.md)         |  [8](0c6ecc94d9a5-v5.1/README.md#zz-120) | [10](4b09ab5fd489/README.md#zz-120) |   +2 |    0 |    0 |    0 |
| <a id="zz-121"></a>[121-勤业1至2园区](../../test/dataset/121-勤业1至2园区/README.md)                 |  [7](0c6ecc94d9a5-v5.1/README.md#zz-121) |  [7](4b09ab5fd489/README.md#zz-121) |    0 |    0 |    0 |    3 |
| <a id="zz-122"></a>[122-勤业3至4园区](../../test/dataset/122-勤业3至4园区/README.md)                 |  [7](0c6ecc94d9a5-v5.1/README.md#zz-122) |  [7](4b09ab5fd489/README.md#zz-122) |    0 |    0 |    0 |    3 |
| <a id="zz-123"></a>[123-勤业5至7园区](../../test/dataset/123-勤业5至7园区/README.md)                 |  [5](0c6ecc94d9a5-v5.1/README.md#zz-123) |  [5](4b09ab5fd489/README.md#zz-123) |    0 |    2 |    0 |    3 |
| <a id="zz-124"></a>[124-芙蓉1至3园区](../../test/dataset/124-芙蓉1至3园区/README.md)                 |  [7](0c6ecc94d9a5-v5.1/README.md#zz-124) |  [7](4b09ab5fd489/README.md#zz-124) |    0 |    0 |    0 |    3 |
| <a id="zz-125"></a>[125-芙蓉4至5园区](../../test/dataset/125-芙蓉4至5园区/README.md)                 |  [7](0c6ecc94d9a5-v5.1/README.md#zz-125) |  [7](4b09ab5fd489/README.md#zz-125) |    0 |    0 |    0 |    3 |
| <a id="zz-126"></a>[126-凌云1园区](../../test/dataset/126-凌云1园区/README.md)                       |  [9](0c6ecc94d9a5-v5.1/README.md#zz-126) |  [9](4b09ab5fd489/README.md#zz-126) |    0 |    0 |    0 |    1 |
| <a id="zz-127"></a>[127-凌云2园区](../../test/dataset/127-凌云2园区/README.md)                       |  [8](0c6ecc94d9a5-v5.1/README.md#zz-127) |  [8](4b09ab5fd489/README.md#zz-127) |    0 |    1 |    0 |    1 |
| <a id="zz-128"></a>[128-凌云3园区](../../test/dataset/128-凌云3园区/README.md)                       |  [9](0c6ecc94d9a5-v5.1/README.md#zz-128) |  [9](4b09ab5fd489/README.md#zz-128) |    0 |    0 |    0 |    1 |
| <a id="zz-129"></a>[129-丰庭1至2园区](../../test/dataset/129-丰庭1至2园区/README.md)                 |  [7](0c6ecc94d9a5-v5.1/README.md#zz-129) |  [7](4b09ab5fd489/README.md#zz-129) |    0 |    0 |    0 |    3 |
| <a id="zz-130"></a>[130-丰庭3至5园区](../../test/dataset/130-丰庭3至5园区/README.md)                 |  [7](0c6ecc94d9a5-v5.1/README.md#zz-130) |  [7](4b09ab5fd489/README.md#zz-130) |    0 |    0 |    0 |    3 |
| <a id="zz-131"></a>[131-丰庭6至9园区](../../test/dataset/131-丰庭6至9园区/README.md)                 |  [5](0c6ecc94d9a5-v5.1/README.md#zz-131) |  [8](4b09ab5fd489/README.md#zz-131) |   +3 |    1 |    0 |    1 |
| <a id="zz-132"></a>[132-丰庭10至12园区](../../test/dataset/132-丰庭10至12园区/README.md)             |  [7](0c6ecc94d9a5-v5.1/README.md#zz-132) |  [7](4b09ab5fd489/README.md#zz-132) |    0 |    0 |    0 |    3 |
| <a id="zz-133"></a>[133-南光1至4园区](../../test/dataset/133-南光1至4园区/README.md)                 |  [8](0c6ecc94d9a5-v5.1/README.md#zz-133) |  [8](4b09ab5fd489/README.md#zz-133) |    0 |    0 |    0 |    2 |
| <a id="zz-134"></a>[134-南光5至7园区](../../test/dataset/134-南光5至7园区/README.md)                 |  [8](0c6ecc94d9a5-v5.1/README.md#zz-134) |  [8](4b09ab5fd489/README.md#zz-134) |    0 |    0 |    0 |    2 |
| <a id="zz-135"></a>[135-南光8至10园区](../../test/dataset/135-南光8至10园区/README.md)               |  [8](0c6ecc94d9a5-v5.1/README.md#zz-135) |  [8](4b09ab5fd489/README.md#zz-135) |    0 |    0 |    0 |    2 |
| <a id="zz-136"></a>[136-南光11至13园区](../../test/dataset/136-南光11至13园区/README.md)             |  [8](0c6ecc94d9a5-v5.1/README.md#zz-136) |  [8](4b09ab5fd489/README.md#zz-136) |    0 |    0 |    0 |    2 |
| <a id="zz-137"></a>[137-南安1至3园区](../../test/dataset/137-南安1至3园区/README.md)                 |  [9](0c6ecc94d9a5-v5.1/README.md#zz-137) |  [9](4b09ab5fd489/README.md#zz-137) |    0 |    0 |    0 |    1 |
| <a id="zz-138"></a>[138-南安4至7园区](../../test/dataset/138-南安4至7园区/README.md)                 |  [9](0c6ecc94d9a5-v5.1/README.md#zz-138) |  [9](4b09ab5fd489/README.md#zz-138) |    0 |    0 |    0 |    1 |
