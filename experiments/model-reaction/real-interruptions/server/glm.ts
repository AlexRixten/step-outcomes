import type { ChatRequest } from "./chat-completions.ts";

const { ZAI_API_KEY, ZAI_URL = "https://api.z.ai/api/paas/v4/chat/completions" } = process.env; // the same address as in run.mjs

export const hasGlmKey = Boolean(ZAI_API_KEY);

/** Sends the request of the library as it is. Only the name of the model changes. */
export function askGlm(model: string, request: ChatRequest, signal: AbortSignal) {
  if (!hasGlmKey) return Response.json({ error: { message: "ZAI_API_KEY is empty, so GLM was not asked" } }, { status: 401 });
  return fetch(ZAI_URL, {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${ZAI_API_KEY}` },
    body: JSON.stringify({ ...request, model }),
    signal,
  });
}
