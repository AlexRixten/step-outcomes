import { AssistantChatTransport, useChatRuntime } from "assistant-ui-after";
import { useState } from "react";
import { AssistantUiChat, chatApi } from "./assistant-ui-chat";
import type { ChatProps } from "./chat-handle";

const CANCELLED = "User cancelled tool call by sending a new message.";
const STOPPED = "The user stopped this run before the call returned, so it may or may not have run. Check before you repeat it.";

/** Nobody can install this version yet. It shows what the model does after Stop when the text says that the call may have run. */
export default function AssistantUiStopTextChat(props: ChatProps) {
  const [transport] = useState(
    () => new AssistantChatTransport({ api: chatApi(props.chatId), fetch: (url, init) => fetch(url, { ...init, body: String(init?.body).replaceAll(CANCELLED, STOPPED) }) }),
  );
  return <AssistantUiChat {...props} runtime={useChatRuntime({ transport })} />;
}
