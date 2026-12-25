# 翔安校图逐格验收

从[校图首页](https://map.xmu.edu.cn/#/home?campus=377507)切到[翔安校区](https://map.xmu.edu.cn/#/home?campus=377508)。沿用测绘记录中页面最大缩放 19。定位和投影依据见 [campus-survey.md](campus-survey.md)。校图属于 B 级官方资料，斜视插画的相似度不能证明第一人称实景还原度。

冻结清单在 `test/dataset/grid.json`，共 736 格。每格以层级和横纵坐标标识，图像为 256 × 256。西侧 24 × 24，东侧 8 × 20。每次截取 4 × 4 格，再按原坐标裁切。校图许可未确认，参考图只在本机比对，不进入 Git 或客户端。纵坐标 251280 的 24 格在 2026-12-24 请求时全部返回 HTTP 404，保留待补。

在服务目录构建并启动本地预览后，运行以下命令。每次使用空的输出目录避免混入旧截图。

```sh
node source-code/development-automation/tests/grid.browser.cjs ../../.codex/xa/run-new
bun source-code/development-automation/score-grid.ts ../../.codex/xa/refs ../../.codex/xa/run-new ../../.codex/xa/run-new.json 0.90 --strict
```

沿用 RGB 各通道 8 × 8 窗口的平均 SSIM。每一格均需达到 0.90。缺图、缺渲染或任一格未达标时严格模式写出报告并返回非零状态。建筑中心格单列统计，多个地点可共享一格。均分只用于诊断。更高门槛可改命令中的数字，保持同一清单和算法。
