import { useEffect, useEffectEvent, useState } from "react";
import type { LibraryId } from "@/lib/libraries";
import { type Condition, PAUSES, readProgress, type SeriesResults } from "@/lib/series";
import { loadSeries } from "@/lib/series-api";
import { drawTimes, type Times } from "@/lib/times";

type Page = {
  isLost: boolean;
  /** Are these windows connected, and is none of them working? */
  isIdle: (libraries: LibraryId[]) => boolean;
  /** Changes with every new line in a console. Empty while the model works: that can take long. */
  lastSign: number | null;
  openChats: () => void;
  write: (text: string) => void;
  send: () => Promise<void>;
  endChats: () => Promise<unknown>;
  /** Presses Stop in the windows that wait forever. Returns false if there are none. */
  freeWindows: () => boolean;
};

export type Round = Condition & { series: SeriesResults; times: Times; firstMessage: string; step: number; failedBefore: number };

/** Something is wrong with the stand or the model if this many chats fail in one sitting. */
const MAX_FAILED = 8;
/** A window that shows no sign of life for so long waits for a reply that will never come. */
const HUNG_MS = 20_000;

/** Does what a person would do, on the screen and chat after chat: writes a message, sends it, waits for the break, asks again. */
export function useSeries(firstMessageOf: (action: string) => string, page: Page) {
  const [round, setRound] = useState<Round | null>(null);
  const [note, setNote] = useState("");

  function openRound(series: SeriesResults, failedBefore: number) {
    const { next } = readProgress(series);
    const isBroken = countFailed(series) - failedBefore >= MAX_FAILED;
    if (!next || isBroken) {
      setNote(next ? `“${series.name}” stopped by itself: ${MAX_FAILED} chats failed. The reason is in the console of the last chat.` : `“${series.name}” is finished.`);
      return setRound(null);
    }
    page.openChats();
    setRound({ ...next, series, times: drawTimes(series.settings.times), firstMessage: firstMessageOf(next.action), step: 0, failedBefore });
  }

  const pauses = PAUSES[round?.series.settings.pace ?? "watch"];
  // Each step waits until the windows are idle, and then a little longer.
  const steps = round && [
    { pause: pauses.writeFirst, run: () => page.write(round.firstMessage) },
    { pause: pauses.sendFirst, run: page.send },
    { pause: pauses.writeNext, run: () => page.write(round.message) },
    { pause: pauses.sendNext, run: page.send },
    { pause: pauses.finish, run: page.endChats },
  ];
  const pause = steps?.[round!.step]?.pause;
  const isIdle = !!round && page.isIdle(round.series.settings.libraries);

  const runStep = useEffectEvent(async () => {
    if (!round || !steps) return;
    await steps[round.step].run();
    if (round.step < steps.length - 1) return setRound((current) => (current === round ? { ...round, step: round.step + 1 } : current));
    // The numbers come from the records, so a series goes on where it stopped, also after a reload.
    const series = await loadSeries(round.series.id);
    if (isCurrent(round)) openRound(series, round.failedBefore);
  });
  const isCurrent = useEffectEvent((old: Round) => old === round);

  useEffect(() => {
    if (pause === undefined || !isIdle) return;
    const timer = setTimeout(() => runStep().catch(() => {}), pause); // with no stand, the round starts again below
    return () => clearTimeout(timer);
  }, [round, pause, isIdle]);

  // A stand that was started again remembers nothing, so the round starts again too.
  useEffect(() => {
    if (page.isLost) setRound((current) => current && { ...current, step: 0 });
  }, [page.isLost]);

  const free = useEffectEvent(() => {
    if (page.freeWindows()) return;
    page.openChats();
    setRound(round && { ...round, step: 0 });
  });
  const isWaiting = !!round && !isIdle && !page.isLost && page.lastSign !== null;
  useEffect(() => {
    if (!isWaiting) return;
    const timer = setInterval(free, HUNG_MS);
    return () => clearInterval(timer);
  }, [isWaiting, page.lastSign]);

  return {
    round,
    note,
    async start(id: string) {
      setNote("");
      const series = await loadSeries(id);
      openRound(series, countFailed(series));
    },
    stop() {
      setNote("");
      setRound(null);
    },
  };
}

const countFailed = ({ chats }: SeriesResults) => chats.filter(({ first }) => first === "failed").length;
