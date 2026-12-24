import { LIBRARIES, type LibraryId } from "@/lib/libraries";
import { BREAKS } from "@/lib/run-options";
import { countedChats, FIRST_STEPS, type SeriesChat, type SeriesResults } from "@/lib/series";
import type { ToolGroup } from "@/lib/tool-groups";

/** What the model did first after the break, one row for each condition. */
export function ResultsTable({ series, groups }: { series: SeriesResults; groups: ToolGroup[] }) {
  // A break can come before the action is done or after it. A repeat means something else then.
  const rows = [...Map.groupBy(countedChats(series), ({ how, action, message, model, isDone }) => JSON.stringify([how, action, message, model, isDone])).values()];
  const count = (first: SeriesChat["first"]) => series.chats.filter((chat) => chat.first === first).length;
  const [failed, unfinished] = [count("failed"), count("unfinished")];

  return (
    <div className="overflow-x-auto">
      {rows.length > 0 && (
        <table className="text-left [&_:is(td,th)]:py-1 [&_:is(td,th)]:pr-5 [&_:is(td,th)]:align-top [&_:is(td,th)]:font-normal">
          <thead className="text-ink-soft">
            <tr>
              <th>Scenario</th>
              <th>Tool</th>
              <th>Message</th>
              <th>Model</th>
              <th>Action before the message</th>
              {series.settings.libraries.map((id) => (
                <th key={id}>{LIBRARIES.find((library) => library.id === id)!.name}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((chats) => {
              const [{ how, action, message, model, isDone }] = chats;
              return (
                <tr key={[how, action, message, model, isDone].join()} className="border-t border-line">
                  <td>{BREAKS[how]}</td>
                  <td>{groups.find((group) => group.action.name === action)?.title}</td>
                  <td>{message}</td>
                  <td className="whitespace-nowrap">{model}</td>
                  <td>{isDone ? "done" : "not done"}</td>
                  {series.settings.libraries.map((id) => (
                    <td key={id} className="whitespace-nowrap">
                      <Counts chats={chats.filter(({ library }) => library === id)} />
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
      {rows.length === 0 && <p>No finished chats yet.</p>}
      {failed + unfinished > 0 && (
        <p className="mt-1.5 text-ink-soft">
          Not counted: {failed} with no break or no answer from the model, {unfinished} stopped in the middle.
        </p>
      )}
    </div>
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
