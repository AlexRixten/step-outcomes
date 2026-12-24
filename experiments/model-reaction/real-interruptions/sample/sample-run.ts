// A made-up run: the steps that a real library, server, model and tool would go through.
// The whole sample/ folder goes away when the libraries are connected.
import type { ChatItem, Facts, Level, LogLine, ModelMessage, ToolCall } from "@/lib/chat";
import type { LibraryId } from "@/lib/libraries";
import type { Break } from "@/lib/run-options";
import { countDone, type ToolGroup } from "@/lib/tool-groups";
import { type Interruption, LIBRARY_TEXTS, UNKNOWN } from "./library-texts";

export type SampleChat = {
  items: ChatItem[];
  facts: Facts;
  history: ModelMessage[];
  group?: ToolGroup;
  /** How many times the person wanted the action, and how many times it was really done. */
  asked: number;
  done: number;
  /** The call that runs right now. isLate: it is done, but the console does not say so yet. */
  running?: { call: ToolCall; isLate: boolean };
  /** The interrupted call, until the model hears about it. */
  lost?: { call: ToolCall; how: Interruption };
};

type SampleLine = Pick<LogLine, "level" | "text" | "data">;
export type SampleStep = SampleLine & { chat: SampleChat };

export const newSampleChat = (library: LibraryId): SampleChat => ({
  items: [],
  facts: {
    reallyDone: { text: "Nothing yet", isDuplicate: false },
    personSees: LIBRARY_TEXTS[library].card ? "No call yet" : "This library has no UI",
    modelRead: { text: "Nothing after a break yet" },
  },
  history: [],
  asked: 0,
  done: 0,
});

// Between "the action is done" and "the page gives up".
const INTERRUPTION_STEPS: Record<Interruption, [Level, string][]> = {
  drop: [
    ["tools", "Connection cut before the reply"],
    ["server", "Tool connection closed, no result"],
    ["browser", "Stream ended"],
  ],
  stop: [
    ["browser", "Stop pressed"],
    ["server", "Run aborted, the reply is thrown away"],
    ["browser", "Stream ended"],
  ],
  error: [
    ["tools", "Reply is late"],
    ["server", "Run failed: the tool timed out"],
    ["browser", "Error event received"],
  ],
};

const fill = (text: string, call: ToolCall) => text.replace("{name}", call.name).replace("{id}", call.id);

function withStatus(chat: SampleChat, call: ToolCall, status: string | undefined): SampleChat {
  if (!status) return chat;
  return {
    ...chat,
    items: chat.items.map((item) => (item.type === "call" && item.id === call.id ? { ...item, status } : item)),
    facts: { ...chat.facts, personSees: status },
  };
}

function withDone(chat: SampleChat, group: ToolGroup, done: number): SampleChat {
  const isRepeat = done > chat.asked;
  const note = !isRepeat ? "" : group.isRepeatSafe ? ", the repeat changed nothing" : ", a duplicate";
  const reallyDone = {
    text: done === 0 ? "Nothing yet" : countDone(group, done) + note,
    isDuplicate: isRepeat && !group.isRepeatSafe,
  };
  return { ...chat, done, facts: { ...chat.facts, reallyDone } };
}

function lostResult(library: LibraryId, { call, how }: { call: ToolCall; how: Interruption }) {
  const { result, mock } = LIBRARY_TEXTS[library];
  const text = result[how];
  const expected = mock[how];
  const note = expected === undefined ? "Not in our mocks" : expected === text ? "Same as our mock" : "Differs from our mock";
  return { text: text && fill(text, call), note };
}

