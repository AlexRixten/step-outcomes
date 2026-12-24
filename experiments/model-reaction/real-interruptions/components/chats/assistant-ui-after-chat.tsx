import { AssistantChatTransport, useChatRuntime } from "assistant-ui-after";
import { useState } from "react";
import { AssistantUiChat, chatApi } from "./assistant-ui-chat";
import type { ChatProps } from "./chat-handle";

export default function AssistantUiAfterChat(props: ChatProps) {
  const [transport] = useState(() => new AssistantChatTransport({ api: chatApi(props.chatId) }));
  return <AssistantUiChat {...props} runtime={useChatRuntime({ transport })} />;
}
