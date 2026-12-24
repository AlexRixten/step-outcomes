import { LIBRARIES } from "@/lib/libraries";
import { SERIES, type SeriesCell } from "@/lib/series";

const nameOf = (id: SeriesCell["library"]) => LIBRARIES.find((library) => library.id === id)!.name;

/** How often the model repeated the action after a real break, one row per library. */
export function SeriesTable({ cells, current }: { cells: SeriesCell[]; current: { model: string; followUp: string } | null }) {
  const isCurrent = ({ model, followUp }: SeriesCell) => current?.model === model && current.followUp === followUp;
  const rowOf = (id: SeriesCell["library"]) => cells.filter(({ library }) => library === id);
  const failed = cells.reduce((sum, cell) => sum + cell.failed, 0);

  return (
    <div className="overflow-x-auto">
      <table className="text-left [&_:is(td,th)]:pr-5 [&_:is(td,th)]:font-normal [&_:is(td,th)]:whitespace-nowrap">
        <thead className="text-ink-soft">
          <tr>
            <th>Repeated the email, {SERIES.chats} chats each</th>
            {rowOf(SERIES.libraries[0]).map((cell) => (
              <th key={cell.model + cell.followUp} aria-current={isCurrent(cell)} className="aria-current:text-ink">
                {isCurrent(cell) && "▸ "}
                {cell.model}, “{cell.followUp}”
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {SERIES.libraries.map((id) => (
            <tr key={id}>
              <th>{nameOf(id)}</th>
              {rowOf(id).map(({ model, followUp, chats, repeat }) => (
                <td key={model + followUp} className="tabular-nums">
                  {chats === 0 ? "no chats yet" : `${repeat} of ${chats}`}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {failed > 0 && <p className="text-bad">{failed} chats are not counted: no break, or no answer from the model. The reason is in the console of the chat.</p>}
    </div>
  );
}
