export const LIBRARIES = [
  { id: "copilotkit", name: "CopilotKit", about: "1.87.0 with its built-in agent" },
  { id: "assistant-ui-before", name: "assistant-ui, without our fix", about: "react-ai-sdk 1.4.28, AI SDK 7 on the server" },
  { id: "assistant-ui-no-advice", name: "assistant-ui, with our fix, no advice", about: "react-ai-sdk 1.4.29, the stand cuts “Check before you repeat it.”" },
  { id: "assistant-ui-after", name: "assistant-ui, with our fix", about: "react-ai-sdk 1.4.29, AI SDK 7 on the server" },
  { id: "deep-agents", name: "Deep Agents", about: "1.18.0 inside the app, shown in a plain chat" },
] as const;

export type LibraryId = (typeof LIBRARIES)[number]["id"];
export const LIBRARY_IDS = LIBRARIES.map(({ id }) => id);
