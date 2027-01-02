# 思明游客的本机存档保护

普通新页只能从上一次成功保存的本机进度开始。取得游玩权之前，新页即使能漫游，也不能改写另一页的存档。恢复联机时不要求原页提交未保存动作。游客进度留在浏览器中。

## 旧版复现环境

复现脚本和命令保存在提交 `83f9f3cf2` 中。当时在 `services/world-xmu` 使用 Bun 1.4.2、Chrome、临时数据目录、隔离浏览器环境和本机回环服务器，需三个空闲端口。

[旧版复核命令（`83f9f3cf2`）](https://github.com/leikunx/world/blob/83f9f3cf24884958e4b5a7dcd2cef870c05ddf40/services/world-xmu/not-code/guest-save-checks.md#L9-L13)

[严格复现](https://github.com/leikunx/world/blob/83f9f3cf24884958e4b5a7dcd2cef870c05ddf40/services/world-xmu/source-code/frontend-web-ux/tests/guest-save.repro.ts)与[正常单人对照](https://github.com/leikunx/world/blob/83f9f3cf24884958e4b5a7dcd2cef870c05ddf40/services/world-xmu/source-code/frontend-web-ux/tests/guest-solo.e2e.ts)使用同一个[测试配置](https://github.com/leikunx/world/blob/83f9f3cf24884958e4b5a7dcd2cef870c05ddf40/services/world-xmu/source-code/frontend-web-ux/tests/guest-save.config.ts)。任一失败都返回非零。故障注入通过上述独立命令运行，便于在不同版本上保留失败结果。

## 怎样判断

1. A 显示 1 在线，按 E 上车再下车，每次等本机存档实际更新。记录步行存档的版本与完整内容。在同一浏览器环境打开 B。
2. 分别仅让 B 的联机脚本加载失败，或让 B 的会话请求返回 503 后尝试「切换单人」。检查 B 没有建立游玩连接，并确认不能使用保存。B 按 E，等车辆出现和渲染更新，再比较两页读到的存档。
3. 关闭 B，A 应保有原存档、显示 1 在线且可保存。A 按 E 后必须生成更高版本的驾驶档。仅检查驾驶状态可能把 B 抢写的驾驶档错算成 A 保存成功。
4. 在只有一页的对照中，主动切单人，驾驶后刷新，比较完整存档。下车，重新加入联机，再上车。应为原角色并持续保存，全程没有自动访问 `/api/save`。

## 已复现的差异

| 样本 | B 联机模块加载失败 | B 收到 503 后转单人 | 单页切单人并重新联机 |
| --- | --- | --- | --- |
| 公聊基线 `c3a21ad96` | 覆盖 | 覆盖 | 通过 |
| 启动即禁写、加载失败保持锁定的候选 | 通过 | 覆盖 | 通过 |

发生覆盖时，步行第 2 版被 B 改为驾驶第 3 版。A 仍显示在线，关 B 后再按 E 也不能续写。正常单页对照仍能保存，表明确实需要区分原页主动转单人与未获准的新页转单人。

以上为本机隔离复现，没有线上发生率数据。该脚本使用两个可见页面，原生单窗口自动切回需另验。
