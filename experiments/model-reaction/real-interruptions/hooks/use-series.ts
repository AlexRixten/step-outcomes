import { useEffect, useEffectEvent, useState } from "react";
import type { LibraryId } from "@/lib/libraries";
import { hasFailed, PAUSES, type PlannedRound, readProgress, type SeriesResults } from "@/lib/series";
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

export type Round = Omit<PlannedRound, "times"> & { series: SeriesResults; times: Times; firstMessage: string; step: number; failedInRow: number };

/** Something is wrong with the stand, the model or the task if this many rounds fail one after another. */
const MAX_FAILED = 5;
/** A window that shows no sign of life for so long waits for a reply that will never come. */
const HUNG_MS = 20_000;

/** Does what a person would do, on the screen and chat after chat: writes a message, sends it, waits for the break, asks again. */
export function useSeries(firstMessageOf: (action: string) => string, page: Page) {
  const [round, setRound] = useState<Round | null>(null);
  const [note, setNote] = useState("");

  function openRound(series: SeriesResults, failedInRow: number) {
    const { next } = readProgress(series);
    if (!next || failedInRow >= MAX_FAILED) {
      setNote(next ? `“${series.name}” stopped by itself: ${MAX_FAILED} rounds failed one after another. The reasons are in Runs.` : `“${series.name}” is finished.`);
      return setRound(null);
    }
    page.openChats();
    setRound({ ...next, series, times: drawTimes(next.times), firstMessage: firstMessageOf(next.action), step: 0, failedInRow });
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
  const isIdle = !!round && page.isIdle(round.libraries);
  // After a lost page CopilotKit goes on without the window. Its last answers belong to the records, so the end of the round waits for them.
  const isReady = isIdle && (round.step < steps!.length - 1 || page.lastSign !== null);

  const runStep = useEffectEvent(async () => {
    if (!round || !steps) return;
    await steps[round.step].run();
    if (round.step < steps.length - 1) return setRound((current) => (current === round ? { ...round, step: round.step + 1 } : current));
    // The numbers come from the records, so a series goes on where it stopped, also after a reload.
    const series = await loadSeries(round.series.id);
    if (isCurrent(round)) openRound(series, hasFailed(series) ? round.failedInRow + 1 : 0);
  });
  const isCurrent = useEffectEvent((old: Round) => old === round);

  useEffect(() => {
    if (pause === undefined || !isReady) return;
    const timer = setTimeout(() => runStep().catch(() => {}), pause); // with no stand, the round starts again below
    return () => clearTimeout(timer);
  }, [round, pause, isReady]);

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
      openRound(await loadSeries(id), 0);
    },
    stop() {
      setNote("");
      setRound(null);
    },
  };
}
