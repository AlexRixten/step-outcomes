import { MemorySaver } from "@langchain/langgraph";
import { MCPAdapter } from "@langchain/mcp-adapters";
import { ChatOpenAI } from "@langchain/openai";
import { createDeepAgent } from "deepagents";
import { after } from "next/server";
import { libraryOf } from "@/lib/libraries";
import { chatUrl, libraryTimeoutMs, type StandChat } from "@/lib/stand";

// Deep Agents keeps the history on the server. Next can load this file again between two messages, so the history is not in the file.
const memory = globalThis as typeof globalThis & { deepAgentsHistory?: MemorySaver };
memory.deepAgentsHistory ??= new MemorySaver();

/**
 * 10 answers of the model to one message, like in the other windows. The graph takes 2 steps at the start, and 2 for an answer with its tools.
 * Its own limit is 10,000: a model that did not accept a refusal called the tool 77 times, until Stop.
 */
const STEP_LIMIT = 2 + 2 * 10;

const OWN_END = "It may have been cancelled or interrupted.";
const OUR_END = "It may or may not have run. Check before you repeat it.";

/** Nobody can install this version. Only the last sentence about a lost result is ours. */
const fetchWithOurText: typeof fetch = (url, init) => fetch(url, { ...init, body: String(init?.body).replaceAll(OWN_END, OUR_END) });

/** Deep Agents inside the app, without a LangGraph server. All but the limit are its own defaults. */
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
    model: new ChatOpenAI({
      model: "stand",
      apiKey: "none",
      configuration: { baseURL: chatUrl(chat, "/model"), fetch: libraryOf(chat) === "deep-agents-our-text" ? fetchWithOurText : undefined },
    }),
    systemPrompt: settings.system,
    tools: await adapter.listTools(),
    checkpointer: memory.deepAgentsHistory,
  });
  const events = await agent.stream(input, {
    configurable: { thread_id: chat },
    streamMode: ["values", "messages"],
    encoding: "text/event-stream",
    signal: request.signal,
    recursionLimit: STEP_LIMIT,
  });
  return new Response(events, { headers: { "content-type": "text/event-stream" } });
}
