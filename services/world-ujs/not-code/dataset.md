# 江苏大学数据集管理页

从仓库根目录使用 Bun 1.4.2 运行 `bun run --cwd services/world-ujs dataset`，浏览器打开 http://127.0.0.1:3068/ 。只在本机提供服务，结束时按 Ctrl+C。修改数据后重启。只更新候选清单用 `bun run --cwd services/world-ujs dataset:discover`。

页面提供角色、路线、等级和关键字筛选。点击点位查看资料，带加号的点可轮换相邻机位。导出按钮保存完整补证清单。管理页不随游戏发布，不从浏览器修改基准。

- 发现器只解析快速预览.html 的 data 数组，不执行其中的脚本。每个 V 编号代表原预览机位，不能直接当作独立地点。机位变更时追加版本和 SHA-256，仍需自行保留原始文件历史。删除或重用源编号须人工复核。未在预览登记的资料见审查报告。
- 候选路线和日常场景是设计假设。图中点是局部取景中心，未完成地理配准。设施清单用于逐段调查，禁止据此断言桥梁等设施存在。优先级在读取时取机位基础等级与所有关联路线中最高者。
- 真实资料逐步到位后按仓库地点规范补全正式地点、索引和路线。候选与正式记录单独统计。请勿将未知日期改为文件修改日期或把模型参考图标成实拍。

## 第一版模型基准

在管理页顶部选择地点和机位，点击大图检查原始尺寸。下方候选区域仍使用快速预览的取景坐标，两套坐标不能直接混用。模型地点从 [三江楼](../test/dataset/001-三江楼/README.md) 开始。001–042 是命名地点和设施，101–260 对应已有模型编号加 100，保留原编号缺口。301–304 是待定位的独立入口。模型编号不能作为实际楼号。相邻关系为平面包围盒中心距离，不能用于路径规划。

每个机位保留独立 WebP。校园俯视和重点斜视附同期环境参考。正交取景只用于几何复测。画面使用 Blender 场景网格、视口材质色和固定方向明暗，未计算精修纹理、真实阴影、透明材质或真实季节。水面、分散物体和侧视薄片的独立图可能只呈现轮廓；需配合俯视环境和原始参考核对。入口只有局部展示。模型数据、视频和图片沿用原资源使用限制；道路来源见 [原说明](resources/打开说明.txt)。

### 从原件复建到临时目录

在仓库根目录运行，传入新的空临时目录。需要 Blender 5.3.1、Bun 1.4.2、Python 和 Pillow。渲染器通过参数读取已安装 Playwright 的包，默认使用本机 Edge，可设置 CHANNEL。无需给游戏安装运行时依赖。

```powershell
$tools = "services/world-ujs/source-code/development-automation/dataset-tools"
$tmp = Join-Path ([IO.Path]::GetTempPath()) ([guid]::NewGuid().ToString())
& $env:BLENDER -b --factory-startup --disable-autoexec --python-exit-code 1 -P "$tools/extract.py" -- $tmp
bun "$tools/plan.mjs" $tmp
bun "$tools/render.mjs" $tmp services/world-xmu/package.json
python "$tools/catalog.py" $tmp
```

逐步检查退出码。目录 `$tmp/dataset` 是候选输出，先比较已有编号、差异和人工修订，再选择性合入。原件或脚本有变化时使用新目录，不复用旧图片。浏览器和驱动差异可能影响边缘像素。不要用待测游戏的画面更新基准。

```sh
bun .agents/skills/world-build-test-dataset/scripts/check.mjs services/world-ujs/test/dataset
bun .agents/skills/world-verify-test-dataset/scripts/audit.mjs services/world-ujs
```

## 学府路校区实景复测

[原版报告](验收/558e9c8a/README.md)记录现实样本和 C 级模型结果。[评分约定](../test/dataset/评分约定.json)定义口径。管理页中的地点选择器显示基线分项、实拍与校方资料、失败原因和未验证项。导出的补证清单按地点列出缺口。

