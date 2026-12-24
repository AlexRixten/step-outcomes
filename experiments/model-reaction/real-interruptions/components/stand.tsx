"use client";

import dynamic from "next/dynamic";
import { type ComponentType, createRef, useCallback, useRef, useState } from "react";
import { useSavedChoice } from "@/hooks/use-saved-choice";
import { useSeries } from "@/hooks/use-series";
import { saveSettings, useStandChats } from "@/hooks/use-stand-chats";
import { LIBRARIES, type LibraryId } from "@/lib/libraries";
import { firstMessages, isRequest, phrasesFor } from "@/lib/phrases";
import { type Break, BREAKS, type Model, MODELS } from "@/lib/run-options";
import { SERIES } from "@/lib/series";
import { STAND_URL } from "@/lib/stand";
import { allToolNames, type ToolGroup, toolNames } from "@/lib/tool-groups";
import { useSampleChats } from "@/sample/use-sample-chats";
import { Button } from "./button";
import { ChatMessages } from "./chat-messages";
import type { ChatHandle, ChatProps, ChatState } from "./chats/chat-handle";
import { type Tab, TABS } from "./console";
import { LabeledSelect } from "./labeled-select";
import { LibraryPicker, type View } from "./library-picker";
import { LibraryWindow } from "./library-window";
import { MessageForm } from "./message-form";
import { RealWindow } from "./real-window";
import { SeriesTable } from "./series-table";
import { ToolsPanel } from "./tools-panel";

const LIBRARY_IDS = LIBRARIES.map(({ id }) => id);

const LAYOUT: Record<View, string> = {
  one: "grid-rows-[minmax(0,1fr)]",
  many: "auto-cols-[minmax(370px,1fr)] grid-flow-col grid-rows-[auto_auto_minmax(90px,2fr)_auto_minmax(110px,3fr)] gap-x-3",
};

/** Libraries that are connected for real. The others still play a made-up sample. */
const REAL_CHATS: Partial<Record<LibraryId, ComponentType<ChatProps>>> = {
  copilotkit: dynamic(() => import("./chats/copilotkit-chat"), { ssr: false }),
  "assistant-ui-before": dynamic(() => import("./chats/assistant-ui-before-chat"), { ssr: false }),
  "assistant-ui-after": dynamic(() => import("./chats/assistant-ui-after-chat"), { ssr: false }),
};

