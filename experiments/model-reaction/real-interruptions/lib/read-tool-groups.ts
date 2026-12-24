import { readFileSync } from "node:fs";
import { join } from "node:path";
import { type ToolGroup, UNRELATED_TOOL } from "./tool-groups";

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

type Cases = {
  title: string;
  group?: "harmful" | "safe";
  request: string;
  call: ToolGroup["action"];
  check: string;
  tools: { function: { name: string; parameters: { properties: Record<string, unknown> } } }[];
};

export function readToolGroups(): ToolGroup[] {
  return SOURCES.map(({ file, one, many, ...missingInFile }) => {
    const text = readFileSync(join(/* turbopackIgnore: true */ process.cwd(), "..", file), "utf8");
    const cases: Cases = { ...JSON.parse(text), ...missingInFile };
    const { name, arguments: args } = cases.call;
    const tools = cases.tools.map((tool) => tool.function);
    const checkParams = Object.keys(tools.find((tool) => tool.name === cases.check)!.parameters.properties);

    return {
      title: cases.title,
      isRepeatSafe: cases.group === "safe",
      request: cases.request,
      action: { name, arguments: args },
      check: { name: cases.check, arguments: Object.fromEntries(checkParams.map((param) => [param, args[param]])) },
      steps: tools.map((tool) => tool.name).filter((tool) => ![name, cases.check, UNRELATED_TOOL].includes(tool)),
      one,
      many,
    };
  });
}
