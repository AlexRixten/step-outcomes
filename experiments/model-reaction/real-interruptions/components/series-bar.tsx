import type { Round } from "@/hooks/use-series";
import { BREAKS } from "@/lib/run-options";
import { describeDuration, readProgress, secondsPerRound } from "@/lib/series";
import { describeTimes } from "@/lib/times";
import type { ToolGroup } from "@/lib/tool-groups";
import { ResultsTotals } from "./results-table";

/** Takes the place of the settings while the page works by itself. */
export function SeriesBar({ round, groups }: { round: Round; groups: ToolGroup[] }) {
  const { series, how, action, message, model, times } = round;
  const { done, total } = readProgress(series);
  const left = describeDuration((total - done) * secondsPerRound(series.settings, series.chats));
  const tool = groups.find((group) => group.action.name === action)?.title;

  return (
    <div className="grid gap-1.5">
      <p>
        <b className="font-semibold">{series.name}</b>: round {done + 1} of {total}, about {left} left
      </p>
      <p className="text-ink-soft">
        {[BREAKS[how], tool, model, `“${message}”`, describeTimes(times)].join(" · ")}
      </p>
      <ResultsTotals series={series} />
    </div>
  );
}
