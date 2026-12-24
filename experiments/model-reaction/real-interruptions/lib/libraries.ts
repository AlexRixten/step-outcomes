export const LIBRARIES = [
  { id: "copilotkit", name: "CopilotKit", about: "React chat and its own server runtime" },
  { id: "assistant-ui-before", name: "assistant-ui, before our fix", about: "React chat, Vercel AI SDK on the server" },
  { id: "assistant-ui-after", name: "assistant-ui, after our fix", about: "React chat, Vercel AI SDK on the server" },
  { id: "deep-agents", name: "Deep Agents", about: "Agent library, shown in a plain chat" },
  { id: "langgraph", name: "LangGraph over AG-UI", about: "Python agent server, shown in a plain chat" },
] as const;

export type LibraryId = (typeof LIBRARIES)[number]["id"];
