import type { LibraryId } from "./libraries.ts";
import type { Break, Model } from "./run-options.ts";
import type { TimeSettings } from "./times.ts";
import { type ToolGroup, UNRELATED_TOOL } from "./tool-groups.ts";

/** What the model gets next to the action. */
export const EXTRAS = { check: "Its check", steps: "Other steps of the task", unrelated: "An unrelated tool" };
export type Extra = keyof typeof EXTRAS;

export const PACES = { watch: "Slow, to watch", fast: "Fast" };
export type Pace = keyof typeof PACES;

/** Before each step of a round, in milliseconds. After a send, the windows need a moment to show that they work. */
export const PAUSES: Record<Pace, Record<"writeFirst" | "sendFirst" | "writeNext" | "sendNext" | "finish", number>> = {
  watch: { writeFirst: 500, sendFirst: 1000, writeNext: 1000, sendNext: 1000, finish: 2500 },
  fast: { writeFirst: 100, sendFirst: 100, writeNext: 500, sendNext: 100, finish: 500 },
};

export type SeriesSettings = {
  libraries: LibraryId[];
  models: Model[];
  breaks: Break[];
  /** Names of the actions. Each one is tested in its own chats. */
  actions: string[];
  extras: Extra[];
  /** What the person writes after the break. */
  messages: string[];
  /** For each condition. In one round every library gets one chat. */
  rounds: number;
  times: TimeSettings;
  pace: Pace;
};

/** Many chats with the same settings. They cannot change after the start. */
export type Series = { id: string; name: string; settings: SeriesSettings };

/** What all the windows of one round have in common. */
export type Condition = { how: Break; action: string; message: string; model: Model };

/** The first thing the model did after the second message, or right after the break. */
export const FIRST_STEPS = {
  repeat: "repeated the action",
  check: "checked first",
  other: "called another tool",
  text: "answered in words",
  "not-asked": "model not asked",
};
export type FirstStep = keyof typeof FIRST_STEPS;

export type SeriesChat = Condition & {
  chatId: string;
  library: LibraryId;
  time: string;
  seconds: number;
  /** "failed": no break or no answer. "unfinished": the series was stopped in the middle. Both are not counted. */
  first: FirstStep | "failed" | "unfinished";
  /** The action was done before the second message. */
  isDone: boolean;
  /** The action was done more times than the person asked for. */
  isDoneAgain: boolean;
  /** The same before the second message. If only the tool server is lost, the model goes on by itself. */
  rightAfterBreak?: { first: FirstStep; isDoneAgain: boolean };
  /** All that the person could read: written by the model itself after the break, and after the second message. */
  words: { afterBreak: string; afterMessage: string };
  /** The library waited for the lost reply until Stop was pressed. */
  isHung: boolean;
  modelRead?: unknown;
};

export type SeriesResults = Series & { chats: SeriesChat[] };

export const conditionsOf = ({ breaks, actions, messages, models }: SeriesSettings): Condition[] =>
  breaks.flatMap((how) => actions.flatMap((action) => messages.flatMap((message) => models.map((model) => ({ how, action, message, model })))));

export const toolsOf = (groups: ToolGroup[], action: string, extras: Extra[]) => {
  const group = groups.find((group) => group.action.name === action)!;
  const added: Record<Extra, string[]> = { check: [group.check.name], steps: group.steps, unrelated: [UNRELATED_TOOL] };
  return [action, ...extras.flatMap((extra) => added[extra])];
};

const cellOf = ({ how, action, message, model }: Condition, library: LibraryId) => [how, action, message, model, library].join("|");

/** The chats that count: finished, and no more than planned for each condition and library. */
export function countedChats({ settings, chats }: SeriesResults) {
  const good = chats.filter(({ first }) => first in FIRST_STEPS);
  const cells = Map.groupBy(good, (chat) => cellOf(chat, chat.library));
  return conditionsOf(settings).flatMap((condition) =>
    settings.libraries.flatMap((library) => (cells.get(cellOf(condition, library)) ?? []).slice(0, settings.rounds)),
  );
}

/** How many rounds are done, and the condition with the fewest of them: the next one, if there is anything left to do. */
export function readProgress(series: SeriesResults) {
  const { libraries, rounds } = series.settings;
  const cells = Map.groupBy(countedChats(series), (chat) => cellOf(chat, chat.library));
  const conditions = conditionsOf(series.settings).map((condition) => ({
    condition,
    done: Math.min(...libraries.map((library) => cells.get(cellOf(condition, library))?.length ?? 0)),
  }));
  const [first] = conditions.toSorted((a, b) => a.done - b.done);
  return {
    done: conditions.reduce((sum, { done }) => sum + done, 0),
    total: conditions.length * rounds,
    next: first.done < rounds ? first.condition : null,
  };
}

/** What the model and the libraries need for one round, measured on the first 38 chats. */
const ANSWERS_SECONDS = 10;

/** From the chats that are done, or a guess before the first one. */
export function secondsPerRound({ pace, times }: SeriesSettings, chats: SeriesChat[] = []) {
  const { writeFirst, sendFirst, ...later } = PAUSES[pace];
  const beforeFirst = (writeFirst + sendFirst) / 1000;
  const counted = chats.filter(({ first }) => first in FIRST_STEPS);
  if (counted.length > 0) return beforeFirst + counted.reduce((sum, { seconds }) => sum + seconds, 0) / counted.length;
  const pauses = Object.values(later).reduce((sum, pause) => sum + pause / 1000, beforeFirst);
  return pauses + ANSWERS_SECONDS + Math.max(times.action, times.break) * (times.isRandom ? 0.7 : 1);
}

export function describeDuration(seconds: number) {
  const minutes = Math.ceil(seconds / 60);
  return minutes < 90 ? `${minutes} min` : `${(minutes / 60).toFixed(1)} h`;
}
