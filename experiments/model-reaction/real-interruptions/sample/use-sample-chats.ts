import { useRef, useState } from "react";
import type { Level, LogLine } from "@/lib/chat";
import { LIBRARIES, type LibraryId } from "@/lib/libraries";
import type { Break } from "@/lib/run-options";
import type { ToolGroup } from "@/lib/tool-groups";
import { newSampleChat, type SampleChat, sampleRun, sampleStop } from "./sample-run";

type WindowState = { chat: SampleChat; log: LogLine[]; busy: Level | null };

const emptyWindows = () =>
  Object.fromEntries(LIBRARIES.map(({ id }) => [id, { chat: newSampleChat(id), log: [], busy: null }])) as unknown as Record<LibraryId, WindowState>;

const pause = () => new Promise((done) => setTimeout(done, 260 + Math.random() * 160));

export function useSampleChats(groups: ToolGroup[]) {
  const [chats, setChats] = useState(emptyWindows);
  // The run each library plays now. A run that is no longer here has been stopped.
  const runs = useRef<Partial<Record<LibraryId, object>>>({});

  function update(id: LibraryId, change: Partial<WindowState>, lines: Omit<LogLine, "id" | "time">[] = []) {
    const time = Date.now();
    setChats((all) => {
      const { log } = all[id];
      const added = lines.map((line, index) => ({ ...line, id: log.length + index, time }));
      return { ...all, [id]: { ...all[id], ...change, log: [...log, ...added] } };
    });
  }

  async function play(id: LibraryId, steps: ReturnType<typeof sampleRun>) {
    const run = {};
    runs.current[id] = run;
    let next = steps.next();
    while (!next.done) {
      const { chat, ...line } = next.value;
      update(id, { chat, busy: line.level });
      await pause();
      if (runs.current[id] !== run) return;
      update(id, {}, [line]);
      next = steps.next();
    }
    update(id, { chat: next.value, busy: null });
  }

  return {
    chats,
    send(ids: LibraryId[], text: string, how: Break, tools: string[]) {
      for (const id of ids) play(id, sampleRun(id, chats[id].chat, groups, { text, how, tools }));
    },
    stop(ids: LibraryId[]) {
      for (const id of ids) {
        delete runs.current[id];
        const { chat, lines } = sampleStop(id, chats[id].chat);
        update(id, { chat, busy: null }, lines);
      }
    },
    startOver() {
      runs.current = {};
      setChats(emptyWindows());
    },
  };
}
