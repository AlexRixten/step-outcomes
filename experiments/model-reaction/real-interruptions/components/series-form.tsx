import { useSavedChoice } from "@/hooks/use-saved-choice";
import type { NewSeries } from "@/lib/series";
import type { ToolGroup } from "@/lib/tool-groups";
import { Button } from "./button";
import { OwnForm } from "./own-form";
import { PlanForm } from "./plan-form";

const KINDS = { plan: "Situations of the plan", own: "Own settings" };
type Kind = keyof typeof KINDS;
const KIND_IDS = Object.keys(KINDS) as Kind[];

export type SeriesFormProps = {
  groups: ToolGroup[];
  isRunning: boolean;
  onStart: (series: NewSeries) => void;
};

export function SeriesForm(props: SeriesFormProps) {
  const [kind, setKind] = useSavedChoice<Kind>("kind", KIND_IDS, "plan");

  return (
    <div className="grid gap-3.5">
      <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Kind of run">
        {KIND_IDS.map((id) => (
          <Button key={id} aria-pressed={kind === id} onClick={() => setKind(id)}>
            {KINDS[id]}
          </Button>
        ))}
        <p className="ml-2.5 text-[13px] text-ink-soft">
          {kind === "plan" ? "Only these runs count for the results of the plan." : "To try things out. Every choice is played with every other one."}
        </p>
      </div>
      {kind === "plan" ? <PlanForm {...props} /> : <OwnForm {...props} />}
    </div>
  );
}
