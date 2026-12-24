# 翔安校区建筑研究模型

范围为南门、主楼群四栋、黄朝阳楼、周隆泉楼及北部新工科大楼。德旺图书馆与管委会所在中轴楼体单列为构图参照，可隐藏。模型只覆盖这些点位，未复原完整校园地形、路网或室内。

## 依据

- [校区地图](https://xaxq.xmu.edu.cn/xqgk/xqdt.htm) 2024.09 总体规划设计图，5858 × 4539。原图 SHA-256 为 9FD205D3AD4B486C656753415B4A2A067A2D8F984520A106D84840F7B97FEC7C。
- [校区风光](https://xaxq.xmu.edu.cn/xqgk/xqfg.htm) 首张南面航拍，SHA-256 为 356BF15DFBC22A796578947CAEC2DB252942E4D5D3BD609A929536AE19084B51。依据四座前翼的浅色石墙、橙红坡顶、居中山花及拱门、门柱间开放通道、水池和升旗台布置。未将校方原图纳入仓库。
- [基建处项目记录](https://jjc.xmu.edu.cn/info/1019/55981.htm) 另列新工科大楼 B、C 栋。本次按规划图综合实验楼以南标注的楼体建模，不推断扩建落位。

## 比例和精度

以图上南广场像素 (3144,3756) 为原点，向右为 X，向上为 Y，Z 为高程，地面统一为 0。按 300 米约 686 像素估计。脚本 sites 使用从 (1400,3060) 起算的半尺寸图坐标，按照屋顶外缘手工读数、矩形拆分和旋转，存在阴影、标注覆盖和取整误差。北部建筑沿用同一基准。未进行地理配准。

主楼群编号及公共实验楼用途沿用委托，规划图能核对楼名和5号楼标记。各层净高、开间、窗数、台阶、次立面、连廊与屋脊构造均有推定，统一层距 4.2 米。黄朝阳楼、周隆泉楼、新工科大楼主要依据平面推演，外观尚需近景确认。南广场陈嘉庚铜像采用同仓库 world-xmu/models/chen-jiageng.blend 内的群贤广场集合，保留底座，非翔安现场扫描。各构件按种类和材质分组，部分接缝处体块相交，适于视觉研究。

## 重建

从仓库根目录使用 Blender 4.5.18 LTS 和带 Pillow 的 Python，第二条命令可追加中文字体路径。输出会更新同名模型、核对图和图册。

```powershell
& $env:BLENDER --background --factory-startup --disable-autoexec --python-exit-code 1 --python services/world-xmu-xiangan/source-code/blender/landmark_studies.py -- --views
python services/world-xmu-xiangan/source-code/blender/landmark_sheets.py
```

打开 models/xiang-an-white.blend 检查体块，打开 models/xiang-an.blend 检查细部。默认视角为南侧建筑群，选中新工科大楼集合内网格按小键盘句点即可聚焦。三视图沿各楼局部轴线正交投影，前方为局部负 Y。即梦 SD5.5 尚未接入，未使用其输出。

## 在校园漫游和地图中查看

在服务目录使用 Blender 4.5.18 LTS 重新导出。日常构建只需 Bun 和已提交的导出结果。构建会核对两份源工程的 SHA-256、模型分块和解压后的内容。

```sh
"$BLENDER" --background --factory-startup --disable-autoexec --python-exit-code 1 --python source-code/blender/export_landmarks.py
bun run build:dev
bun run test:e2e
```

导出脚本核对两版的主体和屋顶轮廓，将局部坐标转换为网页的 X 向东、Y 向上、Z 向南。主体、屋面和门廊剖面写入 `models/landmarks.json`。彩色场景按 `models/landmark-bays.json` 实例化 8048 组窗。靠近并看到铜像时再加载简化后的 `models/jiageng.glb`。建筑白模和碰撞检测使用同一套简化体块。

七座楼在校园中按各自地块调整朝向和长宽，保留建模层高。新工科大楼使用本地编号 -3，位于综合实验楼以南。南门与水池对齐现有道路，广场下层接两段各十级的台阶。每级约 0.16 米，合计约 3.2 米，沿用漫游地形估算值，现场高差待测。中轴参照楼不重复导入，德旺图书馆保留原有大厅、窗组和入口。

在漫游地址 `/?place=statue` 或沙盘地址 `/sky_view?mode=sandsandbox&place=south-plaza` 中替换 `place` 即可前往指定地点。学武楼、坤銮楼、文宣楼、5 号楼、黄朝阳楼、周隆泉楼和新工科大楼依次对应 `xuewu`、`kunluan`、`wenxuan`、`building5`、`huangchaoyang`、`zhoulongquan` 和 `engineering`。这些地点不改变原来的 15 个探索印章。
