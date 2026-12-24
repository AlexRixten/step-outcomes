import { useEffect, useRef } from "react";

type Props = { label: string; unit?: string; value: number; onChange: (value: number) => void; min: number; max: number; step?: number };

/** Keeps the last good number while the person types something else. */
export function NumberField({ label, unit, value, onChange, ...range }: Props) {
  const input = useRef<HTMLInputElement>(null);
  // The value can also change from outside. While the person types, the field has it already.
  useEffect(() => {
    if (input.current!.valueAsNumber !== value) input.current!.value = String(value);
  }, [value]);

  return (
    <label className="flex items-center gap-1.5 text-ink-soft">
      {label}
      <input
        ref={input}
        type="number"
        required
        defaultValue={value}
        className="min-h-8 w-16 rounded-md border border-line bg-card px-2 py-1 text-ink"
        onChange={({ target }) => target.validity.valid && onChange(target.valueAsNumber)}
        onBlur={({ target }) => {
          if (!target.validity.valid) target.value = String(value);
        }}
        {...range}
      />
      {unit}
    </label>
  );
}
