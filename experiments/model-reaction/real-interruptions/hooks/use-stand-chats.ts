import { useCallback, useEffect, useState } from "react";
import type { LibraryId } from "@/lib/libraries";
import { chatUrl, type RunSettings, STAND_URL, type StandChat } from "@/lib/stand";

const newSession = () => Math.random().toString(36).slice(2, 10);

/** The session of this page and what the stand knows about its chats, live. */
export function useStandChats() {
  const [session, setSession] = useState(newSession);
  const [chats, setChats] = useState<Partial<Record<LibraryId, StandChat>>>({});
  const [isLost, setIsLost] = useState(false);
  const startSession = useCallback(() => setSession(newSession()), []);

  useEffect(() => {
    let wasLost = false;
    const events = new EventSource(`${STAND_URL}/sessions/${session}`);
    events.onopen = () => {
      setIsLost(false);
      // A stand that was started again remembers nothing, so the chats start again too.
      if (wasLost) startSession();
    };
    events.onerror = () => {
      wasLost = true;
      setIsLost(true);
    };
    events.onmessage = (event) => {
      const { chatId, chat }: { chatId: string; chat: StandChat } = JSON.parse(event.data);
      setChats((all) => ({ ...all, [chatId.slice(session.length + 1)]: chat }));
    };
    return () => {
      events.close();
      setChats({});
    };
  }, [session, startSession]);

  return { session, startSession, chats, isLost };
}

export const saveSettings = (chatId: string, settings: RunSettings) => fetch(chatUrl(chatId), { method: "PUT", body: JSON.stringify(settings) });

/** For the records of a series: its round is over, or Stop was pressed because the library waited forever. */
export const markChat = (chatId: string, mark: "ended" | "hung") => fetch(chatUrl(chatId, `/${mark}`), { method: "POST" });
