import { useEffect, useState } from "react";

/** A value that stays after a page reload. If the saved one does not fit any more, the default comes back. */
export function useSaved<T>(name: string, initial: T, fits: (saved: T) => boolean) {
  const key = `stand.${name}`;
  const [value, setValue] = useState<T>(() => {
    const saved: T | null = JSON.parse(localStorage.getItem(key) ?? "null");
    return saved && fits(saved) ? saved : initial;
  });
  useEffect(() => localStorage.setItem(key, JSON.stringify(value)), [key, value]);

  return [value, setValue] as const;
}

export const areAmong = (choice: string | string[], options: string[]) => [choice].flat().every((part) => options.includes(part));

export const useSavedChoice = <T extends string | string[]>(name: string, options: string[], initial: T) =>
  useSaved(name, initial, (saved) => areAmong(saved, options));
