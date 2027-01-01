# Didiwei · WeChat Bot API examples

[简体中文](README.md) · **English**　|　[Website](https://didiwei.net/?ddw=PngZICVhOzXE) · [API reference in Chinese](https://didiwei.net/docs?ddw=SZQOZpv4jX_B) · [OpenAPI JSON](https://api.didiwei.net/api/openapi.json)

Didiwei connects a signed-in WeChat client on Windows to an HTTP API. You can send messages, read contacts and groups, receive webhook events, search local chat history, download attachments and manage forwarding rules.

This is the official Didiwei integration demo. The examples and documentation here are open source. Live requests require a running Didiwei client and API access for the current WeChat account.

### Try the API without writing an integration

Download the JSON with **Download raw file**. Import each workflow in n8n with **Import from File**. Leave **live** off and choose **Execute workflow**. The GitHub example reads public releases. The other two include local examples. Manual previews never send a WeChat message.

| Resource | What to try |
| --- | --- |
| [Postman collection](Didiwei-WeChat.postman_collection.json) | Import into a private workspace. Set an unshared local `apiToken` without the Bearer prefix. Start with **Check WeChat status**. Each write needs its own local `confirmAction` as explained inside that request. |
| [n8n · GitHub releases](release-to-wechat.n8n.json) | Preview the newest stable tag. A daily check selects stable releases published in the previous 24 hours from the first 30 entries. |
| [n8n · Group keywords](keyword-to-wechat.n8n.json) | Match an approved group, then send the matched keyword without forwarding the message text. |
| [n8n · Alertmanager](alertmanager-to-wechat.n8n.json) | Send one WeChat notification per unique critical firing alert in a batch. |
| [Offline Webhook Lab](WeChat-Webhook-Lab.html) | Save the raw HTML file and open it locally. Paste a redacted callback to check keyword matching. The page makes no API calls. |

**Before live use** — For the outgoing HTTP Header Auth credential, set the name to `Authorization` and the value to `Bearer YOUR_TOKEN`. Start with `filehelper`. Use a new, private path for every webhook. The group callback has no signature check. Restrict it at your gateway and never reuse a published URL. Use a separate incoming Header Auth credential for Alertmanager. Turn on **live** in the settings node only after checking your authorized destination, then publish. A webhook acknowledgment does not confirm WeChat delivery. Check the job status before retrying.

| Start here | What you can check | Requirements |
| --- | --- | --- |
| [send.mjs](send.mjs) | Connection status, text delivery and job lookup | Node.js 20+ |
| [inbox.py](inbox.py) | Incoming messages, pagination and gaps in the cache | Python 3.10+ |
| [API index](#20-public-operations) | Methods, parameters and responses for 20 operations | Any HTTP client |

## Preview locally

Both examples use the standard library. Run either command in the repository directory. The default mode prints a request preview without a token or a network connection.

```sh
node send.mjs
python3 inbox.py
```

## Connect your WeChat account

1. Connect WeChat in the Didiwei client, sign in and enable API access for the corresponding license.
2. In the [dashboard](https://app.didiwei.net/), select your WeChat account and open **接口接入** to copy the API token.
3. Set `DIDIWEI_TOKEN` for the current terminal session. Send it only in the `Authorization: Bearer …` header. Keep tokens out of source files, screenshots, logs and issues.

<details>
<summary>Enter the token without displaying it</summary>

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

Close the terminal when finished, or run `unset DIDIWEI_TOKEN` in Bash / zsh or `Remove-Item Env:DIDIWEI_TOKEN` in PowerShell.

</details>

### Check connectivity

```sh
node send.mjs status
```

`online` tracks the client connection to the service. `connected` tracks the connection to WeChat. `loggedIn` indicates a signed-in account. Sending also requires `remoteSend`.

You can also use cURL in Bash or zsh. The raw response can include WeChat account details. Keep the output private.

```sh
printf 'Authorization: Bearer %s\n' "$DIDIWEI_TOKEN" |
  curl --silent --show-error --fail --max-time 30 --header @- https://api.didiwei.net/api/status
```

### Send and check the result

**This command sends one fixed test message to WeChat File Transfer Assistant. Each run creates a new request ID.**

```sh
node send.mjs send
```

Before sending, the script prints a lookup command with the original `requestId`. Run that command first if the request times out. If you have the job ID from `data.id`, query it directly. Both commands below are read-only.

```sh
node send.mjs lookup REQUEST_ID
node send.mjs job JOB_ID
```

| Status | Meaning |
| --- | --- |
| `delivered` | WeChat confirmed execution. Receipt and read status remain unknown. |
| `pending` / `unknown` | Check again later. An empty lookup may mean the request is still in flight. |
| `failed` | The job failed. Inspect `data.error` in the API response. |

In your own code, generate a unique `requestId` for each message. Reuse the same ID and content on retries. The API also accepts an `Idempotency-Key` header. Changing the content while reusing an ID returns `409`. Keep WeChat `messageId` values as strings to preserve precision.

### Read incoming messages

Enable **消息接收** first. The first command reads up to 20 recent messages. Replace `CURSOR` with the returned `cursor` to continue. The script prints only counts and pagination metadata. The messages are in `data.items`.

```sh
python3 inbox.py --read
python3 inbox.py --read --after CURSOR
```

- Continue with the new cursor while `hasMore=true`. A `gap=true` result or HTTP `409` can indicate missing messages. Check the account, cursor and cache.
- The inbox holds incoming messages for up to one hour, with a limit of 100 messages and 2 MiB per device. For older messages or your own sent messages, query local WeChat history.
- Both scripts exit with `0` for success and `1` for a failed request or job. An unconfirmed job or a gap in the inbox returns `2`.

### Webhook delivery

Select the target account in the dashboard. Open **我的配置 → 消息回调** and enter a public HTTPS URL you control. Click **测试回调** to receive a simulated JSON `POST` with `is_test=true`. Return HTTP `2xx` after accepting the event.

Enable **消息接收** and **启用回调**, then save. Live events omit `is_test` and exclude messages you sent. Read `id`, `sender`, `roomid`, `type`, `content` and `is_at`. Deduplicate by receiving account and message ID. Keep message bodies out of logs.

## 20 public operations

The base URL is `https://api.didiwei.net`. Each link opens a detailed endpoint reference. For JSON responses, check both the HTTP status and `code`. A successful request has `code=0`. For jobs, also inspect `data.status`.

| Capability | Endpoint | Parameters and result |
| --- | --- | --- |
| Status | [`GET /api/status`](https://didiwei.net/docs/get_api_status) | Check client connectivity, WeChat connection, login and remote sending separately. Use `data.id` as `robotId`. |
| Accounts | [`GET /api/robots`](https://didiwei.net/docs/get_api_robots) | List accounts, connection state and settings available to this token. |
| Contacts | [`GET /api/contacts`](https://didiwei.net/docs/get_api_contacts) | Read friends and groups from `data.items`. Group IDs end in `@chatroom`. |
| Sync contacts | [`POST /api/robots/{id}/sync`](https://didiwei.net/docs/post_api_robots_id_sync) | Ask the signed-in client to sync contacts and return a job. |
| Groups | [`GET /api/robots/{id}/groups`](https://didiwei.net/docs/get_api_robots_id_groups) | List enabled groups and read quota usage from `used` and `limit`. |
| Message types | [`GET /api/message-types`](https://didiwei.net/docs/get_api_message-types) | List supported message type identifiers and names. |
| Send | [`POST /api/messages/send`](https://didiwei.net/docs/post_api_messages_send) | Send text, group mentions, images, files, link cards, forwarded messages or a tap. |
| Find jobs | [`GET /api/jobs`](https://didiwei.net/docs/get_api_jobs) | Supply `robotId` for up to 50 recent jobs. Add `requestId` to look up a single request. |
| Job status | [`GET /api/jobs/{id}`](https://didiwei.net/docs/get_api_jobs_id) | Use `data.id` from the send result to check status and errors. |
| Inbox | [`GET /api/messages`](https://didiwei.net/docs/get_api_messages) | Filter incoming messages by `topic` and pass `after` to resume. |
| History | [`GET /api/messages/history`](https://didiwei.net/docs/queryHistoryMessages) | Search local messages, including outgoing ones, by chat, time, type or keyword. Page back with `before`. |
| Attachment status | [`GET /api/messages/attachment/status`](https://didiwei.net/docs/prepareHistoryAttachment) | Use `ref` to check whether an attachment is ready, pending or unavailable. |
| Download | [`GET /api/messages/attachment`](https://didiwei.net/docs/downloadHistoryAttachment) | Read image or file bytes when ready. HTTP `202` and `410` return JSON. |
| Chunks | [`GET /api/messages/attachment/chunk`](https://didiwei.net/docs/readHistoryAttachmentChunk) | Read sequentially with `transfer` and `offset`. Verify the complete file before saving. |
| Direct upload | [`POST /api/messages/attachment/push`](https://didiwei.net/docs/pushAttachmentDirect) | Send an attachment from the client to an authorized public upload endpoint using a reference and a destination URL. |
| Settings | [`PATCH /api/robots/{id}/config`](https://didiwei.net/docs/patch_api_robots_id_config) | Update `remoteSend`, `listen` or `forwarding`. |
| List rules | [`GET /api/rules`](https://didiwei.net/docs/get_api_rules) | Read forwarding rules for the given `robotId`. |
| Create rule | [`POST /api/rules`](https://didiwei.net/docs/post_api_rules) | Configure sources, targets, message types, keywords and forwarding mode. |
| Update rule | [`PATCH /api/rules/{id}`](https://didiwei.net/docs/patch_api_rules_id) | Submit the full rule to change filters or pause forwarding. |
| Delete rule | [`DELETE /api/rules/{id}`](https://didiwei.net/docs/delete_api_rules_id) | Pass the rule ID in the path and `robotId` in the body. Success returns `data=true`. |

## Integration notes

- **Recipients**　Use a friend’s `wxid` or a group ID as `receiver`. Enable the group in the client before sending. Use `aters` for group mentions.
- **Images and files**　For remote sending, choose `type=image` or `type=file` and supply a public HTTPS `url` that the WeChat computer can download. Paths on the caller’s computer are local to that machine. The send endpoint does not accept raw file bytes.
- **Access and errors**　Each token belongs to a license and WeChat account pair. Check the token for `401`, permissions and feature switches for `403`, and the account and request context for `409`. Slow down on `429`. Check client connectivity on `503`. Offline sends are not queued.

## License

[MIT](LICENSE) applies to this repository only. Didiwei is an independent third-party product with no affiliation to Tencent or WeChat. Access only accounts and messages you are authorized to use.
