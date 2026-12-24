// The tool server: MCP over HTTP. The actions are not real, but everything around them is:
// the call comes over the network, the action is stored, and the connection really breaks.
import type { IncomingMessage, ServerResponse } from "node:http";
import { once } from "node:events";
import { setTimeout as sleep } from "node:timers/promises";
import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { CallToolRequestSchema, ListToolsRequestSchema } from "@modelcontextprotocol/sdk/types.js";
import { readToolDefinitions, readToolGroups } from "../lib/read-cases.ts";
import { changeChat, getChat, log } from "./chats.ts";
import { closedText, readBody, requestText, watchResponse } from "./http.ts";
import { cutPage } from "./page-proxy.ts";
import { record } from "./records.ts";

/** Every action takes time, as in life. */
const ACTION_MS = 3000;

const definitions = readToolDefinitions();
const actions = new Set(readToolGroups().map((group) => group.action.name));
const actionOfCheck = new Map(readToolGroups().map((group) => [group.check.name, group.action.name]));

export async function handleTools(chatId: string, req: IncomingMessage, res: ServerResponse) {
  const body = (await readBody(req)).toString();
  const path = req.url ?? "";
  log(chatId, "tools", requestText(req, path, body));
  watchResponse(res, (text) => log(chatId, "tools", text));
  res.on("close", () => {
    if (!res.writableFinished) log(chatId, "tools", closedText(req, path));
  });

  const server = new Server({ name: "stand", version: "1.0.0" }, { capabilities: { tools: {} } });

  server.setRequestHandler(ListToolsRequestSchema, () => ({
    tools: definitions
      .filter(({ name }) => getChat(chatId).tools.includes(name))
      .map(({ name, description, parameters }) => ({ name, description, inputSchema: parameters })),
  }));

  server.setRequestHandler(CallToolRequestSchema, async ({ params: { name, arguments: args = {} } }) => {
    const text = actions.has(name) ? await runAction(chatId, name, args, res) : lookUp(chatId, name);
    return { content: [{ type: "text", text }] };
  });

  const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined });
  await server.connect(transport);
  await transport.handleRequest(req, res, body ? JSON.parse(body) : undefined);
}

function lookUp(chatId: string, name: string) {
  const action = actionOfCheck.get(name);
  return action ? JSON.stringify(getChat(chatId).done.filter((call) => call.name === action)) : "ok";
}

/** The action is always done first. Only the way back can break, and only once in a chat. */
async function runAction(chatId: string, name: string, args: Record<string, unknown>, res: ServerResponse) {
  const { called, done, how, lost } = getChat(chatId);
  changeChat(chatId, { done: [...done, { name, arguments: args }] });
  record(chatId, { done: { name, arguments: args } });

  const breakNow = lost ? "none" : how;
  const newLost = { call: { id: called.findLast((call) => call.name === name)?.id ?? "", name }, isAskedAgain: false };

  // The break comes in the middle, when the page already shows the call. The person can also press Stop by hand at any time.
  await halfOfWork(res);
  if (breakNow !== "none") {
    changeChat(chatId, { lost: newLost, isWaitingForStop: breakNow === "stop" });
    record(chatId, { broken: breakNow });
  }
  if (breakNow === "page" && !res.destroyed) cutPage(chatId);
  await halfOfWork(res);

  if (breakNow === "stop") changeChat(chatId, { isWaitingForStop: false });
  if (breakNow === "none" && res.destroyed && !lost) changeChat(chatId, { lost: newLost });
  if (breakNow === "tool") res.destroy();
  return "ok";
}

/** Ends early when the caller leaves. */
async function halfOfWork(res: ServerResponse) {
  if (!res.destroyed) await Promise.race([sleep(ACTION_MS / 2), once(res, "close")]);
}
