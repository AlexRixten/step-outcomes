// The format in which the libraries talk to the model. Only the parts that the stand reads.
import type { ToolCall } from "../lib/chat.ts";

export type ApiCall = { id: string; function: { name: string; arguments: string } };

export type ChatRequest = {
  messages: {
    role: "system" | "user" | "assistant" | "tool";
    content?: unknown;
    tool_call_id?: string;
    tool_calls?: ApiCall[];
  }[];
  tools?: { function: { name: string } }[];
};

type Delta = {
  content?: string | null;
  tool_calls?: { index: number; id?: string; function?: Partial<ApiCall["function"]> }[] | null;
};

type Choice = { delta?: Delta; finish_reason?: string | null };

/** A stream that broke off can end with half a line. */
const readChoices = (stream: string) =>
  stream
    .split("\n")
    .filter((line) => line.startsWith("data: {"))
    .map((line): Choice => parseOr(line.slice("data: ".length), {}).choices?.[0] ?? {});

const readDeltas = (stream: string) => readChoices(stream).map(({ delta }) => delta ?? {});

/** Did the model end the answer by itself? It did not if the answer was too long, was stopped by a filter, or broke off. */
export const isWhole = (stream: string) => readChoices(stream).some(({ finish_reason }) => finish_reason === "stop" || finish_reason === "tool_calls");

/** What the person can read of a streamed answer. */
export const readWords = (stream: string) => readDeltas(stream).map(({ content }) => content ?? "").join("").trim();

/** Puts the pieces of the calls in a streamed answer together. */
export function readCalls(stream: string) {
  const calls: ApiCall[] = [];
  for (const { index, id, function: piece } of readDeltas(stream).flatMap((delta) => delta.tool_calls ?? [])) {
    const call = (calls[index] ??= { id: "", function: { name: "", arguments: "" } });
    call.id ||= id ?? "";
    call.function.name ||= piece?.name ?? "";
    call.function.arguments += piece?.arguments ?? "";
  }
  return calls.map(toToolCall);
}

/** A real model can also write arguments that are not JSON. */
const toToolCall = ({ id, function: { name, arguments: args } }: ApiCall): ToolCall => ({ id, name, arguments: parseOr(args, { "not JSON": args }) });

function parseOr(text: string, other: object) {
  try {
    return JSON.parse(text);
  } catch {
    return other;
  }
}
