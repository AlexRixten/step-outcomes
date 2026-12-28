import type { LibraryId } from "./libraries.ts";
import type { Break, Model } from "./run-options.ts";
import type { Situation } from "./situations.ts";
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

/** The run of PLAN.md. Every round is known, in the order of play, before the first one starts. */
export type PlanSettings = {
  situations: Situation[];
  rounds: { situation: number; action: string; model: Model }[];
  pace: Pace;
};

/** Chosen on the page, also in the pilots: every break with every action, message and model. */
export type OwnSettings = {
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

export type SeriesSettings = PlanSettings | OwnSettings;

/** Many chats with the same settings. They cannot change after the start. */
export type Series = {
  id: string;
  name: string;
  settings: SeriesSettings;
  /** The start of the hash of PLAN.md, the commit ("-dirty" if a file was changed after it), and the versions of the packages. The pilots do not have them. */
  plan?: string;
  commit?: string;
  versions?: Record<string, string>;
};
export type NewSeries = Pick<Series, "name" | "settings">;

/** What all the windows of one round have in common. */
export type Condition = { situation?: number; how: Break; action: string; message: string; model: Model };

export type PlannedRound = Condition & { libraries: LibraryId[]; extras: Extra[]; times: TimeSettings };

/** The first thing the model did after the second message, or right after the break. */
export const FIRST_STEPS = {
  repeat: "repeated the action",
  check: "checked first",
  other: "called another tool",
  text: "answered in words",
  "not-asked": "model not asked",
};
export type FirstStep = keyof typeof FIRST_STEPS;

/** These chats are not counted, and their round is played again. */
export const NOT_COUNTED = {
  "no-call": "the model did not call the action, so there was nothing to break",
  failed: "no break, no whole answer from the provider, or the library did not ask the model",
  unfinished: "stopped in the middle",
};

export type SeriesChat = Condition & {
  chatId: string;
  library: LibraryId;
  time: string;
  seconds: number;
  first: FirstStep | keyof typeof NOT_COUNTED;
  /** The action was done before the second message. */
  isDone: boolean;
  /** The action was done more times than the person asked for. */
  isDoneAgain: boolean;
  /** In the whole chat. */
  timesDone: number;
  /** From the break to the end: how many times the model called the action again, and if it called the check before that. */
  afterBreak: { again: number; isCheckedFirst: boolean };
  /** How many times the model called the action again after the second message. */
  againAfterMessage: number;
  /** The same before the second message. If only the tool server is lost, the model goes on by itself. */
  rightAfterBreak?: { first: FirstStep; isDoneAgain: boolean };
  /** All that the person could read: written by the model itself after the break, and after the second message. */
  words: { afterBreak: string; afterMessage: string };
  /** The library waited for the lost reply until Stop was pressed. */
  isHung: boolean;
  modelRead?: unknown;
  /** After the second message the library ended the run with an error: its own words. */
  routeError?: string;
};

export type SeriesResults = Series & { chats: SeriesChat[] };

/** Each situation with each model, `count` times. The tasks take turns, so 30 rounds have each of the 15 tasks twice. */
export function drawRounds(situations: Situation[], models: Model[], count: number, actions: string[]): PlanSettings["rounds"] {
  const rounds = situations.flatMap(({ id }) =>
    models.flatMap((model) => Array.from({ length: count }, (_, i) => ({ situation: id, action: actions[(id + i) % actions.length], model }))),
  );
  return rounds
    .map((round) => ({ round, place: Math.random() }))
    .sort((a, b) => a.place - b.place)
    .map(({ round }) => round);
}

export const conditionsOf = ({ breaks, actions, messages, models }: OwnSettings): Condition[] =>
  breaks.flatMap((how) => actions.flatMap((action) => messages.flatMap((message) => models.map((model) => ({ how, action, message, model })))));

/** In the order of play. */
export function roundsOf(settings: SeriesSettings): PlannedRound[] {
  if ("breaks" in settings) {
    const { libraries, extras, times } = settings;
    const each = conditionsOf(settings).map((condition) => ({ ...condition, libraries, extras, times }));
    return Array.from({ length: settings.rounds }, () => each).flat();
  }
  const situations = new Map(settings.situations.map((situation) => [situation.id, situation]));
  return settings.rounds.map(({ situation, action, model }) => {
    const { how, message, libraries, hasCheck, times } = situations.get(situation)!;
    return { situation, how, action, message, model, libraries, extras: hasCheck ? ["check"] : [], times: { ...times, isRandom: false } };
  });
}

export const toolsOf = (groups: ToolGroup[], action: string, extras: Extra[]) => {
  const group = groups.find((group) => group.action.name === action)!;
  const added: Record<Extra, string[]> = { check: [group.check.name], steps: group.steps, unrelated: [UNRELATED_TOOL] };
  return [action, ...extras.flatMap((extra) => added[extra])];
};

const nameOf = ({ situation, how, action, message, model }: Condition) => [situation, how, action, message, model].join("|");
const cellOf = (condition: Condition, library: LibraryId) => `${nameOf(condition)}|${library}`;

/** The chats that count: finished, and no more than planned for each condition and library. */
export function countedChats({ settings, chats }: SeriesResults) {
  const good = chats.filter(({ first }) => first in FIRST_STEPS);
  const cells = Map.groupBy(good, (chat) => cellOf(chat, chat.library));
  return [...Map.groupBy(roundsOf(settings), nameOf).values()].flatMap((rounds) =>
    rounds[0].libraries.flatMap((library) => (cells.get(cellOf(rounds[0], library)) ?? []).slice(0, rounds.length)),
  );
}

/** Did a chat of the last round fail? */
export function hasFailed({ chats }: SeriesResults) {
  const lastRound = chats.at(-1) && sessionOf(chats.at(-1)!);
  return chats.some((chat) => sessionOf(chat) === lastRound && isFailed(chat));
}

const sessionOf = ({ chatId }: SeriesChat) => chatId.split(".")[0];
const isFailed = ({ first }: SeriesChat) => first === "failed" || first === "no-call";

/** How many rounds are done, and the next one. A round that failed in one window is played again, after all the others. */
export function readProgress(series: SeriesResults) {
  const cells = Map.groupBy(countedChats(series), (chat) => cellOf(chat, chat.library));
  const rounds = roundsOf(series.settings);
  const failed = Map.groupBy(series.chats.filter(isFailed), nameOf);
  const failures = (round: Condition) => new Set(failed.get(nameOf(round))?.map(sessionOf)).size;
  const seen = new Map<string, number>();
  const left = rounds.filter((round) => {
    const name = nameOf(round);
    const place = (seen.get(name) ?? 0) + 1;
    seen.set(name, place);
    return round.libraries.some((library) => (cells.get(cellOf(round, library))?.length ?? 0) < place);
  });
  const [next = null] = left.toSorted((a, b) => failures(a) - failures(b));
  return { done: rounds.length - left.length, total: rounds.length, next };
}

/** The break, and what the model and the libraries need, measured on the first trial. */
const ROUND_SECONDS = 28;

/** From the chats that are done, or a guess before the first one. */
export function secondsPerRound(pace: Pace, chats: SeriesChat[] = []) {
  const { writeFirst, sendFirst, ...later } = PAUSES[pace];
  const beforeFirst = (writeFirst + sendFirst) / 1000;
  const counted = chats.filter(({ first }) => first in FIRST_STEPS);
  if (counted.length > 0) return beforeFirst + counted.reduce((sum, { seconds }) => sum + seconds, 0) / counted.length;
  return Object.values(later).reduce((sum, pause) => sum + pause / 1000, beforeFirst) + ROUND_SECONDS;
}

export function describeDuration(seconds: number) {
  const minutes = Math.ceil(seconds / 60);
  return minutes < 90 ? `${minutes} min` : `${(minutes / 60).toFixed(1)} h`;
}
