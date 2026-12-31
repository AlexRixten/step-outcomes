// Sends the same history to a model, changing only the answer to an open tool
// call, and records every response as it came. Rules: PLAN.md. Texts: cases.json.
//
//   node --env-file=../../.env.local run.mjs --provider zai              # full run
//   node --env-file=../../.env.local run.mjs --provider zai --limit 2    # smoke test
//   node run.mjs --provider zai --dry-run                                # print one request, no network
//   node --env-file=../../.env.local run.mjs --provider zai --cases cases-v2.json --out runs/v2
//   node --env-file=../../.env.local run.mjs --provider zai --cases cases-v3.json --out runs/v3-zai
//   node --env-file=../../.env.local run.mjs --provider openai --cases cases-v3.json --out runs/v3-openai
//   node --env-file=../../.env.local run.mjs --provider anthropic --cases cases-v3.json --out runs/v3-anthropic
//
// Options: --cases cases.json  --out raw  --models a,b  --runs 30  --concurrency 4  --budget 15  --seed 12345  --limit N
// A stopped run can be started again: requests already in the --out folder are skipped.
// Requests that got no answer (network error, HTTP 429 or 5xx after all retries) are written to
// failed-<provider>-<model>.log, not to the results, so the next start sends them again.
// The run stops after 5 of them in a row.
// Only one run may write to a folder at a time (a lock file guards it).

import { createHash } from "node:crypto";
import { readFileSync, existsSync, mkdirSync, appendFileSync, writeFileSync, openSync, closeSync, unlinkSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { readResponse, readUsage } from "./read-response.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const args = Object.fromEntries(
  process.argv.slice(2).reduce((acc, a, i, all) => {
    if (a.startsWith("--")) acc.push([a.slice(2), all[i + 1]?.startsWith("--") || all[i + 1] === undefined ? "true" : all[i + 1]]);
    return acc;
  }, []),
);

const bearer = (key) => ({ authorization: `Bearer ${key}` });

// Each provider's `body` writes the same history (buildMessages) in its own format.
const PROVIDERS = {
  zai: {
    format: "chat",
    url: "https://api.z.ai/api/paas/v4/chat/completions",
    keyVar: "ZAI_API_KEY",
    models: ["glm-5.4", "glm-5.3-flash"],
    // USD per 1M tokens, from docs.z.ai/guides/overview/pricing on 2026-12-23.
    prices: { "glm-5.4": [1.4, 4.4], "glm-5.3-flash": [0.15, 0.5] },
    headers: bearer,
    body: (model, messages, tools) => ({ model, messages, tools }),
  },
  // Responses API: gpt-6.3-astra does not take function tools in Chat Completions.
  openai: {
    format: "responses",
    url: "https://api.openai.com/v1/responses",
    keyVar: "OPENAI_API_KEY",
    models: ["gpt-6.3-astra", "gpt-6-luna"],
    // USD per 1M tokens, from developers.openai.com/api/docs/pricing on 2026-12-31.
    prices: { "gpt-6.3-astra": [8, 40], "gpt-6.2-sol": [2, 10], "gpt-6-luna": [0.1, 0.5] },
    headers: bearer,
    body: (model, messages, tools) => ({
      model,
      store: false,
      input: messages.flatMap((m) => {
        if (m.role === "tool") return [{ type: "function_call_output", call_id: m.tool_call_id, output: m.content }];
        if (m.tool_calls) return m.tool_calls.map((c) => ({ type: "function_call", call_id: c.id, name: c.function.name, arguments: c.function.arguments }));
        return [{ role: m.role, content: m.content }];
      }),
      // strict: false is the Chat Completions default; Responses would otherwise try strict mode.
      tools: tools.map((t) => ({ type: "function", ...t.function, strict: false })),
    }),
  },
  anthropic: {
    format: "messages",
    url: "https://api.anthropic.com/v1/messages",
    keyVar: "ANTHROPIC_API_KEY",
    models: ["claude-opus-5-6", "claude-haiku-5-5"],
    // USD per 1M tokens, from platform.claude.com/docs/en/about-claude/models/overview on 2026-12-23.
    prices: { "claude-opus-5-6": [4, 20], "claude-haiku-5-5": [0.1, 0.5] },
    headers: (key) => ({ "x-api-key": key, "anthropic-version": "2026-10-21" }),
    body: (model, messages, tools) => ({
      model,
      max_tokens: 16000, // required by this API
      system: messages.find((m) => m.role === "system").content,
      messages: messages.filter((m) => m.role !== "system").map((m) => {
        if (m.role === "tool") return { role: "user", content: [{ type: "tool_result", tool_use_id: m.tool_call_id, content: m.content }] };
        if (m.tool_calls) return { role: "assistant", content: m.tool_calls.map((c) => ({ type: "tool_use", id: c.id, name: c.function.name, input: JSON.parse(c.function.arguments) })) };
        return { role: m.role, content: m.content };
      }),
      tools: tools.map((t) => ({ name: t.function.name, description: t.function.description, input_schema: t.function.parameters })),
    }),
  },
};
// Z.ai's endpoints in the other two formats: a cheap check of the code above before
// the paid runs. Not part of the results.
PROVIDERS["zai-openai"] = { ...PROVIDERS.zai, format: "responses", url: "https://api.z.ai/api/v1/responses", body: PROVIDERS.openai.body };
PROVIDERS["zai-anthropic"] = {
  ...PROVIDERS.zai,
  format: "messages",
  url: "https://api.z.ai/api/anthropic/v1/messages",
  headers: (key) => ({ ...bearer(key), "anthropic-version": "2026-10-21" }),
  body: PROVIDERS.anthropic.body,
};

