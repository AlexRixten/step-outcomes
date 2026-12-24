import type { ReactNode } from "react";
import { useScrollToEnd } from "@/hooks/use-scroll-to-end";
import type { Facts, Level, LogLine } from "@/lib/chat";
import { Console, type Tab } from "./console";
import { FactList } from "./fact-list";
import type { View } from "./library-picker";

export type WindowProps = {
  name: string;
  about: string;
  view: View;
  /** A hidden window stays on the page, so its chat is not lost. */
  isHidden: boolean;
  /** The chat itself. */
  children: ReactNode;
  facts: Facts;
  log: LogLine[];
  busy: Level | null;
  tab: Tab;
  onTabChange: (tab: Tab) => void;
};

// Side by side, every window uses the rows of the page, so the same parts stay on the same line.
const LAYOUT: Record<View, string> = {
  one: "grid-cols-[minmax(0,2fr)_minmax(0,3fr)] grid-rows-[auto_auto_minmax(0,1fr)]",
  many: "row-span-full grid-rows-subgrid",
};

export function LibraryWindow({ name, about, view, isHidden, children, facts, log, busy, tab, onTabChange }: WindowProps) {
  const chatRef = useScrollToEnd<HTMLDivElement>();

  return (
    <section
      aria-label={name}
      hidden={isHidden}
      data-view={view}
      className={`group grid min-h-0 min-w-0 overflow-hidden rounded-lg border border-line bg-card max-md:mb-3 max-md:block ${LAYOUT[view]}`}
    >
      <div className="border-line px-3 pt-2.5 pb-1.5 group-data-[view=one]:border-b">
        <h2 className="text-[15px] font-bold">{name}</h2>
        <p className="text-[13px] text-ink-soft">{about}</p>
      </div>
      <FactList facts={facts} />
      <div
        ref={chatRef}
        tabIndex={0}
        className="overflow-y-auto border-line px-3 py-2.5 group-data-[view=one]:row-span-2 group-data-[view=one]:border-r max-md:max-h-[45dvh]"
      >
        {children}
      </div>
      <Console log={log} busy={busy} tab={tab} onTabChange={onTabChange} />
    </section>
  );
}
