import { LIBRARIES, type LibraryId } from "@/lib/libraries";
import { Button } from "./button";

export type View = "one" | "many";

type Props = {
  view: View;
  onViewChange: (view: View) => void;
  shown: LibraryId[];
  onPick: (id: LibraryId) => void;
};

export function LibraryPicker({ view, onViewChange, shown, onPick }: Props) {
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
      <div className="flex flex-wrap gap-1.5" role="group" aria-label="View">
        <Button aria-pressed={view === "one"} onClick={() => onViewChange("one")}>
          One
        </Button>
        <Button aria-pressed={view === "many"} onClick={() => onViewChange("many")}>
          Side by side
        </Button>
      </div>
      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Libraries">
        {LIBRARIES.map(({ id, name }) => (
          <Button key={id} aria-pressed={shown.includes(id)} onClick={() => onPick(id)}>
            {name}
          </Button>
        ))}
      </div>
    </div>
  );
}
