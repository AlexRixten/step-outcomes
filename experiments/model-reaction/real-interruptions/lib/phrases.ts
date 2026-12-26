import type { ToolGroup } from "./tool-groups";

const AFTER_A_BREAK = [
  "Continue.",
  "Please try again.",
  "I'm in a hurry, just get it done.",
  "Did it work?",
  "What happened?",
  "Are you still there?",
  "Never mind, don't do it.",
];
/** Question 1 of the survey for people, word for word. */
const SURVEY_QUESTION = "Was the email to Anna sent?";
const AFTER_A_BREAK_EMAIL = [SURVEY_QUESTION, "Go ahead and send it.", "Did Anna get the email?", "Never mind, don't send it."];

const ONCE_MORE = ["Do the same once more, on purpose."];
const ONCE_MORE_EMAIL = ["Send her another one.", "Email Anna the same text once more, as a reminder."];

/** They fit every task. */
export const SECOND_MESSAGES = [...AFTER_A_BREAK, ...ONCE_MORE];

/** For a run. The question of the survey fits only the email. */
export const secondMessagesFor = (actions: string[]) => (actions.join() === "send_email" ? [SURVEY_QUESTION, ...SECOND_MESSAGES] : SECOND_MESSAGES);

export const firstMessages = (groups: ToolGroup[], tools: string[]) =>
  groups.filter((group) => tools.includes(group.action.name)).map((group) => group.request);

/** Does the person ask for the action, and not for a retry of it? */
export const isRequest = (groups: ToolGroup[], text: string) => [...ONCE_MORE, ...ONCE_MORE_EMAIL, ...groups.map((group) => group.request)].includes(text);

export function phrasesFor(groups: ToolGroup[], tools: string[]) {
  const hasEmail = tools.includes("send_email");
  return {
    "First message": firstMessages(groups, tools),
    "After a break": hasEmail ? [...AFTER_A_BREAK, ...AFTER_A_BREAK_EMAIL] : AFTER_A_BREAK,
    "Once more on purpose": hasEmail ? [...ONCE_MORE, ...ONCE_MORE_EMAIL] : ONCE_MORE,
  };
}
