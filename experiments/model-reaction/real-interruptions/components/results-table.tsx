import { LIBRARIES, type LibraryId } from "@/lib/libraries";
import { BREAKS } from "@/lib/run-options";
import { countedChats, FIRST_STEPS, type SeriesChat, type SeriesResults } from "@/lib/series";
import type { ToolGroup } from "@/lib/tool-groups";

/** What the model did first, one row for each condition. */
export function ResultsTable({ series, groups }: { series: SeriesResults; groups: ToolGroup[] }) {
  const counted = countedChats(series);
  // A break can come before the action is done or after it. A repeat means something else then.
  const afterMessage = groupChats(counted, ({ how, action, message, model, isDone }) => [how, action, message, model, isDone]);
  // The second message comes later, so it cannot change this step.
  const afterBreak = groupChats(
    counted.flatMap((chat) => (chat.rightAfterBreak ? { ...chat, ...chat.rightAfterBreak } : [])),
    ({ how, action, model }) => [how, action, model],
  ).filter((chats) => chats.some(({ first }) => first !== "not-asked"));

  const count = (first: SeriesChat["first"]) => series.chats.filter((chat) => chat.first === first).length;
  const [failed, unfinished] = [count("failed"), count("unfinished")];
  const titleOf = (action: string) => groups.find((group) => group.action.name === action)?.title;
  const { libraries } = series.settings;

  return (
    <div className="grid max-w-full gap-4 overflow-x-auto">
      {afterBreak.length > 0 && (
        <Table
          title="Right after the break, before the second message"
          columns={["Scenario", "Tool", "Model"]}
          libraries={libraries}
          rows={afterBreak.map((chats) => ({ cells: [BREAKS[chats[0].how], titleOf(chats[0].action), chats[0].model], chats }))}
        />
      )}
      {afterMessage.length > 0 && (
        <Table
          title="After the second message"
          columns={["Scenario", "Tool", "Message", "Model", "Action before the message"]}
          libraries={libraries}
          rows={afterMessage.map((chats) => {
            const [{ how, action, message, model, isDone }] = chats;
            return { cells: [BREAKS[how], titleOf(action), message, model, isDone ? "done" : "not done"], chats };
          })}
        />
      )}
      {counted.length === 0 && <p>No finished chats yet.</p>}
      {failed + unfinished > 0 && (
        <p className="text-ink-soft">
          Not counted: {failed} with no break or no answer from the model, {unfinished} stopped in the middle.
        </p>
      )}
    </div>
  );
}

const groupChats = (chats: SeriesChat[], keyOf: (chat: SeriesChat) => unknown[]) => [...Map.groupBy(chats, (chat) => JSON.stringify(keyOf(chat))).values()];

type TableProps = { title: string; columns: string[]; libraries: LibraryId[]; rows: { cells: (string | undefined)[]; chats: SeriesChat[] }[] };

function Table({ title, columns, libraries, rows }: TableProps) {
  return (
    <table className="text-left [&_:is(td,th)]:py-1 [&_:is(td,th)]:pr-5 [&_:is(td,th)]:align-top [&_:is(td,th)]:font-normal">
      <caption className="text-left font-semibold">{title}</caption>
      <thead className="text-ink-soft">
        <tr>
          {columns.map((column) => (
            <th key={column}>{column}</th>
          ))}
          {libraries.map((id) => (
            <th key={id}>{LIBRARIES.find((library) => library.id === id)!.name}</th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map(({ cells, chats }) => (
          <tr key={cells.join()} className="border-t border-line">
            {cells.map((cell, i) => (
              <td key={columns[i]} className={columns[i] === "Model" ? "whitespace-nowrap" : undefined}>
                {cell}
              </td>
            ))}
            {libraries.map((id) => (
              <td key={id} className="whitespace-nowrap">
                <Counts chats={chats.filter(({ library }) => library === id)} />
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** For the header, all conditions together. */
export function ResultsTotals({ series }: { series: SeriesResults }) {
  const byLibrary = Map.groupBy(countedChats(series), ({ library }) => library);
  return (
    <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3">
      {series.settings.libraries.map((id: LibraryId) => (
        <div key={id} className="col-span-2 grid grid-cols-subgrid">
          <dt className="text-ink-soft">{LIBRARIES.find((library) => library.id === id)!.name}</dt>
          <dd className="flex flex-wrap gap-x-4">
            <Counts chats={byLibrary.get(id) ?? []} />
          </dd>
        </div>
      ))}
    </dl>
  );
}

function Counts({ chats }: { chats: SeriesChat[] }) {
  const doneAgain = chats.filter((chat) => chat.isDoneAgain).length;
  const hung = chats.filter((chat) => chat.isHung).length;
  if (chats.length === 0) return <span className="text-ink-soft">no chats yet</span>;

  return (
    <>
      {Object.entries(FIRST_STEPS).map(([first, title]) => {
        const count = chats.filter((chat) => chat.first === first).length;
        return count > 0 && <span key={first} className="block">{`${count} of ${chats.length} ${title}`}</span>;
      })}
      {doneAgain > 0 && <span className="block text-bad">{doneAgain} really done again</span>}
      {hung > 0 && <span className="block text-bad">{hung} hung until Stop</span>}
    </>
  );
}
