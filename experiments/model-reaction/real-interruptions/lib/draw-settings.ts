import type { LibraryId } from "./libraries.ts";
import { SECOND_MESSAGES } from "./phrases.ts";
import { BREAKS, type Break, type Model } from "./run-options.ts";
import { EXTRAS, type Extra, PACES, type Pace, type SeriesSettings } from "./series.ts";
import { drawTimes } from "./times.ts";

/** The scripted model is left out: we wrote its answers. */
const REAL_MODELS: Model[] = ["glm-5.4", "glm-5.3-flash"];

/** Little of everything, so that the run takes about half an hour at most. Two libraries or more, to have something to compare. */
export const drawSettings = (actions: string[], libraries: LibraryId[]): SeriesSettings => ({
  breaks: drawSome(Object.keys(BREAKS) as Break[], 1, 2),
  actions: drawSome(actions, 1, 2),
  extras: drawSome(Object.keys(EXTRAS) as Extra[], 0, 3),
  messages: drawSome(SECOND_MESSAGES, 1, 2),
  models: drawSome(REAL_MODELS, 1, 2),
  libraries: drawSome(libraries, 2, libraries.length),
  rounds: drawNumber(1, 5),
  times: { ...drawTimes({ action: 5, break: 5, isRandom: true }), isRandom: drawNumber(0, 1) === 1 },
  pace: drawSome(Object.keys(PACES) as Pace[], 1, 1)[0],
});

const drawNumber = (min: number, max: number) => min + Math.floor(Math.random() * (max - min + 1));

/** Keeps the order of the list. */
function drawSome<T>(list: T[], min: number, max: number) {
  const count = drawNumber(min, max);
  const left = [...list];
  while (left.length > count) left.splice(drawNumber(0, left.length - 1), 1);
  return left;
}
