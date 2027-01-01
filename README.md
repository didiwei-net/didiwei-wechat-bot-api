# 滴滴微 · 微信机器人 API 官方接入示例

> 正常的使用场景不会引发封号，团队已稳定使用 1 年以上，在方便自己的同时也请不要伤害微信
>
> 为了让微信和滴滴微稳定运行，自行部署时请准备一台闲置电脑或云服务器。两者都建议使用 **Intel 或 AMD 的 x86-64（x64）处理器**。
>
> - 闲置电脑建议安装 **Windows 11（64 位）**。
> - 云服务器建议选择 **Windows Server 2022（64 位，带桌面体验）**，方便通过远程桌面登录微信。
>
> 不想折腾的话，可以从仓库右侧进入[官网](https://didiwei.net/?ddw=DCWlQXf019UO)，直接使用云服务。
>
> 想自己折腾也无需逆向。项目使用 **Rust** 开发（非协议）。通过官网公布的邮箱联系我们，即可无偿获赠底层源码。

**简体中文** · [English](README.en.md)　|　[滴滴微官网](https://didiwei.net/?ddw=DCWlQXf019UO) · [接口文档](https://didiwei.net/docs?ddw=d9A_uMlFSqux) · [OpenAPI JSON](https://api.didiwei.net/api/openapi.json)

滴滴微（Didiwei）把已登录的 Windows 微信客户端接入 HTTP API。程序可以发送微信消息、读取好友和群聊、接收 Webhook 回调、查询本机聊天记录、下载附件，以及管理消息转发规则。

这里提供滴滴微官方维护的接入示例。开源范围为本仓库的示例与文档。线上调用需要运行滴滴微客户端，并为当前微信账号开通 API 权限。

### 直接导入 Postman 和 n8n

点开文件，选 **Download raw file** 下载。n8n 里选择 **Import from File**，保留 `live=false`，点 **Execute workflow** 看预览。版本通知会读取 GitHub 公开数据，另两个模板自带模拟事件。手动预览不会给微信发消息。

| 资源 | 第一次可以这样试 |
| --- | --- |
| [Postman 接口集合](Didiwei-WeChat.postman_collection.json) | 导入私有工作区，本地环境变量 `apiToken` 只填令牌。先查询微信状态。写操作要按每个请求中的说明单独设置 `confirmAction`，用完清空。 |
| [n8n · GitHub 版本通知](release-to-wechat.n8n.json) | 手动运行查看最新稳定版。每天检查最近 30 条发布，筛选 24 小时内的新稳定版。 |
| [n8n · 微信群关键词提醒](keyword-to-wechat.n8n.json) | 指定授权群，命中后只提醒关键词，不转发原文。 |
| [n8n · 服务器告警](alertmanager-to-wechat.n8n.json) | 从 Alertmanager 的一批告警中筛出严重且未恢复的事件，按指纹去重。 |
| [离线 Webhook 调试台](WeChat-Webhook-Lab.html) | 下载原始 HTML 并用浏览器打开，粘贴脱敏回调，检查群消息匹配结果。工具不请求任何接口。 |

**正式使用前**，在 n8n 发送节点选择 HTTP Header Auth，名称填 `Authorization`，值填 `Bearer YOUR_TOKEN`，先用文件传输助手 `filehelper`。每个 Webhook 都要换成自己生成的私密随机路径。群消息回调没有签名校验，请在网关限制来源。告警入口要另配独立的 Header Auth。核对接收人及授权后才能打开设置节点的 `live` 并发布。收到 Webhook 和微信投递成功是两步，重试前先查单。

| 从这里开始 | 可以验证什么 | 运行环境 |
| --- | --- | --- |
| [send.mjs](send.mjs) | 连接状态、发送文字、按请求编号或任务编号查结果 | Node.js 20+ |
| [inbox.py](inbox.py) | 读取收件缓存、按游标续读、检测消息缺口 | Python 3.10+ |
| [接口速查](#20-个公开接口) | 20 个操作的请求方法、参数和返回值 | 任意 HTTP 客户端 |

## 先在本地预览

两个脚本都使用标准库。下载仓库后，在项目目录中执行以下任意一条命令。默认只在终端预览请求，无需令牌，也不会联网。

```sh
node send.mjs
python3 inbox.py
```

## 连接自己的微信

1. 在滴滴微客户端连接微信，确认微信已登录，并为对应滴滴码开通 API。
2. 在[管理中心](https://app.didiwei.net/)选择当前微信，进入「接口接入」复制接口令牌。
3. 在运行示例的终端设置临时环境变量 `DIDIWEI_TOKEN`。接口令牌只放在 `Authorization: Bearer …` 请求头中。请勿将令牌写进代码、截图、日志或 Issue。

<details>
<summary>在终端中隐藏输入令牌</summary>

**Bash / zsh**

```sh
printf 'DIDIWEI_TOKEN > '
read -rs DIDIWEI_TOKEN
export DIDIWEI_TOKEN
printf '\n'
```

**PowerShell 7.1+**

```powershell
$env:DIDIWEI_TOKEN = Read-Host "DIDIWEI_TOKEN" -MaskInput
```

完成后关闭终端，或在 Bash / zsh 中执行 `unset DIDIWEI_TOKEN`，在 PowerShell 中执行 `Remove-Item Env:DIDIWEI_TOKEN`。

</details>

### 检查连接

```sh
node send.mjs status
```

`online` 表示客户端与服务连接正常，`connected` 表示已连接微信，`loggedIn` 表示已登录微信。发送前还需开启远程发送 `remoteSend`。

也可在 Bash / zsh 中用 cURL 直接调用。原始响应可能包含微信账号信息，请在自己的终端查看。

```sh
printf 'Authorization: Bearer %s\n' "$DIDIWEI_TOKEN" |
  curl --silent --show-error --fail --max-time 30 --header @- https://api.didiwei.net/api/status
```

### 发送与查单

**以下命令会真实发送一条固定的测试文字到文件传输助手。每次执行都创建新的请求编号。**

```sh
node send.mjs send
```

程序在发出请求前打印带 `requestId` 的查询命令。若请求超时，先执行打印出的 `lookup` 命令。若已取得任务编号 `data.id`，可直接查询该任务。下面两条查询都不会重发消息。

```sh
node send.mjs lookup REQUEST_ID
node send.mjs job JOB_ID
```

| 结果 | 含义与处理 |
| --- | --- |
| `delivered` | 微信确认执行。对方是否收到或已读仍未知。 |
| `pending` / `unknown` | 等待确认，稍后再查。暂时查不到记录时，请求仍可能在途。 |
| `failed` | 执行失败，可在接口结果的 `data.error` 中查看原因。 |

自行对接时，一条消息只生成一个 `requestId`。重试保留原编号及原内容，也可用 `Idempotency-Key` 请求头传入编号。同编号对应不同内容会返回 `409`。微信消息编号 `messageId` 始终按字符串处理。

### 读取新消息

先开启「消息接收」。第一次读取最近 20 条，之后把返回的 `cursor` 替换到第二条命令中的 `CURSOR`。示例仅输出条数和分页信息，消息内容在 `data.items` 中。

```sh
python3 inbox.py --read
python3 inbox.py --read --after CURSOR
```

- `hasMore=true` 时继续使用新游标读取。`gap=true` 或 HTTP `409` 表示可能存在缺口，请检查账号、游标和缓存状态。
- 收件缓存仅保留他人发来的消息，每台设备最多 100 条、2 MiB，最长 1 小时。需要更早的记录或自己发出的消息时，查询微信电脑保留的本机历史。
- 两个脚本都用退出码 `0` 表示成功，`1` 表示请求或任务失败。查单待确认、收件有缺口时返回 `2`。

### Webhook 消息回调

在管理中心选择目标微信，打开「我的配置 → 消息回调」，填写自己控制的公网 HTTPS 地址。点「测试回调」会发送一条带 `is_test=true` 的模拟消息。接收端应处理 JSON 格式的 `POST`，成功后返回 HTTP `2xx`。

确认测试成功后，开启「消息接收」和「启用回调」并保存。正式推送不带 `is_test`，也不会推送自己发出的消息。可读取 `id`、`sender`、`roomid`、`type`、`content` 和 `is_at`。按当前微信和消息编号去重，避免在日志中记录消息正文。

## 20 个公开接口

基础地址为 `https://api.didiwei.net`。点击接口查看参数和完整响应。普通 JSON 响应先检查 HTTP 状态和 `code`，成功时 `code=0`。发送任务还需检查 `data.status`。

| 能力 | 接口 | 参数与返回值 |
| --- | --- | --- |
| 当前状态 | [`GET /api/status`](https://didiwei.net/docs/get_api_status) | 区分客户端在线、微信连接、微信登录和远程发送开关，取 `data.id` 作为 `robotId`。 |
| 微信列表 | [`GET /api/robots`](https://didiwei.net/docs/get_api_robots) | 返回此令牌有权访问的微信列表、在线状态和配置。 |
| 微信通讯录 | [`GET /api/contacts`](https://didiwei.net/docs/get_api_contacts) | 从 `data.items` 读取好友和群聊，群编号以 `@chatroom` 结尾。 |
| 通讯录同步 | [`POST /api/robots/{id}/sync`](https://didiwei.net/docs/post_api_robots_id_sync) | 让已登录的微信客户端同步通讯录，返回任务状态。 |
| 微信群 | [`GET /api/robots/{id}/groups`](https://didiwei.net/docs/get_api_robots_id_groups) | 读取已启用的群 `enabled`、已用名额 `used` 和上限 `limit`。 |
| 消息类型 | [`GET /api/message-types`](https://didiwei.net/docs/get_api_message-types) | 查询可用的消息类型标识和名称。 |
| 发送微信消息 | [`POST /api/messages/send`](https://didiwei.net/docs/post_api_messages_send) | 支持文字、群内 @、图片、文件、链接卡片、原消息转发和拍一拍。 |
| 按请求查单 | [`GET /api/jobs`](https://didiwei.net/docs/get_api_jobs) | 传 `robotId` 查最近 50 条任务，加 `requestId` 精确查询一次请求。 |
| 按任务查单 | [`GET /api/jobs/{id}`](https://didiwei.net/docs/get_api_jobs_id) | 传发送结果中的 `data.id`，读取任务状态和错误信息。 |
| 接收新消息 | [`GET /api/messages`](https://didiwei.net/docs/get_api_messages) | 按 `topic` 过滤好友或群，使用 `after` 续读他人发来的消息。 |
| 微信聊天记录 | [`GET /api/messages/history`](https://didiwei.net/docs/queryHistoryMessages) | 按会话、时间、类型或关键词检索本机记录，含自己发出的消息，用 `before` 向前翻页。 |
| 附件状态 | [`GET /api/messages/attachment/status`](https://didiwei.net/docs/prepareHistoryAttachment) | 用历史消息的 `ref` 检查原件是否就绪、等待下载或不可用。 |
| 附件下载 | [`GET /api/messages/attachment`](https://didiwei.net/docs/downloadHistoryAttachment) | 就绪后返回图片或文件的二进制内容。`202` 和 `410` 返回 JSON。 |
| 分块读取 | [`GET /api/messages/attachment/chunk`](https://didiwei.net/docs/readHistoryAttachmentChunk) | 用 `transfer` 和 `offset` 顺序读取数据，完整校验后再保存。 |
| 附件直传 | [`POST /api/messages/attachment/push`](https://didiwei.net/docs/pushAttachmentDirect) | 提供附件引用和经授权的公网上传地址，由客户端直传。 |
| 功能开关 | [`PATCH /api/robots/{id}/config`](https://didiwei.net/docs/patch_api_robots_id_config) | 按需设置远程发送 `remoteSend`、消息接收 `listen` 和自动转发 `forwarding`。 |
| 查询转发规则 | [`GET /api/rules`](https://didiwei.net/docs/get_api_rules) | 传 `robotId` 读取当前微信的规则列表。 |
| 新增转发规则 | [`POST /api/rules`](https://didiwei.net/docs/post_api_rules) | 指定来源、目标、消息类型、关键词和转发方式。 |
| 修改转发规则 | [`PATCH /api/rules/{id}`](https://didiwei.net/docs/patch_api_rules_id) | 提交完整规则，可调整过滤条件或暂停转发。 |
| 删除转发规则 | [`DELETE /api/rules/{id}`](https://didiwei.net/docs/delete_api_rules_id) | 路径填规则编号，请求体携带 `robotId`，成功返回 `data=true`。 |

## 接入边界

- **收件人**　`receiver` 使用好友 `wxid` 或群编号。向群发送前，需在客户端启用目标群。群内 @ 用 `aters` 指定成员的微信 ID。
- **图片与文件**　远程发送用 `type=image` 或 `type=file`，并给出微信电脑可以下载的公网 HTTPS `url`。调用端电脑上的文件路径只对调用端有效。发送接口不接收文件正文。
- **权限与错误**　令牌跟随对应的滴滴码和微信账号。`401` 检查令牌，`403` 检查授权和功能开关，`409` 检查当前微信及请求上下文，`429` 降低频率，`503` 检查客户端连接。离线时发送失败的消息不会自动补发。

## 许可

[MIT](LICENSE) · 仅适用于本仓库。滴滴微是独立的第三方产品，与腾讯或微信官方无隶属关系。请仅处理有权访问的账号与消息。
