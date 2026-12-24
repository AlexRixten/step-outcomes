export const BREAKS = {
  drop: "Connection lost",
  stop: "Stop, automatic",
  error: "Run failed",
  none: "No break",
};
export type Break = keyof typeof BREAKS;

export const MODELS = {
  scripted: "Scripted, free",
  "glm-5.4": "glm-5.4",
  "glm-5.3-flash": "glm-5.3-flash",
};
export type Model = keyof typeof MODELS;
