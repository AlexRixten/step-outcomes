export const LIBRARIES = [
  { id: "copilotkit", name: "CopilotKit", about: "1.87.0 with its built-in agent" },
  { id: "assistant-ui-before", name: "assistant-ui, before our fix", about: "react-ai-sdk 1.4.28, AI SDK 7 on the server" },
  { id: "assistant-ui-after", name: "assistant-ui, after our fix", about: "react-ai-sdk 1.4.29, AI SDK 7 on the server" },
  { id: "deep-agents", name: "Deep Agents", about: "Agent library, shown in a plain chat" },
  { id: "langgraph", name: "LangGraph over AG-UI", about: "Python agent server, shown in a plain chat" },
] as const;

export type LibraryId = (typeof LIBRARIES)[number]["id"];
