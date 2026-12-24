import { Select } from "./select";

type Props<T extends string> = {
  label: string;
  options: Record<T, string>;
  value: T;
  onChange: (value: T) => void;
};

export function LabeledSelect<T extends string>({ label, options, value, onChange }: Props<T>) {
  return (
    <label className="flex items-center gap-1.5 text-ink-soft">
      {label}
      <Select value={value} onChange={(event) => onChange(event.target.value as T)}>
        {Object.entries<string>(options).map(([id, title]) => (
          <option key={id} value={id}>
            {title}
          </option>
        ))}
      </Select>
    </label>
  );
}
