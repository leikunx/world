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
