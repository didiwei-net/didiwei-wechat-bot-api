/** Node.js 20+ · 默认预览。只有 send 子命令能发消息，目标固定为文件传输助手。 */
import { randomUUID } from "node:crypto";

const endpoint = "https://api.didiwei.net";
const sample = { receiver: "filehelper", message: "滴滴微 API 连通性测试" };

class DemoError extends Error {}

async function request(path, body) {
  const token = process.env.DIDIWEI_TOKEN?.trim();
  if (!token) throw new DemoError("请设置 DIDIWEI_TOKEN / Token required");

  const response = await fetch(endpoint + path, {
    method: body ? "POST" : "GET",
    headers: {
      Authorization: `Bearer ${token}`,
      ...(body ? { "Content-Type": "application/json" } : {}),
    },
    body: body ? JSON.stringify(body) : void 0,
    redirect: "error",
    signal: AbortSignal.timeout(30_000),
  });
  if (!response.ok) throw new DemoError(`HTTP ${response.status}`);

  const { code, data } = await response.json();
  if (code !== 0 || data == null) throw new DemoError(`API code ${code}`);
  return data;
}

function printJob({ id, status }) {
  console.log({ id, status });
  if (status === "delivered") return;
  if (status === "failed") {
    process.exitCode = 1;
  } else if (status === "pending" || status === "unknown") {
    console.error(`查询结果 / Check: node send.mjs job ${id}`);
    process.exitCode = 2;
  } else {
    throw new DemoError("无法识别任务状态 / Unexpected job status");
  }
}

async function main([command = "preview", key, ...extra]) {
  if (!extra.length && key === void 0) {
    if (command === "preview") {
      console.log("POST /api/messages/send · 仅预览 / Preview only");
      console.log(JSON.stringify({ ...sample, requestId: randomUUID() }, null, 2));
      return;
    }
    if (command === "status") {
      const { online, state, config } = await request("/api/status");
      console.log({
        online,
        connected: state.connected,
        loggedIn: state.loggedIn,
        remoteSend: config.remoteSend,
      });
      return;
    }
    if (command === "send") {
      /** 网络超时也要保留原编号，以便查单。 */
      const requestId = randomUUID();
      console.error(`查询记录 / Lookup: node send.mjs lookup ${requestId}`);
      printJob(await request("/api/messages/send", { ...sample, requestId }));
      return;
    }
  }

  if (!extra.length && key && /^[A-Za-z0-9_-]{1,128}$/.test(key)) {
    if (command === "job") {
      printJob(await request(`/api/jobs/${key}`));
      return;
    }
    if (command === "lookup") {
      const { id } = await request("/api/status");
      const query = new URLSearchParams({ robotId: id, requestId: key });
      const jobs = await request(`/api/jobs?${query}`);
      if (jobs.length) return printJob(jobs[0]);
      console.error("暂未查到，请稍后再查 / No record yet. Check again later.");
      process.exitCode = 2;
      return;
    }
  }
  throw new DemoError("node send.mjs [preview | status | send | job ID | lookup REQUEST_ID]");
}

main(process.argv.slice(2)).catch((error) => {
  console.error(error instanceof DemoError ? error.message
    : "请求失败或响应格式异常 / Request failed or unexpected response");
  process.exitCode = 1;
});
