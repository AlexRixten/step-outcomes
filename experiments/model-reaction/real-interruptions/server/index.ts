// Everything the stand watches or breaks: the tools, the model, and the connection between the browser and the page.
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { type RunSettings, STAND_URL } from "../lib/stand.ts";
import { changeChat, getChat, watchChats } from "./chats.ts";
import { hasGlmKey } from "./glm.ts";
import { readBody, sendJson, startEvents } from "./http.ts";
import { answerAsModel } from "./model.ts";
import { proxyToPage } from "./page-proxy.ts";
import { record } from "./records.ts";
import { createSeries, listSeries, readSeries } from "./series.ts";
import { handleTools } from "./tools.ts";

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
  if (root === "sessions") {
    const send = startEvents(res);
    res.on("close", watchChats((chatId) => chatId.startsWith(`${id}.`) && send({ chatId, chat: getChat(chatId) })));
    return res.flushHeaders();
  }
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
