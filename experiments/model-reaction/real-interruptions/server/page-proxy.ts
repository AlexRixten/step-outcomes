// Stands between the browser and the Next server: shows what goes both ways, and can cut the connection.
import { type IncomingMessage, request, type ServerResponse } from "node:http";
import { changeLine, getChat, log } from "./chats.ts";
import { closedText, readBody, requestText, responseText } from "./http.ts";
import { record } from "./records.ts";

const PAGE_URL = process.env.PAGE_URL ?? "http://localhost:3210";
/** The end of a run with an error, as CopilotKit, AI SDK and LangGraph write it. An error of a tool is not one: the run goes on. */
const RUN_ERROR = /^data: \{("type":"(RUN_ERROR|error)"|"error":)/;
const openResponses = new Map<string, Set<ServerResponse>>();

export function cutPage(chatId: string) {
  for (const res of openResponses.get(chatId) ?? []) res.destroy();
}

export async function proxyToPage(chatId: string, path: string, req: IncomingMessage, res: ServerResponse) {
  const body = await readBody(req);
  // The library also asks for its settings before the first message. That is not a part of the run.
  const isShown = getChat(chatId).isStarted;
  if (isShown) log(chatId, "browser", requestText(req, path, body.toString()));

  const open = openResponses.get(chatId) ?? new Set();
  openResponses.set(chatId, open.add(res));

  // Without compression, so the stand can read the answer too.
  const headers = { ...req.headers, host: new URL(PAGE_URL).host, "accept-encoding": "identity" };
  const toPage = request(PAGE_URL + path, { method: req.method, headers }, (answer) => {
    res.writeHead(answer.statusCode ?? 502, answer.headers);
    if (isShown) showAnswer(chatId, answer);
    answer.pipe(res);
  });
  toPage.on("error", (error) => {
    if (isShown && !res.destroyed) log(chatId, "server", String(error));
    res.destroy();
  });
  res.on("close", () => {
    open.delete(res);
    if (res.writableFinished) return;
    if (isShown) log(chatId, "browser", closedText(req, path));
    toPage.destroy();
  });
  toPage.end(body);
}

/** Shows the answer in the console, and records why a run failed. Events of one type in a row make one line. It has all of them, but the later ones come only when the row ends. */
function showAnswer(chatId: string, answer: IncomingMessage) {
  const status = answer.statusCode ?? 502;
  if (!answer.headers["content-type"]?.includes("text/event-stream")) {
    const pieces: Buffer[] = [];
    answer.on("data", (piece: Buffer) => pieces.push(piece));
    answer.on("end", () => {
      const text = responseText(status, Buffer.concat(pieces).toString());
      log(chatId, "server", text);
      if (status >= 400) record(chatId, { routeError: text });
    });
    return;
  }

  let row = { type: "", text: "", lineId: log(chatId, "server", responseText(status)) };
  let rest = "";
  const decoder = new TextDecoder(); // a letter can be split between two chunks
  const endRow = () => row.text.includes("\n") && changeLine(chatId, row.lineId, row.text);
  answer.on("data", (chunk: Buffer) => {
    const lines = (rest + decoder.decode(chunk, { stream: true })).split("\n");
    rest = lines.pop() ?? "";
    for (const line of lines.filter(Boolean)) {
      if (RUN_ERROR.test(line)) record(chatId, { routeError: line.slice("data: ".length) });
      const type = line.match(/"type":"(\w[\w-]*)"/)?.[1] ?? line;
      if (type === row.type) {
        row.text += `\n${line}`;
        continue;
      }
      endRow();
      row = { type, text: line, lineId: log(chatId, "server", line) };
    }
  });
  answer.on("close", endRow);
}
