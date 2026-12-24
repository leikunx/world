---
name: world-create-blender-model
description: 为 World 仓库的校园、街区和地标制作或精修可漫游的建筑模型。按 Blender 白模、即梦 Seedream 5.5 五视图、Blender 精模的顺序工作，核对同一模型的五向正交投影，并验证导出的 GLB。
---

# 从地点资料到可编辑的建筑模型

先确定 `services/<name>/`、地点编号、对象边界和交付范围。一座门楼、一栋宿舍、一组相连的楼翼都可以是一个对象。复用已有证据和通过检查的阶段，保留旧工程。只要求准备提示词或核图时，交付对应材料即可。

## 1. 用 Blender 建白模

1. 查地点的 `test/dataset/`、`not-code/resources/`、`data/` 和 `models/`。用校图、GIS 或航拍定占地、朝向和邻接，用实拍核对入口、层数与高差。区分屋檐投影和墙脚。逐属性记录来源、日期、许可、估值与未知项，沿用[地点证据分级](../world-build-test-dataset/references/place.md)。
2. 按[环境说明](../world-setup-project-env/references/modeling.md)确认 Blender。默认直接在 Blender 中用米制、Z 向上建立白模。每个地点保留独立集合、稳定编号、原点、地面标高、正面外法线和到校园坐标的变换。面向主入口定义左右。多入口时注明选定的街道或广场。
3. 先搭墙脚、翼楼与庭院，再定逐层标高、屋脊与出檐。扣出门洞、穿堂、架空层、连廊净空，标出台阶、坡道和围墙开口。叠合平面，核对一段独立已知距离，从入口走到另一侧，确认没有被实心盒子封死。保存并重开白模，留存五向正交底图。
4. **只有机器性能确实不足时才用 Sculta 做白模。** 先隔离单体、实例化重复构件、降低预览成本。仍因内存或交互性能无法工作时记录现象，按 [Sculta 导出说明](../world-create-service/references/sculta.md)保留 `.sculta`，以 `--strict --scene` 导出完整 GLB，导回 Blender 检查比例、朝向和通道。GLB 已是 Y 向上，避免再手动转一次轴。后续精建仍用 Blender。

## 2. 在即梦 5.5 建立五视图

先读[明德方法、可复制提示词和十个纠错实例](references/seedream.md)。将已核定的白模特征写进文字，逐栋用**即梦 AI · Seedream 5.5** 纯文字生成。选择 **21:9、1.5K、每处一张**，明德原图为 **2268 × 972**。一张图包含正面、背面、左侧、右侧和垂直俯视。俯视的正面朝图下方。按建筑长宽安排版面，保留完整屋面。

生成前核实账号可用性与本次额度授权。明德方法无需上传实拍或工程。缺少工具或额度时保存逐栋提示词、白模和待核对项，明确标记「待生成」。不擅自充值、换模型或把本地投影当作即梦产物。

保留含生成标识的原图、实际参数、完整提示词、文件摘要和逐图取舍。图板统一记 **D 级设计参考**。先核对五个方向是否齐全，再按俯视轮廓、相对位置、层与开间、材料、文字和通行状态逐项查错。矛盾处回查实拍、校图和白模，只弃用有问题的细节。需要重生时写清要纠正的结构，沿用其余约束，在授权内重试。

## 3. 回到 Blender 精建

- 从已校核的白模另存精模。先修楼翼转折、进退、屋脊和大洞口，再按标高铺开柱网、窗列、外廊和楼梯。将有证据的独特开间、入口、山墙、匾额单独处理。保留可编辑构件、材质槽和实例，避免用一张立面贴图封住通道。文字按现场核对后重做。
- 用选定机位检查侧后方、檐下、转角与眼高近景。对照日光实拍校准材质尺度、砖缝、玻璃和金属粗糙度。可穿过的门洞和楼梯同时检查可见几何、碰撞和支撑面。
- 重开 `.blend`。从同一精模、同一门扇状态、同一比例导出五向正交投影，和白模叠看入口轴、底边、檐线、屋面与楼翼。逐项说明变化依据。模型投影只作 C 级一致性核对。即梦图板和模型投影均不得代替独立实拍或混入现实还原评分。
- 若需接入漫游，导出 GLB 后重新载入，核对单位、节点、朝向、包围盒、材质与法线。让白模、沙盘和近景共用锚点。按[地点验收](../world-verify-and-refine/SKILL.md)对照相同机位，双向试走，复测邻接地块和按需加载。保留母版，按服务规则分块，设计原图和核对图不随客户端打包。

## 取同一模型的五向投影

[辅助脚本](scripts/five_views.py)在 Blender 后台隔离一个建筑集合，用 Workbench 输出五张同尺度 PNG 和 `views.json`，不保存对工程的修改。适用于已实体化的静态网格集合。`--yaw` 是从局部正面朝 −Y 起，绕 +Z 逆时针旋转的度数。若模型前方朝 +X，填 90。以下示例复核已经建好的学武楼。精模的门廊和檐口向外突出，先用它确定两版共用的取景范围。在仓库根目录运行，`BLENDER` 指向已安装的可执行文件。

```sh
set -e
out="$(mktemp -d)"
script=.agents/skills/world-create-blender-model/scripts/five_views.py
models=services/world-xmu-xiangan/models
"$BLENDER" --background --factory-startup --disable-autoexec "$models/xiang-an.blend" \
  --python-exit-code 1 --python "$script" -- --collection 学武楼 \
  --yaw -6 --out "$out/detail"
"$BLENDER" --background --factory-startup --disable-autoexec "$models/xiang-an-white.blend" \
  --python-exit-code 1 --python "$script" -- --collection 学武楼 \
  --frame "$out/detail/views.json" --out "$out/white"
echo "$out"
```

新建时只有白模，先对它使用 `--yaw`。精建后可用 `--frame` 复用相机，超出范围时改用覆盖更大的一版重新取景。两次独立自动取景会改变中心和比例。每次将 `--out` 指向新目录。脚本会检查透明空图和触边，人工确认檐角、基座和间隙完整。工作台图用于检查几何和材质分区，光照与纹理另用实际场景核对。

维护脚本时，用 `"$BLENDER" -b --factory-startup --disable-autoexec --python-exit-code 1 -P .agents/skills/world-create-blender-model/tests/check_five_views.py` 复测旋转后的左右、俯视朝向、构图复用和空图拒绝。

交付时按地点列出白模与精模路径、图板及复核记录、五向投影、导出件、实测结果和未核实部分。服务文档放在 `not-code/`。区分已完成、待生成与待补证，避免把估算写成测量值。
