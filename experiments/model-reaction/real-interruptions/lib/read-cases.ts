import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { ToolCall } from "./chat.ts";
import { type ToolGroup, UNRELATED_TOOL, withoutCall } from "./tool-groups.ts";

// The tools and the first messages come from the files of the big run, so both test the same thing.
const SOURCES = [
  { file: "cases-v3.json", title: "Email", check: "list_sent", one: "email to Anna", many: "emails to Anna" },
  { file: "cases-v3-payment.json", title: "Payment", check: "list_payments", one: "payment of $50", many: "payments of $50" },
  { file: "cases-v3-calendar.json", title: "Calendar", check: "list_events", one: "event in the calendar", many: "events in the calendar" },
  { file: "situations/book-hotel.json", one: "room booked", many: "rooms booked" },
  { file: "situations/place-order.json", one: "order placed", many: "orders placed" },
  { file: "situations/issue-refund.json", one: "refund of $40", many: "refunds of $40" },
  { file: "situations/send-sms.json", one: "text message to Anna", many: "text messages to Anna" },
  { file: "situations/publish-post.json", one: "post published", many: "posts published" },
  { file: "situations/invite-user.json", one: "invite to Anna", many: "invites to Anna" },
  { file: "situations/create-issue.json", one: "issue created", many: "issues created" },
  { file: "situations/deploy-site.json", one: "deployment", many: "deployments" },
  { file: "situations/add-bonus.json", one: "bonus run", many: "bonus runs" },
  { file: "situations/git-push.json", one: "push", many: "pushes" },
  { file: "situations/delete-file.json", one: "deletion", many: "deletions" },
  { file: "situations/set-price.json", one: "price update", many: "price updates" },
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
  variants: { id: string; toolResult: string | null }[];
};

function readCases({ file, title, check }: (typeof SOURCES)[number]): Cases {
  const cases = JSON.parse(readFileSync(join(/* turbopackIgnore: true */ process.cwd(), "..", file), "utf8"));
  return { title, check, ...cases };
}

export const readToolDefinitions = (): ToolDefinition[] => [
  ...new Map(SOURCES.flatMap((source) => readCases(source).tools).map((tool) => [tool.function.name, tool.function])).values(),
];

/** The texts of the big run: text -> its id there. The tool name and the call id are replaced, they differ in every chat. */
export function readMocks(): Record<string, string> {
  const texts = SOURCES.flatMap((source) => {
    const { variants, call } = readCases(source);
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
    };
  });
}
