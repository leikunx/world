# 思明漫游实景验收

从[地点索引](../test/dataset/索引.json)、[场景](../test/dataset/日常场景.json)和[往返路线](../test/dataset/路线.json)选择目的地。八个分区覆盖主校区、白城与滨海沿线、海滨片区、校北山麓、海韵园教学区、海韵学生公寓与北区、思源谷与山路、芙蓉隧道与东西入口。各地点目录中的 README 给出机位与证据链接。别名和 AED 等图签归入父地点。尚不能独立定位的对象留在[候选清单](../test/dataset/候选地点.json)。

## 证据的用途

初版 SIM-20261224.1 登记 349 处地点、237 个实拍对照机位、1,229 个 Blender 正交视角、12 条双向步行路线。实拍只覆盖 48 处。测试量不能代表现实覆盖率。每项结论都要核查来源适用范围、年代、机位和遮挡。

- [资料迁移](../test/dataset/资料迁移.json)记录原路径、保留路径和内容摘要。地图、旧报告与 Blender 使用的有效依赖继续保留。按原使用范围管理照片，未取得再分发许可的照片只作内部比对。
- 实测、实拍及校方资料按 S、A、B 逐项计分。地图选区可判断图签位置，无法证明建筑外墙位置。实拍机位有配准误差时只核对可见特征。
- C 级结果只反映与固定版本模型的轮廓一致性。D 为估计，E 为未知。[评分约定](../test/dataset/评分约定.json)和[断言清单](../test/dataset/断言清单.json)决定分母。新增验收项目须保留旧版结果并对两版用同一标准重测。
- 未验证的适用项会阻止生成总分。各地点先在同一维度内等权，再对有适用项的维度等权。用精确分数比对档位，模型分单列。达到若干新档位只发布一次，保存各档对应的同一版本。

## 复测

在本服务目录执行。使用项目指定 Bun、Node、Chrome 与安装了 Pillow、NumPy 的 Python。离线核对只需要已登记的原件。浏览器采集另用独立的 WORLD_XMU_DATA_DIRECTORY、临时浏览器配置和仓库外的输出目录。线上仅检查公开路由，用 DNT 关闭统计。校图原始档案按[坐标系统](../test/dataset/坐标系统.json)的摘要核验。

```sh
set -eu
R=source-code/frontend-web-ux/tests/reality
T=test/dataset
node ../../.agents/skills/world-verify-test-dataset/scripts/audit.mjs "$PWD"
python3 -B "$R/test_reality.py"
```

将 SITE 设为相应本地构建地址或思明线上地址。REV 为该构建对应的完整 Git 提交号。OUT 是本轮新建的私有目录。各采集器末尾可附特定机位键、图签键、路线编号或模型视角编号进行排错。分数报告需要全量采集。

```sh
node "$R/capture.mjs" "$SITE" "$REV" "$OUT/photos"
node "$R/directory.mjs" "$SITE" "$REV" "$OUT/pins"
node "$R/walk.mjs" "$SITE" "$REV" "$OUT/walk"
node "$R/sandbox.mjs" "$SITE" "$REV" "$OUT/sky" "$T/沙盘取景.json"
python3 "$R/contours.py" "$T/沙盘取景.json" "$T" "$OUT/sky" "$OUT/model"
```

沙盘采集先从指定网站读取资源，再用同一份字节在本机回放地图机位。首帧必须与在线渲染逐字节一致。保留输出中的清单、轨迹和截图。重建对照模型时使用 [Blender 脚本](../source-code/blender/dataset_views.py)，将取景表与空输出目录作为 Blender 双短横线后的两个参数。单独复核，不覆盖已冻结的图。

按原件和截图逐张评审，将记录写入 OUT 下的 review.json。revision 填 REV，criteria 是断言清单的 SHA-256。shots 以机位键为索引。每一项的 sha256 必须来自实测截图，note 写明特征和差异。初版 verdict 依次为结构、材质、环境，1 表示满足全部预期，0 表示存在差异，? 表示未能核对。不得跨图片复用评审。ARCHIVE 指向本机已存档的 siming-20261221 校图目录。

```sh
python3 "$R/evaluate.py" "$REV" --photos "$OUT/photos" --pins "$OUT/pins" \
  --walk "$OUT/walk" --model "$OUT/model" --review "$OUT/review.json" \
  --archive "$ARCHIVE" --output "$OUT/scores"
python3 "$R/report.py" candidate --run "$OUT/scores" --photos "$OUT/photos" \
  --walk "$OUT/walk" --model "$OUT/model" --sky "$OUT/sky" \
  --notes "$OUT/notes.json" --output "$OUT/report"
```

本轮说明文件应包含版本、主分支、记录时间、标题、变化、分支差异、性能、待补、待办。使用 [report.py](../source-code/frontend-web-ux/tests/reality/report.py) 的 baseline 保存第一次线上评测，release 在通过发布核验后写入实际版本及线上验收依据，另传 --previous 指向使用同一标准的上一版评测目录。每个 HTML 含对照图，可以直接离线阅读。将报告放在本机的 not-code/runtime/思明复现报告，保留版本索引和历史文件。不要将采集目录或个人存档提交到 Git。
