---
name: world-review-turn
description: 在 World 仓库主代理每次准备发出最终回复时，静默复盘本轮全部用户输入、有效做法和可避免的耗时，验证改进并按权限保存本机脱敏统计。包括问答、交接和受阻收尾。
---

# 每轮结束前复盘

主代理在最终回复前执行一次。追加消息并入本轮，重新核对受影响的结论。进度消息、子代理收尾和系统补做提醒不另起复盘。与[输入反思](../world-improve-workflow/SKILL.md)共用已有证据，已解决的项只核对结果。普通问答也走完下列判断，允许没有可改项。

1. **逐条检查用户信号。** 对照最初目标、中途纠正、偏好和授权边界。逐次分辨是缺少约定、已有约定没执行、执行入口或验收遗漏，还是新需求。同类提醒跨轮复现是强信号。把反馈对应到可观察结果，检查用户下次能否省略这句话。临时要求、状态追问和自动续轮不直接变成仓库规则。
2. **对照开工时的投入产出判断。** 核对哪些工作缩小了交付差距、避免了实际风险或改变了下一步决定。比较预期和实际成本，检查是否在小项上反复投入、已有结论却再次派工、过早全量验收，指出当时最早可转向的信号。保留抓到问题的检查及其适用条件。没有效果证据时标为待验证。
3. **还原关键路径。** 优先用已有结果、时间和工具记录。核对重复读取、相同输入的重跑、覆盖无关区域的测试、空等、重试、串行依赖和多代理重复劳动。先查输入、代码、环境或假设是否变化。同一命令可能承担修复前后对照，测试通过本身不能证明测试多余。重叠区间只计一次，区分外部等待、用户决策、工具开销与可避免等待。缺数据写未知，禁止把总时长减工具时间当作浪费。
4. **提出更短的等质量路径并验证。** 对每个瓶颈指出可减少的具体步骤及保留的验收依据。按输入反思的范围和风险规则修复明确、可复用、低风险的问题并做针对性验证。不要为了提速跳过必要测试、减弱验收或扩大外发权限。不确定的留证，重要取舍再请用户判断。可比任务才对照耗时和质量，单次通过仅证明功能，节时结论需同条件前后数据。改好后复用验证结果收尾，不递归复盘。

## 使用本机数据

先遵守当前指令。只读、讨论、用户中断或无有效复盘码时，不为复盘创建文件或追索对话记录。只读和讨论只做上述判断，不改工程。遇到中断立即停止。无 Hook 时仍按 [AGENTS.md](../../../AGENTS.md) 复盘。只在确有改动、风险或需决定时向用户说明，省略内部过程、统计和复盘码。

有项目 Hook 提供的最新复盘码时，使用仓库根目录下的脚本。将 `<码>` 替换为本轮最新的 24 位码。通常只需最后一条，按实际情况替换六个字段。需要判断耗时时可先看本轮统计或同类历史。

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

[项目 Hook](../../../.codex/hooks.json) 只处理用户输入、中断和结束。繁忙时逐次工具统计会因启动超时报错，因此项目不再注册 `PreToolUse` 和 `PostToolUse`。旧会话即使沿用这些命令，脚本也会直接放行。工具计数为零或 `observedToolMs` 为空时，按缺少统计处理。复盘优先使用命令已返回的耗时和测试报告。需要单独测量时，在同一脚本中用单调时钟记录起止，或用 shell 的 `time` 计时。没有数据时不推断工具次数或把时长记为零。统计时限从首次有效输入到登记时为止。历史比较限最近 20 个同类记录，仍须核对规模和验收条件。

临时状态与脱敏汇总只存于本机 Git 忽略的 `.codex/turn-reviews/`。同轮多次登记只认最新输入且不重复累计。项目 Hook 需要人工信任。没有新码时勿沿用以前的复盘码。Stop 只在已登记开始、确有回复、没有完成记录且未补做时要求补一次。故障放行，记录失败不能成为阻塞任务的理由。没有新授权时不更改 Hook 信任或上传记录。
