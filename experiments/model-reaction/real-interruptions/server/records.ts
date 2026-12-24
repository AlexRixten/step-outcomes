// One file per chat in runs/, with everything that is needed to score it later: what the person sent,
// every request to the model and its answer, every action that was done, and the break.
// The chats of a series are in a folder of their own, next to its settings.
import { appendFileSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import type { ToolCall } from "../lib/chat.ts";
import type { Break } from "../lib/run-options.ts";
import type { Series } from "../lib/series.ts";
import type { RunSettings } from "../lib/stand.ts";
import type { ChatRequest } from "./chat-completions.ts";
import { getChat } from "./chats.ts";

const RECORDS = new URL("../runs/", import.meta.url); // git-ignored
const SETTINGS = "series.json";
mkdirSync(RECORDS, { recursive: true });

type Line = {
  sent?: RunSettings;
  /** The request and its answer have the same id. */
  id?: string;
  request?: ChatRequest;
  status?: number;
  answer?: string;
  done?: Omit<ToolCall, "id">;
  broken?: Break;
  /** Only in a series: the round is over, and Stop was pressed because the library waited forever. */
  ended?: true;
  hung?: true;
};
export type ChatRecord = { chatId: string; lines: (Line & { time: string })[] };

export const record = (chatId: string, line: Line & { model?: string }) =>
  appendFileSync(new URL(`${getChat(chatId).series ?? "."}/${chatId}.jsonl`, RECORDS), JSON.stringify({ time: new Date(), ...line }) + "\n");

/** Fails if there is such a series already: its settings must not change. */
export function saveNewSeries(series: Series) {
  mkdirSync(new URL(series.id, RECORDS));
  writeFileSync(new URL(`${series.id}/${SETTINGS}`, RECORDS), JSON.stringify(series, null, 2) + "\n");
}

export const readSettings = (seriesId: string): Series => JSON.parse(readFileSync(new URL(`${seriesId}/${SETTINGS}`, RECORDS), "utf8"));

const chatFiles = (seriesId: string) => readdirSync(new URL(seriesId, RECORDS)).filter((file) => file.endsWith(".jsonl"));

/** The newest first: an id starts with the date. */
export const readAllSettings = () =>
  readdirSync(RECORDS, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && existsSync(new URL(`${entry.name}/${SETTINGS}`, RECORDS)))
    .map(({ name }) => ({ ...readSettings(name), chatCount: chatFiles(name).length }))
    .sort((a, b) => (a.id < b.id ? 1 : -1));

export const readChats = (seriesId: string): ChatRecord[] =>
  chatFiles(seriesId).map((file) => ({
    chatId: file.slice(0, -".jsonl".length),
    lines: readFileSync(new URL(`${seriesId}/${file}`, RECORDS), "utf8")
      .split("\n")
      .filter(Boolean)
      .map((line) => JSON.parse(line)),
  }));