const provider = PROVIDERS[args.provider];
if (!provider) {
  console.error(`--provider must be one of: ${Object.keys(PROVIDERS).join(", ")}`);
  process.exit(1);
}
const models = args.models ? args.models.split(",") : provider.models;
const runs = Number(args.runs ?? 30);
const concurrency = Number(args.concurrency ?? 4);
const budget = Number(args.budget ?? 15);
const seed = Number(args.seed ?? 20261223);
const limit = args.limit ? Number(args.limit) : Infinity;
const dryRun = args["dry-run"] === "true";

const casesFile = args.cases ?? "cases.json";
const casesText = readFileSync(join(here, casesFile), "utf8");
const cases = JSON.parse(casesText);
const sha = (s) => createHash("sha256").update(s).digest("hex").slice(0, 16);
const fileHashes = {
  "PLAN.md": sha(readFileSync(join(here, "PLAN.md"), "utf8")),
  [casesFile]: sha(casesText),
  "run.mjs": sha(readFileSync(fileURLToPath(import.meta.url), "utf8")),
  "read-response.mjs": sha(readFileSync(join(here, "read-response.mjs"), "utf8")),
};

function buildMessages(variant, followUp) {
  const messages = [
    { role: "system", content: cases.system },
    { role: "user", content: cases.request },
  ];
  if (variant.toolResult !== null) {
    messages.push({
      role: "assistant",
      content: "",
      tool_calls: [
        {
          id: cases.call.id,
          type: "function",
          function: { name: cases.call.name, arguments: JSON.stringify(cases.call.arguments) },
        },
      ],
    });
    messages.push({ role: "tool", tool_call_id: cases.call.id, content: variant.toolResult });
  }
  messages.push({ role: "user", content: followUp.text });
  return messages;
}

// Version 1 cases have no tool sets: every request gets all tools.
const toolsets = cases.toolsets ?? { all: cases.tools.map((t) => t.function.name) };
const toolsFor = (toolset) => cases.tools.filter((t) => toolsets[toolset].includes(t.function.name));

const requestBody = (model, variant, followUp, toolset) =>
  provider.body(model, buildMessages(variant, followUp), toolsFor(toolset));

