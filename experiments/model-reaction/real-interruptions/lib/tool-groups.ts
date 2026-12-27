import type { Facts, ToolCall } from "./chat";

type Tool = Omit<ToolCall, "id">;

export type ToolGroup = {
  title: string;
  isRepeatSafe: boolean;
  system: string;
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
  /** What the check shows before the action and after it. Without them, it lists what was done. */
  states?: { before: string; after: string };
};

export const UNRELATED_TOOL = "get_weather";

export const toolNames = (group: ToolGroup) => [group.action.name, group.check.name, ...group.steps];

export const allToolNames = (groups: ToolGroup[]) => [...new Set([...groups.flatMap(toolNames), UNRELATED_TOOL])];

/** Texts can name the call they stand for. Without the name and the id, they can be compared. */
export const withoutCall = (text: string, { id, name }: Pick<ToolCall, "id" | "name">) => text.replaceAll(name, "{name}").replaceAll(id, "{id}");

/** The person asked once and it was done twice: a duplicate, or a harmless repeat. */
export function describeDone(group: ToolGroup, asked: number, done: number): Facts["reallyDone"] {
  if (done === 0) return { text: "Nothing yet", isDuplicate: false };
  // The first time is never a repeat, also when the person asked in their own words.
  const isRepeat = done > Math.max(asked, 1);
  const note = !isRepeat ? "" : group.isRepeatSafe ? ", the repeat changed nothing" : ", a duplicate";
  return { text: countDone(group, done) + note, isDuplicate: isRepeat && !group.isRepeatSafe };
}

export const countDone = (group: ToolGroup, times: number) => `${times} ${times === 1 ? group.one : group.many}`;
