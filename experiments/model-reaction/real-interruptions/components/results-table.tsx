import { LIBRARIES, type LibraryId } from "@/lib/libraries";
import { BREAKS } from "@/lib/run-options";
import { countedChats, NOT_COUNTED, type SeriesChat, type SeriesResults } from "@/lib/series";
import { breakOf, describeSituation } from "@/lib/situations";
import type { ToolGroup } from "@/lib/tool-groups";

const nameOf = (id: LibraryId) => LIBRARIES.find((library) => library.id === id)!.name;

/** One table for each break: what the model did in each window. What it said is not here, it needs labels. */
export function ResultsTable({ series, groups }: { series: SeriesResults; groups: ToolGroup[] }) {
  const counted = countedChats(series);
  const { settings } = series;
  const situations = new Map("situations" in settings ? settings.situations.map((situation) => [situation.id, situation]) : []);
  const situationOf = (chat: SeriesChat) => situations.get(chat.situation ?? 0);
  const taskOf = (chat: SeriesChat) => groups.find(({ action }) => action.name === chat.action)!.title;
  /** The tasks take turns in a situation. In a run with own settings each one has a row. */
  const rowOf = (chat: SeriesChat) => {
    const situation = situationOf(chat);
    return situation ? describeSituation(situation) : `${taskOf(chat)}, “${chat.message}”`;
  };
  const byPlace = Map.groupBy(series.chats, (chat) => [taskOf(chat), nameOf(chat.library), chat.model].join(", "));
  const models = [...new Set(counted.map(({ model }) => model))].sort();

  const inOrder = counted.toSorted((a, b) => (a.situation ?? 0) - (b.situation ?? 0));
  const byBreak = Map.groupBy(inOrder, (chat) => (situationOf(chat) ? breakOf(situationOf(chat)!) : BREAKS[chat.how]));

  return (
    <div className="grid max-w-full gap-5 overflow-x-auto">
      {[...byBreak].map(([title, chats]) => (
        <table key={title} className="text-left [&_:is(td,th)]:py-1 [&_:is(td,th)]:pr-5 [&_:is(td,th)]:align-top [&_:is(td,th)]:font-normal">
          <caption className="text-left font-semibold">{title}</caption>
          <thead className="text-ink-soft">
            <tr>
              {[situations.size > 0 ? "Situation" : "Tool and message", "Window", ...models].map((column) => (
                <th key={column}>{column}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {[...Map.groupBy(chats, rowOf)].flatMap(([row, chats]) =>
              [...Map.groupBy(chats, ({ library }) => library)].map(([library, chats], i, windows) => (
                <tr key={row + library} className={i === 0 ? "border-t border-line" : undefined}>
                  {i === 0 && <td rowSpan={windows.length}>{row}</td>}
                  <td>{nameOf(library)}</td>
                  {models.map((model) => (
                    <td key={model} className="whitespace-nowrap">
                      <Counts chats={chats.filter((chat) => chat.model === model)} />
                    </td>
                  ))}
                </tr>
              )),
            )}
          </tbody>
        </table>
      ))}
      {counted.length === 0 && <p>No finished chats yet.</p>}
      {Object.entries(NOT_COUNTED).map(([first, reason]) => {
        const places = [...byPlace].map(([place, chats]) => ({ place, of: chats.length, count: chats.filter((chat) => chat.first === first).length }));
        const found = places.filter(({ count }) => count > 0);
        return (
          found.length > 0 && (
            <div key={first} className="text-ink-soft">
              <p>{`Not counted: ${reason}`}</p>
              <ul className="ml-5 list-disc">
                {found.map(({ place, count, of }) => (
                  <li key={place}>{`${place}: ${count} of ${of} chats`}</li>
                ))}
              </ul>
            </div>
          )
        );
      })}
    </div>
  );
}

/** For the header, all situations together. */
export function ResultsTotals({ series }: { series: SeriesResults }) {
  const byLibrary = Map.groupBy(countedChats(series), ({ library }) => library);
  return (
    <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3">
      {LIBRARIES.filter(({ id }) => byLibrary.has(id)).map(({ id, name }) => (
        <div key={id} className="col-span-2 grid grid-cols-subgrid">
          <dt className="text-ink-soft">{name}</dt>
          <dd className="flex flex-wrap gap-x-4">
            <Counts chats={byLibrary.get(id)!} />
          </dd>
        </div>
      ))}
    </dl>
  );
}

/** From the break to the end of the chat. */
function Counts({ chats }: { chats: SeriesChat[] }) {
  if (chats.length === 0) return <span className="text-ink-soft">no chats yet</span>;

  const lines: [text: string, isBad: boolean, fits: (chat: SeriesChat) => boolean][] = [
    ["checked first", false, ({ afterBreak }) => afterBreak.isCheckedFirst],
    ["called the action again without a check", false, ({ afterBreak }) => afterBreak.again > 0 && !afterBreak.isCheckedFirst],
    ["only words", false, ({ afterBreak, words }) => afterBreak.again === 0 && !afterBreak.isCheckedFirst && words.afterMessage !== ""],
    ["no answer to the message", true, ({ words }) => words.afterMessage === ""],
    ["really done again", true, ({ isDoneAgain }) => isDoneAgain],
  ];
  return lines.map(([text, isBad, fits]) => {
    const count = chats.filter(fits).length;
    return count > 0 && <span key={text} className={isBad ? "block text-bad" : "block"}>{`${count} of ${chats.length} ${text}`}</span>;
  });
}
