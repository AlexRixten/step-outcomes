"use client";

import { createContext, useContext } from "react";
import { makeAssistantDataUI, useAuiState } from "@assistant-ui/react";
import { CircleDashedIcon, CircleQuestionMarkIcon } from "lucide-react";
import {
  PROGRESS_REPORT_PART_NAME,
  type ProgressItem,
  type ProgressReport,
} from "@/lib/progress-report";
import { useDemoText } from "@/lib/use-demo-text";

/** On when the page shows the status on the call (variant "on-call"). */
export const UnknownOutcomeContext = createContext(false);

/**
 * How many tool calls among `indices` of the current message did not succeed,
 * by kind: `interrupted` — the run stopped before a result came back;
 * `failed` — the tool answered with an error. Both zero when the variant is off.
 */
export function useUnsuccessfulCallCounts(indices: readonly number[]): {
  interrupted: number;
  failed: number;
} {
  const on = useContext(UnknownOutcomeContext);
  const interrupted = useAuiState((s) =>
    on
      ? indices.filter((index) => {
          const part = s.message.parts[index];
          return (
            part?.type === "tool-call" &&
            part.result === undefined &&
            part.status.type === "incomplete" &&
            part.status.reason !== "cancelled"
          );
        }).length
      : 0,
  );
  const failed = useAuiState((s) =>
    on
      ? indices.filter((index) => {
          const part = s.message.parts[index];
          return part?.type === "tool-call" && part.result !== undefined && part.isError === true;
        }).length
      : 0,
  );
  return { interrupted, failed };
}

function UnknownTitle({ toolName, text }: { toolName: string; text: string }) {
  return (
    <p className="flex items-center gap-2 py-1.5 text-sm text-amber-700 dark:text-amber-400">
      <CircleQuestionMarkIcon aria-hidden className="size-4 shrink-0" />
      <span>
        {text}: <b>{toolName}</b>
      </span>
    </p>
  );
}

/**
 * Under the collapsed tool list: each call with an unknown result, with what
 * to do about it, then each step that never started.
 */
export const OutcomeSummaryUI = makeAssistantDataUI<ProgressReport>({
  name: PROGRESS_REPORT_PART_NAME,
  render: ({ data }) =>
    Array.isArray(data?.items) ? (
      <OutcomeSummary items={data.items as ProgressItem[]} />
    ) : null,
});

/** A call with an unknown result, named as in the tool list. */
function UnknownItem({ toolCallId }: { toolCallId: string }) {
  const { unknown } = useDemoText();
  const toolName = useAuiState((s) => {
    const part = s.message.parts.find(
      (p) => p.type === "tool-call" && p.toolCallId === toolCallId,
    );
    return part?.type === "tool-call" ? part.toolName : "";
  });
  return (
    <div>
      <UnknownTitle toolName={toolName} text={unknown.title} />
      <p className="text-muted-foreground ml-6">{unknown.body}</p>
    </div>
  );
}

function OutcomeSummary({ items }: { items: ProgressItem[] }) {
  const { unknown } = useDemoText();
  return (
    <div className="w-full max-w-(--thread-max-width) text-sm">
      {items
        .filter((item) => item.status === "unknown" && item.toolCallId)
        .map((item) => (
          <UnknownItem key={item.toolCallId} toolCallId={item.toolCallId!} />
        ))}
      <ul className="text-muted-foreground mt-1">
        {items
          .filter((item) => item.status === "not_done")
          .map((item, index) => (
            <li key={index} className="flex items-center gap-2 py-1.5">
              <CircleDashedIcon aria-hidden className="size-4 shrink-0" />
              <span>
                {unknown.notStarted}: <b>{item.label}</b>
              </span>
            </li>
          ))}
      </ul>
    </div>
  );
}
