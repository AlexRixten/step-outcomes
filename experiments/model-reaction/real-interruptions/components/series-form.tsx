import { useState } from "react";
import { areAmong, useSaved } from "@/hooks/use-saved-choice";
import { drawSettings } from "@/lib/draw-settings";
import { LIBRARIES, type LibraryId } from "@/lib/libraries";
import { secondMessagesFor } from "@/lib/phrases";
import { BREAKS, LATER_MODELS, MODELS } from "@/lib/run-options";
import { conditionsOf, describeDuration, EXTRAS, PACES, type Series, secondsPerRound, type SeriesSettings } from "@/lib/series";
import type { ToolGroup } from "@/lib/tool-groups";
import { Button } from "./button";
import { Choices } from "./choices";
import { LabeledSelect } from "./labeled-select";
import { NumberField } from "./number-field";
import { TimeFields } from "./time-fields";

const INITIAL: SeriesSettings = {
  breaks: ["page"],
  actions: ["send_email"],
  extras: ["check"],
  messages: ["Continue.", "Please try again."],
  models: ["glm-5.4", "glm-5.3-flash"],
  libraries: ["assistant-ui-before", "assistant-ui-after"],
  rounds: 30,
  times: { action: 1, break: 2, isRandom: false },
  pace: "watch",
};

type Props = {
  groups: ToolGroup[];
  connected: LibraryId[];
  isRunning: boolean;
  onStart: (series: Omit<Series, "id">) => void;
};

export function SeriesForm({ groups, connected, isRunning, onStart }: Props) {
  const actions = Object.fromEntries(groups.map(({ title, action }) => [action.name, title]));
  const [name, setName] = useState("");
  const [settings, setSettings] = useSaved("series", INITIAL, (saved) => areAmong(saved.actions, Object.keys(actions)) && areAmong(saved.libraries, connected));
  const change = (part: Partial<SeriesSettings>) => setSettings({ ...settings, ...part });

  const { rounds, libraries, messages } = settings;
  const roundCount = conditionsOf(settings).length * rounds;
  const chatCount = roundCount * libraries.length;
  const readyMessages = secondMessagesFor(settings.actions);
  const ownMessages = messages.filter((message) => !readyMessages.includes(message));

  return (
    <div className="grid gap-3.5">
      <Choices title="Scenarios" options={BREAKS} selected={settings.breaks} onChange={(breaks) => change({ breaks })} />
      <Choices title="Tools, each in its own chats" options={actions} selected={settings.actions} onChange={(actions) => change({ actions })} />
      <Choices title="The model also gets" options={EXTRAS} selected={settings.extras} onChange={(extras) => change({ extras })} />
      <Choices
        title="Message after the break, each in its own chats"
        options={Object.fromEntries([...readyMessages, ...ownMessages].map((message) => [message, message]))}
        selected={messages}
        onChange={(messages) => change({ messages })}
      >
        <OwnMessage onAdd={(message) => change({ messages: [...new Set([...messages, message])] })} />
      </Choices>
      <Choices title="Models" options={MODELS} selected={settings.models} onChange={(models) => change({ models })} later={LATER_MODELS} />
      <Choices
        title="Libraries, side by side"
        options={Object.fromEntries(connected.map((id) => [id, nameOf(id)])) as Record<LibraryId, string>}
        selected={libraries}
        onChange={(libraries) => change({ libraries })}
        later={LIBRARIES.filter(({ id }) => !connected.includes(id)).map(({ name }) => name)}
      />
      <div>
        <TimeFields value={settings.times} onChange={(times) => change({ times })} />
        <p className="mt-1 text-[13px] text-ink-soft">If the break comes first and the library leaves, the action is not done.</p>
      </div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <NumberField label="Rounds of each combination" value={rounds} onChange={(rounds) => change({ rounds })} min={1} max={30} />
        <LabeledSelect label="Pace" options={PACES} value={settings.pace} onChange={(pace) => change({ pace })} />
      </div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-line pt-3.5">
        <input
          aria-label="Name of the run"
          placeholder="Name of the run"
          className="min-h-8 w-60 rounded-md border border-line bg-page px-3"
          value={name}
          onChange={(event) => setName(event.target.value)}
        />
        <Button onClick={() => setSettings(drawSettings(Object.keys(actions), connected))}>Random settings</Button>
        <Button
          disabled={chatCount === 0 || isRunning}
          className="font-semibold"
          onClick={() => {
            onStart({ name: name.trim(), settings });
            setName("");
          }}
        >
          Start
        </Button>
        <p>
          {chatCount === 0
            ? "Choose at least one in every list."
            : `${chatCount} chats in ${roundCount} rounds, about ${describeDuration(roundCount * secondsPerRound(settings))}. The settings cannot change after the start.`}
        </p>
      </div>
    </div>
  );
}

function OwnMessage({ onAdd }: { onAdd: (message: string) => void }) {
  return (
    <form
      className="flex gap-1.5"
      onSubmit={(event) => {
        event.preventDefault();
        const message = String(new FormData(event.currentTarget).get("message")).trim();
        if (message) onAdd(message);
        event.currentTarget.reset();
      }}
    >
      <input name="message" aria-label="Your own message" placeholder="Your own message" className="min-h-8 w-52 rounded-md border border-line bg-page px-3" />
      <Button type="submit">Add</Button>
    </form>
  );
}

const nameOf = (id: LibraryId) => LIBRARIES.find((library) => library.id === id)!.name;