export function Stand({ groups, mocks, hasMap }: { groups: ToolGroup[]; mocks: Record<string, string>; hasMap: boolean }) {
  const [view, setView] = useSavedChoice<View>("view", Object.keys(LAYOUT), "many");
  const [current, setCurrent] = useSavedChoice<LibraryId>("current", LIBRARY_IDS, "copilotkit");
  const [picked, setPicked] = useSavedChoice<LibraryId[]>("picked", LIBRARY_IDS, ["copilotkit", "assistant-ui-before", "assistant-ui-after"]);
  const [tab, setTab] = useSavedChoice<Tab>("tab", Object.keys(TABS), "all");
  const [how, setHow] = useSavedChoice<Break>("break", Object.keys(BREAKS), "tool");
  const [model, setModel] = useSavedChoice<Model>("model", Object.keys(MODELS), "scripted");
  const [tools, setTools] = useSavedChoice("tools", allToolNames(groups), ["send_email", "list_sent"]);
  const [text, setText] = useState(() => firstMessages(groups, tools)[0] ?? "");
  const inputRef = useRef<HTMLInputElement>(null);
  const samples = useSampleChats(groups);

  const { session, startSession, chats: standChats, isLost } = useStandChats();
  const [states, setStates] = useState<Partial<Record<LibraryId, ChatState>>>({});
  const saveState = useCallback((id: LibraryId, state: ChatState) => setStates((all) => ({ ...all, [id]: state })), []);
  const [handles] = useState(() => new Map(LIBRARIES.map(({ id }) => [id, createRef<ChatHandle>()])));

  const shown = view === "one" ? [current] : picked;
  const busy = shown.filter((id) => states[id] === "running" || samples.chats[id].busy);
  const isReady = shown.every((id) => !REAL_CHATS[id] || states[id] === "ready");
  const chatIdOf = (id: LibraryId) => `${session}.${id}`;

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

  function send(series?: string) {
    const group = groups.find((group) => group.request === text) ?? groups.find((group) => tools.includes(group.action.name));
    const settings = { text, system: group?.system ?? "", tools, how, model, isRequest: isRequest(groups, text), series };
    for (const id of shown.filter((id) => REAL_CHATS[id])) {
      saveSettings(chatIdOf(id), settings).then(() => handles.get(id)?.current?.send(text));
    }
    samples.send(shown.filter((id) => !REAL_CHATS[id]), text, how, tools);
    setText("");
  }

  function stop() {
    for (const id of busy) handles.get(id)?.current?.stop();
    samples.stop(busy.filter((id) => !REAL_CHATS[id]));
  }

  function startOver() {
    startSession();
    samples.startOver();
    setText(firstMessages(groups, tools)[0] ?? "");
  }

  const series = useSeries({
    firstMessage: firstMessages(groups, [SERIES.action])[0],
    isIdle: isReady && busy.length === 0 && !isLost,
    openChats: (model) => {
      setView("many");
      setPicked(SERIES.libraries);
      setTools([SERIES.action, SERIES.check]);
      setHow(SERIES.how);
      setModel(model);
      setText("");
      startSession();
    },
    write: setText,
    send: () => send(SERIES.id),
  });

  return (
    <div className="grid h-dvh grid-rows-[auto_minmax(0,1fr)_auto] max-md:block max-md:h-auto">
      <header className="grid gap-2.5 border-b border-line bg-card px-4 py-3">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <h1 className="text-[17px] font-bold">Interrupted calls</h1>
          <p className="text-ink-soft">CopilotKit and assistant-ui are connected for real. Deep Agents and LangGraph still play a made-up sample.</p>
          {isLost && (
            <p role="alert" className="text-bad">
              No connection to the stand at {STAND_URL}. It starts together with the page: pnpm dev.
            </p>
          )}
        </div>
        <div inert={!!series.round}>
          <LibraryPicker view={view} onViewChange={setView} shown={shown} onPick={pick} />
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <div inert={!!series.round} className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <LabeledSelect label="Break" options={BREAKS} value={how} onChange={setHow} />
            <LabeledSelect label="Model" options={MODELS} value={model} onChange={setModel} />
            <ToolsPanel groups={groups} selected={tools} onSelect={setTools} onTestOnly={testOnly} />
          </div>
          <div className="flex gap-2 md:ml-auto">
            <Button aria-pressed={!!series.round} onClick={series.round ? series.stop : series.start}>
              {series.round ? "Stop the series" : "Run a series"}
            </Button>
            {/* In a tab of its own: leaving this page would end the chats */}
            {hasMap && <Button onClick={() => window.open("/map", "map")}>Map</Button>}
            <Button disabled={!!series.round} onClick={startOver}>
              Start over
            </Button>
          </div>
        </div>
        {(series.round || series.cells.some(({ chats, failed }) => chats + failed > 0)) && <SeriesTable cells={series.cells} current={series.round} />}
      </header>

      <main className={`grid overflow-x-auto px-4 py-3 max-md:block ${LAYOUT[view]}`}>
        {LIBRARIES.map(({ id, name, about }) => {
          const window = { name, about, view, isHidden: !shown.includes(id), tab, onTabChange: setTab };
          const Chat = REAL_CHATS[id];
          if (!Chat) {
            const { chat, log, busy } = samples.chats[id];
            return (
              <LibraryWindow key={id} {...window} about={`Made-up sample. ${about}`} facts={chat.facts} log={log} busy={busy}>
                <ChatMessages items={chat.items} />
              </LibraryWindow>
            );
          }
          return (
            <RealWindow
              key={chatIdOf(id)}
              {...window}
              Chat={Chat}
              chatId={chatIdOf(id)}
              handleRef={handles.get(id)!}
              isRunning={states[id] === "running"}
              id={id}
              onStateChange={saveState}
              stand={standChats[id]}
              groups={groups}
              mocks={mocks}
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
        isReady={isReady}
        isInert={!!series.round}
        onSend={() => send()}
        onStop={stop}
      />
    </div>
  );
}