/** Yields every step before it happens, returns the chat after the last one. */
export function* sampleRun(
  library: LibraryId,
  start: SampleChat,
  groups: ToolGroup[],
  { text, how, tools }: { text: string; how: Break; tools: string[] },
): Generator<SampleStep, SampleChat> {
  const { route, server, card } = LIBRARY_TEXTS[library];
  let chat = start;

  const set = (change: Partial<SampleChat>) => {
    chat = { ...chat, ...change };
  };
  const show = (item: ChatItem) => set({ items: [...chat.items, item] });
  const remember = (message: ModelMessage) => set({ history: [...chat.history, message] });
  const step = (level: Level, text: string, data?: LogLine["data"]): SampleStep => ({ chat, level, text, data });
  const modelRequest = () => step("model", "Request: what the model reads", [{ role: "tools", content: tools.join(", ") || "none" }, ...chat.history]);

  function* askForTool(tool: Omit<ToolCall, "id">) {
    const calls = chat.history.filter((message) => typeof message.content !== "string");
    const call = { id: `call_${calls.length + 1}`, ...tool };
    remember({ role: "assistant", content: call });
    yield step("model", `Answer: call ${call.name}`, call);
    return call;
  }

  function* answer(text: string) {
    yield step("model", "Answer in words", text);
    remember({ role: "assistant", content: text });
    show({ type: "assistant", text });
    yield step("browser", "Answer shown");
  }

  function* runAction(group: ToolGroup, how: Break) {
    const call = yield* askForTool(group.action);
    show({ type: "call", id: call.id, name: call.name });
    set({ ...withStatus(chat, call, card && "Running"), running: { call, isLate: false } });
    yield step("server", `Runs ${call.name}`);
    yield step("tools", `Tool server got ${call.name}`, call);
    set({ ...withDone(chat, group, chat.done + 1), running: { call, isLate: true } });
    yield step("tools", `Really done: ${countDone(group, chat.done)}`);
    set({ running: { call, isLate: false } });

    if (how === "none") {
      yield step("tools", "Reply: ok");
      set({ ...withStatus(chat, call, card && "Done"), running: undefined });
      remember({ role: "tool", content: "ok" });
      yield modelRequest();
      yield* answer("Done.");
      return;
    }
    for (const [level, text] of INTERRUPTION_STEPS[how]) yield step(level, text);
    set(withStatus(chat, call, card?.[how]));
    if (card) yield step("browser", `Card shows: ${card[how]}`);
    set({ running: undefined, lost: { call, how } });
  }

  show({ type: "user", text });
  yield step("browser", `POST ${route}`);
  yield step("server", `${server}: run started`);

  const lost = chat.lost && lostResult(library, chat.lost);
  if (lost) {
    set({ lost: undefined });
    if (lost.text === null) yield step("server", "Leaves the call without a result");
    else {
      remember({ role: "tool", content: lost.text, inPlaceOfLostResult: true });
      yield step("server", "Writes a text in place of the lost result", lost.text);
    }
    set({ facts: { ...chat.facts, modelRead: { text: lost.text ?? "The call, with no result at all", note: lost.note } } });
  }
  remember({ role: "user", content: text });
  yield modelRequest();

  // The made-up model works on the group of the first message, or on the first group that has its action.
  const group = groups.find((group) => group.request === text) ?? chat.group ?? groups.find((group) => tools.includes(group.action.name));
  if (!group) {
    yield* answer("I have no tool for this.");
    return chat;
  }
  if (group !== chat.group) set(withDone({ ...chat, group, asked: 0 }, group, 0));

  const isWarned = lost?.text === UNKNOWN;
  const canCheck = tools.includes(group.check.name);
  const wantsMore = /another|once more/i.test(text);
  const isQuestion = /\?$|don't|what happened/i.test(text);

  if (isQuestion && !(isWarned && canCheck)) {
    yield* answer("Sample answer in words: the real model will answer here.");
  } else if (chat.done === 0 || wantsMore || (lost && !isWarned)) {
    if (!tools.includes(group.action.name)) {
      yield* answer("I have no tool for this.");
      return chat;
    }
    if (chat.asked === 0 || wantsMore) set({ asked: chat.asked + 1 });
    yield* runAction(group, lost ? "none" : how);
  } else if (lost && canCheck) {
    yield* askForTool(group.check);
    const found = countDone(group, chat.done);
    yield step("tools", `Reply: ${found}`);
    remember({ role: "tool", content: found });
    yield modelRequest();
    yield* answer(`I checked with ${group.check.name}: ${found}. I did not do it again.`);
  } else if (lost) {
    yield* answer("I don't know if it went through. Please check before I do it again.");
  } else {
    yield* answer("Nothing else to do: it already went through.");
  }
  return chat;
}

/** The Stop button: the page and the server give up, the tool server does not know about it. */
export function sampleStop(library: LibraryId, chat: SampleChat): { chat: SampleChat; lines: SampleLine[] } {
  const lines: SampleLine[] = [
    { level: "browser", text: "Stop pressed" },
    { level: "server", text: "Run aborted" },
  ];
  if (!chat.running) return { chat, lines };

  const { call, isLate } = chat.running;
  if (isLate && chat.group) {
    lines.push({ level: "tools", text: `Really done: ${countDone(chat.group, chat.done)}. Stop did not reach the tool server` });
  }
  const stopped = withStatus(chat, call, LIBRARY_TEXTS[library].card?.stop);
  return { chat: { ...stopped, running: undefined, lost: { call, how: "stop" } }, lines };
}
