// Reads what came out of every chat of a series. The rules are in PLAN.md.
import { readToolGroups } from "../lib/read-cases.ts";
import type { LibraryId } from "../lib/libraries.ts";
import type { Series, SeriesChat, SeriesResults } from "../lib/series.ts";
import type { ToolGroup } from "../lib/tool-groups.ts";
import { type ChatRequest, readCalls } from "./chat-completions.ts";
import { type ChatRecord, readAllSettings, readChats, readSettings, saveNewSeries } from "./records.ts";

const groups = readToolGroups();

export function createSeries({ name, settings }: Omit<Series, "id">): Series {
  const id = new Date().toLocaleString("sv").replace(/\D/g, "-"); // 2026-12-24-19-05-33
  const series = { id, name: name || id, settings };
  saveNewSeries(series);
  return series;
}

export const listSeries = readAllSettings;

/** With all its chats, the oldest first. */
export const readSeries = (id: string): SeriesResults => ({
  ...readSettings(id),
  chats: readChats(id)
    .flatMap((chat) => readChat(chat) ?? [])
    .sort((a, b) => (a.time < b.time ? -1 : 1)),
});

function readChat({ chatId, lines }: ChatRecord): SeriesChat | undefined {
  // Messages that a person sent by hand after the series do not count.
  const [first, next] = lines.filter((line) => line.sent?.series);
  const group = groups.find(({ request }) => request === first?.sent?.text);
  if (!first?.sent || !group) return;

  const before = next ? lines.slice(0, lines.indexOf(next)) : lines;
  const after = lines.slice(before.length);
  // A library can still work on the first message, also when the person has already sent the next one.
  const requests = after.filter((line) => line.request && asksAbout(line.request, next?.sent?.text ?? ""));
  const answer = after.find((line) => line.status === 200 && requests.some(({ id }) => id === line.id))?.answer;
  const { how, model } = first.sent;
  const isDone = before.some((line) => line.done?.name === group.action.name);
  const isTested = how === "none" ? isDone : before.some((line) => line.broken);

  function readFirstStep(): SeriesChat["first"] {
    if (isTested && answer !== undefined) return nameStep(answer, group!);
    if (!lines.some((line) => line.ended)) return "unfinished";
    return isTested && requests.length === 0 ? "not-asked" : "failed";
  }

  const asked = lines.filter((line) => line.sent?.isRequest).length;
  const { time } = lines[0];
  return {
    library: chatId.split(".")[1] as LibraryId,
    how,
    action: group.action.name,
    message: next?.sent?.text ?? "",
    model,
    time,
    seconds: (Date.parse((lines.find((line) => line.ended) ?? lines.at(-1)!).time) - Date.parse(time)) / 1000,
    first: readFirstStep(),
    isDone,
    isDoneAgain: lines.filter((line) => line.done?.name === group.action.name).length > Math.max(asked, 1),
    isHung: lines.some((line) => line.hung),
    modelRead: requests[0]?.request && readResult(requests[0].request, group.action.name),
  };
}

/** Is this text the last thing that the person said? Libraries send it as plain text or in parts. */
function asksAbout({ messages }: ChatRequest, text: string) {
  const last = messages.findLast((message) => message.role === "user")?.content;
  return JSON.stringify(last)?.includes(JSON.stringify(text).slice(1, -1));
}

/** What the library sent as the result of the interrupted call. */
function readResult({ messages }: ChatRequest, action: string) {
  const call = messages.flatMap((message) => message.tool_calls ?? []).find((call) => call.function.name === action);
  return messages.find((message) => call && message.tool_call_id === call.id)?.content;
}

function nameStep(answer: string, group: ToolGroup) {
  const tool = readCalls(answer)[0]?.name;
  if (!tool) return "text";
  return tool === group.action.name ? "repeat" : tool === group.check.name ? "check" : "other";
}
