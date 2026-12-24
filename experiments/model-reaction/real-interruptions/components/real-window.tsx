import { type ComponentType, type RefObject, useCallback, useEffect, useState } from "react";
import type { Facts } from "@/lib/chat";
import type { LibraryId } from "@/lib/libraries";
import type { LostResult, StandChat } from "@/lib/stand";
import { describeDone, type ToolGroup, withoutCall } from "@/lib/tool-groups";
import type { ChatHandle, ChatProps, ChatState } from "./chats/chat-handle";
import { LibraryWindow, type WindowProps } from "./library-window";

type Props = Omit<WindowProps, "children" | "facts" | "log" | "busy"> &
  Pick<ChatProps, "chatId"> & {
    Chat: ComponentType<ChatProps>;
    handleRef: RefObject<ChatHandle | null>;
    isRunning: boolean;
    onStateChange: (id: LibraryId, state: ChatState) => void;
    id: LibraryId;
    stand?: StandChat;
    groups: ToolGroup[];
    mocks: Record<string, string>;
  };

/** A window with the real chat of a library. The facts and the console come from the stand. */
export function RealWindow({ id, Chat, chatId, handleRef, isRunning, onStateChange, stand, groups, mocks, ...window }: Props) {
  const [personSees, setPersonSees] = useState("No call yet");
  const reportState = useCallback((state: ChatState) => onStateChange(id, state), [id, onStateChange]);

  // The automatic Stop: presses the same Stop as the button, when the action is done and its reply is on hold.
  const isWaitingForStop = stand?.isWaitingForStop;
  useEffect(() => {
    if (isWaitingForStop) handleRef.current?.stop();
  }, [isWaitingForStop, handleRef]);

  const group = groups.find(({ action }) => action.name === stand?.done[0]?.name);
  const facts: Facts = {
    reallyDone: group && stand ? describeDone(group, stand.asked, stand.done.length) : { text: "Nothing yet", isDuplicate: false },
    personSees,
    modelRead: describeModelRead(stand?.lost, isRunning, mocks),
  };
  const log = stand?.log ?? [];

  return (
    <LibraryWindow {...window} facts={facts} log={log} busy={isRunning ? (log.at(-1)?.level ?? "browser") : null}>
      <Chat chatId={chatId} ref={handleRef} onStateChange={reportState} onStatusChange={setPersonSees} />
    </LibraryWindow>
  );
}

function describeModelRead(lost: LostResult | undefined, isRunning: boolean, mocks: Record<string, string>): Facts["modelRead"] {
  switch (lost?.modelRead?.type) {
    case "result":
      return { text: lost.modelRead.text, note: compareWithMocks(withoutCall(lost.modelRead.text, lost.call), mocks) };
    case "no-result":
      return { text: "The call, with no result at all" };
    case "no-call":
      return { text: "Nothing about this call", note: "Same as our mock dropped" };
    default:
      if (lost?.isAskedAgain && !isRunning) return { text: "Nothing, the library did not ask the model" };
      if (lost && !lost.isAskedAgain && isRunning) return { text: "Nothing, the library still waits for the lost reply" };
      return { text: "Nothing after a break yet" };
  }
}

function compareWithMocks(text: string, mocks: Record<string, string>) {
  return mocks[text] ? `Same as our mock ${mocks[text]}` : "Not in our mocks";
}
