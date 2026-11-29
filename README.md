# PA 的飞书 / Lark 通道

给 PA 加一个飞书机器人。它可以收发文本、图片、语音和文件，在群里接收 @，引用或进入话题回复，并把审批按钮交给 PA 处理。DeepSeek Harness（DSH）加载插件后，由 `paImGateway` 服务管理通道、主人配对和消息路由。

## 安装与启动

需要 Node.js 24.9+、DSH 0.2.2-rc.5 和已加载的 `paImGateway` 宿主插件。下列命令在本包目录运行。

```sh
npm install --ignore-scripts
npm run build
dsh plugin --profile pa add "$PWD"
dsh --profile pa --dump-config
dsh --profile pa
```

在 `$PA_DATA_DIR/pa-imgateway/feishu/config.json` 填应用凭证。DSH bundle 在未设置 `PA_DATA_DIR` 时使用当前 `DSH_HOME` 下的 `pa` 目录。缺配置时，通道状态会提示要填什么。补好文件后重启 DSH 即可。

```json
{
  "appId": "cli_填写你的应用ID",
  "appSecret": "填写你的应用Secret",
  "domain": "feishu"
}
```

保存后将文件权限设为 0600。用机器人私聊获取配对码，然后在同一 PA 数据目录运行 `pa-imgateway pair <配对码>`。建应用、开权限和真机验收步骤见[设置清单](docs/setup-checklist.md)。

## 应用权限

在飞书开发者后台「权限管理」开通所需的应用身份权限，再「创建版本并发布」。下表依据飞书官方文档。

