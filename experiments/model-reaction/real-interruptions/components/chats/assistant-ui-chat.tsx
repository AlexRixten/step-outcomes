import {
  type AssistantRuntime,
  AssistantRuntimeProvider,
  ErrorPrimitive,
  MessagePrimitive,
  type TextMessagePartProps,
  ThreadPrimitive,
  type ToolCallMessagePartProps,
  useAui,
  useAuiState,
} from "@assistant-ui/react";
import { useEffect, useImperativeHandle, useRef } from "react";
import { useLastText } from "@/hooks/use-last-text";
import { chatUrl } from "@/lib/stand";
import { Bubble, CallCard } from "../chat-messages";
import type { ChatProps } from "./chat-handle";

export const chatApi = (chatId: string) => chatUrl(chatId, `/page/api/assistant-ui/${chatId}`);

/** The same chat for both versions of assistant-ui. The version is in the runtime. */
export function AssistantUiChat({ runtime, ...props }: ChatProps & { runtime: AssistantRuntime }) {
  return (
    <AssistantRuntimeProvider runtime={runtime}>
      <Chat {...props} />
    </AssistantRuntimeProvider>
  );
}

function Chat({ ref, onStateChange, onStatusChange }: ChatProps) {
  const aui = useAui();
  const state = useAuiState(({ thread }) => (thread.isRunning ? "running" : thread.isDisabled || thread.isLoading ? "connecting" : "ready"));
  const boxRef = useRef<HTMLDivElement>(null);
  useLastText(boxRef, "[data-status]", onStatusChange);
  useEffect(() => onStateChange(state), [state, onStateChange]);
  useImperativeHandle(ref, () => ({
    send: (text) => aui.thread().append(text),
    stop: () => aui.thread().cancelRun(),
  }));

  return (
    <div ref={boxRef}>
      <ThreadPrimitive.Messages>{() => <Message />}</ThreadPrimitive.Messages>
    </div>
  );
}

const Message = () => (
  <MessagePrimitive.Root>
    <MessagePrimitive.Parts components={{ Text, tools: { Fallback: ToolCard } }} />
    <MessagePrimitive.Error>
      <ErrorPrimitive.Root className="mb-2 text-bad">
        <ErrorPrimitive.Message />
      </ErrorPrimitive.Root>
    </MessagePrimitive.Error>
  </MessagePrimitive.Root>
);

function Text({ text }: TextMessagePartProps) {
  const role = useAuiState(({ message }) => message.role);
  return text && <Bubble author={role === "user" ? "user" : "assistant"} text={text} />;
}

const ToolCard = ({ toolName, status, isError }: ToolCallMessagePartProps) => <CallCard name={toolName} status={describe(status, isError)} />;

/** The same words as on the ready-made card of assistant-ui (tool-fallback). */
function describe(status: ToolCallMessagePartProps["status"], isError: boolean | undefined) {
  if (status.type === "running") return "Running";
  if (status.type === "requires-action") return "Waiting";
  if (status.type === "incomplete" && status.reason === "cancelled") return "Cancelled";
  if (isError) return "Failed";
  return status.type === "incomplete" ? "Interrupted" : "Used";
}
