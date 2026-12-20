import {
  EventType,
  type ActivitySnapshotEvent,
  type BaseEvent,
  type RunErrorEvent,
  type RunStartedEvent,
  type TextMessageContentEvent,
  type TextMessageEndEvent,
  type TextMessageStartEvent,
  type ToolCallArgsEvent,
  type ToolCallEndEvent,
  type ToolCallResultEvent,
  type ToolCallStartEvent,
} from "@ag-ui/client";
import {
  PROGRESS_REPORT_ACTIVITY_TYPE,
  type ProgressReport,
} from "@/lib/progress-report";
import { DEMO_TEXT, type Lang } from "@/lib/demo-text";

/** One event of a scripted run and the pause before it is sent. */
export type ScenarioStep = { delayMs: number; event: BaseEvent };

type RunIds = { threadId: string; runId: string; lang: Lang };

/**
 * The case from ag-ui-protocol/ag-ui#3454, scripted (no model, no keys).
 *
 * The person asks to email a summary to Anna and add a meeting to the
 * calendar. The agent saves a draft, calls the send tool, and the call times
 * out after the request was sent. So the draft is done, the email is unknown,
 * and the calendar step never started. Before `RUN_ERROR` the agent says so in
 * a progress report.
 */
export function emailTimeoutScenario({ threadId, runId, lang }: RunIds): ScenarioStep[] {
  const text = DEMO_TEXT[lang].agent;
  const messageId = `msg_${runId}`;
  const draftCall = `call_${runId}_draft`;
  const sendCall = `call_${runId}_send`;

  const report: ProgressReport = {
    items: [
      { label: text.steps.draft, status: "done", toolCallId: draftCall },
      {
        label: text.steps.send,
        status: "unknown",
        toolCallId: sendCall,
        note: text.steps.sendNote,
      },
      { label: text.steps.calendar, status: "not_done" },
    ],
    nextStep: text.nextStep,
  };

  return [
    step(0, { type: EventType.RUN_STARTED, threadId, runId } satisfies RunStartedEvent),

    step(300, {
      type: EventType.TEXT_MESSAGE_START,
      messageId,
      role: "assistant",
    } satisfies TextMessageStartEvent),
    step(200, {
      type: EventType.TEXT_MESSAGE_CONTENT,
      messageId,
      delta: text.intro[0],
    } satisfies TextMessageContentEvent),
    step(200, {
      type: EventType.TEXT_MESSAGE_CONTENT,
      messageId,
      delta: text.intro[1],
    } satisfies TextMessageContentEvent),
    step(100, { type: EventType.TEXT_MESSAGE_END, messageId } satisfies TextMessageEndEvent),

    ...toolCall(draftCall, "save_draft", messageId, {
      to: "anna@example.com",
      subject: text.subject,
    }),
    step(600, {
      type: EventType.TOOL_CALL_RESULT,
      messageId: `tool_${draftCall}`,
      toolCallId: draftCall,
      content: JSON.stringify({ draftId: "draft_42", saved: true }),
      role: "tool",
    } satisfies ToolCallResultEvent),

    // The send call never gets a result: it times out on the agent's side.
    ...toolCall(sendCall, "send_email", messageId, { draftId: "draft_42" }),

    step(3000, {
      type: EventType.ACTIVITY_SNAPSHOT,
      messageId: `progress_${runId}`,
      activityType: PROGRESS_REPORT_ACTIVITY_TYPE,
      content: report,
    } satisfies ActivitySnapshotEvent),
    step(200, {
      type: EventType.RUN_ERROR,
      message: text.error,
      code: "TOOL_TIMEOUT",
    } satisfies RunErrorEvent),
  ];
}

function step(delayMs: number, event: BaseEvent): ScenarioStep {
  return { delayMs, event };
}

function toolCall(
  toolCallId: string,
  toolCallName: string,
  parentMessageId: string,
  args: Record<string, unknown>,
): ScenarioStep[] {
  return [
    step(400, {
      type: EventType.TOOL_CALL_START,
      toolCallId,
      toolCallName,
      parentMessageId,
    } satisfies ToolCallStartEvent),
    step(150, {
      type: EventType.TOOL_CALL_ARGS,
      toolCallId,
      delta: JSON.stringify(args),
    } satisfies ToolCallArgsEvent),
    step(100, { type: EventType.TOOL_CALL_END, toolCallId } satisfies ToolCallEndEvent),
  ];
}
