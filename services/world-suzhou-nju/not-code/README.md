# 南京大学苏州校区

[漫游](https://world-suzhou-nju.leikunx.com/) · [建筑白模](https://world-suzhou-nju.leikunx.com/sky_view) · [全景沙盘](https://world-suzhou-nju.leikunx.com/sky_view?mode=sandbox)

## 游玩

- 从南门向北走，经过仪典草坪到西区图书馆。按 **W / S** 前进后退，**A / D** 转向，**Shift** 加速，**空格** 跳跃，**V** 在第一、第三人称间切换。拖动画面环顾，按 **C** 回正。手机用左侧摇杆控制方向，滑动右侧画面环顾。
- **B** 骑车，**E** 驾驶，**F** 飞行。骑车或驾驶时按空格刹车，遇台阶下车步行。飞行时按空格升高，**Q** 降低，再按 **F** 在可通行处降落。
- **M** 打开地图。搜索名称、校图编号或拼音别名，选择落地、飞往或指路。选择指路后按 **G** 或点右下角方向按钮，按住前进沿路线走。手动转向可退出跟随。模型估算的步道仅用于游戏，请勿用于实地导航。
- 在地图上拖动旋转，右键拖动平移，滚轮或双指缩放。白模和沙盘共用机位。点「原作导览」选择东区经庄里山飞往西区的两分钟航线，或从仁园到北大楼的步行镜头。步行导览放慢至六分钟，支持暂停、跳段和退出，退出时回到之前的机位。
- 按 **J** 查看 20 枚地标印章、乘观光车或开始 48 秒南门挑战。按 **T** 切换昼暮，**P** 拍照，**H** 打开设置，选择角色和 30 或 60 帧模式。位置、视角、探索记录、照片和成绩存于当前浏览器。只查看地图或导览不会写入漫游位置。
- 在同一浏览器的多个标签页游玩时，收集的印章和明信片进度会合并，计时挑战保留最快成绩。切回原标签页拍照不会覆盖另一个标签页保存的位置。

音效默认关闭。点右上方的喇叭可开启脚步、跳跃、拍照和收集提示音。最后一声结束后会暂停音频处理，下一次动作自动恢复。切到地图或后台时会立即停止播放。

## 验证与维护

在本服务目录使用 Bun 1.4.2 和本机 Chrome。日常构建直接使用 `models/` 下的网页模型和 `data/` 下的索引，重新导出模型才需要 Blender。默认测试启动独立的本地服务，使用临时浏览器上下文。

```sh
bun install --frozen-lockfile
bun run build:dev
bun run test:e2e
bun run test:play
bun run test:loading
bun run test:power
# 本地另装有匹配版本的 Playwright WebKit 时可运行
NJU_ENGINE=webkit bun run test:e2e
NJU_ENGINE=webkit bun run test:loading
# macOS, Xcode, iPhone 17 and an iOS 26+ Simulator runtime
bun run test:ios
```

### 加载与功耗检查

- 首次进入时，南门、白模和沙盘分别预载各自首屏所需的脚本与模型。通过地标链接或存档进入时，先读校区索引，复用场景的下载队列。第一视角和车内视角跳过步行角色。HTML 入口启动的模型下载直接交给场景复用，避免浏览器在临时会话中重复获取同一分片。近景按 192 米分区，高程和碰撞数据分区独立读取，寻路时才取一米分辨率的连通图。
- 本机运行 `test:e2e` 时，浏览器和预览服务器分别记录资源请求。WebKit 的复访测试使用独立的临时磁盘档案，退出后删除。部分缓存命中在性能记录中仍显示 300 字节，测试会核实服务端是否确实收到请求。
- 切换视图时，跳过队列中已经不可见的分区，已下载的切片可以复用。为主动切换和移动预留两个请求位置。在普通连接上，当前视图加载完毕后才会预取相邻近景。使用 `?prefetch=0` 可关闭预取，已有查询参数时追加 `&prefetch=0`。
- 首帧显示后，若浏览器检测到断网且模型或贴图请求失败，暂停排队中的细节下载。联网并返回页面后，只对当前视图仍需要的失败分片自动补取一次。已收到的分片继续复用。断网期间从沙盘切到白模会跳过待下载的树冠、植被和阴影。`test:loading` 验证了三个入口的恢复、切回沙盘和存档保持。
- 在白模和沙盘上点选建筑时，先检查点击射线经过的分区，再按原模型的顺序每 64 个三角面一组排除无关表面。第一次点到相应分区时才计算分组边界，网格释放后即可回收。36 处地标按原作建筑表面识别，其他地点按位置判断。测试用原始场景中的建筑和地面对比 Three.js 的命中坐标。
- 旋转或缩放地图时，每帧先读取一次视口尺寸，再计算路线和标签位置。只回收不再显示的标签，仍在屏幕上的地标沿用原按钮，减少文字重绘，也让键盘焦点跟随原地标。
- 漫游时原地转身只旋转小地图的方向箭头。移动、切换交通方式或改变路线后再更新底图。拖动或锁定鼠标环顾时，每隔约 1.4 秒保存一次位置和视角。松手、画面恢复清晰或切到后台时保存最后的朝向。
- 地图和漫游按需绘制，移动时限制像素数，停下后恢复清晰度。`test:loading` 检查存档、地标链接、地形延迟和切换沙盘时的请求顺序。`test:power` 检查静止、唤醒、模型驻留数量，并对比开启与关闭视野剔除后的像素。它还会在三个入口分别触发 WebGL 上下文丢失和恢复，核对角色停步、导览暂停、存档保留及自动重绘。它也检查音效结束后的音频时钟、快速开关和下载途中切到后台的行为。另用独立浏览器实际切换标签，检查隐藏事件、停止绘制、保存位置和恢复后的第一次输入。

[模型转换说明](models.md)记录原文件指纹、坐标和可复现步骤。[发布指南](../../../deployment/docs/suzhou-nju.md)记录路由、检查和回退流程。

## 模型与许可

本项目使用 [SpatiaOS contributors 的 NJU-Suzhou v1.0.0](https://github.com/SpatiaOS/NJU-Suzhou/releases/tag/v1.0.0) 原创场景和文档，按 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) 署名。我们将 Blender 网格、材质和相机路径转换为可交互的网页资源，优化细节，添加实时光照、地面通行规则和游玩系统。独立项目，与南京大学无隶属或背书关系。名称与标志权利归原权利人。游戏位置和高度为模型估算，仅供游玩。

参见[原项目分项许可](https://github.com/SpatiaOS/NJU-Suzhou/blob/27b47bee6334ef7e3387cf9191fe29486c837e4c/LICENSES.md)、[资料来源](https://github.com/SpatiaOS/NJU-Suzhou/blob/27b47bee6334ef7e3387cf9191fe29486c837e4c/Notes/sources.txt)和[重建手记](https://github.com/SpatiaOS/NJU-Suzhou/blob/27b47bee6334ef7e3387cf9191fe29486c837e4c/MAKING_OF.md)。Poly Haven 材质为 CC0。校训轮廓源自 [NJUVisual](https://github.com/nju-lug/NJUVisual)，© 2021–2022 Nanjing University Linux User Group，[LPPL 1.3c 或更新版本](https://www.latex-project.org/lppl/lppl-1-3c/)，上游作者不维护此改编。

Terrain produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA. All rights reserved. Contains modified Copernicus Sentinel data 2026 where indicated.

## 验收范围

- 建筑轮廓、立面、高程和地面均取自原场景。以两座田径场、北大楼到大礼堂的间距和校图编号核对方向与比例。Blender 的东、北、上坐标按米换成 Three.js 的东、上、南。校图标号与实际门口有偏差。
- 近看门楼和图书馆，检查入口净空、窗格、背面与地面接缝。沿镜心湖看岸线与水面，检查不能走入深水。切换到庄里山和东西区俯视，检查轮廓、道路连续和树冠遮挡。
- 桌面和触屏分别试走、骑行、驾驶、飞行和切换人称。验证两个地图能互切且保存机位，查看地图不改动步行存档。检查冷启动、复访和关闭预取，确认按需下载。
