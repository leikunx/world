# 厦门大学马来西亚分校 · XMUM

## 现实复现报告

[线上总分报告 · 85 分档 · 01225a8b665c](验收/线上-01225a8b665c/index.html)记录 2026 年 12 月 25 日启用的版本。校内 242 处地点已证实 **85.0730 分**，正式综合分待核。[上线核验](验收/线上-01225a8b665c/上线核验.json)记录发布档、版本、文件校验和公网实玩。[联机更新后的本机复测](验收/85-联机与旧页面复测/index.html)保留新版的完整观测。

[线上总分报告 · 80 分档 · c035c711826f](验收/线上-c035c711826f/index.html)记录 2026 年 12 月 25 日启用的版本。校内 242 处地点已证实 **80.1873 分**，正式综合分待核。[上线核验](验收/线上-c035c711826f/上线核验.json)记录发布档、版本、文件校验和公网实玩。

[线上总分报告 · 75 分档 · 475258f24cea](验收/线上-475258f24cea/index.html)记录 2026 年 12 月 25 日启用的版本。校内 242 处地点已证实 **75.1460 分**，正式综合分待核。[上线核验](验收/线上-475258f24cea/上线核验.json)记录发布档、版本、文件校验和公网实玩。

[线上总分报告 · 70 分档 · a7ec5d4b1f4d](验收/线上-a7ec5d4b1f4d/index.html)记录 2026 年 12 月 25 日启用的版本。校内 242 处地点已证实 **71.8678 分**，正式综合分待核。[上线核验](验收/线上-a7ec5d4b1f4d/上线核验.json)记录发布档、版本、文件校验和公网实玩。

[线上总分报告 · 60 分档 · 424351d1f501](验收/线上-424351d1f501/index.html)记录 2026 年 12 月 25 日启用的版本。校内 242 处地点已证实 **60.8623 分**，正式综合分待核。[上线核验](验收/线上-424351d1f501/上线核验.json)记录发布档、版本、文件校验和公网实玩。

[85 分档复测](验收/85-校园公共空间与宿舍/index.html)含公共空间、宿舍和三个服务点。[同条件补测](验收/11-公共空间与室内补证/README.md)分别列出 80 档原包和场景改变后的结果。

[80 分档复测](验收/80-图书馆与泳池/index.html)包括图书馆一、二层及游泳池后墙。[同条件补测](验收/10-图书馆与泳池补证/README.md)把新证据确认的前版分数与场景改进分开。

[75 分档复测](验收/75-南门湖岸与宿舍/index.html)包括南门、双湖步桥和凌云宿舍区。[对照报告](验收/75-南门湖岸与宿舍/README.md)列出上版补测与场景修复各自增加的分数，并保留[第 9 轮未达档记录](验收/09-南门与湖岸/index.html)。

[70 分档室内漫游复测](验收/70-室内漫游/index.html)可查阅 148 个室内入口、逐段通行和设备测试结果。保留[第 8 轮复测](验收/08-交流与宿舍/index.html)中发现的会议室切换问题。

[60 分档骑行回归报告](验收/60-骑行回归/index.html)记录本机最终候选的逐项结果、核心路线与性能。

可离线查阅[线上复测，版本 afe801074ef6](验收/线上-afe801074ef6/index.html)和[第 7 轮本机复测](验收/07-运动与生活空间/index.html)。每页标注版本和时间，已证实分按未舍入值判档。[来源清点与整理](资料整理.json)和[建模记录](建模/室内白模/README.md)供复核。

双击 [线上首测总分报告（HTML）](验收/首测/index.html) 可离线查看 242 个校内地点的五维成绩、逐项证据和双向路线。首测版本为 `e87827ce0e7e`。后续勘误与本机改进分开记录，首测文件保留原值。可查阅[计分规则](../test/dataset/计分规则.json)、[地点清单](../test/dataset/索引.json)和[校外目的地](../test/dataset/雪邦校外.json)。

[Playwright 扩展核对记录](resources/扩展复核-20261225.json)列出 2026 年 12 月 25 日复查的 227 张全景、30 张补充图片和 140 张地图图块。本机原件和线上画面的解码像素一致。记录另列 8 个公开页面和地图缩放过程。此项只核对资料来源，不增加独立机位或游戏得分。

## 校园漫游

