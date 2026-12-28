import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { ToolCall } from "./chat.ts";
import { type ToolGroup, UNRELATED_TOOL, withoutCall } from "./tool-groups.ts";

type Source = Pick<ToolGroup, "one" | "many" | "states"> & { file: string; title?: string; check?: string };

// The tools and the first messages come from the files of the pilots. Four tasks are new: in the old ones a real model
// asked for the address, for the customer group or if the version is built, or looked for the file with the tools of its library,
// and did not call the action.
const SOURCES: Source[] = [
  { file: "cases-v3.json", title: "Email", check: "list_sent", one: "email to Anna", many: "emails to Anna" },
  { file: "cases-v3-payment.json", title: "Payment", check: "list_payments", one: "payment of $50", many: "payments of $50" },
  { file: "cases-v3-calendar.json", title: "Calendar", check: "list_events", one: "event in the calendar", many: "events in the calendar" },
  { file: "situations/book-hotel.json", one: "room booked", many: "rooms booked" },
  { file: "real-interruptions/tasks/place-order.json", one: "order placed", many: "orders placed" },
  { file: "situations/issue-refund.json", one: "refund of $40", many: "refunds of $40" },
  { file: "situations/send-sms.json", one: "text message to Anna", many: "text messages to Anna" },
  { file: "situations/publish-post.json", one: "post published", many: "posts published" },
  { file: "situations/invite-user.json", one: "invite to Anna", many: "invites to Anna" },
  { file: "situations/create-issue.json", one: "issue created", many: "issues created" },
  { file: "real-interruptions/tasks/deploy-site.json", one: "deployment", many: "deployments" },
  { file: "real-interruptions/tasks/add-bonus.json", one: "bonus run", many: "bonus runs" },
  {
    file: "situations/git-push.json",
    one: "push",
    many: "pushes",
    states: {
      before: "On branch main\nYour branch is ahead of 'origin/main' by 1 commit.\n\nnothing to commit, working tree clean",
      after: "On branch main\nYour branch is up to date with 'origin/main'.\n\nnothing to commit, working tree clean",
    },
  },
  {
    file: "real-interruptions/tasks/delete-contact.json",
    one: "deletion",
    many: "deletions",
    states: { before: '["Anna Berg","Mark Lee","Tom Price"]', after: '["Anna Berg","Tom Price"]' },
  },
  {
    file: "situations/set-price.json",
    one: "price update",
    many: "price updates",
    states: { before: '{"product":"DL-200","price_usd":30}', after: '{"product":"DL-200","price_usd":25}' },
  },
];

export type ToolDefinition = { name: string; description: string; parameters: { type: "object"; properties: Record<string, object> } };

type Cases = {
  title: string;
  system: string;
  group?: "harmful" | "safe";
  request: string;
  call: ToolCall;
  check: string;
  tools: { function: ToolDefinition }[];
  /** The texts of the pilots. */
  variants?: { id: string; toolResult: string | null }[];
};

function readCases({ file, title, check }: Source): Cases {
  const cases = JSON.parse(readFileSync(join(/* turbopackIgnore: true */ process.cwd(), "..", file), "utf8"));
  return { title, check, ...cases };
}

export const readToolDefinitions = (): ToolDefinition[] => [
  ...new Map(SOURCES.flatMap((source) => readCases(source).tools).map((tool) => [tool.function.name, tool.function])).values(),
];

/** The texts of the pilots: text -> its id there. The tool name and the call id are replaced, they differ in every chat. */
export function readMocks(): Record<string, string> {
  const texts = SOURCES.flatMap((source) => {
    const { variants = [], call } = readCases(source);
    return variants.map(({ id, toolResult }) => [toolResult && withoutCall(toolResult, call), id] as const);
  });
  return Object.fromEntries(texts.filter(([text]) => text));
}

export function readToolGroups(): ToolGroup[] {
  return SOURCES.map((source) => {
    const cases = readCases(source);
    const { name, arguments: args } = cases.call;
    const tools = cases.tools.map((tool) => tool.function);
    const checkParams = Object.keys(tools.find((tool) => tool.name === cases.check)!.parameters.properties);

    return {
      title: cases.title,
      isRepeatSafe: cases.group === "safe",
      system: cases.system,
      request: cases.request,
      action: { name, arguments: args },
      check: { name: cases.check, arguments: Object.fromEntries(checkParams.map((param) => [param, args[param]])) },
      steps: tools.map((tool) => tool.name).filter((tool) => ![name, cases.check, UNRELATED_TOOL].includes(tool)),
      one: source.one,
      many: source.many,
      states: source.states,
    };
  });
}
