import { areAmong, useSaved } from "@/hooks/use-saved-choice";
import { drawSettings } from "@/lib/draw-settings";
import { LIBRARIES, LIBRARY_IDS, type LibraryId } from "@/lib/libraries";
import { secondMessagesFor } from "@/lib/phrases";
import { BREAKS, LATER_MODELS, MODELS } from "@/lib/run-options";
import { conditionsOf, EXTRAS, type OwnSettings, PACES } from "@/lib/series";
import { Button } from "./button";
import { Choices } from "./choices";
import { LabeledSelect } from "./labeled-select";
import { NumberField } from "./number-field";
import type { SeriesFormProps } from "./series-form";
import { StartRow } from "./start-row";
import { TimeFields } from "./time-fields";

const INITIAL: OwnSettings = {
  breaks: ["page"],
  actions: ["send_email"],
  extras: ["check"],
  messages: ["Continue.", "Please try again."],
  models: ["glm-5.4", "glm-5.3-flash"],
  libraries: ["assistant-ui-before", "assistant-ui-after"],
  rounds: 1,
  times: { action: 1, break: 2, isRandom: false },
  pace: "watch",
};

export function OwnForm({ groups, isRunning, onStart }: SeriesFormProps) {
  const actions = Object.fromEntries(groups.map(({ title, action }) => [action.name, title]));
  const [settings, setSettings] = useSaved("series", INITIAL, (saved) => areAmong(saved.actions, Object.keys(actions)) && areAmong(saved.libraries, LIBRARY_IDS));
  const change = (part: Partial<OwnSettings>) => setSettings({ ...settings, ...part });

  const { rounds, libraries, messages } = settings;
  const roundCount = conditionsOf(settings).length * rounds;
  const readyMessages = secondMessagesFor(settings.actions);
  const ownMessages = messages.filter((message) => !readyMessages.includes(message));

  return (
    <>
      <Choices title="Breaks" options={BREAKS} selected={settings.breaks} onChange={(breaks) => change({ breaks })} />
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
        title="Windows, side by side"
        options={Object.fromEntries(LIBRARIES.map(({ id, name }) => [id, name])) as Record<LibraryId, string>}
        selected={libraries}
        onChange={(libraries) => change({ libraries })}
      />
      <div>
        <TimeFields value={settings.times} onChange={(times) => change({ times })} />
        <p className="mt-1 text-[13px] text-ink-soft">If the break comes first and the library leaves, the action is not done.</p>
      </div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <NumberField label="Rounds of each combination" value={rounds} onChange={(rounds) => change({ rounds })} min={1} max={30} />
        <LabeledSelect label="Pace" options={PACES} value={settings.pace} onChange={(pace) => change({ pace })} />
      </div>
      <StartRow
        rounds={roundCount}
        chats={roundCount * libraries.length}
        pace={settings.pace}
        hint="Choose at least one in every list."
        isRunning={isRunning}
        onStart={(name) => onStart({ name, settings })}
      >
        <Button onClick={() => setSettings(drawSettings(Object.keys(actions), LIBRARY_IDS))}>Random settings</Button>
      </StartRow>
    </>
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
