# 读取或完成已有的本机复盘记录

[项目 Hook](../../../../.codex/hooks.json) 只在中断时清理对应会话的未结记录。普通输入和回复结束不创建记录。复盘技能无需数据库即可使用。只读或讨论时不写入记录，用户中断时立即停止。

从仓库根目录运行脚本。用户明确要求查看历史时，用 `history` 查询指定类别。只有旧会话已有本轮有效的 24 位复盘码时，才可将其代入 `<码>` 查看或完成该记录。按实际情况填写六个字段。不要为新会话生成复盘码。

```sh
bun --no-env-file .agents/skills/world-review-turn/scripts/review.mjs show <码>
bun --no-env-file .agents/skills/world-review-turn/scripts/review.mjs history dataset
bun --no-env-file .agents/skills/world-review-turn/scripts/review.mjs finish <码> dataset request,correction reuse,focused-test rework script,test pass
```

| 按顺序填写 | 可选代号 |
| --- | --- |
| 任务类型 | answer code dataset docs skill verify release other |
| 用户信号 | request correction repeat clarification constraint preference oneoff status |
| 有效做法 | reuse scope early-check focused-test parallel compare verify handoff none |
| 可避免的耗时 | reread rerun broad-test wait overlap retry rework serial missed-input none unknown |
| 改进措施 | reuse batch narrow parallel script test skill agents propose observe none |
| 改进验证 | pass fail pending na |

类型和验证单选，其余可用英文逗号多选。`none` 为确认没有，`unknown` 为缺少数据，`na` 为没有需要验证的变更。只写分类结论，禁止传入用户原话、命令、路径、密钥、原始输出或详细推理。

工具计数为零或 `observedToolMs` 为空时，按缺少统计处理。复盘优先使用命令已返回的耗时和测试报告。需要单独测量时，在同一脚本中用单调时钟记录起止，或用 shell 的 `time` 计时。没有数据时不推断工具次数或把时长记为零。统计时限从首次有效输入到登记时为止。历史比较限最近 20 个同类记录，仍须核对规模和验收条件。

临时状态与脱敏汇总只存于本机 Git 忽略的 `.codex/turn-reviews/`。同轮多次登记只认最新输入且不重复累计。没有新码时勿沿用以前的复盘码。故障放行，记录失败不能成为阻塞任务的理由。没有新授权时不更改 Hook 信任或上传记录。
