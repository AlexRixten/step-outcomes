import { useLayoutEffect } from "react";
import { useScrollToEnd } from "@/hooks/use-scroll-to-end";
import { LEVELS, type Level, type LogLine } from "@/lib/chat";
import { LogEntry } from "./log-entry";

const TABS = { all: "All", ...LEVELS };
export type Tab = keyof typeof TABS;

type Props = { log: LogLine[]; busy: Level | null; tab: Tab; onTabChange: (tab: Tab) => void };

export function Console({ log, busy, tab, onTabChange }: Props) {
  const lines = tab === "all" ? log : log.filter((line) => line.level === tab);
  const ref = useScrollToEnd<HTMLDivElement>(lines.length);

  // A new tab opens at its end. The model tab opens at the text that replaced the lost result.
  useLayoutEffect(() => {
    const box = ref.current;
    if (!box) return;
    box.scrollTop = box.scrollHeight;
    const lost = tab === "model" && box.querySelector("[data-lost]");
    if (lost) box.scrollTop += lost.getBoundingClientRect().top - box.getBoundingClientRect().top - 60;
  }, [ref, tab]);

  return (
    <>
      <div className="flex overflow-x-auto border-y border-line bg-page group-data-[view=one]:border-t-0" role="group" aria-label="Console">
        {Object.entries(TABS).map(([id, title]) => (
          <button
            key={id}
            type="button"
            aria-pressed={tab === id}
            onClick={() => onTabChange(id as Tab)}
            className="flex min-h-8.5 flex-auto items-center justify-center gap-1.5 border-b-2 border-transparent px-2 text-ink-soft aria-pressed:border-ink aria-pressed:font-semibold aria-pressed:text-ink"
          >
            {busy === id && <BusyDot level={busy} />}
            {title}
          </button>
        ))}
      </div>
      <div ref={ref} tabIndex={0} className="overflow-y-auto px-3 py-2.5 max-md:max-h-[45dvh]">
        {log.length === 0 && <p className="text-ink-soft">Send a message to see every step here.</p>}
        {lines.map((line) => (
          <LogEntry key={line.id} line={line} isOpen={tab === "model"} />
        ))}
      </div>
    </>
  );
}

const DOT: Record<Level, string> = { browser: "bg-browser", server: "bg-server", model: "bg-model", tools: "bg-tools" };

function BusyDot({ level }: { level: Level }) {
  return <span className={`size-2 rounded-full motion-safe:animate-pulse ${DOT[level]}`} />;
}
