"use client";

import type { FC } from "react";
import { makeAssistantDataUI } from "@assistant-ui/react";
import {
  ArrowRightIcon,
  CircleCheckIcon,
  CircleDashedIcon,
  CircleQuestionMarkIcon,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useDemoText } from "@/lib/use-demo-text";
import type { DemoText } from "@/lib/demo-text";
import {
  PROGRESS_REPORT_PART_NAME,
  type ProgressReport,
  type ProgressStatus,
} from "@/lib/progress-report";

type StatusView = { label: keyof DemoText["card"]; Icon: LucideIcon; className: string };

const STATUS_VIEW: Record<ProgressStatus, StatusView> = {
  done: {
    label: "done",
    Icon: CircleCheckIcon,
    className: "text-emerald-600 dark:text-emerald-400",
  },
  unknown: {
    label: "unknown",
    Icon: CircleQuestionMarkIcon,
    className: "text-amber-600 dark:text-amber-400",
  },
  not_done: {
    label: "notDone",
    Icon: CircleDashedIcon,
    className: "text-muted-foreground",
  },
};

// A status this card does not know is shown as unknown: the person should check it.
const viewOf = (status: string): StatusView =>
  STATUS_VIEW[status as ProgressStatus] ?? STATUS_VIEW.unknown;

/** Shows each step as done / not done / unknown, plus the safest next step. */
export const ProgressReportCard: FC<{ report: ProgressReport }> = ({ report }) => {
  const { card } = useDemoText();
  return (
    <section
      aria-label={card.title}
      className="mt-3 w-full max-w-(--thread-max-width) rounded-lg border px-4 py-3 text-sm"
    >
      <p className="text-muted-foreground font-semibold">{card.title}</p>
      <ul className="mt-2 space-y-2">
        {report.items.map((item, index) => {
          const { label, Icon, className } = viewOf(item.status);
          return (
            <li key={index} className="flex gap-2">
              <Icon aria-hidden className={cn("mt-0.5 size-4 shrink-0", className)} />
              <div className="min-w-0">
                <p>
                  <span className="text-foreground">{item.label}</span>
                  <span className={cn("ml-2 text-xs font-medium", className)}>{card[label]}</span>
                </p>
                {item.note && (
                  <p className="text-muted-foreground mt-0.5 text-xs">{item.note}</p>
                )}
              </div>
            </li>
          );
        })}
      </ul>
      {report.nextStep && (
        <p className="mt-3 flex gap-2 border-t pt-3">
          <ArrowRightIcon aria-hidden className="mt-0.5 size-4 shrink-0" />
          <span>
            <span className="font-medium">{card.nextStep}</span> {report.nextStep}
          </span>
        </p>
      )}
    </section>
  );
};

/**
 * Renders the card for progress-report activity parts. Mount it once inside
 * the assistant-ui provider; it renders nothing by itself.
 */
export const ProgressReportUI = makeAssistantDataUI<ProgressReport>({
  name: PROGRESS_REPORT_PART_NAME,
  // The data comes from the agent over the wire: skip a part without items.
  render: ({ data }) =>
    Array.isArray(data?.items) ? <ProgressReportCard report={data} /> : null,
});

/**
 * The same card without the next step, for a test of whether the statuses
 * alone tell the person what to check.
 */
export const ProgressReportUIWithoutNextStep = makeAssistantDataUI<ProgressReport>({
  name: PROGRESS_REPORT_PART_NAME,
  render: ({ data }) =>
    Array.isArray(data?.items) ? (
      <ProgressReportCard report={{ items: data.items }} />
    ) : null,
});
