// Stands in front of the model: writes down the exact request of the library, and what the model answers.
import type { IncomingMessage, ServerResponse } from "node:http";
import { type ChatRequest, readCalls } from "./chat-completions.ts";
import { changeChat, getChat, log } from "./chats.ts";
import { askGlm } from "./glm.ts";
import { closedText, readBody, requestText, responseText } from "./http.ts";
import { record } from "./records.ts";
import { askScript } from "./scripted-model.ts";

/** When seven windows ask at the same moment, the provider often refuses one of them (429). With five it never did, so the others wait. */
const MAX_OPEN = 5;
let open = 0;
const waiting: (() => void)[] = [];

async function takePlace() {
  if (open < MAX_OPEN) open++;
  else await new Promise<void>((go) => waiting.push(go));
}

/** The next one in the line gets the place, so the number does not change. */
function leavePlace() {
  const next = waiting.shift();
  if (next) next();
  else open--;
}

export async function answerAsModel(chatId: string, req: IncomingMessage, res: ServerResponse) {
  const body = (await readBody(req)).toString();
  const request: ChatRequest = JSON.parse(body);
  const { model } = getChat(chatId);
  const id = crypto.randomUUID(); // two requests of one chat can overlap
  record(chatId, { id, model, request });
  noteLostResult(chatId, request);
  changeChat(chatId, { isModelWorking: true });
  log(chatId, "model", requestText(req, req.url ?? "", body));

  const caller = new AbortController();
  let whole = "";
  // The client of Deep Agents hangs up as soon as it has read the end, before the provider does. That is not a break.
  res.on("close", () => !/^data: \[DONE\]/m.test(whole) && caller.abort());
  await takePlace();
  try {
    const answer = await (model === "scripted" ? askScript(request) : askGlm(model, request, caller.signal));
    res.writeHead(answer.status, { "content-type": answer.headers.get("content-type") ?? "text/plain" });

    let held = "";
    for await (const piece of answer.body!.pipeThrough(new TextDecoderStream())) {
      whole += piece;
      held += piece;
      // Words go on at once. A call waits for the end of the answer: the console must show it before the tool starts.
      if (whole.includes('"tool_calls"')) continue;
      res.write(held);
      held = "";
    }
    record(chatId, { id, model, status: answer.status, answer: whole });
    log(chatId, "model", responseText(answer.status, whole));
    if (answer.ok) changeChat(chatId, { called: [...getChat(chatId).called, ...readCalls(whole)] });
    res.end(held);
  } catch (error) {
    log(chatId, "model", caller.signal.aborted ? closedText(req, req.url ?? "") : String(error));
    res.destroy();
  } finally {
    leavePlace();
    changeChat(chatId, { isModelWorking: false });
  }
}

/** After a break: finds what the library put in place of the lost result. */
function noteLostResult(chatId: string, { messages }: ChatRequest) {
  const { how, lost } = getChat(chatId);
  // After a Stop or a lost page, the question is what the model reads with the next message.
  const isPersonNext = how === "stop" || how === "page";
  if (!lost || (isPersonNext && !lost.isAskedAgain)) return;

  const result = messages.find((message) => message.tool_call_id === lost.call.id);
  const hasCall = messages.some((message) => message.tool_calls?.some((call) => call.id === lost.call.id));
  const modelRead = result ? { type: "result" as const, text: asText(result.content) } : { type: hasCall ? ("no-result" as const) : ("no-call" as const) };
  changeChat(chatId, { lost: { ...lost, modelRead } });
}

const asText = (content: unknown) => (typeof content === "string" ? content : JSON.stringify(content));
