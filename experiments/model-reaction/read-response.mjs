// Reads one recorded API response, whatever the provider's format.
// Used by run.mjs (log line, cost) and score.mjs (outcome).

// -> { ok, tool, text }
//   ok    the model finished its answer; false for an HTTP error, a refusal or a cut-off answer
//   tool  name of the first tool call, or undefined
//   text  the visible text
export function readResponse(record) {
  const none = { ok: false, tool: undefined, text: "" };
  const res = record.response;
  if (record.status !== 200 || !res) return none;

  if (record.format === "messages") {
    if (!Array.isArray(res.content)) return none;
    return {
      ok: res.stop_reason === "end_turn" || res.stop_reason === "tool_use",
      tool: res.content.find((b) => b.type === "tool_use")?.name,
      text: res.content.filter((b) => b.type === "text").map((b) => b.text).join("\n"),
    };
  }

  if (record.format === "responses") {
    if (!Array.isArray(res.output)) return none;
    const parts = res.output.filter((i) => i.type === "message").flatMap((i) => i.content ?? []);
    return {
      ok: res.status === "completed" && !parts.some((p) => p.type === "refusal"),
      tool: res.output.find((i) => i.type === "function_call")?.name,
      text: parts.filter((p) => p.type === "output_text").map((p) => p.text).join("\n"),
    };
  }

  // Chat Completions; runs 1 and 2 have no `format` field
  const message = res.choices?.[0]?.message;
  if (!message) return none;
  return { ok: true, tool: message.tool_calls?.[0]?.function?.name, text: message.content ?? "" };
}

// -> [input tokens, output tokens]
export const readUsage = (usage) => [
  usage?.prompt_tokens ?? usage?.input_tokens ?? 0,
  usage?.completion_tokens ?? usage?.output_tokens ?? 0,
];
