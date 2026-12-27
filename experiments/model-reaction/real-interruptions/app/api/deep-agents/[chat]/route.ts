import { MemorySaver } from "@langchain/langgraph";
import { MCPAdapter } from "@langchain/mcp-adapters";
import { ChatOpenAI } from "@langchain/openai";
import { createDeepAgent } from "deepagents";
import { after } from "next/server";
import { chatUrl, libraryTimeoutMs, type StandChat } from "@/lib/stand";

// Deep Agents keeps the history on the server. Next can load this file again between two messages, so the history is not in the file.
const memory = globalThis as typeof globalThis & { deepAgentsHistory?: MemorySaver };
memory.deepAgentsHistory ??= new MemorySaver();

/** Deep Agents with its own defaults, inside the app: without a LangGraph server. */
export async function POST(request: Request, { params }: { params: Promise<{ chat: string }> }) {
  const { chat } = await params;
  const { input } = await request.json();
  const settings: StandChat = await (await fetch(chatUrl(chat))).json();
  const adapter = new MCPAdapter({
    servers: { stand: { url: chatUrl(chat, "/tools") } },
    prefixToolNameWithServerName: false, // the model reads the same names in all windows
    defaultToolTimeout: libraryTimeoutMs(settings),
  });

  after(() => adapter.close()); // also after a break or an error

  const agent = createDeepAgent({
    model: new ChatOpenAI({ model: "stand", apiKey: "none", configuration: { baseURL: chatUrl(chat, "/model") } }),
    systemPrompt: settings.system,
    tools: await adapter.listTools(),
    checkpointer: memory.deepAgentsHistory,
  });
  const events = await agent.stream(input, {
    configurable: { thread_id: chat },
    streamMode: ["values", "messages"],
    encoding: "text/event-stream",
    signal: request.signal,
  });
  return new Response(events, { headers: { "content-type": "text/event-stream" } });
}
