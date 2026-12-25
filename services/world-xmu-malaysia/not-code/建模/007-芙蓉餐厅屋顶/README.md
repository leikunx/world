# 007 芙蓉餐厅的入口与屋顶

从宿舍区经砖路到餐厅，先过环道，再在白色柱列间走上浅色铺地。校方 [VT004 俯拍和 VT162 近景](../../../test/dataset/007-芙蓉餐厅/01-真实资料/资料来源.json)能对上两侧停车带、芙蓉三号楼与四号楼的端墙、前方薄屋盖和后面两座凸起的设备间。VT001、VT002 也能看出朝向。原有游戏将正面开口和箭头置于东侧停车场一面，宿舍一侧的车位截断了通道。

保留环道中心、屋顶坐标、原有实拍机位及路线控制点。门扇、楼上开放用餐区、箭头与地图落点改朝宿舍通道。树冠退到两边，取消横在路口的车位。旧档仍用原坐标。带 D6 编号的门前细节测试以入口为参照，因此它们的世界坐标随门廊转向。对比时以固定的 VT162 和 R02 步行记录为准。

## 屋盖核对

[白模](../../../models/007-芙蓉餐厅屋顶/007-white.blend)和[细化工程](../../../models/007-芙蓉餐厅屋顶/007-detail.blend)只含横向屋盖、两侧支柱、中缝及后方设备间。米制，原点为 D6 圆心所在的地面，Z 向上，−Y 朝向宿舍。对应 Three.js 的 D6 局部坐标为 (Y, Z, X)，再按校园竖轴转 45°，平移至 (267.1512, 0, −278.6887)。高度、构件截面和玻璃颜色按照片估计，属 D 级。

[五向核对图](007-五向核对.jpg)左列为白模，右列为细化模型。正面和背面核对两个凸起和柱列，侧面核对设备间退距，顶部核对前板边缘、中缝及分格。Blender 4.5.18 重开两个工程后，导出并重新载入 [GLB](../../../models/007-芙蓉餐厅屋顶/007-roof.glb)，保留 3,332 个三角面，包围盒最大误差小于 0.000001 米。[原始核对记录](投影核对.json)为 C 级，仅用于复测文件和场景的一致性。

在服务目录生成新工程，需使用 Bun 1.4.2 和 Blender。

```sh
work="$(mktemp -d)"
scripts=source-code/development-automation/modeling
bun "$scripts/dining-roof-mesh.ts" "$work/parts"
"$BLENDER" -b --factory-startup --disable-autoexec --python-exit-code 1 -P "$scripts/dining-roof.py" -- "$work/parts/frames.json" "$work"
"$BLENDER" -b --factory-startup --disable-autoexec --python-exit-code 1 -P "$scripts/dining-roof.py" -- "$work/parts/frames.json" "$work" "$work/parts"
bun test source-code/frontend-web-ux/tests/fidelity/furong-approach.test.ts
```

## 即梦 Seedream 5.5 图板

待生成。未核实账号与额度。图板仅作 D 级参考，生成后检查朝向、柱数、中缝和屋盖分格。

> 只画厦门大学马来西亚分校芙蓉餐厅的屋顶和支撑组件。横向前板长约 51 米，进深约 20 米，边梁很薄，表面有灰黑分格。两端各五根圆柱成两排。后方正中是格栅玻璃采光带，左右两座相同的砖红色设备间高出前板，带白色转角、横带和平屋面。正面朝宿舍区。纯白背景，同一组件五个正交视图，依次为正、背、左、右、垂直俯视。俯视图的正面在下。画完整边缘，无其他建筑、人物或文字，横版 21:9，1.5K。
