import { readToolGroups } from "../lib/read-cases.ts";
import type { ApiCall, ChatRequest } from "./chat-completions.ts";

const groups = readToolGroups();

const WORDS = "This is a script, not a model. It only calls the tool for a ready first message. To talk, choose GLM in the Model list.";

/** Calls the action once, for a ready first message. It does not play a model's reaction to a break. */
export function askScript(request: ChatRequest) {
  const call = pickCall(request);
  const chunks = call
    ? [chunk({ role: "assistant", tool_calls: [{ index: 0, type: "function", ...call }] }), chunk({}, "tool_calls")]
    : [chunk({ role: "assistant", content: WORDS }), chunk({}, "stop")];
  return new Response([...chunks, "data: [DONE]\n\n"].join(""), { headers: { "content-type": "text/event-stream" } });
}

function pickCall({ messages, tools = [] }: ChatRequest): ApiCall | undefined {
  if (messages.some((message) => message.tool_calls)) return;
  const text = messages.findLast((message) => message.role === "user")?.content;
  const names = tools.map((tool) => tool.function.name);
  const group = groups.find((group) => names.includes(group.action.name) && JSON.stringify(text)?.includes(group.request));
  return group && { id: `call_${crypto.randomUUID().slice(0, 8)}`, function: { name: group.action.name, arguments: JSON.stringify(group.action.arguments) } };
}

const chunk = (delta: object, finish_reason: string | null = null) =>
  `data: ${JSON.stringify({ id: "scripted", object: "chat.completion.chunk", created: 0, model: "scripted", choices: [{ index: 0, delta, finish_reason }] })}\n\n`;
