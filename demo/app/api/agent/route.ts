import type { RunAgentInput } from "@ag-ui/client";
import { langFrom } from "@/lib/demo-text";
import { emailTimeoutScenario } from "./scenario";

/**
 * A scripted AG-UI agent: streams the scenario's events as server-sent events,
 * the format `HttpAgent` reads. Every run plays the same scenario, whatever the
 * person wrote.
 */
export async function POST(request: Request) {
  const input = (await request.json()) as RunAgentInput;
  const steps = emailTimeoutScenario({
    threadId: input.threadId,
    runId: input.runId,
    // The page passes its language as `?lang=`.
    lang: langFrom(new URL(request.url).searchParams.get("lang")),
  });
  const encoder = new TextEncoder();
  let cancelled = false;

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      for (const { delayMs, event } of steps) {
        await sleep(delayMs);
        // The browser stopped the run or closed the page.
        if (cancelled) return;
        controller.enqueue(encoder.encode(`data: ${JSON.stringify(event)}\n\n`));
      }
      controller.close();
    },
    cancel() {
      cancelled = true;
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
    },
  });
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
