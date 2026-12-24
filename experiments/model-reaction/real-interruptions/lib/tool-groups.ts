import type { ToolCall } from "./chat";

type Tool = Omit<ToolCall, "id">;

export type ToolGroup = {
  title: string;
  isRepeatSafe: boolean;
  /** The first message that makes the model call the action. */
  request: string;
  /** The call that gets interrupted. */
  action: Tool;
  /** Shows if the action happened. */
  check: Tool;
  /** The same work, but these cannot tell if the action happened. */
  steps: string[];
  /** How to count what was really done: "1 room booked", "2 rooms booked". */
  one: string;
  many: string;
};

export const UNRELATED_TOOL = "get_weather";

export const toolNames = (group: ToolGroup) => [group.action.name, group.check.name, ...group.steps];

export const countDone = (group: ToolGroup, times: number) => `${times} ${times === 1 ? group.one : group.many}`;