原有 62 份资料均有用途。按[索引](../test/dataset/索引.json)的分类查询工程、录屏、原图、缩略图、预览代码和说明。保留原包相对路径，避免破坏预览依赖和历史摘要。新增资料集中在[校方公开资料](resources/校方公开资料/)。仅保留授权范围内的来源、检索信息、摘要和事实。实拍、卫星底图与 GIS 三维模型有不同证据等级。未获再分发许可的原图及临时抓屏不入库。

[校图候选](../test/dataset/校方地图候选.json)单独保留未确认的 53 条线索，同名或共址需人工核对。2021 年图例及体育部的设施清单还包含待核名称。两份配准试算均不得直接用于定位。核验来源时按地点目录内的资料来源编号查阅各条目，检查适用日期、方向和遮挡。即梦生成图只辅助建模。

### 补证记录

[四处入口的历史实拍](resources/校方公开资料/四处独立立面历史实拍补核-20261226.json)补查同一份校方规划。第 51 页可见老图书馆的圆窗、台阶和门前盆景。第 64 页的第一食堂与规划实拍02同图。第 71 页的三食堂和大礼堂共用前场，三食堂蓝底浅字招牌与独立模型不同。第 83 页仅部分显示水泵中心附近的橙红框架。保留原件和四处立面在各自展示空间的机位，未用年代不明的招牌或旧图中的规划建议断定现状。

[校园风光、开放日与宿舍实拍](resources/校方公开资料/校园风光与开放日实拍-20261225.json)有 25 份原图的检索信息，其中 14 份与正式地点关联。保留 11 份没有模型对应的线索，包括会议中心、勤人谷日晷和学生宿舍。结合[导览与建设进度](resources/校方公开资料/开放日与建设进度-20261225.json)区分竣工实拍、效果图和活动时段。地点为空不表示场景中没有该设施。

