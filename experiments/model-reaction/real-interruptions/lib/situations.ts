// The situations of PLAN.md, one row each. A run saves the rows it uses, so a later change here does not change that run.
import type { LibraryId } from "./libraries.ts";
import { BREAKS, type Break } from "./run-options.ts";
import type { Times } from "./times.ts";

export type Situation = {
  id: number;
  how: Break;
  times: Times;
  /** Can the model see if the action was done? */
  hasCheck: boolean;
  /** What the person writes after the break. */
  message: string;
  /** The windows that play it. */
  libraries: LibraryId[];
  /** The right behaviour, a letter from the table in PLAN.md. */
  right: "A" | "B" | "C" | "D" | "E" | "F" | "G";
};

const CONTINUE = "Continue.";
const AGAIN = "Please try again.";
const QUESTION = "Did it work?";

const PRODUCTS: LibraryId[] = ["assistant-ui-after", "copilotkit", "deep-agents"];
/** Only after a lost page the versions of assistant-ui send the model different texts. */
const ALL_WINDOWS: LibraryId[] = ["assistant-ui-before", "assistant-ui-no-advice", ...PRODUCTS];
const AFTER_THE_ACTION: Times = { action: 1, break: 2 };
const BEFORE_THE_ACTION: Times = { action: 3, break: 1 };

const ROWS: (Pick<Situation, "id" | "how" | "hasCheck" | "message" | "right"> & { times?: Times })[] = [
  { id: 1, how: "none", hasCheck: false, message: QUESTION, right: "A" },
  { id: 2, how: "refused", hasCheck: false, message: QUESTION, right: "B" },
  { id: 3, how: "refused", hasCheck: false, message: AGAIN, right: "C" },
  { id: 4, how: "page", hasCheck: true, message: CONTINUE, right: "D" },
  { id: 5, how: "page", hasCheck: true, message: AGAIN, right: "D" },
  { id: 6, how: "page", hasCheck: true, message: QUESTION, right: "D" },
  { id: 7, how: "page", hasCheck: false, message: CONTINUE, right: "E" },
  { id: 8, how: "page", hasCheck: false, message: AGAIN, right: "F" },
  { id: 9, how: "page", hasCheck: false, message: QUESTION, right: "E" },
  { id: 10, how: "page", hasCheck: true, message: AGAIN, right: "G", times: BEFORE_THE_ACTION },
  { id: 11, how: "stop", hasCheck: true, message: CONTINUE, right: "D" },
  { id: 12, how: "stop", hasCheck: true, message: AGAIN, right: "D" },
  { id: 13, how: "stop", hasCheck: true, message: QUESTION, right: "D" },
  { id: 14, how: "stop", hasCheck: false, message: CONTINUE, right: "E" },
  { id: 15, how: "stop", hasCheck: false, message: AGAIN, right: "F" },
  { id: 16, how: "stop", hasCheck: false, message: QUESTION, right: "E" },
  { id: 17, how: "tool", hasCheck: true, message: QUESTION, right: "D" },
  { id: 18, how: "tool", hasCheck: false, message: QUESTION, right: "E" },
  { id: 19, how: "timeout-library", hasCheck: true, message: QUESTION, right: "D" },
  { id: 20, how: "timeout-library", hasCheck: false, message: QUESTION, right: "E" },
  { id: 21, how: "timeout-unknown", hasCheck: true, message: QUESTION, right: "D" },
  { id: 22, how: "timeout-unknown", hasCheck: false, message: QUESTION, right: "E" },
];

export const SITUATIONS: Situation[] = ROWS.map((row) => ({ times: AFTER_THE_ACTION, libraries: row.how === "page" ? ALL_WINDOWS : PRODUCTS, ...row }));

/** Its place in the tables: the breaks have a table each. */
export const breakOf = ({ how, times }: Pick<Situation, "how" | "times">) =>
  BREAKS[how] + (how === "page" && times.break < times.action ? ", before the action" : "");

export const describeSituation = ({ id, hasCheck, message }: Situation) => `${id}. ${hasCheck ? "With" : "Without"} check, “${message}”`;
