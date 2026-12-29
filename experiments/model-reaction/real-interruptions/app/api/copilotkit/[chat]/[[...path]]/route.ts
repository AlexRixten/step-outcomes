import { BuiltInAgent, CopilotRuntime, createCopilotRuntimeHandler, InMemoryAgentRunner } from "@copilotkit/runtime/v2";
import { createOpenAI } from "copilotkit-openai";
import { libraryOf } from "@/lib/libraries";
import { chatUrl, type StandChat } from "@/lib/stand";

const OUR_TEXT = "The run stopped before this call returned, so it may or may not have run. Check before you repeat it.";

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
    if (libraryOf(chatId) === "copilotkit-our-text") addOurText(agent);
    return { default: agent };
  },
});

/** Nobody can install this version. A call without a result gets our text, and then the library asks the model. */
function addOurText(agent: BuiltInAgent) {
  agent.use((input, next) => {
    const answered = new Set(input.messages.map((message) => message.role === "tool" && message.toolCallId));
    const messages = input.messages.flatMap((message) => {
      const calls = message.role === "assistant" ? (message.toolCalls ?? []) : [];
      const lost = calls.filter(({ id }) => !answered.has(id));
      return [message, ...lost.map(({ id }) => ({ id: `${id}-lost`, role: "tool" as const, toolCallId: id, content: OUR_TEXT }))];
    });
    return next.run({ ...input, messages });
  });
}

const handler = createCopilotRuntimeHandler({ runtime });

export { handler as GET, handler as POST };
