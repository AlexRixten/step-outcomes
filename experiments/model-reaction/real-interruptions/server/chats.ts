import type { LogLine } from "../lib/chat.ts";
import type { StandChat } from "../lib/stand.ts";

const chats = new Map<string, StandChat>();
const watchers = new Set<(chatId: string) => void>();

export function getChat(id: string): StandChat {
  const chat = chats.get(id) ?? newChat();
  chats.set(id, chat);
  return chat;
}

const newChat = (): StandChat => ({
  system: "",
  tools: [],
  how: "none",
  times: { action: 0, break: 0 },
  model: "scripted",
  isStarted: false,
  log: [],
  asked: 0,
  called: [],
  done: [],
  isWaitingForStop: false,
  isModelWorking: false,
});

export function changeChat(id: string, change: Partial<StandChat>) {
  chats.set(id, { ...getChat(id), ...change });
  for (const watcher of watchers) watcher(id);
}

/** Adds a line to the console and returns its id. */
export function log(id: string, level: LogLine["level"], text: string) {
  const lines = getChat(id).log;
  changeChat(id, { log: [...lines, { id: lines.length, time: Date.now(), level, text }] });
  return lines.length;
}

export const changeLine = (id: string, lineId: number, text: string) =>
  changeChat(id, { log: getChat(id).log.map((line) => (line.id === lineId ? { ...line, text } : line)) });

/** No page shows these chats any more, and runs/ has all that is counted. The consoles of a long run would fill the memory. */
export function forgetLogs(session: string) {
  for (const [id, chat] of chats) if (id.startsWith(`${session}.`)) chats.set(id, { ...chat, log: [] });
}

/** Calls back after every change, until the returned function is called. */
export function watchChats(watcher: (chatId: string) => void) {
  watchers.add(watcher);
  return () => watchers.delete(watcher);
}
