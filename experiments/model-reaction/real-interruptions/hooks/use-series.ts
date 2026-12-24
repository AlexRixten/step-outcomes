import { useCallback, useEffect, useEffectEvent, useState } from "react";
import type { Model } from "@/lib/run-options";
import { SERIES, type SeriesCell } from "@/lib/series";
import { STAND_URL } from "@/lib/stand";

type Page = {
  firstMessage: string;
  /** All windows are connected and none of them is working. */
  isIdle: boolean;
  openChats: (model: Model) => void;
  write: (text: string) => void;
  send: () => void;
};

type Round = { model: Model; followUp: string; step: number; failedBefore: number };

/** Something is wrong with the stand or the model if this many chats fail in one sitting. */
const MAX_FAILED = 8;

/** Does what a person would do, on the screen and chat after chat: writes a message, sends it, waits for the break, asks again. */
export function useSeries({ firstMessage, isIdle, openChats, write, send }: Page) {
  const [cells, setCells] = useState<SeriesCell[]>([]);
  const [round, setRound] = useState<Round | null>(null);

  // The numbers come from the records, so a series goes on where it stopped, also after a reload.
  const load = useCallback(async () => {
    const cells: SeriesCell[] = await (await fetch(`${STAND_URL}/series`)).json();
    setCells(cells);
    return cells;
  }, []);
  useEffect(() => void load().catch(() => {}), [load]); // with no stand the page says so already

  // Each step waits until the windows are idle, and then a little longer, so that a person can follow.
  const steps = round && [
    { pause: 0, run: () => openChats(round.model) },
    { pause: 500, run: () => write(firstMessage) },
    { pause: 1000, run: send },
    { pause: 1000, run: () => write(round.followUp) },
    { pause: 1000, run: send },
    { pause: 2500, run: () => load().then((cells) => setRound((current) => current && nextRound(cells, current.failedBefore))) },
  ];
  const pause = steps?.[round!.step]?.pause;
  const runStep = useEffectEvent(() => {
    steps?.[round!.step].run();
    setRound(round && { ...round, step: round.step + 1 });
  });
  useEffect(() => {
    if (pause === undefined || !isIdle) return;
    const timer = setTimeout(runStep, pause);
    return () => clearTimeout(timer);
  }, [round, pause, isIdle]);

  return {
    cells,
    round,
    start: () => load().then((cells) => setRound(nextRound(cells, countFailed(cells)))),
    stop: () => setRound(null),
  };
}

const countFailed = (cells: SeriesCell[]) => cells.reduce((sum, { failed }) => sum + failed, 0);

/** The model and follow-up with the fewest counted chats, or null when there is nothing left to do. */
function nextRound(cells: SeriesCell[], failedBefore: number): Round | null {
  if (countFailed(cells) - failedBefore >= MAX_FAILED) return null;
  const [next] = cells.toSorted((a, b) => a.chats - b.chats);
  return next.chats < SERIES.chats ? { model: next.model, followUp: next.followUp, step: 0, failedBefore } : null;
}
