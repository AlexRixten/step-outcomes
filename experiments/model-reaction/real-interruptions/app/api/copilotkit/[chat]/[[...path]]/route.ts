import { BuiltInAgent, CopilotRuntime, createCopilotRuntimeHandler, InMemoryAgentRunner } from "@copilotkit/runtime/v2";
import { createOpenAI } from "copilotkit-openai";
import { chatUrl, type StandChat } from "@/lib/stand";

const runtime = new CopilotRuntime({
  runner: new InMemoryAgentRunner(),
  agents: async ({ request }) => {
    const [, chatId] = new URL(request.url).pathname.match(/^\/api\/copilotkit\/([^/]+)/) ?? [];
    const { system }: StandChat = await (await fetch(chatUrl(chatId))).json();
    const agent = new BuiltInAgent({
      model: createOpenAI({ baseURL: chatUrl(chatId, "/model"), apiKey: "none" }).chat("stand"),
      mcpServers: [{ type: "http", url: chatUrl(chatId, "/tools") }],
      prompt: system,
      maxSteps: 10,
    });
    return { default: agent };
  },
});

const handler = createCopilotRuntimeHandler({ runtime });

export { handler as GET, handler as POST };
