import { AssistantChatTransport, useChatRuntime } from "assistant-ui-after";
import { useState } from "react";
import { AssistantUiChat, chatApi } from "./assistant-ui-chat";
import type { ChatProps } from "./chat-handle";

const ADVICE = " Check before you repeat it.";

/** Nobody can install this version. It shows what our text does when it only says that the outcome is not known. */
export default function AssistantUiNoAdviceChat(props: ChatProps) {
  const [transport] = useState(
    () => new AssistantChatTransport({ api: chatApi(props.chatId), fetch: (url, init) => fetch(url, { ...init, body: String(init?.body).replaceAll(ADVICE, "") }) }),
  );
  return <AssistantUiChat {...props} runtime={useChatRuntime({ transport })} />;
}