| 级别 | 开通建议与用途 | 对应官方文档 |
| --- | --- | --- |
| 必需 | `im:message.p2p_msg:readonly`，接收私聊和配对消息。也可用 `im:message.p2p_msg`。 | [接收消息](https://open.feishu.cn/document/server-docs/im-v1/message/events/receive) |
| 必需 | `im:message:send_as_bot`，以机器人身份发送和回复。也可用 `im:message` 或历史权限 `im:message:send`，三选一。 | [发送消息](https://open.feishu.cn/document/server-docs/im-v1/message/create) · [回复消息](https://open.feishu.cn/document/server-docs/im-v1/message/reply) |
| 接收入站附件必需 | `im:message:readonly`，下载消息中的图片、文件和语音。也可用 `im:message.history:readonly` 或 `im:message`，三选一。 | [获取消息中的资源文件](https://open.feishu.cn/document/server-docs/im-v1/message/get-2) |
| 发送附件必需 | `im:resource`，上传图片和文件。也可用 `im:resource:upload`。 | [上传图片](https://open.feishu.cn/document/server-docs/im-v1/image/create) · [上传文件](https://open.feishu.cn/document/server-docs/im-v1/file/create) |
| 可选 | `im:message.group_at_msg:readonly`，接收群里 @ 机器人的消息。也可用 `im:message.group_at_msg`。 | [接收消息](https://open.feishu.cn/document/server-docs/im-v1/message/events/receive) |
| 可省略 | 编辑文本和更新卡片已由推荐的 `im:message:send_as_bot` 覆盖，可省略 `im:message:update`。编辑接口也接受 `im:message`。 | [编辑消息](https://open.feishu.cn/document/server-docs/im-v1/message/update) · [更新卡片](https://open.feishu.cn/document/server-docs/im-v1/message-card/patch) |
| 可选 | `im:message.reactions:write_only`，添加和删除“正在想”表情。也可用 `im:message`。 | [添加表情回复](https://open.feishu.cn/document/server-docs/im-v1/message-reaction/create) · [删除表情回复](https://open.feishu.cn/document/server-docs/im-v1/message-reaction/delete) |
| 可选 | `im:message.urgent`，启用审批的应用内加急。也可用历史权限 `im:message.urgent:app_send`。 | [发送应用内加急](https://open.feishu.cn/document/server-docs/im-v1/buzz-messages/urgent_app) |
| 无需 scope | 获取机器人的 Open ID。应用须启用机器人能力并发布。 | [获取机器人信息](https://open.feishu.cn/document/ukTMukTMukTM/uAjMxEjLwITMx4CMyETM) |

缺权限时，`pa-imgateway status` 会在「已连接」旁显示推荐的权限名。该操作成功后提示清除。缺下载权限时，PA 也会收到开通指引。版本发布后请重发原附件消息。DSH 日志记录失败的操作名、飞书错误码和 HTTP 状态，或者网络错误码。日志省略请求内容、凭证和飞书返回的原始说明。

## 可选设置

| 字段 | 作用 |
| --- | --- |
| `domain` | 缺省 `feishu`。国际版填 `lark`。接本地假服务器可填自定义 HTTP(S) base URL。 |
| `account` | 账号名，缺省为 App ID。它会进入去重 ID 和发送记录，使用同一应用时保持稳定。 |
| `render` | 缺省 `auto`。短纯文本回复用气泡，Markdown、通知、审批和按钮用卡片。`card` 强制用卡片，`text` 优先用气泡。带按钮或 `partial: true` 的消息始终用卡片。 |
| `threads` | 缺省 `quote`。`thread` 将有引用目标的回复发进话题。宿主也可以逐条指定 `inThread`。 |
| `typingEmoji` | 缺省 `Typing`，给该会话最近一条交给宿主的用户消息加表情。发出回复或满 60 秒后移除。填 `false` 关闭。 |
| `card.style` | `detail`（缺省）显示完整审批字段和灰色超时说明。`compact` 把审批细节放进默认收起的面板，保留一行摘要和操作按钮。 |
| `urgent` | 缺省 `off`。`app` 启用审批消息的应用内加急。有直接用户 Open ID、已知私聊对象或当前群聊引用对象时会尝试加急。 |
| `maxDownloadBytes` | 每个入站附件的本地上限，缺省 100 MB（104,857,600 字节）。飞书另有平台上限。 |
| `rateLimits.conversationQps` / `rateLimits.appQps` | 消息发送速率，缺省单会话每秒 5 条、应用每秒 50 条。飞书返回限流时会给宿主等待时间。 |

八张卡片的使用场景、样式和预览步骤见[卡片示例](examples/cards/README.md)。`npm run cards` 可从渲染函数重新生成。回复卡片没有标题栏，通知可带轻标题，审批按钮等宽并排。飞书客户端 7.20 起支持卡片 JSON 2.0。长消息优先在段落、行和代码块边界拆开，按钮在最后一个文字分片，附件逐个跟在后面。适配器公布的 `maxTextLength` 是每片正文 6,000 个 UTF-16 代码单元。序列化后另设气泡 140,000 字节、卡片 27,000 字节上限，给飞书约 150 KB 与 30 KB 的请求上限留出余量。[发送消息](https://open.feishu.cn/document/uAjLw4CM/ukTMukTMukTM/reference/im-v1/message/create?lang=en-US) · [卡片 JSON 2.0](https://open.feishu.cn/document/feishu-cards/card-json-v2-breaking-changes-release-notes?lang=en-US)

## 消息怎么保住

- **收件**。SDK 回调先把事件提交到 `feishu.sqlite` 的 WAL 队列，再向飞书确认。写入失败时 SDK 回 500，消息事件可由平台重推。按钮落盘后就显示“收到”，业务结果随后由 PA 回报。接口第 6 节的“宿主 resolve 后确认”在这里由本地持久队列接管重试责任，以满足飞书约 3 秒的确认期限。worker 按会话顺序下载附件、交给宿主，宿主失败则后台重试，重启继续。一条会话失败时其他会话照常交付。宿主成功后去重记录至少保留七天。进程在宿主成功后、更新队列之前崩溃时，宿主可能再次收到同一个 ID。[Node.js SDK 收事件](https://open.feishu.cn/document/uAjLw4CM/ukTMukTMukTM/server-side-sdk/nodejs-sdk/handling-events) · [回调概述](https://open.feishu.cn/document/event-subscription-guide/callback-subscription/callback-overview)
- **发送**。同一个 `key` 代表同一条逻辑消息。队列记录各分片的发送意图、上传凭证和消息 ID，重复提交时沿用原内容，只续发未完成的分片。服务器可能已发出时返回 `unknown`，一小时内保留原 key 重试，沿用飞书的 UUID。超过这个期限仍无法确认时，请先在会话里核对；适配器会保留未知记录。明确建连失败时返回 `network`。[发送消息](https://open.feishu.cn/document/uAjLw4CM/ukTMukTMukTM/reference/im-v1/message/create?lang=en-US)
- **复用连接断开**。若 Node 已标记连接为复用，且在收到响应前遇到连接重置或挂断，白名单内的请求会用独立的新连接立即重发一次。重发失败沿用错误映射，发送意图仍受原来的一小时去重窗口约束。超时、限流、业务错误、已收到响应、首次建连失败和停机后的请求走原有处理。[Node.js 的 `request.reusedSocket`](https://nodejs.org/download/release/latest-v24.x/docs/api/http.html#requestreusedsocket)
- **重发白名单**。GET 和取令牌可重复调用。发送和回复沿用原 UUID，编辑重送同一份完整内容。上传重新编码 multipart，最多多存一份用户看不到的素材。同一机器人对同一条消息添加同一个表情可重发，重发删除时表情已不存在算成功。应用内加急、没有 UUID 的发送或回复、其他写请求均只尝试一次。
- **附件**。纯图片、文件、语音和视频用空正文交给宿主，便于纯语音直接用转写。下载失败时，正文会说明原因。发送前会检查并上传所有尚未上传的附件，再发布正文。文件无法读取或超限时返回 `unsupported`，上传网络故障可以安全重试。大小提示按 1 MB = 1,048,576 字节、1 KB = 1,024 字节换算。不足 1 MB 用 KB，显示到一位小数并省略末尾的 `.0`。
- **传输超时**。普通接口默认 5 秒。上传、下载和等待服务器响应期间，用 `timeouts.stallMs` 判断连接是否停滞，默认 30 秒。这个选项可在创建适配器时传入，也可写入 DSH 的 `pa-imgateway-feishu` 插件配置。Node 根据 socket 读写和写队列的排空情况检测停滞。每次传输另有总上限，取 stall 时间与「60 秒 + 每 MiB 10 秒」的较大值，大小向上取整。下载用响应声明的大小，缺少长度时用本地下载上限。下载停滞最多再试一次。上传停滞返回 `network`，正文尚未发送。
- **慢下载提示**。附件下载约 1 秒后给原消息加“正在想”表情，适用于私聊和 @ 机器人的群消息。下载中表情会保留，交付后发出回复或满 60 秒时移除。设置 `typingEmoji: false` 可关闭。语音缺扩展名时补 `.ogg`，图片按类型补扩展名。
- **磁盘**。附件存于 `files/<队列序号>/`。每小时清理成功交付满七天的附件目录及去重记录，未交付的附件继续保留。停机中断的下载会清理临时文件，启动时也会清理遗留的 `.partial` 文件。迁移时带上整个数据目录。一个应用和数据目录只运行一个适配器实例。

## 已知限制

- 流式回复先用 `partial: true` 发送可编辑卡片，中间更新同样标 `partial: true`，最后一次编辑省略该字段或传 `false`。当前通过卡片 PATCH 更新，单条消息每秒最多 5 次，待发中间态会合并，定稿优先。编辑结果未知时等待约 1 秒和 2 秒，用最新待发内容重试，连续失败仍可发起后续编辑。CardKit 流式接口尚未实现。普通文本与富文本最多编辑 20 次，且需在飞书允许的期限内。[更新已发送的消息卡片](https://open.feishu.cn/document/server-docs/im-v1/message-card/patch) · [编辑消息](https://open.feishu.cn/document/server-docs/im-v1/message/update)
- 表情包、位置、名片和合并转发显示文字占位。Markdown 外链图显示图片说明，超出前五张的表格会转为代码块。下载的语音仍是原始 Ogg/Opus 音频。
- 附件在当前会话的交付顺序中下载，同一会话的后续消息会等附件完成，其他会话可继续。当前版本未实现 1 GB 分块下载、独立后台下载或断点续传。中断后重启会从头下载未完成的附件。
- 假服务器验证了真实 SDK 的 WebSocket 和 HTTP 行为，真 DSH 集成测试使用独立的假飞书和假模型。实际飞书与 Lark 租户、手机端卡片仍需按清单验收。

## 开发

`npm run typecheck` 检查源码，`npm run build` 生成 DSH 可加载的 JS，`npm test` 运行假飞书和卡片测试。HTTP/HTTPS 连接测试使用 `openssl` 生成一次性的自签证书，只有测试进程信任该证书。若旁边有 `../gateway/packages/conformance`，还会运行宿主的通用套件。示例卡片、渲染和配置测试可直接用 Node.js 运行 `node --test test/render.test.ts`。

`npm run test:integration` 启动真 DSH 0.2.2-rc.5 及真实宿主和飞书插件。先构建本包和宿主的 `@pa-imgateway/dsh`。集成测试默认读取 `../gateway`，也可用 `PA_TEST_HOST` 指向已构建的宿主快照。需要指定 DSH 的安装位置时，将 `PA_TEST_DSH_NODE_MODULES` 设为对应的 `node_modules` 目录。每次运行都在本包 `.tmp/` 使用独立的 DSH 和 PA 数据目录，飞书与模型请求均指向回环地址。