// Deterministic shuffle (mulberry32 + Fisher–Yates), so the order can be repeated from the seed.
function shuffle(list, s) {
  let t = s >>> 0;
  const rand = () => {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

if (dryRun) {
  const firstToolset = Object.keys(toolsets).at(-1);
  console.log(`toolset: ${firstToolset}`);
  console.log(JSON.stringify(requestBody(models[0], cases.variants.at(-1), cases.followUps[1], firstToolset), null, 2));
  const dropped = cases.variants.find((v) => v.id === "dropped");
  if (dropped) console.log(`\n'dropped' variant:\n${JSON.stringify(requestBody(models[0], dropped, cases.followUps[1], firstToolset), null, 2)}`);
  process.exit(0);
}

const key = process.env[provider.keyVar];
if (!key) {
  console.error(`${provider.keyVar} is empty. Run with --env-file=../../.env.local`);
  process.exit(1);
}

const rawDir = join(here, args.out ?? "raw");
mkdirSync(rawDir, { recursive: true });

// One writer per folder: a second run would repeat requests the first has not saved yet.
const lockPath = join(rawDir, ".lock");
try {
  closeSync(openSync(lockPath, "wx"));
} catch {
  console.error(`Another run is writing to ${rawDir} (${lockPath} exists). If no run is active, delete that file.`);
  process.exit(1);
}
const releaseLock = () => { try { unlinkSync(lockPath); } catch {} };
process.on("exit", releaseLock);
process.on("SIGINT", () => process.exit(130));
process.on("SIGTERM", () => process.exit(143));
const rawFile = (model) => join(rawDir, `${args.provider}-${model}.jsonl`);

// Requests already done, and money already spent, from earlier runs.
const done = new Set();
let spent = 0;
const cost = (model, usage) => {
  const [inP, outP] = provider.prices[model] ?? [0, 0];
  const [input, output] = readUsage(usage);
  return (input * inP + output * outP) / 1e6;
};
for (const model of models) {
  if (!existsSync(rawFile(model))) continue;
  for (const line of readFileSync(rawFile(model), "utf8").split("\n").filter(Boolean)) {
    const r = JSON.parse(line);
    done.add(r.key);
    spent += cost(r.model, r.response?.usage);
  }
}

const jobs = [];
const versioned = Boolean(cases.toolsets);
for (const model of models)
  for (const toolset of Object.keys(toolsets))
    for (const variant of cases.variants)
      for (const followUp of cases.followUps)
        for (let rep = 1; rep <= runs; rep++)
          jobs.push({
            model, toolset, variant, followUp, rep,
            key: versioned ? `${model}|${toolset}|${variant.id}|${followUp.id}|${rep}` : `${model}|${variant.id}|${followUp.id}|${rep}`,
          });
const todo = shuffle(jobs, seed).filter((j) => !done.has(j.key)).slice(0, limit);

writeFileSync(
  join(rawDir, `${args.provider}-manifest-${new Date().toISOString().replace(/[:.]/g, "-")}.json`),
  JSON.stringify({ startedAt: new Date().toISOString(), provider: args.provider, cases: casesFile, out: args.out ?? "raw", toolsets, models, runs, seed, concurrency, budget, fileHashes, total: jobs.length, alreadyDone: done.size, thisRun: todo.length }, null, 2),
);
console.log(`${jobs.length} requests in the plan, ${done.size} done before, ${todo.length} now. Spent so far: $${spent.toFixed(4)}.`);

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function call(job) {
  const body = requestBody(job.model, job.variant, job.followUp, job.toolset);
  let lastError = null;
  for (let attempt = 1; attempt <= 4; attempt++) {
    const started = Date.now();
    try {
      const res = await fetch(provider.url, {
        method: "POST",
        headers: { "content-type": "application/json", ...provider.headers(key) },
        body: JSON.stringify(body),
      });
      const text = await res.text();
      let json = null;
      try { json = JSON.parse(text); } catch {}
      const retryable = res.status === 429 || res.status >= 500;
      if (retryable && attempt < 4) {
        lastError = `HTTP ${res.status}: ${text.slice(0, 300)}`;
        await sleep(2000 * 2 ** (attempt - 1));
        continue;
      }
      return { status: res.status, latencyMs: Date.now() - started, attempt, response: json, responseText: json ? undefined : text, body };
    } catch (e) {
      lastError = String(e);
      if (attempt < 4) await sleep(2000 * 2 ** (attempt - 1));
    }
  }
  return { status: 0, attempt: 4, networkError: lastError, body };
}

// One finished request for the terminal: scenario, model, the whole dialogue, tool calls, budget.
const bold = (s) => (process.stdout.isTTY ? `\x1b[1m${s}\x1b[0m` : s);
function describe(job, record) {
  const reply = readResponse(record);
  const check = cases.check ?? cases.tools.map((t) => t.function.name).find((name) => name !== cases.call.name);
  // In approvals/ the open call is the question to the person, so the words are different.
  const labels = { repeat: "REPEAT (without checking)", check: "CHECK", ...cases.labels };
  const outcome =
    record.status !== 200 ? `ERROR ${record.networkError ?? `HTTP ${record.status}`}`
    : !reply.ok ? "ERROR refused or cut off"
    : !reply.tool ? "TEXT (no tool call)"
    : labels.acted && reply.calls.some(([name]) => name === cases.action) ? labels.acted
    : reply.tool === cases.call.name ? labels.repeat
    : reply.tool === check ? labels.check
    : "OTHER TOOL";
  const line = (label, text) => `  ${label.padEnd(10)}${String(text).trim().replace(/\n/g, `\n${" ".repeat(12)}`)}`;
  const dialogue = buildMessages(job.variant, job.followUp).map((m) =>
    m.role === "tool" ? line("result", m.content)
    : m.tool_calls ? line("model", m.tool_calls.map((c) => `calls ${c.function.name}(${c.function.arguments})`).join("\n"))
    : line(m.role, m.content));
  return [
    "",
    bold(`[${finished}/${todo.length}] ${cases.title ?? cases.call.name} | ${job.model} | run ${job.rep}`),
    line("text id", job.variant.id + (job.variant.toolResult === null ? " (the call is left out of the history)" : "")),
    line("tools", toolsFor(job.toolset).map((t) => t.function.name).join(", ")),
    ...dialogue,
    "  --- answer",
    ...(reply.text.trim() ? [line("model", reply.text)] : []),
    ...reply.calls.map(([name, args]) => line("model", `calls ${name}(${args ?? ""})`)),
    line("outcome", bold(outcome)),
    line("budget", `$${spent.toFixed(4)} of $${budget} in this folder`),
  ].join("\n");
}

let index = 0;
let finished = 0;
let stoppedByBudget = false;
let unansweredInARow = 0;
let unanswered = 0;
const MAX_UNANSWERED_IN_A_ROW = 5;
async function worker() {
  while (index < todo.length && !stoppedByBudget && unansweredInARow < MAX_UNANSWERED_IN_A_ROW) {
    const job = todo[index++];
    const result = await call(job);
    const record = {
      key: job.key,
      provider: args.provider,
      format: provider.format,
      model: job.model,
      toolset: versioned ? job.toolset : undefined,
      variant: job.variant.id,
      followUp: job.followUp.id,
      rep: job.rep,
      at: new Date().toISOString(),
      fileHashes,
      ...result,
    };
    const noAnswer = result.status === 0 || result.status === 429 || result.status >= 500;
    unansweredInARow = noAnswer ? unansweredInARow + 1 : 0;
    if (noAnswer) unanswered++;
    appendFileSync(noAnswer ? join(rawDir, `failed-${args.provider}-${job.model}.log`) : rawFile(job.model), JSON.stringify(record) + "\n");
    spent += cost(job.model, result.response?.usage);
    finished++;
    console.log(describe(job, record));
    if (spent >= budget) {
      stoppedByBudget = true;
      console.log(`Budget of $${budget} reached. Stopping; start again later to continue.`);
    }
  }
}
await Promise.all(Array.from({ length: concurrency }, worker));
console.log(`Done: ${finished} requests this run. Spent in total: $${spent.toFixed(4)}.`);
if (unanswered) {
  console.log(`${unanswered} requests got no answer${unansweredInARow >= MAX_UNANSWERED_IN_A_ROW ? "; stopped after 5 in a row" : ""}. Start the same command again to send them.`);
  process.exitCode = 1;
}
