import { useState } from "react";
import { areAmong, useSaved } from "@/hooks/use-saved-choice";
import { LATER_MODELS, type Model, MODELS } from "@/lib/run-options";
import { describeDuration, drawRounds, type Pace, PACES, type PlanSettings, secondsPerRound } from "@/lib/series";
import { breakOf, describeSituation, SITUATIONS } from "@/lib/situations";
import type { ToolGroup } from "@/lib/tool-groups";
import { Button } from "./button";
import { Choices } from "./choices";
import { LabeledSelect } from "./labeled-select";
import { NumberField } from "./number-field";

/** The numbers of the situations are text here, like all the other options. */
type Choice = { situations: string[]; models: Model[]; rounds: number; pace: Pace };

const ALL = SITUATIONS.map(({ id }) => String(id));
const TRIAL: Choice = { situations: ALL, models: ["glm-5.4", "glm-5.3-flash"], rounds: 1, pace: "watch" };

type Props = {
  groups: ToolGroup[];
  isRunning: boolean;
  onStart: (series: { name: string; settings: PlanSettings }) => void;
};

export function SeriesForm({ groups, isRunning, onStart }: Props) {
  const [name, setName] = useState("");
  const [choice, setChoice] = useSaved("plan", TRIAL, (saved) => areAmong(saved.situations, ALL) && areAmong(saved.models, Object.keys(MODELS)));
  const change = (part: Partial<Choice>) => setChoice({ ...choice, ...part });

  const { models, rounds, pace } = choice;
  const situations = SITUATIONS.filter(({ id }) => choice.situations.includes(String(id)));
  const roundCount = situations.length * models.length * rounds;
  const chatCount = situations.reduce((sum, { libraries }) => sum + libraries.length, 0) * models.length * rounds;

  return (
    <div className="grid gap-3.5">
      {[...Map.groupBy(SITUATIONS, breakOf)].map(([title, group]) => {
        const ids = group.map(({ id }) => String(id));
        return (
          <Choices
            key={title}
            title={`${title}, ${group[0].libraries.length} windows`}
            options={Object.fromEntries(group.map((situation) => [situation.id, describeSituation(situation)]))}
            selected={choice.situations.filter((id) => ids.includes(id))}
            onChange={(selected) => change({ situations: [...choice.situations.filter((id) => !ids.includes(id)), ...selected] })}
          />
        );
      })}
      <div className="flex gap-1.5">
        <Button onClick={() => change({ situations: ALL })}>All situations</Button>
        <Button onClick={() => change({ situations: [] })}>None</Button>
      </div>
      <Choices title="Models" options={MODELS} selected={models} onChange={(models) => change({ models })} later={LATER_MODELS} />
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <NumberField label="Rounds of each situation and model" value={rounds} onChange={(rounds) => change({ rounds })} min={1} max={30} />
        <LabeledSelect label="Pace" options={PACES} value={pace} onChange={(pace) => change({ pace })} />
        <p className="text-[13px] text-ink-soft">The {groups.length} tasks take turns.</p>
      </div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-line pt-3.5">
        <input
          aria-label="Name of the run"
          placeholder="Name of the run"
          className="min-h-8 w-60 rounded-md border border-line bg-page px-3"
          value={name}
          onChange={(event) => setName(event.target.value)}
        />
        <Button
          disabled={chatCount === 0 || isRunning}
          className="font-semibold"
          onClick={() => {
            const actions = groups.map(({ action }) => action.name);
            onStart({ name: name.trim(), settings: { situations, rounds: drawRounds(situations, models, rounds, actions), pace } });
            setName("");
          }}
        >
          Start
        </Button>
        <p>
          {chatCount === 0
            ? "Choose at least one situation and one model."
            : `${chatCount} chats in ${roundCount} rounds, about ${describeDuration(roundCount * secondsPerRound(pace))}. The settings cannot change after the start.`}
        </p>
      </div>
    </div>
  );
}
