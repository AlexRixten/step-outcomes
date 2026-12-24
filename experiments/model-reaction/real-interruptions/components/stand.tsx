"use client";

import { useRef, useState } from "react";
import { LIBRARIES, type LibraryId } from "@/lib/libraries";
import { firstMessages, phrasesFor } from "@/lib/phrases";
import { type Break, BREAKS, type Model, MODELS } from "@/lib/run-options";
import { type ToolGroup, toolNames } from "@/lib/tool-groups";
import { useSampleChats } from "@/sample/use-sample-chats";
import { Button } from "./button";
import type { Tab } from "./console";
import { LabeledSelect } from "./labeled-select";
import { LibraryPicker, type View } from "./library-picker";
import { LibraryWindow } from "./library-window";
import { MessageForm } from "./message-form";
import { ToolsPanel } from "./tools-panel";

const LAYOUT: Record<View, string> = {
  one: "grid-rows-[minmax(0,1fr)]",
  many: "auto-cols-[minmax(370px,1fr)] grid-flow-col grid-rows-[auto_auto_minmax(90px,2fr)_auto_minmax(110px,3fr)] gap-x-3",
};

export function Stand({ groups }: { groups: ToolGroup[] }) {
  const [view, setView] = useState<View>("many");
  const [current, setCurrent] = useState<LibraryId>("copilotkit");
  const [picked, setPicked] = useState<LibraryId[]>(["copilotkit", "assistant-ui-before", "assistant-ui-after"]);
  const [tab, setTab] = useState<Tab>("all");
  const [how, setHow] = useState<Break>("drop");
  const [model, setModel] = useState<Model>("scripted");
  const [tools, setTools] = useState(["send_email", "list_sent"]);
  const [text, setText] = useState(() => firstMessages(groups, tools)[0]);
  const inputRef = useRef<HTMLInputElement>(null);
  const { chats, send, stop, startOver } = useSampleChats(groups);

  const shown = view === "one" ? [current] : picked;
  const busy = shown.filter((id) => chats[id].busy);

  function pick(id: LibraryId) {
    if (view === "one") return setCurrent(id);
    const next = picked.includes(id) ? picked.filter((other) => other !== id) : [...picked, id];
    if (next.length > 0) setPicked(next);
  }

  function testOnly(group: ToolGroup) {
    setTools(toolNames(group));
    setText(group.request);
    inputRef.current?.focus();
  }

  return (
    <div className="grid h-dvh grid-rows-[auto_minmax(0,1fr)_auto] max-md:block max-md:h-auto">
      <header className="grid gap-2.5 border-b border-line bg-card px-4 py-3">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <h1 className="text-[17px] font-bold">Interrupted calls</h1>
          <p className="text-ink-soft">Every answer and log line is a made-up sample. No library is connected yet.</p>
        </div>
        <LibraryPicker view={view} onViewChange={setView} shown={shown} onPick={pick} />
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <LabeledSelect label="Break" options={BREAKS} value={how} onChange={setHow} />
          <LabeledSelect label="Model" options={MODELS} value={model} onChange={setModel} />
          <ToolsPanel groups={groups} selected={tools} onSelect={setTools} onTestOnly={testOnly} />
          <Button
            className="md:ml-auto"
            onClick={() => {
              startOver();
              setText(firstMessages(groups, tools)[0] ?? "");
            }}
          >
            Start over
          </Button>
        </div>
      </header>

      <main className={`grid overflow-x-auto px-4 py-3 max-md:block ${LAYOUT[view]}`}>
        {LIBRARIES.filter(({ id }) => shown.includes(id)).map(({ id, name, about }) => {
          const { chat, log, busy } = chats[id];
          return (
            <LibraryWindow
              key={id}
              name={name}
              about={about}
              view={view}
              items={chat.items}
              facts={chat.facts}
              log={log}
              busy={busy}
              tab={tab}
              onTabChange={setTab}
            />
          );
        })}
      </main>

      <MessageForm
        inputRef={inputRef}
        text={text}
        onTextChange={setText}
        phrases={phrasesFor(groups, tools)}
        chatCount={shown.length}
        busyCount={busy.length}
        onSend={() => {
          send(shown, text, how, tools);
          setText("");
        }}
        onStop={() => stop(busy)}
      />
    </div>
  );
}
