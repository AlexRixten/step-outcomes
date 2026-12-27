import type { Message } from "@langchain/langgraph-sdk";
import { FetchStreamTransport, useStream } from "@langchain/langgraph-sdk/react";
import type { DeepAgent } from "deepagents";
import { useEffect, useImperativeHandle, useRef, useState } from "react";
import { useLastText } from "@/hooks/use-last-text";
import { chatUrl } from "@/lib/stand";
import { Bubble, CallCard } from "../chat-messages";
import type { ChatProps } from "./chat-handle";

/** Deep Agents has no UI of its own. This is a plain chat on its React hook. */
export default function DeepAgentsChat({ chatId, ref, onStateChange, onStatusChange }: ChatProps) {
  const [transport] = useState(() => new FetchStreamTransport({ apiUrl: chatUrl(chatId, `/page/api/deep-agents/${chatId}`) }));
  const { messages, toolCalls, error, isLoading, submit, stop } = useStream<DeepAgent>({ transport });
  const boxRef = useRef<HTMLDivElement>(null);
  useLastText(boxRef, "[data-status]", onStatusChange);
  useEffect(() => onStateChange(isLoading ? "running" : "ready"), [isLoading, onStateChange]);
  useImperativeHandle(ref, () => ({
    send(text) {
      const message: Message = { type: "human", content: text };
      submit({ messages: [message] }, { optimisticValues: { messages: [...messages, message] } });
    },
    stop,
  }));

  return (
    <div ref={boxRef}>
      {messages.map((message, index) => {
        const text = textOf(message);
        return (
          <div key={message.id ?? index}>
            {text && message.type !== "tool" && <Bubble author={message.type === "human" ? "user" : "assistant"} text={text} />}
            {/* The words for the state of a call are from the hook: pending, completed, error */}
            {toolCalls.filter(({ aiMessage }) => aiMessage.id === message.id).map(({ id, call, state }) => <CallCard key={id} name={call.name} status={state} />)}
          </div>
        );
      })}
      {error != null && <p className="mb-2 text-bad">{String(error)}</p>}
    </div>
  );
}

const textOf = ({ content }: Message) => (typeof content === "string" ? content : content.map((part) => (part.type === "text" ? part.text : "")).join(""));
