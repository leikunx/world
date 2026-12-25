# 思明建模原图

用浏览器直接打开[离线图册](index.html)。可按建筑名、编号、细节或提示词筛选，点击图板放大，按左右键翻页，按 Esc 返回。未采纳的版本也保留原图和取舍理由。

原始 PNG 保留平台标识和元数据。全部图板均为 D 级造型参考。实景还原和评分另查[验收依据](../../思明验收.md)。沙盘使用模型正交投影。模型生成资料、离线图册和实拍测试集都不进入游戏包。

- [早期地标](../../../data/survey/seedream/index.json)的 15 张原件沿用 Blender 工程原路径。旧清单的 `web` 记录当时沙盘缩略图的摘要，仅供追溯。
- [建南与自钦](../建南与自钦/index.json)、[海韵楼院](../海韵楼院/index.json)、[芙蓉楼群](../芙蓉楼群/index.json)和[白城海岸](../白城海岸/index.json)的原件按批次保存到本目录的 `原图/`。平台未出图的提交在清单中单列。
- [总清单](index.json)逐图记录输入、日期、用途、文件大小和 SHA-256。`file` 相对本目录，`source` 相对服务根目录。单独备份时要连同前述早期地标原件一起保留。

新增原件时保留下载字节，不重新编码。同步批次清单和总清单，在服务根目录用已安装 Pillow 的 Python 运行下列命令。省略 `--check` 可重建离线图册和 [SHA-256 清单](SHA256SUMS)。

```sh
python3 source-code/blender/seedream_gallery.py --check
bun test source-code/development-automation/tests/model-gallery.test.ts
```
