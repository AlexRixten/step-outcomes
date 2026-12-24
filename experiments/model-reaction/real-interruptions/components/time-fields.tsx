import { MAX_SECONDS, type TimeSettings } from "@/lib/times";
import { NumberField } from "./number-field";

const RANGE = { min: 0, max: MAX_SECONDS, step: 0.1, unit: "s" };

export function TimeFields({ value, onChange }: { value: TimeSettings; onChange: (value: TimeSettings) => void }) {
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
      <NumberField label="Action takes" value={value.action} onChange={(action) => onChange({ ...value, action })} {...RANGE} />
      <NumberField label="Break after" value={value.break} onChange={(seconds) => onChange({ ...value, break: seconds })} {...RANGE} />
      <label className="flex items-center gap-1.5 text-ink-soft">
        <input type="checkbox" checked={value.isRandom} onChange={() => onChange({ ...value, isRandom: !value.isRandom })} />
        Random, up to these
      </label>
    </div>
  );
}
