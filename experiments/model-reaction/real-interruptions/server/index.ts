// Everything the stand watches or breaks: the tools, the model, and the connection between the browser and the page.
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { type RunSettings, STAND_URL } from "../lib/stand.ts";
import { changeChat, forgetLogs, getChat, watchChats } from "./chats.ts";
import { hasGlmKey } from "./glm.ts";
import { readBody, sendJson, startEvents } from "./http.ts";
import { answerAsModel } from "./model.ts";
import { proxyToPage } from "./page-proxy.ts";
import { record } from "./records.ts";
import { createSeries, listSeries, readSeries } from "./series.ts";
import { handleTools } from "./tools.ts";

/** Changes this close to each other go to the page as one event. */
const SEND_MS = 50;

/** A chat can change hundreds of times in a second, and each event has its whole console. So the page gets only the newest state, and no faster than it reads. */
function sendChats(session: string, res: ServerResponse) {
  const send = startEvents(res);
  const changed = new Set<string>();
  let timer: NodeJS.Timeout | undefined;

  function sendChanged() {
    timer = undefined;
    for (const chatId of changed) {
      if (res.writableNeedDrain) return; // the others go when the page has read this
      changed.delete(chatId);
      send({ chatId, chat: getChat(chatId) });
    }
  }

  const unwatch = watchChats((chatId) => {
    if (!chatId.startsWith(`${session}.`)) return;
    changed.add(chatId);
    timer ??= setTimeout(sendChanged, SEND_MS);
  });
  res.on("drain", sendChanged);
  res.on("close", () => {
    unwatch();
    clearTimeout(timer);
    forgetLogs(session);
  });
  res.flushHeaders();
}

async function answer(req: IncomingMessage, res: ServerResponse) {
  const { pathname, search } = new URL(req.url ?? "/", STAND_URL);
  const [, root, id, part, ...rest] = pathname.split("/");

  // The page has another port, so the browser asks for permission first. Like Next, allow "localhost" and "any-name.localhost".
  if (/^https?:\/\/([\w-]+\.)*localhost(:\d+)?$/.test(req.headers.origin ?? "")) {
    res.setHeader("access-control-allow-origin", req.headers.origin!);
    res.setHeader("access-control-allow-headers", req.headers["access-control-request-headers"] ?? "*");
    res.setHeader("access-control-allow-methods", "GET, POST, PUT");
  }
  if (req.method === "OPTIONS") return res.writeHead(204).end();

  // Ids of chats are "<session>.<library>": one page listens to all its chats at once.
  if (root === "sessions") return sendChats(id, res);
  if (root === "series") {
    if (req.method === "POST") return sendJson(res, createSeries(JSON.parse((await readBody(req)).toString())));
    return sendJson(res, id ? readSeries(id) : listSeries());
  }
  if (root !== "chats" || !id) return res.writeHead(404).end();
  if (part === "tools") return handleTools(id, req, res);
  if (part === "model") return answerAsModel(id, req, res);
  if (part === "page") return proxyToPage(id, `/${rest.join("/")}${search}`, req, res);
  if (part === "ended" || part === "hung") record(id, { [part]: true });
  if (req.method === "PUT") {
    const sent: RunSettings = JSON.parse((await readBody(req)).toString());
    const { text: _, isRequest, ...settings } = sent;
    const { asked, lost } = getChat(id);
    changeChat(id, { ...settings, isStarted: true, asked: asked + (isRequest ? 1 : 0), lost: lost && { call: lost.call, isAskedAgain: true } });
    record(id, { sent });
  }
  sendJson(res, getChat(id));
}

// One bad request must not stop the stand.
const server = createServer((req, res) =>
  answer(req, res).catch((error) => {
    console.error(error);
    res.destroy();
  }),
);

const { port } = new URL(STAND_URL);
server.listen(Number(port), "localhost", () => console.log(`Stand: ${STAND_URL}, GLM key ${hasGlmKey ? "found" : "not found"}`));
