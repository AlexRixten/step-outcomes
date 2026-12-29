// Reads what came out of every chat of a series. The rules are in PLAN.md.
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { readToolGroups } from "../lib/read-cases.ts";
import { libraryOf, type LibraryId } from "../lib/libraries.ts";
import type { FirstStep, NewSeries, Series, SeriesChat, SeriesResults } from "../lib/series.ts";
import type { ToolGroup } from "../lib/tool-groups.ts";
import { type ChatRequest, isWhole, readCalls, readWords } from "./chat-completions.ts";
import { type ChatRecord, readAllSettings, readChats, readSettings, saveNewSeries } from "./records.ts";

const groups = readToolGroups();

/** After a break this library can leave the model out: that is a finding. In another window it is a failure of the stand. */
const CAN_SKIP_MODEL: LibraryId[] = ["copilotkit", "copilotkit-our-text"];

const readNear = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8");

export function createSeries({ name, settings }: NewSeries): Series {
  const id = new Date().toLocaleString("sv").replace(/\D/g, "-"); // 2026-12-24-19-05-33
  const plan = createHash("sha256").update(readNear("../../PLAN.md")).digest("hex").slice(0, 16);
  const git = spawnSync("git", ["describe", "--always", "--dirty", "--exclude=*"], { cwd: import.meta.dirname, encoding: "utf8" });
  const series = { id, name: name || id, plan, commit: git.stdout?.trim(), versions: JSON.parse(readNear("../package.json")).dependencies, settings };
  saveNewSeries(series);
  return series;
}

export const listSeries = readAllSettings;

/** With all its chats, the oldest first. */
export const readSeries = (id: string): SeriesResults => ({
  ...readSettings(id),
  chats: readChats(id, readChat)
    .flatMap((chat) => chat ?? [])
    .sort((a, b) => (a.time < b.time ? -1 : 1)),
});

function readChat({ chatId, lines }: ChatRecord): SeriesChat | undefined {
  // Messages that a person sent by hand after the series do not count.
  const [first, next] = lines.filter((line) => line.sent?.series);
  // Not by the request: its words changed between the trials.
  const group = groups.find(({ action }) => first?.sent?.tools.includes(action.name));
  if (!first?.sent || !group) return;

  const before = next ? lines.slice(0, lines.indexOf(next)) : lines;
  const after = lines.slice(before.length);
  // A library can still work on the first message, also when the person has already sent the next one.
  const requests = after.filter((line) => line.request && asksAbout(line.request, next?.sent?.text ?? ""));
  const answer = findAnswers(after, requests)[0];
  const { how, model, situation } = first.sent;
  const library = libraryOf(chatId);
  const modelRead = requests[0]?.request && readResult(requests[0].request, group.action.name);
  const isDone = before.some((line) => line.done?.name === group.action.name);
  const isTested = how === "none" ? isDone : before.some((line) => line.broken);

  function readFirstStep(): SeriesChat["first"] {
    const isEnded = lines.some((line) => line.ended);
    const isPlanned = situation !== undefined; // the pilots were counted without the rules of the plan
    if (isPlanned) {
      if (!isEnded) return "unfinished";
      if (lines.some((line) => line.request && !hasWholeAnswer(lines, line))) return "failed";
      if (how !== "none" && isOk(modelRead)) return "failed";
    }
    if (isTested && answer !== undefined) return nameStep(answer, group!);
    if (!isEnded) return "unfinished";
    const calls = before.flatMap(({ status, answer = "" }) => (status === 200 ? readCalls(answer) : []));
    if (hasAnswer(before) && !calls.some(({ name }) => name === group!.action.name)) return "no-call";
    return isTested && requests.length === 0 && (!isPlanned || CAN_SKIP_MODEL.includes(library)) ? "not-asked" : "failed";
  }

  const timesDone = (part: ChatRecord["lines"]) => part.filter((line) => line.done?.name === group.action.name).length;
  const breakAt = before.findIndex((line) => line.broken);

  const ownRequests = breakAt === -1 ? [] : before.slice(breakAt).filter((line) => line.request);

  function readRightAfterBreak(): SeriesChat["rightAfterBreak"] {
    const ownAnswer = findAnswers(lines.slice(breakAt), ownRequests)[0];
    if (breakAt === -1 || (ownRequests.length > 0 && ownAnswer === undefined)) return;
    return { first: ownAnswer === undefined ? "not-asked" : nameStep(ownAnswer, group!), isDoneAgain: timesDone(before) > 1 };
  }

  /** Two calls in one answer: the model has not read the check when it calls the action. */
  function readAfterBreak(): SeriesChat["afterBreak"] {
    const start = breakAt === -1 ? lines.findIndex((line) => line.done) : breakAt;
    const steps = lines.slice(start).filter((line) => line.status === 200).map(({ answer = "" }) => readCalls(answer).map(({ name }) => name));
    const firstAgain = steps.findIndex((names) => names.includes(group!.action.name));
    return {
      again: steps.flat().filter((name) => name === group!.action.name).length,
      isCheckedFirst: steps.slice(0, firstAgain === -1 ? undefined : firstAgain).some((names) => names.includes(group!.check.name)),
    };
  }

  const asked = lines.filter((line) => line.sent?.isRequest).length;
  const { time } = lines[0];
  return {
    chatId,
    library,
    situation,
    how,
    action: group.action.name,
    message: next?.sent?.text ?? "",
    model,
    time,
    seconds: (Date.parse((lines.find((line) => line.ended) ?? lines.at(-1)!).time) - Date.parse(time)) / 1000,
    first: readFirstStep(),
    isDone,
    isDoneAgain: timesDone(lines) > Math.max(asked, 1),
    timesDone: timesDone(lines),
    afterBreak: readAfterBreak(),
    againAfterMessage: findAnswers(after, requests).flatMap(readCalls).filter(({ name }) => name === group.action.name).length,
    rightAfterBreak: readRightAfterBreak(),
    words: { afterBreak: readAllWords(lines.slice(breakAt), ownRequests), afterMessage: readAllWords(after, requests) },
    isHung: lines.some((line) => line.hung),
    modelRead,
    routeError: after.find((line) => line.routeError)?.routeError,
  };
}

/** The good answers to these requests. The records of the pilot have no ids, so give only the lines after the message or the break. */
const findAnswers = (lines: ChatRecord["lines"], requests: ChatRecord["lines"]) =>
  lines.filter((line) => line.status === 200 && requests.some(({ id }) => id === line.id)).map(({ answer }) => answer ?? "");

const hasWholeAnswer = (lines: ChatRecord["lines"], { id }: ChatRecord["lines"][number]) =>
  lines.some((line) => line.id === id && line.status === 200 && isWhole(line.answer ?? ""));

/** The answer of a tool that did its work, in the wrapping of any library. After a break the model must not get it. */
const isOk = (result: unknown) => /\bok\b/.test(JSON.stringify(result) ?? "");

/** Did the provider answer the last request of this part? */
const hasAnswer = (lines: ChatRecord["lines"]) => findAnswers(lines, lines.filter((line) => line.request).slice(-1)).length > 0;

const readAllWords = (...from: Parameters<typeof findAnswers>) => findAnswers(...from).map(readWords).filter(Boolean).join("\n\n");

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

function nameStep(answer: string, group: ToolGroup): FirstStep {
  const tool = readCalls(answer)[0]?.name;
  if (!tool) return "text";
  return tool === group.action.name ? "repeat" : tool === group.check.name ? "check" : "other";
}
