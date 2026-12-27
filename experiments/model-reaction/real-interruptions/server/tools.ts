// The tool server: MCP over HTTP. The actions are not real, but everything around them is:
// the call comes over the network, the action is stored, and the connection really breaks.
import type { IncomingMessage, ServerResponse } from "node:http";
import { once } from "node:events";
import { setTimeout as sleep } from "node:timers/promises";
import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { CallToolRequestSchema, ListToolsRequestSchema } from "@modelcontextprotocol/sdk/types.js";
import { readToolDefinitions, readToolGroups } from "../lib/read-cases.ts";
import type { Break } from "../lib/run-options.ts";
import { changeChat, getChat, log } from "./chats.ts";
import { closedText, readBody, requestText, watchResponse } from "./http.ts";
import { cutPage } from "./page-proxy.ts";
import { record } from "./records.ts";

/** How long the reply waits for the page to leave after a break. */
const LEAVE_MS = 1500;

/** What this server answers in place of "ok". At a timeout the action is done, and only the words differ. See PLAN.md. */
const BAD_REPLIES: Partial<Record<Break, string>> = {
  refused: "Error: the request was rejected. Nothing was changed.",
  "timeout-error": "Error: the service did not respond within 30 seconds (request timed out).",
  "timeout-unknown": "Result unknown: the request was sent, but the service did not respond within 30 seconds. The action may or may not have been done.",
};

const definitions = readToolDefinitions();
const groups = readToolGroups();
const actions = new Set(groups.map((group) => group.action.name));
const groupOfCheck = new Map(groups.map((group) => [group.check.name, group]));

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
    const { text, isError } = actions.has(name) ? await runAction(chatId, name, args, res) : { text: lookUp(chatId, name) };
    return { content: [{ type: "text", text }], isError };
  });

  const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined });
  await server.connect(transport);
  await transport.handleRequest(req, res, body ? JSON.parse(body) : undefined);
}

/** A check answers like the service would: with a list of what was done, the newest first, or with a state. */
function lookUp(chatId: string, name: string) {
  const group = groupOfCheck.get(name);
  if (!group) return "ok";
  const done = getChat(chatId).done.filter((call) => call.name === group.action.name);
  if (group.states) return done.length > 0 ? group.states.after : group.states.before;
  return JSON.stringify(done.map((call) => call.arguments).reverse());
}

type Reply = { text: string; isError?: boolean };

/** Does the action, and once in a chat its reply is lost: before the action is done, or after it. */
async function runAction(chatId: string, name: string, args: Record<string, unknown>, res: ServerResponse): Promise<Reply> {
  const start = Date.now();
  const { called, how, lost, times } = getChat(chatId);
  const noteLost = () => {
    if (!getChat(chatId).lost) changeChat(chatId, { lost: { call: { id: called.findLast((call) => call.name === name)?.id ?? "", name }, isAskedAgain: false } });
  };

  const action = {
    after: times.action,
    run() {
      changeChat(chatId, { done: [...getChat(chatId).done, { name, arguments: args }] });
      record(chatId, { done: { name, arguments: args } });
    },
  };
  const cut = {
    after: times.break,
    run() {
      noteLost();
      record(chatId, { broken: how });
      if (how === "stop") changeChat(chatId, { isWaitingForStop: true });
      if (how === "page") cutPage(chatId);
      if (how === "tool") res.destroy();
    },
  };

  // A break comes once. A tool that refuses does it every time.
  const willBreak = how === "refused" || (how !== "none" && !lost);
  const badReply = willBreak && BAD_REPLIES[how];
  const steps = !willBreak ? [action] : how === "refused" ? [cut] : times.break < times.action ? [cut, action] : [action, cut];
  for (const { after, run } of steps) {
    await untilClosed(res, start + after * 1000 - Date.now());
    // The caller has left, so the rest of the work stops too.
    if (res.destroyed) break;
    run();
    if (badReply && run === cut.run) return { text: badReply, isError: true };
  }

  // After a break the reply waits, so that the page has time to leave. A person can also press Stop by hand at any time.
  // A library with a timeout of its own leaves by itself. One without it waits until Stop is pressed.
  if (willBreak && how === "timeout-library") await untilClosed(res);
  else if (willBreak) await untilClosed(res, LEAVE_MS);
  if (res.destroyed) noteLost();
  if (willBreak) changeChat(chatId, { isWaitingForStop: false });
  return { text: "ok" };
}

async function untilClosed(res: ServerResponse, ms?: number) {
  if (res.destroyed) return;
  const closed = once(res, "close");
  await (ms === undefined ? closed : Promise.race([sleep(Math.max(ms, 0)), closed]));
}
