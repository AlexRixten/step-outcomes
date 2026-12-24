import type { RefObject } from "react";
import { Select } from "./select";

type Props = {
  inputRef: RefObject<HTMLInputElement | null>;
  text: string;
  onTextChange: (text: string) => void;
  phrases: Record<string, string[]>;
  chatCount: number;
  busyCount: number;
  /** All chats are connected and can take a message. */
  isReady: boolean;
  /** The page writes and sends by itself. */
  isInert: boolean;
  onSend: () => void;
  onStop: () => void;
};

const MAIN_BUTTON = "min-h-9.5 min-w-37 rounded-md px-4 font-semibold whitespace-nowrap text-card";

export function MessageForm({ inputRef, text, onTextChange, phrases, chatCount, busyCount, isReady, isInert, onSend, onStop }: Props) {
  return (
    <form
      inert={isInert}
      className="flex flex-wrap gap-2 border-t border-line bg-card px-4 pt-2.5 pb-3.5 max-md:sticky max-md:bottom-0"
      onSubmit={(event) => {
        event.preventDefault();
        if (text.trim() && isReady && busyCount === 0) onSend();
      }}
    >
      <Select
        aria-label="Ready phrases"
        className="w-26"
        value=""
        onChange={(event) => {
          onTextChange(event.target.value);
          inputRef.current?.focus();
        }}
      >
        <option value="">Phrases</option>
        {Object.entries(phrases).map(([title, texts]) => (
          <optgroup key={title} label={title}>
            {texts.map((phrase) => (
              <option key={phrase}>{phrase}</option>
            ))}
          </optgroup>
        ))}
      </Select>
      <input
        ref={inputRef}
        aria-label="Message"
        autoComplete="off"
        className="min-h-9.5 min-w-0 flex-[1_1_160px] rounded-md border border-line bg-page px-3"
        value={text}
        onChange={(event) => onTextChange(event.target.value)}
      />
      {busyCount > 0 ? (
        <button key="stop" type="button" className={`${MAIN_BUTTON} bg-bad`} onClick={onStop}>
          {busyCount === 1 ? "Stop" : `Stop ${busyCount} chats`}
        </button>
      ) : (
        <button key="send" disabled={!isReady} className={`${MAIN_BUTTON} bg-ink disabled:opacity-50`}>
          {!isReady ? "Connecting" : chatCount === 1 ? "Send" : `Send to ${chatCount} chats`}
        </button>
      )}
    </form>
  );
}