新增实拍覆盖了中轴、三山楼、图书馆草坪景观字和入口东池。实拍关联地点从 12 处增至 16 处。讲堂群题字在两个光照条件下亮度不同，草坪景观字位置和图注仍需配准。2026 年[开放日公告](https://www.thepaper.cn/newsDetail_forward_33366617)所附校图标示的版本是 2021 年，与既有图例同版，不重复计入。

补入[英文网校园活动与设施实拍](resources/校方公开资料/英文网校园活动与设施实拍-20261226.json)中的 13 条记录。2023、2024、2025 年的图书馆广场活动能相互印证玻璃厅、灰色墙面与铺装，近似同向的照片不重复计机位。英文网的体育馆外景与体育部原照疑似同源。运动会场地、宿舍楼号和餐厅尚未定位，室内仅作线索。

### 复现

在仓库根目录准备已构建的服务和上文抽取的临时目录，指定安装了 Playwright 及 Edge 的工作站。Python 3.10 或更新版本需安装 Pillow、NumPy、SciPy。Bun 的入口传入已安装 Playwright 的包清单路径。每次新建独立目录，将用户存档与实测文件隔离。

```powershell
$service = "services/world-ujs"
$dev = "$service/source-code/development-automation"
$tests = "$dev/tests"
$web = "$service/source-code/frontend-web-ux/tests"
$pw = "services/world-xmu/package.json"
$client = "$service/dist/client"
$run = Join-Path ([IO.Path]::GetTempPath()) ([guid]::NewGuid().ToString())
New-Item -ItemType Directory -Path $run
$env:WORLD_UJS_DATA_DIRECTORY = "$run/saves"
$env:WORLD_XMU_DATA_DIRECTORY = "$run/xmu"
python "$tests/verify-dataset.py"
python "$tests/decode-release.py" $tmp $client "$run/decoded"
bun "$dev/dataset-tools/render.mjs" "$run/decoded" $pw
python "$tests/measure-release.py" "$run/decoded"
python "$tests/measure-layout.py" "$run/decoded"
bun "$web/reference-captures.mjs" $pw $client "$run/photos"
bun "$web/walk-routes.mjs" $pw $client "$run/trips"
bun "$web/traffic.mjs" $pw $client "$run/traffic"
```

按[实拍断言](../test/dataset/断言清单.json)人工对照原图与游戏的同名机位。填入 `状态`、`实测`，未验证项附上 `理由`。保留全部预期。合并照片结果、`decoded/spatial.json`、`traffic/traffic.json` 为 UTF-8 的 `real.json` 数组。交通脚本遇到超限会返回失败，查看记录后区分已测失败与采集异常。实走检查只接收已指定路线，按键前进而不写入玩家姿态。报告工具会拒绝更改过预期或重复的记录，并保留缺测项。

```powershell
bun .agents/skills/world-verify-and-refine/scripts/score.mjs "$run/real.json"
bun "$tests/reality-report.mjs" (git rev-parse HEAD) "$run/real.json" "$run/decoded/model.json" "$run/trips/results.json" "$run/report"
```

仅在工作区与被测试的提交一致时使用 HEAD。否则先核查真实构建版本和资产摘要。报告不自动授予发布资格。新增证据时先归档旧清单和报告，重新测量原版与候选版。

[校园规划现状实拍](resources/校方公开资料/校园规划现状实拍-202004.json)收录 2020 年规划中的 19 条分区观察，涉及 18 处，另有一组未确定场地的运动场照片。以文件摘要和页码定位同版重发内容，保留近似裁图的重复关系。实拍关联地点增至 22 处。第一食堂只确认了历史入口样式，校园位置仍未标定。[图书馆馆务资料](resources/校方公开资料/图书馆概况与开放时间-20261226.json)记录三个校方页面，室内功能未纳入本次分数。

[99.7 分档验收](验收/505ba0a0/README.md)记录图书馆东侧停车带、临水台地、水湾与三江楼门廊。固定样本通过 108 / 109 项，三江楼两翼的围合关系仍被遮挡。另列 004 模型五项新增差异、十条临水用例、十一项地面与存档回归和 90 对启动测量。

[99.5 分档验收](验收/f88c63d0/README.md)记录三江楼两侧石栏、桥头路口、停车带、西坪和池北平台。原机位 107 / 109 项通过，仍待核对两翼弧廊和图书馆水岸。另列前场通行、八处停步、五条主路线与 90 对启动测量。

[99.2 分档验收](验收/8d0773e1/README.md)记录东山运动场南侧的水系、住宅和步桥，另列过水通行与分区地面加载复测。

[98 分档验收](验收/f6c2cc1a/README.md)记录体育馆屋面与立面、四条门前通道、五条双向路线、40 对加载试验和 48 对独立缓存复测。固定样本只覆盖 35 处，另列实拍得分与全校待核项。

[93 分档验收](验收/f82bce6c/README.md)记录京江跑道朝向、七片球场的位置、三条运动区路线、20 处阻挡与 78 对加载测试。

[91 分档验收](验收/2b0d59a5/README.md)记录三江楼前场六组铺装、角色首次显示和 48 对性能试验。

[90 分档验收](验收/4008d8d9/README.md)记录讲堂群题字与弧墙的实拍对照、五条路线的双向实走和 51 对性能试验。

[87 分档验收](验收/5b174dfd/README.md)记录图书馆水岸的柳树与石岸、树前净距和开放水面驾艇往返。

[85 分档验收](验收/8dae3989/README.md)记录图书馆挑檐、石材和两翼檐下通行。

[80 分档验收](验收/e6f93e46/README.md)列出了本档的对照提交、实走与冷暖启动结果。

### [70 分档验收](验收/a96503c1/README.md)的复测目录

`tests/verify-approaches.py` 接收一次运行的根目录、候选代号、一个或多个配对性能目录名。以代号 f 为例，上述命令的解码、截图、实走、报告分别使用 `model-f`、`game-f`、`trips-f`、`report-f`，同一客户端目录为 `candidate-f`，对照客户端为 `baseline`。在根目录用独立存档运行以下检查。背景测试需要工作站上的本机游戏地址和 Edge 可执行文件。使用 Playwright Extension 从二号门第一人称起步按 W，再在白模切换颜色和复访。将初始、移动、白模、沙盘、复访及异常按 `通行与性能.json` 中的扩展记录结构保存为 `extension-f.json`。

```powershell
bun "$web/stairs.mjs" $pw $client "$run/stairs-f"
bun "$web/bridge.mjs" $pw $client "$run/lanes-f-005" 005
bun "$web/bridge.mjs" $pw $client "$run/lanes-f-006" 006
bun "$web/loading.mjs" $pw "$run/baseline" $client "$run/precise-f" 3
bun "$web/loading.mjs" $pw "$run/baseline" $client "$run/precise-f2" 6 touch desktop
bun "$web/background.mjs" $edge "$localUrl/?place=005&view=first&prefetch=off" "$run/lifeF.json"
python "$tests/verify-approaches.py" $run f precise-f precise-f2
```

复核脚本比对客户端哈希、图片摘要、到达顺序、移动连续性、上下楼梯和车辆测试、冷热加载及后台恢复，不授权发布。原始截图和运行记录保留在各自工作站。需要人工检查门前近景、地标遮挡和跨年份差异。补充的 [10 条实拍观察](../test/dataset/优先路线补照.json)在独立报告中比较旧版和新版。

### 玉带河桥通行

按[玉带河桥复测](../test/dataset/玉带河桥复测.json)使用原版场景的南岸临时存档和实际键鼠输入。运行 `bun "$web/bridge.mjs" $pw $client "$run/bridge"`。行人、汽车和摩托车从南端出发，依次记录桥心、北端、返回桥心和南端。此为 C 级游戏通行测试，不能证明现场的车辆许可。

原版在引道处把桥面当作河床上方的墙，三个模式均在 Y 为 -659.32 至 -657.52 之间停止。重建地表时先采样道路和步道向上的缓坡面，以桥面为通行层检测桥墙，再用栏杆端点补齐斜向网格间隙。实际更新 1,352 个地表格点和 33 个护栏处的水面格点。原有独立机位保持不变。

### 从母版恢复几何与分面颜色

先按上文运行 `extract.py`。在根目录执行以下命令，在独立目录核对重建结果后再更新模型目录。需要 NumPy。日常构建直接读取已核对的模型数据。

```powershell
python "$tools/precision.py" $tmp "$tmp/precision"
```

`models/campus-geometry.json` 记录原始 Blender 文件、解压后的查看器数据和精度数据摘要，以及 302 个对象在查看器内的三角面范围。`models/campus-details.bin.gz` 依次保存每个顶点的平面偏移、三组分面色和题字的单精度位置。逐面验证旧网格后按出现次数匹配，包括重复面。普通平面坐标的间距从 1/30 降到 1/210，高程间距为 1/252。文字和景观字使用原始浮点坐标，避免压平笔画。颜色取自原始材质与法线的明暗计算。不会从测试基准图提色。

地块和概览使用相同的 UJS4 格式。头部记录面数、整数顶点数和浮点顶点数。每个顶点的三字节索引为零时读取新顶点增量，为 0xffffff 时读取精确位置，否则按距离复用已解码的位置。精确位置的每个坐标按 IEEE 754 单精度位模式读取。每轴以零开始，保存相邻无符号整数之差的低 32 位，按 X、Y、Z 和从低到高的字节顺序分成 12 个平面。解码时逐轴累加，再读回浮点数。沿用 UJS3 的位置编码。颜色按面独立，浮点区之后用四字节小端无符号数记录调色板大小。值为零时保留原始 R、G、B 三个字节平面。否则先存逐面索引的低字节和高字节两个平面，再存原始 RGB 三个平面，依首次出现顺序排列。构建逐点反解并检查压缩分块重组结果。浏览器只绘制尚无可见细节地块的概览面，淘汰地块时恢复。独立解码器支持原版、UJS2、UJS3 和 UJS4，复核概览分段、颜色、地块边界和全部三角面的出现次数。

### 日间天空与首次输入

用 `bun "$web/sky.mjs" $pw "$run/candidate-$tag" "$run/sky-$tag"` 检查日间照片。由夜间进入日间，暂缓照片响应，保留纯色背景。切到黄昏后才让照片返回，验证黄昏画面不变。再切回日间，检查浏览器位图解码和备用图像解码的画面、单次请求和前进按键。故意返回 404 的一组应显示提示，保留纯色天空并能移动。限速与异常试验不纳入加载计时。

### 檐下通行

有图书馆精模的版本补走两翼。先从台阶旁沿窗外走到各翼端柱前，再退回起点。与同一版本的运动轨迹一并核对高度、水面、端点、画面摘要和资产图谱。把 `$tag` 换成当次候选代号。

```powershell
bun "$web/library-canopy.mjs" $pw "$run/candidate-$tag" "$run/library-$tag"
```

### 图书馆水岸

按[水岸复测](../test/dataset/图书馆水岸复测.json)在同一构建上完成林间直行、柳树前停步和开放岸线往返，均使用单独存档。预试对开放岸线的预期与已有自动驾艇规则冲突，保留原试验及失败记录。检查脚下网格、树干净距、驾艇状态切换、运动连续性和往返终点。用 `verify-approaches.py` 复读逐帧轨迹。三条模型路线单独报告，现实样本分母仍为 109。

```powershell
bun "$web/library-shore.mjs" $pw "$run/candidate-$tag" "$run/shore-$tag"
```

[临水台地复测](../test/dataset/图书馆临水台地复测.json)另测中轴至停车带、沿岸步道、南北木台、五处阻挡及南岸驾艇。旧版水岸通过 1 / 10，首次加车后通过 9 / 10，车身投影漏掉两轮车。按车身与方格相交重烘后复测 10 / 10。保留原有三条水岸路线和固定现实样本。新增路线仅用于 C 级回归。验收时将两份输出与同一客户端的图谱和逐帧记录核对。

```powershell
bun "$web/library-shore.mjs" $pw "$run/candidate-$tag" "$run/inlet-$tag" --inlet
bun "$web/surface.mjs" $pw "$run/candidate-$tag" "$run/surface-$tag"
```

### 京江运动区

[场地重建依据](建模/README.md#京江田径场与西侧球场)记录底图、三维模型、改造公告和器材的证据边界。[场馆照片](resources/校方公开资料/体育部场馆与预约页补照-20261226.json)中的同源画面不累加视角。对照旧版时，[原有机位](../test/dataset/复测机位.json)中两个地点入口会随场地移动。所有实拍断言保持相同姿态。原模型投影沿用原件坐标和容差。无法提取轮廓时，仅在解码后的全部顶点均超出同一个裁剪平面的情况下判定不匹配，否则仍记未验证。

运行以下命令检查[田径场与球场路线](../test/dataset/京江通行复测.json)和[网面、球门及灯座](../test/dataset/京江碰撞复测.json)。使用新的独立目录。验证脚本复查实际地面、世界坐标、触发点、碰撞前的持续停步、返回与屏幕摘要。测试版和对照版应使用相同预取设置。

```powershell
bun "$web/walk-routes.mjs" $pw "$run/candidate-$tag" "$run/jj-$tag" --jingjiang
bun "$web/library-shore.mjs" $pw "$run/candidate-$tag" "$run/block-$tag" --jingjiang
```

### 体育馆西门

按[四条通道](../test/dataset/体育馆楼梯复测.json)在日间第一人称分别从广场上到西门平台再原路下楼。每条路线另试汽车和摩托车，校验阶前停步和阶上禁止上车。使用 `bun "$web/stairs.mjs" $pw "$run/candidate-$tag" "$run/stairs-gym-$tag" --gym`。保留每帧轨迹和步行的起点、平台画面。由 `verify-approaches.py` 同时核对 12 条轨迹、地面、水面、高差和横向偏离。

门前净距按解码后整排门扇、门框和拉手最靠广场的顶点建立保守界线，检查四条人行线所有帧沿门面法线的距离大于 0.1 个模型单位。第一人称近裁面为 0.09。该值仅验证模型通行，不能推算现场门距。另以构建测试对四条路线按 0.05 间隔检查碰撞格，避免漏掉平台断面。保留 `020-side` 和 `020-water` 的位置、姿态和分辨率。调整后的菜单落点 `020-first` 用于检查入口，不参与实拍评分。

### 东山水系、石阶和住宅

对照[水系建模记录](建模/README.md#东山运动场南侧水系与住宅)，在同一客户端执行[七组过水与台阶](../test/dataset/东山过水复测.json)和[三条双向路线](../test/dataset/东山连通复测.json)。前者从独立存档起步，后者从菜单落点出发。旧版起点若有变化应单列，不能把起点不同计为途中阻断。两类用例均为 C 级通行复测，另以固定的 020-water 机位对照体育部实拍。

```powershell
bun "$web/bridge.mjs" $pw "$run/candidate-$tag" "$run/cross-$tag" 028
bun "$web/walk-routes.mjs" $pw "$run/candidate-$tag" "$run/eastwalk-$tag" --east
```

构建测试从发布网格和三角面分别检查桥面、河床、水面、栏杆和路点。用 `verify-approaches.py` 重新读回两个方向的逐帧轨迹、运输方式、高差和截图摘要。游戏中的车辆测试不证明实际车道开放情况。

### 三江楼前场与池北平台

对照[建模依据](建模/README.md#三江楼前场与玉带河桥)，分别运行[路口与步道](../test/dataset/三江楼前场通行复测.json)、[停步和返回](../test/dataset/三江楼前场碰撞复测.json)、[西坪与木平台](../test/dataset/西坪与平台通行复测.json)。三组通行、碰撞结果单独记录，不改变现实样本的 109 项分母。

```powershell
bun "$web/bridge.mjs" $pw "$run/candidate-$tag" "$run/sjdrive-$tag" 015
bun "$web/library-shore.mjs" $pw "$run/candidate-$tag" "$run/sjblock-$tag" --sanjiang
bun "$web/bridge.mjs" $pw "$run/candidate-$tag" "$run/westwalk-$tag" 026
```

沿圆形树池两侧各用步行、驾驶和骑行往返。方格道、西坪斜路和池岸石阶仅测试步行。分别复核脚下地面、水域、中线、转向及阶差。树池与停放车辆的八处边缘必须能持续停步再回到起点。实拍判据仍在固定正面图中检查石栏和弧廊，第一人称截图和分离模型只能用于诊断。

### 分段加载地面

漫游以 1,800 × 1,800 网格记录碰撞和高度。按由南至北的顺序划为 15 段，每段 120 行，独立 gzip 压缩。离线校验器可按清单顺序解开所有压缩成员，还原完整网格。漫游读取当前存档或所选入口附近的地面，在离边界 10 个模型单位内读入相邻段。这个范围覆盖追尾相机、轮距和一帧移动。水面与楼梯掩码保持独立。白模和沙盘无需步行地面。

地面未就绪时保留最后一次有支撑的姿态。选择地点、导览、码头和挑战均在目标可用后切换。请求失败时可重选地点或打开说明再继续。新选择、关闭选单和主动移动能取消尚未完成的跳转。新客户端仍沿用原始本机存档键。

在本地运行 `bun "$web/surface.mjs" $pw $client "$run/surface"`。用独立存档从玉带河桥北侧跨分段线再返回，对指定请求注入延迟和中断，核对落脚高度及恢复。另查异地传送、重选与取消、静湖码头、挑战往返、旧存档失效回退、总览按需加载。共 11 个场景，含两种车辆从旧存档水位靠岸、被浅池挡住的旧存档寻找附近干地和导入时的取消与确认。原位置仍可用时应保留精确坐标，附近没有安全落脚处时本机旧存档回到入口，导入会提示失败并保留原进度。测试故障只在本机模拟。构建时逐段回读并对照母版，测试对比全部格点。
