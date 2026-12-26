# World UJS

[数据集与复测](dataset.md) · [实景建模记录](建模/README.md) · [最新验收 99.5 分档](验收/f88c63d0/README.md)

历次固定样本报告包括[原版](验收/558e9c8a/README.md)、[70 分档](验收/a96503c1/README.md)、[80 分档](验收/e6f93e46/README.md)、[85 分档](验收/8dae3989/README.md)、[87 分档](验收/5b174dfd/README.md)、[90 分档](验收/4008d8d9/README.md)、[91 分档](验收/2b0d59a5/README.md)、[93 分档](验收/f82bce6c/README.md)、[98 分档](验收/f6c2cc1a/README.md)和[99.2 分档](验收/8d0773e1/README.md)。分数只覆盖已登记的现实断言，全校现实还原率仍未知。

Run `bun run --cwd services/world-ujs dev` with Bun 1.4.2 and open http://127.0.0.1:3035/.
Restart after frontend edits. Use `bun run --cwd services/world-ujs build:dev` to build and test.

## Three.js 校园漫游

使用 Three.js 0.187.0。先在服务目录运行 `bun install`。两个服务通过 `@libraries/world-performance` 共享设备分级与分辨率预算。更新该本地包后在两个服务分别重新安装。校园几何保留原始轻量工程的顶点颜色和分片，人物来自本仓库厦大项目的 `public/assets/hero.glb`，使用本服务独立的模型副本。构建时校验压缩分片，第三人称按需加载角色。默认第三人称，按 V 切换视角，B 上下摩托，E 上下跑车，T 换装，M 打开地图。载具用前后键行驶、左右键转向。手机使用右下角按钮和方向键。直接打开 `/?place=003&view=third` 查看一号门。

两校通过 `@libraries/world-actors` 复用车辆、配色和接触阴影。各自传入自己的 Three.js 实例。江大日间天空使用厦大项目的 CC0 天空贴图 `public/assets/materials/sky-v1.webp`。探索记录存放在 `world-ujs.visits.v1`，距离地点落脚点 5 个模型单位以内计入。入口第三人称从通道起步，第一人称保留旧起点。

### 与厦大参考实现的差异

| 能力 | 厦大参考源码 | 江大当前范围 |
| --- | --- | --- |
| 相机和人物 | pages/home/hero.ts、game.ts | 双视角，Idle、Run、Bike，动作淡入淡出，三套服装配色，未接入机甲 |
| 交通与地面 | vehicle.ts、bike-chassis.ts、relief.ts | 共享摩托底盘、跑车车身与车轮，单层网格，汽车四角采样，未复现完整车辆物理 |
| 画面 | shared/quality.ts、campus/main.ts | 共享设备预算，正交双模式、人物光照与接触阴影，校园以顶点色为主，未实现完整动态阴影 |
| 进度与地图 | persistence.ts、campus/main.ts | 本机位置、视角与交通模式，193 个地点，独立存档 |
| 加载 | shared/parts.ts、warm.ts | 哈希分片、近处分区、预取保护，未移植全部断线续传策略 |

### 挑战、飞行与水面

- Esc 打开菜单，R 选择短跑、泊车、摩托或飞翼挑战。四条路线沿模型中轴设置。开始移动后计时，穿过五个门，泊车终点须停稳 0.32 秒。挑战结束或退出恢复出发状态。计时、穿门、奖牌和个人纪录校验复用厦大逻辑，江大使用独立的 `world-ujs:trial:v1:` 键。
- F 起飞、开伞或复飞。空格上升，Q 下降，Shift 加速，空中 B 切换飞翼。降落位置必须有地面或水面。驾驶时空格刹车。日常漫游机动车限速 25 公里/小时，依据[校内交通管理规定](resources/校方公开资料/交通管理-2022.json)第十七条。计时挑战保留独立赛道速度。菜单「静湖驾艇」定位到岸边，向前进入水面，返回岸边自动下艇。水面掩码由 surface.py 同步生成。
- M 展开地图，点击传送到附近地点。菜单可设置导航目标，G 面向目标。方向和距离按直线计算。P 打开本次页面最近三张留影，点击照片下载。菜单可导出和确认导入江大位置及探索记录。
- 白模和沙盘可以按左右键切换数据集机位。按需读取正交参数，按当前屏幕适配画幅。标准机位浏览不等于通过视觉比对。

### 验收边界

江大目前未对齐厦大的公交网络、行人避让、多层地面与屋顶落点、精细机甲、场景专题、反馈服务和完整声景。静湖水面是模型分类结果。四项挑战使用江大路线和独立奖牌阈值。车辆挤压和碰撞反馈仍是简化实现。

### 操作

用支持 WebGL 2 的浏览器打开首页。首次从一号门出发，用 WASD 或方向键行走，按住 Shift 加速，拖动调整视线。手机使用屏幕方向键。位置保存在当前浏览器的 `world-ujs.walk.v1`。导览从一号门沿中轴走向图书馆，在图书馆附近再次启动可返程。从其他地点启动会先定位到一号门。

- `/sky-view` 打开白模，`/campus` 打开彩色沙盘。选择地点后可以切换视图或进入步行。地图链接的 `cam` 保留相机参数。
- `/?prefetch=off` 仅加载当前需要的分片。说明页保留原始总览图。
- 构建从校园轻量模型读取三角面，按 150 个模型单位划分区域。已定位的 193 个地点可选，另有 4 个立面待定位。网格间隔为一个模型单位，只支持单层地面。模型证据为 C 级，落脚检查不证明入口开放、道路实测精度或全程可达。

### 三个游戏视图

漫游与彩色沙盘按 N 切换日间、黄昏、夜晚。时段采用艺术调色，链接参数 `hour=0/1/2` 可重现。白模使用固定光照。按 P 打开相册或从「更多」保存当前画面的 PNG，不含操作面板。地图上轻点标注选择地点，直接从标注拖动也能旋转。选择「进入漫游」前往当前地点，或从「更多」选择「继续漫游」恢复本机进度。

### 重建与复测

日常构建直接读取 `models/ground.bin.gz`。更新 Blender 模型后，在服务目录运行以下命令。Python 需要 NumPy 和 Pillow，临时目录应位于仓库外。

```powershell
$scratch = Join-Path $env:TEMP 'world-ujs-geometry'
blender --background --factory-startup --disable-autoexec --python source-code/development-automation/dataset-tools/extract.py -- $scratch
python source-code/development-automation/surface.py $scratch
bun run build:dev
```

在仓库根目录使用已安装 Playwright 的 world-xmu 和本机 Edge 复测。截图写入临时目录。设置 `$env:TOUR='1'` 后再次执行可单独检查往返导览。

```powershell
bun services/world-ujs/source-code/frontend-web-ux/tests/walk.mjs services/world-xmu/package.json $env:TEMP
```

## Sources

The overview is a resized WebP from 江苏大学_轻量精修版/01_校内总览.jpg.
It depicts the Xuefu Road campus in Zhenjiang. Some dimensions and road positions are approximate.
Road references include OpenFreeMap © OpenMapTiles © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) (ODbL).
The [resources folder](resources/) contains the complete 江苏大学_轻量精修版 source package, including the Blender projects and recording. Open [快速预览.html](resources/快速预览.html) locally with viewer-data alongside it. The build excludes these originals from dist/client.

The playable campus runs at [world-ujs.leikunx.com](https://world-ujs.leikunx.com/). Nginx serves dist/client and forwards API requests to port 3035.
Production requires BACKEND_VERSION_FILE. No release is implied by the inventory entry.
