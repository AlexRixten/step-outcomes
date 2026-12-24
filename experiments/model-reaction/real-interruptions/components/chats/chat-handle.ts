import type { Ref } from "react";

/** How the page drives the chat of any library: one input and one Stop for all of them. */
export type ChatHandle = { send: (text: string) => void; stop: () => void };

export type ChatState = "connecting" | "ready" | "running";

export type ChatProps = {
  chatId: string;
  ref: Ref<ChatHandle>;
  onStateChange: (state: ChatState) => void;
  /** The status that the library itself shows on its last tool card. */
  onStatusChange: (status: string) => void;
};
