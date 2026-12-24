import { type RefObject, useEffect } from "react";

/** Reports the text of the last element that matches the selector, every time it changes on the screen. */
export function useLastText(boxRef: RefObject<HTMLElement | null>, selector: string, onChange: (text: string) => void) {
  useEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    let last: string | undefined;
    const read = () => {
      const text = [...box.querySelectorAll(selector)].at(-1)?.textContent ?? undefined;
      if (text !== undefined && text !== last) onChange(text);
      last = text;
    };
    read();
    const observer = new MutationObserver(read);
    observer.observe(box, { childList: true, characterData: true, subtree: true });
    return () => observer.disconnect();
  }, [boxRef, selector, onChange]);
}