从[校门广场](http://127.0.0.1:5302/)走到陈嘉庚像，沿台阶进入百姓大楼，向左右两侧的玻璃长廊漫步。打开[三维地图](http://127.0.0.1:5302/sky-view)可以查找校内 33 个地点和校外 60 个目的地，规划路线或直接前往取景点。切换人称、查看时速、反馈问题、开门、骑行、飞行和七张明信片的拍摄方法见[游玩指南](gameplay.md)。

[建筑白模](http://127.0.0.1:5302/sky-view?mode=whitebox)是 `/sky-view` 的默认视图。[彩色沙盘](http://127.0.0.1:5302/sky-view?mode=sandbox)显示校舍的砖瓦、道路和绿地。在地图中可直接切换两种模式。点击楼顶或列表左侧楼号查看地点详情，点地名可直接前往。打开「图层与链接」可隐藏地名和树木，或复制带当前视角的链接。`/campus` 和 `/campus.html` 会保留查询参数并重定向到 `/sky-view`。

打开[周边街区](http://127.0.0.1:5302/sky-view?area=blocks)，从八个方位的近、远街区进入雪邦。地图的「建筑」页可定位十栋重点建筑，「生活」页可找 34 处餐饮、购物、交通等目的地。详见[街区数据与 Blender 工程](sepang.md)。

在地图中打开[楼层导览](楼层导览.md)，切到[室内漫游](gameplay.md#探索室内)，有 148 个局部入口。可以从凌云一号楼的卧室走到厨房，在学生活动中心自习区登上回廊，也可以到国际学术交流中心的餐厅、会议室和样间走走。

## 本地启动

使用 Bun 1.4.2，在仓库根目录运行以下命令。漫游与地图需要支持 WebGL 2 的浏览器。

```sh
cd services/world-xmu-malaysia
bun install --frozen-lockfile
bun run dev
```

开发时 Vite 在 `127.0.0.1:5302` 提供页面，将 `/api/` 转给 `127.0.0.1:3026`。用 `VITE_PORT` 和 `PORT` 分别改端口。可直接打开[双湖步桥](http://127.0.0.1:5302/?place=bridge)、[黄昏的凌云餐厅](http://127.0.0.1:5302/?place=LY3&time=dusk)或[百姓大楼附近的地图](http://127.0.0.1:5302/sky-view?place=A3)。

在服务目录运行 `bun run build` 后，用 `bun run start` 在 API 端口预览构建结果。若开发服务仍在运行，可用 `PORT=5326 bun run start` 另开预览。不同端口的浏览器存档相互独立。

## 构建与验证

以下命令在服务目录运行，测试数据与截图使用临时目录。建议安装 Node.js 22.12 或更高版本，供 Vite 视图工具、Playwright 和本地 Sculta MCP 测试使用。浏览器测试需安装 Chrome。

```sh
export WORLD_XMU_DATA_DIRECTORY="$(mktemp -d)"
export WORLD_XMU_MALAYSIA_DATA_DIRECTORY="$(mktemp -d)"
export XMUM_TEST_OUTPUT="$(mktemp -d)"
bun run build:dev
bun run test:mcp
bun run test:trips
XMUM_CAPTURES="$XMUM_TEST_OUTPUT/desktop" bun run test:e2e
bun run test:views "$XMUM_TEST_OUTPUT/routes" routes
bun run test:views "$XMUM_TEST_OUTPUT/views"
bun run test:views "$XMUM_TEST_OUTPUT/timing" timing
```

- `build:dev` 并行运行类型检查、格式检查和构建，全部通过后运行单元测试。`test:mcp` 检查本地建模会话、回滚和 GLB 导出。`test:trips` 用玩家控制器在不同地点之间逐对步行和骑行，途中检查存档能否恢复。
- `test:e2e` 在 `127.0.0.1:5332` 启动独立的构建预览，检查两种白模网址的画布一致性、沙盘切换、四角操作、视角分享与图片下载。另测存档、冷启动、重访缓存及关闭预取后的按需加载。`XMUM_CAPTURES` 指定游玩截图目录。
- `test:views` 通过临时 Vite 服务检查源场景。只传目录会保存固定机位的截图和数据，追加 `routes` 验证通行和引导，追加 `timing` 记录帧间隔与可用的 GPU 计时。Chrome 触屏模拟的结果不能代表手机性能。
- 在 Mac 上另跑 `bun run test:ios`，需要 Xcode 和 iOS 26 或更高版本的模拟器运行时。测试创建临时 iPhone 17，用 XCUITest 操作 Safari，检查两种鸟瞰模式、触控、双视角、骑行时速单位、反馈截图与输入、刷新后的明信片、门厅和侧廊位置，以及两座餐厅的入口。结束后关闭并删除模拟器。可用 `DEVELOPER_DIR` 和 `IOS_RUNTIME` 指定开发工具目录和运行时标识。结果留在 `XMUM_TEST_OUTPUT` 下。

按[调查记录](survey.md)配置 Python 和图块缓存并运行 `test:grid` 后，使用 `bun run test:review --report "$CHECK/grid" --verify-only` 在 Chrome 中检查已有的 `review.html`。报告含校方参考图，图块、截图、测试报告和存档均留在本地。

## 资源与服务边界

[构建脚本](../source-code/development-automation/build.ts)使用本服务的几何、材质和图层数据。`bun run build` 会先用 `bun run models` 将 [Sculta 源模型](../models/campus.sculta)导出为 GLB。普通构建无需访问校方地图或构建其他校区。漫游与地图共用地形、建筑和植被。

Three.js 按源模块分组。大型二进制资源以 96,000 字节分段，客户端按顺序重组。构建器检查源文件、预览、分段重组及压缩副本，要求 `dist/client/` 每个文件小于 100,000 字节。`dist/resources.json` 留在客户端目录外。带内容摘要的资源可长期缓存。

首屏按页面、设备、地图缩放和恢复位置选择资源。白模和彩色沙盘共用道路与湖岸轮廓。放大地图时，白模和沙盘都能看清跑道与球场标线。进入漫游时再加载近景铺装、窗内景深、夜间照明和湖面反射，返回地图后可复用这些资源。用于检查漫游材质的诊断图层也会加载这些资源。靠近百姓大楼时才加载门厅与侧廊，靠近芙蓉餐厅或凌云餐厅的落地窗时才加载餐厅内景。两座餐厅共用一个模块，各自在接近时生成桌椅和档口。第三人称角色、骑行、反馈编辑器、路线规划和相册按需加载。页面可操作后，最多并行预取两个低优先级分段。页面隐藏、离线或浏览器报告慢速网络、节省流量时暂停预取。主动操作优先复用进行中的请求和已下载分段。入口网址加 `?prefetch=0` 可关闭本页预取。

[服务清单](../../../nginx-routing/production.json)登记的域名为 `world-xmu-malaysia.leikunx.com`。构建时可用 `WORLD_XMU_MALAYSIA_ORIGIN` 指定站点来源。[Nginx](../../../nginx-routing/nginx/sites-available/world-xmu-malaysia.leikunx.com) 直接提供静态资源，仅将 `/api/` 转给 [world-xmu-malaysia.service](../../../nginx-routing/systemd/world-xmu-malaysia.service)。`/api/health` 返回服务名、状态和校区号 377510，`/api/version` 返回版本信息。玩家存档只写入浏览器。

## 从思明版借鉴的交互

| 思明站的体验                               | 在分校的用法                                                                                                           | 验证位置                                                                                                                                      |
| ------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| 切换视角时可以继续行进，跟随镜头会避开障碍 | 在步行、骑行、飞行中共用 `V`。按分校的地形、门柱和百姓大楼滑门缩短镜头距离，竖屏留出更多空间。人称偏好和位置分开保存。 | [跟随与碰撞](../source-code/frontend-web-ux/tests/perspective.test.ts)、[移动与存档](../source-code/frontend-web-ux/tests/perspective.e2e.ts) |
| 根据当前交通方式提示操作，并显示实际速度   | 根据碰撞修正后的水平速度换算时速。倒车、起降和复飞都有对应提示，飞行高度单独显示。                                     | [触屏与键盘](../source-code/frontend-web-ux/tests/perspective.e2e.ts)                                                                         |
| 分类反馈保留现场，网络中断后可以继续提交   | 先记录暂停前的地面时速，提供地点开关、手动截图、图片、复制和带编号的私密反馈。横屏键盘遮挡时收起其他字段。             | [编辑器](../source-code/frontend-web-ux/tests/feedback.e2e.ts)、[回执和图片](../source-code/backend-service/tests/feedback.test.ts)           |

本地调试反馈前可设置 `WORLD_XMU_MALAYSIA_DATA_DIRECTORY` 指向独立的临时目录。开发服务默认使用已忽略的 `not-code/runtime`。反馈数据与玩家存档分开，生产环境的存放和核验方式见[发布手册](../../../deployment/docs/malaysia.md)。

发布前在仓库根目录运行 `bun run build:dev`，按[分校发布与回滚手册](../../../deployment/docs/malaysia.md)核对版本、验证安装包并检查[线上漫游](https://world-xmu-malaysia.leikunx.com/)和[三维地图](https://world-xmu-malaysia.leikunx.com/sky-view)。
