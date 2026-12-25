# 学府路校区实景修订

母版采用[江苏大学轻量浏览工程](../resources/江苏大学_轻量浏览.blend)。原始几何、历史视图和地点索引保留。客户端将新增构件与保留的母版分面合并成同一套 Three.js 地块。白模、沙盘、漫游和碰撞沿用校园坐标。每个地点在 [models/refinements](../../models/refinements) 目录下保留精模工程、增量 GLB、用于压缩的三角面流和对象绑定清单。清单标记母版对象、移除的面段和新增的可编辑构件。地块验证从实际构建产物重组修改后的地点，再与原验收基准比较。主动改变轮廓也会计入模型差异。

## 二号门 005

校方[中门照片](https://jjc.ujs.edu.cn/content.jsp?urltype=news.NewsContentUrl&wbtreeid=1038&wbnewsid=1032)对应实拍013。校外视角确认左塔右弧墙、石材接缝、菱形钢件、校名石、门禁栏杆、路灯和花坛。校方三维地图提供弧墙、直墙和花坛平面布局参考。背面、开口数量、花坛长度及栏杆升起程度有估算。沿用原母版校名石与中英题字，未认定书法笔形、落款和固定件完全相符。

精模替代双塔，并去除原归在引道中的两处盒状体。三维校图中的西侧直墙以及东侧弧墙与校内路相接。铺装沿校园用地斜边收回。十组构件共 18,548 个三角面，分开检查梁、柱、入口栏杆及车辆净空。五向正交投影均在画面内。两侧入口按[通行用例](../../test/dataset/二号门复测.json)各实走步行、汽车和摩托车，六组均双向到达。测试不代表现场门禁许可。未计入现实交互分。

## 在工作站重建

从母版按[原件复建](../dataset.md)生成独立提取目录，使用 `white.py` 制作选中地点的工作白模。原始白模、生成图和调试截图仅在独立运行目录中保存。复测和交接时连同五向图、提示词和摘要核对。即梦生成图只按 D 级设计建议使用。工程保留原始字形几何，未用生成图重新描字。

```powershell
$service = "services/world-ujs"
$dev = "$service/source-code/development-automation"
& $env:BLENDER -b --factory-startup --disable-autoexec --python-exit-code 1 -P "$dev/refinements/white.py" -- $run 005
& $env:BLENDER -b --factory-startup --disable-autoexec --python-exit-code 1 -P "$dev/refinements/model.py" -- 005 "$run/white/005/005.blend" "$run/out" "$run/projections"
```

将 `extract.py` 和 `plan.mjs` 的输出放在 `$run/geometry`。核对生成的工程与新增构件，确认后更新相应的模型目录与 active.json。精模保存后重开、导出，再清空场景导入 GLB，对比节点名、三角面数、材料、包围盒、面中心均值和法向量。以导回的三角面和颜色编码。另在临时目录用 `python "$dev/surface.py" "$run/geometry" "$run/baked"` 重建地面和水面，核对变更范围再更新服务中的模型。执行服务构建和[同机位验收](../dataset.md)。`bridge.mjs` 的末尾参数取 005 时复测两侧通道，默认复测 006 玉带河桥。
