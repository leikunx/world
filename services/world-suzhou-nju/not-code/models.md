# 苏州校区模型转换

场景来自 [SpatiaOS contributors 的 NJU-Suzhou v1.0.0](https://github.com/SpatiaOS/NJU-Suzhou/releases/tag/v1.0.0)，按 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) 改编。完整来源、地形、材质和校训的分项声明见[署名说明](README.md#模型与许可)。转换只读取网格、材质、植被和导览数据。原作者保留可编辑的 [Blender 文件](https://github.com/SpatiaOS/NJU-Suzhou/releases/download/v1.0.0/NJU-Suzhou-Campus.blend)，本仓库保留网页模型及转换工具。

## 输入和坐标

- `NJU-Suzhou-Campus.blend` 共 704,113,755 字节，SHA-256 为 `07c0b01eb54357dd338bc15bdfbdcc89a90e10d0be5f6add5b29a9089978440f`。导出器核对指纹、场景 07 和米制单位。原始文件、临时网格和生成的检查图请放在 Git 外。
- [原项目提交](https://github.com/SpatiaOS/NJU-Suzhou/tree/27b47bee6334ef7e3387cf9191fe29486c837e4c)中的地标索引、配准检查、连续航线、步行路径保存在 `data/`。来源的东、北、上坐标转换成网页的东、上、南坐标，即 `(x,y,z) → (x,z,-y)`。方向、距离和地标均按同一原点计算。
- 机甲和动作来自 World 校园角色库。网页端保留可编辑的两个 GLB 文件，构建时对顶点数据进行可逆的字节重排，加载时还原。两组角色独立请求。

## 在工作站重新导出

在服务目录使用 Blender 4.5 LTS、C++17 编译器和 Python 3.13。将 `NJU_BLEND` 指向下载的原文件，`BLENDER` 指向程序。选择一个空白临时目录，避免旧中间文件影响转换。生成过程会更新本项目的模型和地点文件，先保留本地修改。

```sh
set -eu
: "${BLENDER:?}" "${NJU_BLEND:?}"
export NJU_SCRATCH="$(mktemp -d)"
export PYTHONDONTWRITEBYTECODE=1
python3.13 -m venv "$NJU_SCRATCH/venv"
PY="$NJU_SCRATCH/venv/bin/python"
"$PY" -m pip install numpy==2.5.5 opencv-python-headless==5.1.0.95 pillow==13.0.0 meshoptimizer==0.2.30a0
B=source-code/blender
"$BLENDER" --background --factory-startup --disable-autoexec "$NJU_BLEND" --python-exit-code 1 --python "$B/extract.py" -- "$NJU_SCRATCH"
for script in pack navigation planting places; do
  "$PY" "$B/$script.py"
done
bun run build:dev
```

## 取舍与质量检查

- 原作场景 07「雨霁 · 从太湖大道到北大楼」提供主体。导出器读取 22,500 个网格对象，保留作者的建筑、道路和地形位置。按视距简化网格，将远景轮廓、地面、建筑和近景拆分，`models/geometry.json` 记录源场景和各文件指纹。
- 校图标记可能偏离实际屋顶。导出时用作者的 `地标索引.csv` 对照 Blender 子集合，将能唯一识别建筑的三角面编号区间写入 `data/building-faces.json`。每个区间记录起始编号、结束编号和校图号，结束编号不包含在内。只有俯视地图使用该索引。共用建筑、跨区域连廊、轨道和景观仍按位置选取。
- 树冠由原作树种投影成图集，按实例位置和比例绘制。阴影离线烘焙，光照、玻璃、湖水和昼暮由实时着色器呈现。网页模型省略一部分远处小构件和密植细节。
- 碰撞与脚下高度在半米网格采样。北大楼高台、落客环道和苏式园林石台使用原网格的高度。东园水庭的花岗石台面高 0.676 米，采样精度为 1/32 米。庭院镜潭和镜心湖的水面不可步行，石桥和岸边道路仍可通行。寻路图排除封闭或陡峭区域。构建测试按真实高度和障碍逐段回放南门到 64 个落脚点的路线，并核对观光车路线。
- 校图坐标和步行落点分开保存。九曲河的校图标记在林间，漫游从可通行的河岸望向河湾。北院园林从水石旁看亭子，教学圆庭从廊架内侧看庭院。改动 `places.py` 后需重新导出地标，检查第一人称、第三人称和指路抵达时的朝向。构建会沿视线检查身后 4.5 米及身前 2 米的通行数据。
- 场景 02 的飞行相机和场景 05 的步行相机按原始路径采样。长度检查分别约为 1,932 米和 3,527 米。导览时长为网页播放设置。
- 构建时保留 `models/` 中的原始导出文件。`mesh-pack.ts` 将 NJU1 的顶点、颜色和索引差值编码为 ZigZag 和无符号 LEB128，按原顺序写入 NJU2。浏览器在解码时直接写入 Three.js 的顶点与索引数组并计算包围盒。地面每行以绝对高度开始，之后只存相邻高度差。测试逐点对照原始高程，使用还原的地面数据检查步行路线。
- 已压缩的二进制流按不超过 96,000 字节切片。浏览器按清单顺序拼接后解码。JS、CSS 另有 Brotli 和 gzip 副本。构建逐个检查哈希、重组和还原结果，并对所有客户端文件执行 100,000 字节上限检查。
