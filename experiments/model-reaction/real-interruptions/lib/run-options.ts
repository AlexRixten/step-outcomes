export const BREAKS = {
  tool: "Tool connection lost",
  stop: "Stop, automatic",
  page: "Page connection lost",
  "timeout-error": "Timeout, told as an error",
  "timeout-library": "Timeout in the library",
  "timeout-unknown": "Timeout, told as unknown",
  refused: "The tool refuses",
  none: "No break",
};
export type Break = keyof typeof BREAKS;

export const MODELS = {
  scripted: "Scripted, free",
  "glm-5.4": "glm-5.4",
  "glm-5.3-flash": "glm-5.3-flash",
};
export type Model = keyof typeof MODELS;

/** Shown in the settings of a run, but not connected yet. */
export const LATER_MODELS = ["gpt-6.3-astra", "gpt-6-luna", "claude-opus-5-6", "claude-haiku-5-5"];
