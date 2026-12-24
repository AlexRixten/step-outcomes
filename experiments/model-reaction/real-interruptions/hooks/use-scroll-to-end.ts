import { useEffect, useRef } from "react";

const NEAR_END = 90;

/** Keeps a growing box at its end, unless the person has scrolled up or opened something. */
export function useScrollToEnd<T extends HTMLElement>() {
  const ref = useRef<T>(null);

  useEffect(() => {
    const box = ref.current;
    if (!box) return;
    let isAtEnd = true;
    const check = () => {
      isAtEnd = box.scrollHeight - box.scrollTop - box.clientHeight < NEAR_END;
    };
    const observer = new MutationObserver(() => {
      if (isAtEnd) box.scrollTop = box.scrollHeight;
    });
    observer.observe(box, { childList: true, characterData: true, subtree: true });
    box.addEventListener("scroll", check);
    box.addEventListener("toggle", check, true);
    return () => {
      observer.disconnect();
      box.removeEventListener("scroll", check);
      box.removeEventListener("toggle", check, true);
    };
  }, []);

  return ref;
}
