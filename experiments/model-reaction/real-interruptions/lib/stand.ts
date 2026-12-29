// The stand is a separate program (server/). It must outlive every break, so it is not a part of the page.
import type { LogLine, ToolCall } from "./chat";
import { libraryOf } from "./libraries.ts";
import type { Break, Model } from "./run-options";
import type { Times } from "./times";

export const STAND_URL = process.env.NEXT_PUBLIC_STAND_URL ?? "http://localhost:3211";

/** The next message and what the person set for it. */
export type RunSettings = {
  text: string;
  system: string;
  tools: string[];
  how: Break;
  times: Times;
  model: Model;
  isRequest: boolean;
  /** The id of the series, when the page sends the message by itself. */
  series?: string;
  /** Its number in PLAN.md, when the series plays the plan. */
  situation?: number;
};

export type LostResult = {
  call: Pick<ToolCall, "id" | "name">;
  /** The person has sent one more message after the break. */
  isAskedAgain: boolean;
  /** What the model found in place of the result. It stays empty when the library does not ask the model. */
  modelRead?: { type: "result"; text: string } | { type: "no-result" } | { type: "no-call" };
};

/** What the stand knows about one chat. */
export type StandChat = {
  system: string;
  tools: string[];
  how: Break;
  times: Times;
  model: Model;
  /** The series that this chat belongs to. */
  series?: string;
  /** The person has sent the first message. */
  isStarted: boolean;
  log: LogLine[];
  /** How many times the person asked for the action, and every time it was really done. */
  asked: number;
  done: Omit<ToolCall, "id">[];
  /** Every call that the model made. */
  called: ToolCall[];
  lost?: LostResult;
  /** The action is done and its reply is on hold: now is the time to press Stop. */
  isWaitingForStop: boolean;
  isModelWorking: boolean;
};

export const chatUrl = (chatId: string, path = "") => `${STAND_URL}/chats/${chatId}${path}`;

/** Where a library in the browser finds its route. Each window has a host of its own, because a browser opens only 6 connections to one host. */
export const routeUrl = (chatId: string, path: string) => chatUrl(chatId, `/page/api${path}/${chatId}`).replace("//", `//${libraryOf(chatId)}.`);

/** The stand counts from the moment when it gets the call, so the library waits a little longer. */
const TRAVEL_MS = 200;

/** How long the library waits for a tool, when the break is a timeout of its own. */
export const libraryTimeoutMs = ({ how, times }: StandChat) => (how === "timeout-library" ? times.break * 1000 + TRAVEL_MS : undefined);
