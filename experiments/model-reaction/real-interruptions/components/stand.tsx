"use client";

import dynamic from "next/dynamic";
import { type ComponentType, createRef, useCallback, useRef, useState } from "react";
import { useSaved, useSavedChoice } from "@/hooks/use-saved-choice";
import { useSeries } from "@/hooks/use-series";
import { markChat, saveSettings, useStandChats } from "@/hooks/use-stand-chats";
import type { LogLine } from "@/lib/chat";
import { LIBRARIES, type LibraryId } from "@/lib/libraries";
import { firstMessages, isRequest, phrasesFor } from "@/lib/phrases";
import { type Break, BREAKS, type Model, MODELS } from "@/lib/run-options";
import { toolsOf } from "@/lib/series";
import { STAND_URL } from "@/lib/stand";
import { drawTimes, type TimeSettings } from "@/lib/times";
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
import { SeriesBar } from "./series-bar";
import { SeriesPanel } from "./series-panel";
import { TimeFields } from "./time-fields";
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
const CONNECTED = LIBRARY_IDS.filter((id) => REAL_CHATS[id]);

/** A connection that waits says only that it is still open. */
const isKeepAlive = ({ text }: LogLine) => /^: ?keep-?alive/m.test(text);

export function Stand({ groups, mocks, hasMap }: { groups: ToolGroup[]; mocks: Record<string, string>; hasMap: boolean }) {
  const [savedView, setView] = useSavedChoice<View>("view", Object.keys(LAYOUT), "many");
  const [current, setCurrent] = useSavedChoice<LibraryId>("current", LIBRARY_IDS, "copilotkit");
  const [picked, setPicked] = useSavedChoice<LibraryId[]>("picked", LIBRARY_IDS, ["copilotkit", "assistant-ui-before", "assistant-ui-after"]);
  const [tab, setTab] = useSavedChoice<Tab>("tab", Object.keys(TABS), "all");
  const [how, setHow] = useSavedChoice<Break>("break", Object.keys(BREAKS), "tool");
  const [times, setTimes] = useSaved<TimeSettings>("times", { action: 1, break: 2, isRandom: false }, () => true);
  const [model, setModel] = useSavedChoice<Model>("model", Object.keys(MODELS), "scripted");
  const [tools, setTools] = useSavedChoice("tools", allToolNames(groups), ["send_email", "list_sent"]);
  const [text, setText] = useState(() => firstMessages(groups, tools)[0] ?? "");
  const inputRef = useRef<HTMLInputElement>(null);
  const samples = useSampleChats(groups);

  const { session, startSession, chats: standChats, isLost } = useStandChats();
  const [states, setStates] = useState<Partial<Record<LibraryId, ChatState>>>({});
  const saveState = useCallback((id: LibraryId, state: ChatState) => setStates((all) => ({ ...all, [id]: state })), []);
  const [handles] = useState(() => new Map(LIBRARIES.map(({ id }) => [id, createRef<ChatHandle>()])));

  const chatIdOf = (id: LibraryId) => `${session}.${id}`;
  const isBusy = (id: LibraryId) => states[id] === "running" || !!samples.chats[id].busy;
  const isConnected = (id: LibraryId) => !REAL_CHATS[id] || (!!states[id] && states[id] !== "connecting");

  const connectedChats = Object.values(standChats);
  const series = useSeries((action) => firstMessages(groups, [action])[0], {
    isLost,
    isIdle: (ids) => !isLost && ids.every((id) => isConnected(id) && !isBusy(id)),
    lastSign: connectedChats.some((chat) => chat.isModelWorking) ? null : connectedChats.flatMap(({ log }) => log.filter((line) => !isKeepAlive(line))).length,
    openChats: () => {
      startSession();
      setText("");
    },
    write: setText,
    send,
    endChats: () => Promise.all(shown.map((id) => markChat(chatIdOf(id), "ended"))),
    freeWindows: () => {
      for (const id of busy) markChat(chatIdOf(id), "hung");
      stop();
      return busy.length > 0;
    },
  });

  // A series has settings of its own. What the person chose for this page comes back after it.
  const { round } = series;
  const view = round ? "many" : savedView;
  const shown = round ? round.series.settings.libraries : view === "one" ? [current] : picked;
  const busy = shown.filter(isBusy);
  const isReady = shown.every(isConnected);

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

  async function send() {
    const chosen = round
      ? { how: round.how, model: round.model, times: round.times, tools: toolsOf(groups, round.action, round.series.settings.extras), series: round.series.id }
      : { how, model, times: drawTimes(times), tools };
    const group = groups.find((group) => group.request === text) ?? groups.find((group) => chosen.tools.includes(group.action.name));
    const settings = { ...chosen, text, system: group?.system ?? "", isRequest: isRequest(groups, text) };
    const real = shown.filter((id) => REAL_CHATS[id]);
    setText("");
    samples.send(shown.filter((id) => !REAL_CHATS[id]), text, chosen.how, chosen.tools);
    // All windows start together, when the stand knows the settings of every chat.
    await Promise.all(real.map((id) => saveSettings(chatIdOf(id), settings)));
    for (const id of real) handles.get(id)?.current?.send(text);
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
          <div className="flex gap-2 md:ml-auto">
            {round && <Button onClick={series.stop}>Stop the run</Button>}
            <SeriesPanel groups={groups} connected={CONNECTED} current={round?.series} onStart={series.start} />
            {/* In a tab of its own: leaving this page would end the chats */}
            {hasMap && <Button onClick={() => window.open("/map", "map")}>Map</Button>}
            <Button disabled={!!round} onClick={startOver}>
              Start over
            </Button>
          </div>
        </div>
        {round ? (
          <SeriesBar round={round} groups={groups} />
        ) : (
          <>
            <LibraryPicker view={view} onViewChange={setView} shown={shown} onPick={pick} />
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
              <LabeledSelect label="Break" options={BREAKS} value={how} onChange={setHow} />
              <TimeFields value={times} onChange={setTimes} />
              <LabeledSelect label="Model" options={MODELS} value={model} onChange={setModel} />
              <ToolsPanel groups={groups} selected={tools} onSelect={setTools} onTestOnly={testOnly} />
            </div>
          </>
        )}
        {series.note && <p role="status">{series.note}</p>}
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
        isInert={!!round}
        onSend={send}
        onStop={stop}
      />
    </div>
  );
}
