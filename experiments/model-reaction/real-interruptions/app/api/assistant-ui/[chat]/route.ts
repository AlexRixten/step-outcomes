import { createOpenAI } from "@ai-sdk/openai";
import { convertToModelMessages, stepCountIs, streamText, type UIMessage } from "ai";
import { AISDKToolkit } from "assistant-ui-after";
import { chatUrl, libraryTimeoutMs, type StandChat } from "@/lib/stand";

/** The route from the docs of assistant-ui (tools/mcp). Both windows use it: our fix changed only the browser part. */
export async function POST(request: Request, { params }: { params: Promise<{ chat: string }> }) {
  const { chat } = await params;
  const { messages }: { messages: UIMessage[] } = await request.json();
  const settings: StandChat = await (await fetch(chatUrl(chat))).json();
  const toolkit = new AISDKToolkit({ toolkit: { stand: { type: "mcp", server: { type: "http", url: chatUrl(chat, "/tools") } } } });

  try {
    const tools = await toolkit.tools();
    const result = streamText({
      abortSignal: request.signal,
      model: createOpenAI({ baseURL: chatUrl(chat, "/model"), apiKey: "none" }).chat("stand"),
      system: settings.system,
      messages: await convertToModelMessages(messages, { tools }),
      tools,
      stopWhen: stepCountIs(10),
      timeout: { toolMs: libraryTimeoutMs(settings) },
      onFinish: () => toolkit.close(),
      onAbort: () => toolkit.close(),
    });
    return result.toUIMessageStreamResponse();
  } catch (error) {
    await toolkit.close().catch(() => {});
    throw error;
  }
}
