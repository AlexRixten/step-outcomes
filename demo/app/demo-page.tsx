"use client";

import { useAui, AuiProvider, AuiConfig, Suggestions } from "@assistant-ui/react";
import { Thread } from "@/components/assistant-ui/elements/thread.aui";
import {
  ProgressReportUI,
  ProgressReportUIWithoutNextStep,
} from "@/components/progress-report-card";
import {
  OutcomeSummaryUI,
  UnknownOutcomeContext,
} from "@/components/unknown-outcome-ui";
import { PlusIcon } from "lucide-react";
import { useDemoText } from "@/lib/use-demo-text";

function NewThreadButton() {
  const aui = useAui();
  const text = useDemoText();

  return (
    <button
      type="button"
      onClick={() => aui.threads.switchToNewThread()}
      className="bg-background hover:bg-accent absolute top-4 right-4 z-10 flex items-center gap-2 rounded-lg border px-3 py-2 text-sm font-medium shadow-sm transition-colors"
    >
      <PlusIcon className="size-4" />
      {text.newThread}
    </button>
  );
}

function ThreadWithSuggestions() {
  const aui = useAui();
  const { suggestion } = useDemoText();
  const config = AuiConfig({
    // The scripted agent plays the same case for any message; this one matches it.
    suggestions: Suggestions([suggestion]),
  });
  return (
    <AuiProvider extends={aui} config={config}>
      <Thread />
    </AuiProvider>
  );
}

/**
 * The demo screen. Without the card it shows what a person sees today: the
 * tool list and the error banner only.
 */
export function DemoPage({
  card,
}: {
  card: "full" | "without-next-step" | "on-call" | "none";
}) {
  return (
    <>
      {card === "full" && <ProgressReportUI />}
      {card === "without-next-step" && <ProgressReportUIWithoutNextStep />}
      {card === "on-call" && <OutcomeSummaryUI />}
      <main className="relative h-dvh">
        <NewThreadButton />
        <UnknownOutcomeContext value={card === "on-call"}>
          <ThreadWithSuggestions />
        </UnknownOutcomeContext>
      </main>
    </>
  );
}
