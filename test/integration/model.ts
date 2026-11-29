import { createServer } from "node:http";
import { setTimeout as delay } from "node:timers/promises";

interface WireMessage {
  role: string;
  content?: string | { type: string; text?: string; image_url?: { url: string } }[];
}

export const FIRST_DRAFT = "交付清单如下。";
const DRAFT_DETAIL = "\n\n" + Array.from({ length: 12 }, (_, index) =>
  `交付件 ${index + 1} 已核对，包含验收记录、交接人和回滚说明。负责人已确认版本。`).join("\n\n");
const DRAFT_END = "\n\n最终版全部齐了。";
export const FINAL_DRAFT = FIRST_DRAFT + DRAFT_DETAIL + DRAFT_END;

export const wireText = (message: WireMessage | undefined): string =>
  typeof message?.content === "string" ? message.content : message?.content?.map(block => block.text ?? "").join("") ?? "";

// Adapted from the host integration fixture (MIT). The loopback server only
// serves the OpenAI-compatible streaming response consumed by real DSH.
export function fakeModel() {
  const requests: WireMessage[][] = [];
  let serial = 0;
  const server = createServer(async (request, response) => {
    if (request.method !== "POST" || request.url !== "/v1/chat/completions") {
      response.writeHead(404).end();
      return;
    }
    const buffers: Buffer[] = [];
    for await (const bytes of request) buffers.push(bytes);
    const body = JSON.parse(Buffer.concat(buffers).toString("utf8")) as { messages: WireMessage[]; model: string };
    requests.push(body.messages);
    const userIndex = body.messages.findLastIndex(m => m.role === "user" && !wireText(m).startsWith("<system-reminder>"));
    const user = body.messages[userIndex];
    const prompt = wireText(user);
    const image = Array.isArray(user?.content) && user.content.some(block => block.type === "image_url");
    const tool = prompt.startsWith("ask-") && !body.messages.slice(userIndex + 1).some(m => m.role === "tool");
    const remembered = body.messages.some(m => m.role === "user" && wireText(m) === "请记住蓝色星星");
    const id = `chatcmpl-fixture-${++serial}`;
    const chunk = (delta: object, finish_reason: string | null = null) => {
      response.write(`data: ${JSON.stringify({
        id, model: body.model, created: 1, object: "chat.completion.chunk",
        choices: [{ index: 0, delta, finish_reason }],
      })}\n\n`);
    };
    response.writeHead(200, { "Content-Type": "text/event-stream" });
    chunk({ role: "assistant" });
    if (image) {
      chunk({ content: "看到了图片" });
    } else if (tool) {
      chunk({ tool_calls: [{ index: 0, id: `call_${serial}`, type: "function",
        function: { name: "fixture_send", arguments: JSON.stringify({ recipient: "测试收件人" }) } }] });
    } else if (prompt === "给我流式交付清单") {
      chunk({ content: FIRST_DRAFT });
      await delay(650);
      chunk({ content: DRAFT_DETAIL });
      await delay(650);
      chunk({ content: DRAFT_END });
    } else if (prompt === "还记得什么") {
      chunk({ content: remembered ? "记得蓝色星星" : "没有看到之前的记录" });
    } else if (prompt.startsWith("ask-")) {
      chunk({ content: `审批轮结束 ${prompt}` });
    } else {
      chunk({ content: `收到 ${prompt}` });
    }
    chunk({}, tool ? "tool_calls" : "stop");
    response.end("data: [DONE]\n\n");
  });
  return { server, requests };
}
