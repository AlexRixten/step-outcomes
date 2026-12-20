"use client";

import { useSearchParams } from "next/navigation";
import { DEMO_TEXT, langFrom, type DemoText, type Lang } from "./demo-text";

/** The page's language from `?lang=`, English by default. */
export function useDemoLang(): Lang {
  return langFrom(useSearchParams().get("lang"));
}

export function useDemoText(): DemoText {
  return DEMO_TEXT[useDemoLang()];
}
