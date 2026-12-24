import type { ReactNode } from "react";
import { Button } from "./button";

type Props<T extends string> = {
  title: string;
  options: Record<T, string>;
  selected: T[];
  onChange: (selected: T[]) => void;
  /** Shown, but not connected yet. */
  later?: string[];
  children?: ReactNode;
};

/** Several of the options can be on at once. */
export function Choices<T extends string>({ title, options, selected, onChange, later = [], children }: Props<T>) {
  const ids = Object.keys(options) as T[];
  // In the order of the list, not of the clicks
  const toggle = (id: T) => onChange(ids.filter((other) => (other === id) !== selected.includes(other)));

  return (
    <fieldset>
      <legend className="mb-1.5 text-[13px] text-ink-soft">{title}</legend>
      <div className="flex flex-wrap gap-1.5">
        {ids.map((id) => (
          <Button key={id} aria-pressed={selected.includes(id)} onClick={() => toggle(id)}>
            {options[id]}
          </Button>
        ))}
        {later.map((name) => (
          <Button key={name} disabled title="Not connected yet">
            {name}
          </Button>
        ))}
        {children}
      </div>
    </fieldset>
  );
}
