# 厦园同行

思明、翔安、漳州和马来西亚分校共用协议、连接管理、同伴选择、姓名标签、动作插值和文字聊天。地图、落脚点检查、人物装扮、车辆和存档归各校区。思明另提供打卡地点与合影逻辑。

- 浏览器在进入可玩画面后加载 `online`。传入当前场景、相机、位置采样、人物装配、移动到同伴附近和唤醒渲染的回调。思明将同一套 `client`、`controls`、`directory`、`chat` 和 `actors` 接到护照界面。单独打开地图时无需联机。其他玩家靠近后才加载人物，打开面板时才下载对应的界面。
- 首次联机时，浏览器用高优先级发送同源 `POST /api/campus/session`，并用 `Prefer: return=minimal` 请求仅返回会话 Cookie。新服务以 204 响应，身份由 WebSocket 的 `hello` 消息确认。旧客户端仍收到 200 和原有的身份 JSON。慢网下客户端等待响应头最多 20 秒，重复的联网通知共用同一次建连。收到繁忙响应时仍按 `Retry-After` 重试。
- 服务器从受信的虚拟主机和匹配的浏览器来源选择房间。四区各自保存身份，角色位置、可见名单、消息和附近玩家索引只留在内存。始终按房间隔离。
- 在思明，支持世界聊天的客户端通过 `choose.world` 声明能力。本房间在线少于 100 人（含发送者）时，`audience.world` 标示全房间公聊。接收人包括不同地点开启聊天且未互相隐藏的在线玩家。满 100 人、旧版发送端和其他校区继续按互见关系最多发给 10 人。角色显示仍限 10 人，私聊始终要求互见。服务端再次核对 `chat.world` 与已选 ID，不会为草稿追加收件人。
- 思明客户端在收到 `hello.privateChat` 后通过 `choose.direct` 声明支持私聊和回执。双方都支持时，`whisper` 只发给选定的同伴，接收方可以直接回复。旧版客户端继续使用 `chat`，私聊不降级到附近频道。回执只按原连接和消息 ID 匹配，公开频道只给发送者返回计数所需的状态，不附带接收者身份。
- 四个校区在生产共用思明发布的一个进程、一个整机 CPU 采样器和一组限额。没有玩家的房间停止更新。部署时先验证思明，再切换依赖它的客户端。参见[发布手册](../../nginx-routing/README.md#siming-and-the-issue-board)和[操作说明](../../services/world-xmu/not-code/live-campus.md)。

在各服务目录运行 `bun install --frozen-lockfile`。设置独立的 `WORLD_XMU_DATA_DIRECTORY`，运行 `bun run dev` 或构建后运行 `bun run preview`。工作站的每个预览只启动对应的房间。仓库根目录运行 `bun test services-libraries/xmu-multiplayer/tests` 可验证四个虚拟主机、同校聊天、跨校隔离与高负载暂停恢复。

构建完成后，在翔安、漳州或马来西亚的服务目录执行 `bun run test:companions`。它使用一次性的本地数据目录、独立的 Chrome 桌面和手机会话验证邀请链接、按昵称和 ID 搜索、固定与隐藏、移动同步、前往好友身边、双向文字聊天、单人切换与重连。思明的 `source-code/frontend-web-ux/tests/social.e2e.ts` 同时覆盖打卡和合影。自动化消息只发往本机。
