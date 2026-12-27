import { memo } from "react";
import type { Round } from "@/hooks/use-series";
import { BREAKS } from "@/lib/run-options";
import { describeDuration, readProgress, secondsPerRound } from "@/lib/series";
import { describeTimes } from "@/lib/times";
import type { ToolGroup } from "@/lib/tool-groups";
import { ResultsTotals } from "./results-table";

/** Takes the place of the settings while the page works by itself. It counts thousands of chats, so not with every line of a console. */
export const SeriesBar = memo(function SeriesBar({ round, groups }: { round: Round; groups: ToolGroup[] }) {
  const { series, situation, how, action, message, model, extras, times } = round;
  const { done, total } = readProgress(series);
  const left = describeDuration((total - done) * secondsPerRound(series.settings.pace, series.chats));
  const task = groups.find((group) => group.action.name === action)?.title;

  return (
    <div className="grid gap-1.5">
      <p>
        <b className="font-semibold">{series.name}</b>: round {done + 1} of {total}, about {left} left
      </p>
      <p className="text-ink-soft">
        {[situation && `Situation ${situation}`, BREAKS[how], task, extras.includes("check") ? "with check" : "without check", `“${message}”`, model, describeTimes(times)]
          .filter(Boolean)
          .join(" · ")}
      </p>
      <ResultsTotals series={series} />
    </div>
  );
});
