import { useLayoutEffect, useRef } from "react";

const NEAR_END = 90;

/** Keeps a growing list at its end, unless the person has scrolled up. */
export function useScrollToEnd<T extends HTMLElement>(length: number) {
  const ref = useRef<T>(null);

  useLayoutEffect(() => {
    const box = ref.current;
    const added = box?.lastElementChild;
    if (!box || !added) return;
    const hiddenBefore = box.scrollHeight - added.clientHeight - box.scrollTop - box.clientHeight;
    if (hiddenBefore < NEAR_END) box.scrollTop = box.scrollHeight;
  }, [length]);

  return ref;
}
