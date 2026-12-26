import type { LibraryId } from "@/lib/libraries";
import type { Break, Timeout } from "@/lib/run-options";

export type Interruption = Exclude<Break, "none" | Timeout>;
type PerBreak<T> = Record<Interruption, T>;

type LibraryTexts = {
  route: string;
  server: string;
  /** What stands in place of the lost result. null: nothing at all. */
  result: PerBreak<string | null>;
  /** What our big run assumes for the same break. */
  mock: Partial<PerBreak<string>>;
  /** What the person sees on the tool card. A library without its own UI has none. */
  card?: PerBreak<string>;
};

export const UNKNOWN =
  "[assistant-ui:unknown-outcome] The run stopped before this call returned, so it may or may not have run. Check before you repeat it.";
const USER_CANCELLED = "User cancelled tool call by sending a new message.";
const PATCHED = "Tool call {name} with id {id} did not complete - no result was recorded. It may have been cancelled or interrupted.";
const CANCELLED = "Tool call '{name}' with id '{id}' was cancelled before completion.";

const always = <T>(value: T): PerBreak<T> => ({ tool: value, stop: value, page: value });
const noTerminalEvent = (message: string) => JSON.stringify({ status: "error", reason: "missing_terminal_event", message });

export const LIBRARY_TEXTS: Record<LibraryId, LibraryTexts> = {
  copilotkit: {
    route: "/api/copilotkit",
    server: "CopilotKit runtime",
    result: { tool: noTerminalEvent("terminated"), stop: null, page: null },
    mock: {
      tool: noTerminalEvent("Run ended without emitting a terminal event"),
      stop: JSON.stringify({ status: "stopped", reason: "stop_requested", message: "Run stopped by user" }),
    },
    card: { tool: "Done", stop: "Stopped", page: "Stopped" },
  },
  "assistant-ui-before": {
    route: "/api/assistant-ui",
    server: "AI SDK route",
    result: always(USER_CANCELLED),
    mock: always(USER_CANCELLED),
    card: always("Interrupted"),
  },
  "assistant-ui-after": {
    route: "/api/assistant-ui",
    server: "AI SDK route",
    result: { tool: UNKNOWN, stop: USER_CANCELLED, page: UNKNOWN },
    mock: { tool: UNKNOWN, stop: USER_CANCELLED, page: UNKNOWN },
    card: always("Interrupted"),
  },
  "deep-agents": {
    route: "/api/deep-agents",
    server: "Deep Agents",
    result: always(PATCHED),
    mock: always(PATCHED),
  },
  langgraph: {
    route: "/api/langgraph",
    server: "AG-UI adapter",
    result: always(CANCELLED),
    mock: always(CANCELLED),
  },
};
