import { useEffect, useState } from "react";
import type { LibraryId } from "@/lib/libraries";
import type { Series, SeriesResults } from "@/lib/series";
import { createSeries, listSeries, loadSeries } from "@/lib/series-api";
import type { ToolGroup } from "@/lib/tool-groups";
import { Button } from "./button";
import { SeriesForm } from "./series-form";
import { ResultsTable } from "./results-table";

const PANEL_ID = "series";
const hidePanel = () => document.getElementById(PANEL_ID)!.hidePopover();

type Props = {
  groups: ToolGroup[];
  connected: LibraryId[];
  /** The series that the page plays now. */
  current?: SeriesResults;
  onStart: (id: string) => void;
};

export function SeriesPanel({ groups, connected, current, onStart }: Props) {
  const [list, setList] = useState<Awaited<ReturnType<typeof listSeries>>>([]);
  const start = (id: string) => {
    hidePanel();
    onStart(id);
  };

  return (
    <>
      <Button popoverTarget={PANEL_ID}>Runs</Button>
      <div
        id={PANEL_ID}
        popover="auto"
        aria-label="Runs"
        className="m-auto max-h-[92dvh] w-[min(1120px,calc(100vw-32px))] overflow-y-auto rounded-lg border border-line bg-card p-4 text-ink backdrop:bg-black/35"
        onToggle={(event) => {
          if (event.newState === "open") listSeries().then(setList, () => {}); // with no stand the page says so already
        }}
      >
        <div className="mb-2 flex items-center justify-between">
          <h2 className="text-[15px] font-bold">Set up a run</h2>
          <Button popoverTarget={PANEL_ID} popoverTargetAction="hide">
            Close
          </Button>
        </div>
        <SeriesForm groups={groups} connected={connected} isRunning={!!current} onStart={(series) => createSeries(series).then(({ id }) => start(id))} />
        {list.length > 0 && <h2 className="mt-6 mb-1 text-[15px] font-bold">Runs so far</h2>}
        {list.map((series) => (
          <SeriesEntry key={series.id} {...series} groups={groups} current={current} onContinue={() => start(series.id)} />
        ))}
      </div>
    </>
  );
}

type EntryProps = Series & { chatCount: number; groups: ToolGroup[]; current?: SeriesResults; onContinue: () => void };

function SeriesEntry({ id, name, chatCount, groups, current, onContinue }: EntryProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [loaded, setLoaded] = useState<SeriesResults>();
  const results = current?.id === id ? current : loaded;
  useEffect(() => {
    if (isOpen) loadSeries(id).then(setLoaded, () => {});
  }, [isOpen, id]);

  return (
    <details className="border-t border-line py-2" onToggle={(event) => setIsOpen(event.currentTarget.open)}>
      <summary>
        <b className="font-semibold">{name}</b> <span className="text-ink-soft">{`${id.slice(0, 10)}, ${chatCount} chats`}</span>
      </summary>
      {results && (
        <div className="grid justify-items-start gap-2 pt-2">
          <ResultsTable series={results} groups={groups} />
          <Button disabled={!!current} onClick={onContinue}>
            Continue
          </Button>
        </div>
      )}
    </details>
  );
}
