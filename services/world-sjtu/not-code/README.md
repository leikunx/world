# 上海交通大学闵行校区

[思源门漫游](https://world-sjtu.leikunx.com/) · [思源湖](https://world-sjtu.leikunx.com/?place=lake) · [主图书馆](https://world-sjtu.leikunx.com/?place=library) · [三餐](https://world-sjtu.leikunx.com/?place=dining3) · [建筑白模](https://world-sjtu.leikunx.com/sky-view) · [全景沙盘](https://world-sjtu.leikunx.com/sky-view?mode=sandbox)

这是一份独立制作的室外校园漫游。地形、道路和出入口依据数字模型，包含估算，请勿用于现实导航。资料、可复现实验和未验证范围见[验收报告](验收报告.md)。发布与回滚见[站点手册](../../../deployment/docs/sjtu.md)。

## 从思源门出发

初次进入时，人物穿着**长风机甲 · 霜刃**，镜头在身后。沿思源门中间花台的任意一侧进校，经过迎宾花坛和仰思坪，再到思源湖南岸。点击「校园导览」可以自动走这段路，途中可变速、暂停或改用键盘接管。也可以打开左上角的地点搜索，输入「主图」或「三餐」，选择路线导航或直接前往。

骑车或开车时，导航会按单行道方向选路。在凯旋门附近出发时，如果最近的车道只通向校外，系统会查找附近可用的入校车道。地图末段的虚线表示路网终点到目的地的直线距离。看到「建议步行」时，停稳后按 1 或点「步行」，系统会按步道路网重新规划。湖边和草坪尤其需要留意虚线。

| 动作 | 键鼠 | 触屏 |
| --- | --- | --- |
| 前进、后退、转向 | WASD 移动，拖动看向，Shift 加速，空格跳跃 | 左摇杆，右侧滑动，摇杆推到底加速 |
| 切换角色和涂装 | H 打开选择，T 循环霜刃、曜金、潮汐 | 右上角「暂停与设置」→「角色与载具」 |
| 视角 | V 切换第一与第三人称，C 回正，滚轮调整视野 | 眼睛图标切换，双指缩放 |
| 步行、骑车、开车、飞行 | 1、B、E、F | 下方四个模式按钮 |
| 驾驶 | W 油门，S 后退，A、D 转弯，空格刹车，X 换色 | 摇杆控制方向和油门，按住「刹车」 |
| 飞行 | 空格上升，Q 下降，切回步行降落 | 「上升」「下降」，选「步行」落地 |
| 地点、地图、拍照、时段 | G、M、P、N | 左上地点与小地图，右上相机与太阳 |

「角色与载具」也可选择白鹭机甲或蓝羽。已有角色、涂装、位置、时段和探索进度保存在当前浏览器的 `world-sjtu:` 键下。浏览白模、沙盘或原作机位时不覆盖步行存档。直接打开 `/?pov=first` 可用第一人称开始。`/?place=gate` 可回到思源门。

`/sky-view` 默认建筑白模，`?mode=sandbox` 切换为全景沙盘。`/sky_view` 和 `/campus` 保留别名，后者默认沙盘。可拖动旋转、右键平移、滚轮缩放、点选建筑、切换四向视角。切换模型保留相机。选择「从这里漫游」可以在选中地点落地。

## 打开原作机位

从[全校鸟瞰](https://world-sjtu.leikunx.com/?camera=0)、[思源湖 · 燕云亭](https://world-sjtu.leikunx.com/?camera=37)或[三餐 · 东门](https://world-sjtu.leikunx.com/?camera=71)进入取景。点击底部名称可搜索 352 个原作机位，按左右方向键或点箭头切换。通过这些链接进入后，地址栏会随选择更新，可以复制链接分享当前机位。直接取景不会增加到访记录。

点 × 或按 Esc 退出取景，回到此前的漫游位置。首次进入的玩家会从思源门开始。若网络暂时中断，画面会停留在取景处，恢复后再点一次 × 即可。漫游时也可按 P，选择「查看 352 个原作机位」。

## 本地运行与测试

使用 Bun 1.4.2、Node.js 22 以上、Chrome 和 Playwright WebKit。在仓库根目录执行以下命令。服务使用独立的依赖、锁文件和存档。

```sh
export CHECKS="$(mktemp -d)"
export WORLD_XMU_DATA_DIRECTORY="$CHECKS/siming"
export WORLD_SJTU_DATA_DIRECTORY="$CHECKS/minhang"
cd services/world-sjtu
bun install --frozen-lockfile
bun run build:dev
bun run start
```

浏览器打开 [http://127.0.0.1:3036/](http://127.0.0.1:3036/)。开发时使用 `bun run dev`。仅在本地预览时由 Bun 提供静态文件。生产 Nginx 提供静态资源，Bun 只提供只读的 `/api/health` 和 `/api/version`。发布包不包含测试数据、Blender 原件、用户存档或测试输出。

在服务目录另开终端执行以下命令。默认启动独立本地端口。每次用不同的临时目录保留证据。性能和模拟器测试分开运行。冷启动测试需要空白浏览器配置。

```sh
export CHECKS="$(mktemp -d)"
export WORLD_XMU_DATA_DIRECTORY="$CHECKS/siming" WORLD_SJTU_DATA_DIRECTORY="$CHECKS/minhang"
unset SJTU_BASE_URL
SJTU_TEST_OUTPUT="$CHECKS/browser" bun run test:e2e
SJTU_TEST_OUTPUT="$CHECKS/visibility" bun run test:visibility
SJTU_TEST_OUTPUT="$CHECKS/manual" bun run test:footpath
SJTU_TEST_OUTPUT="$CHECKS/journeys" bun run test:journeys
SJTU_TEST_OUTPUT="$CHECKS/guide" bun run test:route
SJTU_TEST_OUTPUT="$CHECKS/flight" bun run test:flight
SJTU_TEST_OUTPUT="$CHECKS/links" bun run test:recovery
SJTU_TEST_OUTPUT="$CHECKS/campus" node source-code/frontend-web-ux/tests/campus-load.mjs --routes
node source-code/frontend-web-ux/tests/campus-load.mjs --zoom
SJTU_TEST_OUTPUT="$CHECKS/driving" bun run test:cold-drive
SJTU_TEST_OUTPUT="$CHECKS/timing" SJTU_HEADED=1 bun run test:performance
SJTU_TEST_OUTPUT="$CHECKS/trace" SJTU_TRACE=1 SJTU_HEADED=1 bun run test:performance third sandbox
SJTU_TEST_OUTPUT="$CHECKS/background" bun run test:background
SJTU_TEST_OUTPUT="$CHECKS/ios" bun run test:ios
```

[白模和沙盘测试](../source-code/frontend-web-ux/tests/campus-load.mjs)的 `--routes` 检查 14 个入口的初次访问和刷新，保留总览、俯视、四个方向和校区边缘的画面。`--zoom` 分别用鼠标和触屏点击「放大」，读取正交相机宽度变化。两者默认开临时本地预览，也可在选项前指定本机回环地址。

在仓库根目录运行以下命令可连续做三轮限速拖动测试。每轮使用四个独立 Chrome 进程，分别模拟桌面与触屏下的白模和沙盘。日志保留逐次读数，异常轮次也计入。

```sh
WORLD_BENCH_VERBOSE=1 bun .agents/skills/world-create-service/scripts/bench.ts world-sjtu campus 3
```

`test:footpath`、`test:journeys` 和 `test:flight` 分别检查[计划路线](../test/dataset/路线.json)的 R01、R02 至 R07 和 R08。中间六条路线耗时较长，可用 `bun run test:journeys R04 R05` 单独检查东区骑行和东门驾车。测试从地点菜单到达起点，按[独立记录的途经点](../source-code/frontend-web-ux/tests/fixtures/minhang-paths.json)发送键鼠输入，沿途检查碰撞、路程、地面和实际位置，回程检查刷新恢复。R04 依单行方向分开记录来回路线。R05 记录的是车辆经过附近路口的顺序，在可通车的街区绕行折返。测试不向客户端提供路线文件，也不改写玩家坐标。

`test:visibility` 通过键盘在霜刃和曜金之间切换，在相同位置、朝向和视角截取两张图。检查范围包括 25 处 P0 地点及步行到燕云亭的实际视角。只复核特定地点时可用 `bun run test:visibility 7 155 234`，脚本会同时检查作为参照的思源门。每组保留两张 PNG 和一条 `visibility.jsonl` 记录。完整测试还会换三种车漆，检查驾驶座视角和重载后的引擎盖颜色。用 `bun run test:visibility 8 373` 单独复测三餐和文俊路，包括车身碰撞、车间步行、后退和倒车提示。

已有站点升级时，按[旧标签页检查步骤](../../../deployment/docs/sjtu.md#open-tabs-during-an-upgrade)运行 `test:upgrade`。这个测试使用本地 Nginx、上一版的验证产物和本次构建，不会连接生产站点。

`test:background` 用独立 Chrome 子进程和临时配置目录切换真实标签页，可用 `CHROME_PATH` 指定 Chrome。`test:ios` 需要 macOS、Xcode 和 iOS 26 以上运行时。它新建并用完删除一个 iPhone 17 模拟器，可指定 `IOS_RUNTIME=com.apple.CoreSimulator.SimRuntime.iOS-27-0`。网络故障和限速只在本地注入。网页测试的 `?inspect=1` 启用只读诊断，`?prefetch=0` 禁用预取。

[Safari 测试](../source-code/frontend-web-ux/tests/ios/CampusUITests.swift)从白模、沙盘选择思源门，在竖屏默认机位检查霜刃与曜金。除了读取当前角色，还检查设备截图中央偏下区域两侧的装甲颜色。若读到角色后第一张画面仍未显示机甲，保留该帧，不触碰页面，继续采样最多 5 秒。日志中的 `Gate presentation` 记录从识别角色标签到采样的时间。可用 `xcrun xcresulttool export attachments` 从输出目录内的 `Safari.xcresult` 导出截图复查。该颜色检查只适用于指定设备、视角与时段。

## 模型与资料

校园来自 **[SJTU-Minhang by xiaoxiaowilliamwang & contributors](https://github.com/xiaoxiaowilliamwang/SJTU-Minhang)**。依据 [固定源码](https://github.com/xiaoxiaowilliamwang/SJTU-Minhang/tree/9ae9991bc9352909fdadd58c4515de5422d61e37) 和 [v11.0.0 发布版](https://github.com/xiaoxiaowilliamwang/SJTU-Minhang/releases/tag/v11.0.0)。保留[原许可说明](resources/NOTICE.md)、[软件许可](resources/LICENSE)、[发布摘要](resources/SHA256SUMS.txt)、[原作图鉴](resources/atlas10.json)与[坐标核对表](resources/verification.csv)。影片及配乐没有打包。

- 原创建筑模型和相应衍生几何按 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) 署名。直接读取原有 `Minhang.blend` 的 1,470 个网格、5,973,462 个三角面、16,812 个场景实例与 352 个机位。保留原件。客户端按距离分区，量化顶点与实例，按原始颜色和材质类型适配 Three.js。大地平面用等尺寸两三角面重建。白模、远景与低端设备显示不同细节级别。
- 上游网站代码、碰撞、路径、车辆参数和着色器依照 MIT 许可改编。互动实现采用 Three.js 0.187.0。复用仓库的 `@libraries/xmu-traveler`、`@libraries/world-performance`、`@libraries/development-automation` 和 `@libraries/telemetry`。机甲等角色使用 World 已有模型，长风机甲源文件 SHA-256 为 `a1959dc4f82b8e4683ab556660c3be245411efe04fc9eefeb39a7b22dcaf16a9`。
- 地图 © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright)。[原地理资料](https://github.com/xiaoxiaowilliamwang/SJTU-Minhang/tree/9ae9991bc9352909fdadd58c4515de5422d61e37/gis) 与[派生点位、边界](../data/)、[路网与分区数据](../models/)、对应地理数据库受 [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/) 约束。[转换脚本](../source-code/blender/geography.py) 保留方法。`paths.bin`、`floor-*.bin` 与 `places.bin` 可直接用 gzip 解码成 JSON。
- 六个食堂题字改绘自 Jucember 的 [SJTU 2cafeteria.JPG](https://commons.wikimedia.org/wiki/File:SJTU_2cafeteria.JPG)，保留上游透视校正、简化和修笔，按 [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/) 分享。校名、校徽、第三方商标等权利归相应权利人。

## 从原工程复核

日常构建直接使用 [models](../models/)。模型转换仅在工作站进行。以下命令在服务目录运行，假设上游位于同级仓库 `SJTU-Minhang`，三份已校验的模型压缩包解压在该仓库 `build/v11.0.0/`。若路径不同，设置 `REF`。使用 Python 3.13、bpy 5.3.1、NumPy 2.5.5、Pillow 13.0.0、pyproj 3.8.0 和 C++17。转换时关闭 Blender 文件自动脚本。可编辑源文件的 SHA-256 为 `0dcbb1742f2c1187e7cbcbb8e0f1d5bbf6aa0f1a764f39357b2d9afbb17c98fd`。

```sh
set -eu
export REF="${REF:-$(cd ../../../SJTU-Minhang && pwd)}"
test "$(git -C "$REF" rev-parse HEAD)" = 9ae9991bc9352909fdadd58c4515de5422d61e37
export CHECKS="$(mktemp -d)"
export RAW="$CHECKS/raw" WORLD_XMU_DATA_DIRECTORY="$CHECKS/siming"
python3.13 -m venv "$CHECKS/tools"
PY="$CHECKS/tools/bin/python"
"$PY" -m pip install bpy==5.3.1 numpy==2.5.5 Pillow==13.0.0 pyproj==3.8.0
B=source-code/blender
"$PY" "$B/extract.py" "$REF/build/v11.0.0/SJTU-Blender/Minhang.blend" "$RAW"
"$PY" source-code/frontend-web-ux/tests/fidelity/exports.py "$RAW" "$REF/build/v11.0.0"
c++ -shared -O3 -std=c++17 -fPIC "$B/project.cpp" -o "$RAW/project.so"
"$PY" "$B/survey.py" "$RAW" "$REF" "$CHECKS/candidate"
```

`exports.py` 直接读取上游两个 GLB 压缩包，核验摘要、部件索引、单位、位移、包围盒、三角面和实例数量。两个面数有差异的网格另逐三角面核对。`survey.py` 只写新的候选目录。已有 [test/dataset](../test/dataset/) 作为独立基准保留，任何差异都需要复核，不能用本次实测结果覆盖。需要重做模型资产时，在干净的独立工作树内顺序执行下面的转换，再核对输出。

```sh
"$PY" "$B/pack.py" "$RAW" "$REF" models
"$PY" "$B/geography.py" "$RAW" "$REF"
"$PY" "$B/landscape.py" "$RAW" "$REF" models
bun source-code/development-automation/walkways.ts
bun run build:dev
```

复测已有发布资源时可以跳过上述重建。沿用已解出的 `RAW` 与编译好的 `project.so`，先构建，再执行以下命令。

```sh
F=source-code/frontend-web-ux/tests/fidelity
S=../../.agents/skills
bun "$S/world-build-test-dataset/scripts/check.mjs" test/dataset
bun "$S/world-verify-test-dataset/scripts/audit.mjs" . --strict
export SJTU_TEST_OUTPUT="$CHECKS/model"
bun "$F/prepare.ts"
node "$F/capture.mjs"
"$PY" "$F/compare.py" "$RAW"
SJTU_TEST_OUTPUT="$CHECKS/arrivals" node "$F/arrivals.mjs"
"$PY" "$F/review.py" "$RAW" "$CHECKS/arrivals/arrivals.jsonl"
bun "$S/world-verify-and-refine/scripts/score.mjs" "$SJTU_TEST_OUTPUT/outcomes.json" >"$CHECKS/score.json"
```

### 数据与加载

[坐标说明](../test/dataset/坐标系统.json)采用以 121.43°E、31.025°N 为原点的等距方位投影。模型东西、南北、高度分别映射到 Three.js 的 X、负 Z、Y，单位为米。地点 001 至 368 沿用图鉴编号，369 至 378 补足湖泊、广场、步道和交通设施。候选点与地标目录分开统计。

构建时对角色二进制做可逆的几何差分和 Zstandard 压缩，再用浏览器同款解码器逐字节核对原件。长风机甲从原来的三片、266,450 字节降为两片、171,317 字节。仅在需要显示角色时载入 fzstd 解码器。Three.js、Vite 和 fzstd 的许可可在游戏内「模型与许可」查看。

资源按内容哈希切成不超过 96,000 字节的分片。构建检查所有客户端文件小于 100,000 字节，另校验 JS、CSS 的 gzip 和 Brotli。浏览器按路径、位置、视角及设备请求本次所需内容。必需请求优先，空闲时只预取一个邻近分片。隐藏页面、离线、慢网、节流模式或禁用预取时暂停推测性下载。初次进入思源门不导入相册、车辆或路线菜单，用户操作后再加载。
