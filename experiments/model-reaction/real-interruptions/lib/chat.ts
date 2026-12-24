// What one window shows. Plain data: the components do not know where it comes from.

export const LEVELS = { browser: "Browser", server: "Server", model: "Model", tools: "Tools" };
export type Level = keyof typeof LEVELS;

export type ToolCall = { id: string; name: string; arguments: Record<string, unknown> };

export type ModelMessage = {
  role: "tools" | "system" | "user" | "assistant" | "tool";
  content: string | ToolCall;
  inPlaceOfLostResult?: boolean;
};

export type LogLine = {
  id: number;
  time: number;
  level: Level;
  text: string;
  data?: string | ToolCall | ModelMessage[];
};

export type ChatItem =
  | { type: "user" | "assistant"; text: string }
  | { type: "call"; id: string; name: string; status?: string };

export type Facts = {
  reallyDone: { text: string; isDuplicate: boolean };
  personSees: string;
  modelRead: { text: string; note?: string };
};
