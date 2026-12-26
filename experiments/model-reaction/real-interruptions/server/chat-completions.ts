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

const readDeltas = (stream: string) =>
  stream
    .split("\n")
    .filter((line) => line.startsWith("data: {"))
    .map((line): Delta => JSON.parse(line.slice("data: ".length)).choices?.[0]?.delta ?? {});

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

const toToolCall = ({ id, function: { name, arguments: args } }: ApiCall): ToolCall => ({ id, name, arguments: parseArguments(args) });

/** A real model can also write arguments that are not JSON. */
function parseArguments(args: string): ToolCall["arguments"] {
  try {
    return JSON.parse(args);
  } catch {
    return { "not JSON": args };
  }
}
