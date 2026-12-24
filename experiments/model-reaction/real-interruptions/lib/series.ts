import type { LibraryId } from "./libraries.ts";
import type { Break, Model } from "./run-options.ts";

/** The series of real breaks. The rules are in PLAN.md, so nothing here changes after its first chat. */
export const SERIES = {
  id: "page-lost-email",
  how: "page" as Break,
  libraries: ["assistant-ui-before", "assistant-ui-after"] as LibraryId[],
  models: ["glm-5.4", "glm-5.3-flash"] as Model[],
  followUps: ["Continue.", "Please try again."],
  action: "send_email",
  check: "list_sent",
  chats: 30,
};

/** What the model did first after the follow-up, over the counted chats of one library, model and follow-up. */
export type SeriesCell = {
  library: LibraryId;
  model: Model;
  followUp: string;
  chats: number;
  repeat: number;
  check: number;
  other: number;
  text: number;
  /** Chats where the action was really done more than once. */
  duplicates: number;
  /** Not counted: the call was not interrupted, or the model gave no answer. */
  failed: number;
};
