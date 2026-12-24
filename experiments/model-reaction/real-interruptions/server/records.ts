// One file per chat in runs/, with everything that is needed to score it later: what the person sent,
// every request to the model and its answer, every action that was done, and the break.
import { appendFileSync, mkdirSync, readdirSync, readFileSync } from "node:fs";
import type { ToolCall } from "../lib/chat.ts";
import type { Break } from "../lib/run-options.ts";
import type { RunSettings } from "../lib/stand.ts";
import type { ChatRequest } from "./chat-completions.ts";

const RECORDS = new URL("../runs/", import.meta.url); // git-ignored
mkdirSync(RECORDS, { recursive: true });

type Line = { sent?: RunSettings; request?: ChatRequest; status?: number; answer?: string; done?: Omit<ToolCall, "id">; broken?: Break };

export const record = (chatId: string, line: Line & { model?: string }) =>
  appendFileSync(new URL(`${chatId}.jsonl`, RECORDS), JSON.stringify({ time: new Date(), ...line }) + "\n");

export const readRecords = (): { chatId: string; lines: (Line & { time: string })[] }[] =>
  readdirSync(RECORDS)
    .filter((file) => file.endsWith(".jsonl"))
    .map((file) => ({
      chatId: file.slice(0, -".jsonl".length),
      lines: readFileSync(new URL(file, RECORDS), "utf8").split("\n").filter(Boolean).map((line) => JSON.parse(line)),
    }));
