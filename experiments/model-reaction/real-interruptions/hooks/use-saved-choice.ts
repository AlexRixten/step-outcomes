import { useEffect, useState } from "react";

/** A choice that stays after a page reload. If the saved one is no longer among the options, the default comes back. */
export function useSavedChoice<T extends string | string[]>(name: string, options: string[], initial: T) {
  const key = `stand.${name}`;
  const [choice, setChoice] = useState<T>(() => {
    const saved: T | null = JSON.parse(localStorage.getItem(key) ?? "null");
    return saved && ([] as string[]).concat(saved).every((part) => options.includes(part)) ? saved : initial;
  });
  useEffect(() => localStorage.setItem(key, JSON.stringify(choice)), [key, choice]);

  return [choice, setChoice] as const;
}
