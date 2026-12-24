import "@copilotkit/react-core/v2/styles.css";
import { CopilotChatMessageView, CopilotKitProvider, useAgent, useCopilotKit, useDefaultRenderTool } from "@copilotkit/react-core/v2";
import { useEffect, useImperativeHandle, useRef } from "react";
import { useLastText } from "@/hooks/use-last-text";
import { chatUrl } from "@/lib/stand";
import type { ChatProps } from "./chat-handle";

export default function CopilotKitChat(props: ChatProps) {
  return (
    <CopilotKitProvider runtimeUrl={chatUrl(props.chatId, `/page/api/copilotkit/${props.chatId}`)} enableInspector={false}>
      <Chat {...props} />
    </CopilotKitProvider>
  );
}

function Chat({ ref, onStateChange, onStatusChange }: ChatProps) {
  const { copilotkit } = useCopilotKit();
  const { agent, isReady } = useAgent();
  const boxRef = useRef<HTMLDivElement>(null);
  useDefaultRenderTool();
  useLastText(boxRef, '[data-testid="copilot-tool-render-status"]', onStatusChange);

  // The same calls as in CopilotKit's own chat.
  useImperativeHandle(ref, () => ({
    send(text) {
      agent.addMessage({ id: crypto.randomUUID(), role: "user", content: text });
      copilotkit.runAgent({ agent }).catch((error) => console.error("CopilotKit run failed", error));
    },
    stop: () => copilotkit.stopAgent({ agent }),
  }));

  // Before the connection there is a temporary agent. A message sent to it would be lost.
  const { isRunning } = agent;
  const state = !isReady ? "connecting" : isRunning ? "running" : "ready";
  useEffect(() => onStateChange(state), [state, onStateChange]);

  return (
    <div ref={boxRef} className={matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : undefined}>
      <div data-copilotkit>
        <CopilotChatMessageView messages={agent.messages} isRunning={isRunning} />
      </div>
    </div>
  );
}
