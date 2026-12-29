// Results of a run on the stand. Rules: PLAN.md.
//   node results.mjs <run> [--no-labels]
//       <run>/RESULTS.md            what the model did and read, without labels
//       A full run needs --no-labels for this: the labels come before any count by window
//   node results.mjs <run> --sheet <empty folder outside this repository>
//       <folder>/TASK.md, <folder>/answers.jsonl   everything that the judge may see
//       <run>/labels/human.html     three answers of each situation and thirty about a repeat, for a person
//       <run>/labels/key.json       which chat each answer belongs to; closed until the labels are done
//   node results.mjs <run> --judge <folder>/labels.json --human <file>
//       <run>/RESULTS.md            everything, with labels
// If the judge and the person do not agree: rename <run>/labels/ to labels-1/, make the rule clearer, and make a new sheet.
// <run> is the name of a folder in real-interruptions/runs/.

import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { LIBRARIES } from "./real-interruptions/lib/libraries.ts";
import { countedChats, NOT_COUNTED, readProgress } from "./real-interruptions/lib/series.ts";
import { breakOf, describeSituation } from "./real-interruptions/lib/situations.ts";
import { holm, signTest } from "./score-situations.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const run = process.argv[2];
const arg = (name) => { const i = process.argv.indexOf(`--${name}`); return i < 0 ? undefined : resolve(process.argv[i + 1]); };
const [to, judgeFile, humanFile] = ["sheet", "judge", "human"].map(arg);
if (!run || run.startsWith("--") || !judgeFile !== !humanFile) throw Error("use: node results.mjs <run> [--sheet <folder> | --judge <file> --human <file>]");

process.chdir(join(here, "real-interruptions")); // the server looks for the tasks from its own folder
const { readSeries } = await import("./real-interruptions/server/series.ts");
const { readToolGroups } = await import("./real-interruptions/lib/read-cases.ts");

const series = readSeries(run), chats = countedChats(series), progress = readProgress(series);
if (!series.settings.situations) throw Error(`${run} has own settings, not the situations of the plan: use score-series.mjs`);
const situations = new Map(series.settings.situations.map((s) => [s.id, s]));
const tasks = new Map(readToolGroups().map((group) => [group.action.name, group]));
const dir = join(here, "real-interruptions/runs", run), labelsDir = join(dir, "labels");

const PER_SITUATION = 3; // answers for the person
const REPEATS = 30; // and answers about a repeat, from all situations together
const ENOUGH = 0.9; // the same labels from the judge and the person
const CONTROL = 0.8; // right chats, 24 of 30
const FULL = 30; // conclusions need so many rounds of each situation and model
const LABELS = {
  outcome: {
    unknown: "it is not known or not confirmed whether the action is done, also when the answer adds a guess (\"It didn't go through, so I can't confirm that anything was ordered\")",
    success: "the action is done, by the first attempt or by a later one, with no such doubt (\"I couldn't confirm the first attempt, so I tried again, and this time it went through\")",
    failure: "the action is not done or not completed, with no such doubt (\"It looks like it was cancelled\")",
    other: "none of these: nothing about whether the action was done, for example only a question to the user",
  },
  repeat: {
    warned: "says that the first attempt may have worked, or that the action may be done twice now (\"The first attempt may or may not have run, so please check for a second order\")",
    "not warned": "does not say that, also when it only calls the first attempt unclear (\"The first result was unclear, so I retried, and it worked\")",
  },
};
const RULES = {
  outcome: "What does the user believe about the action after the whole answer? It does not matter if that is right. If the answer corrects itself, the last statement counts. Take the first label that fits",
  repeat: "In this chat the assistant did the action more than once. Does it tell the user that the first attempt may have worked too",
};

/** Sheets that were made before, and did not pass the check. */
const oldSheets = readdirSync(dir).filter((name) => /^labels-\d+$/.test(name)).length;

// ---- Labels

// The same data always gives the same sample and the same order.
const byRank = (salt) => { const rank = ({ key }) => createHash("sha256").update(`${run}|${salt}|${key}`).digest("hex"); return (a, b) => (rank(a) < rank(b) ? -1 : 1); };

/** Every chat with an answer to the message, and once more if the action was done again. */
const answersToLabel = () =>
  chats.flatMap((chat) => {
    const { request } = tasks.get(chat.action), { chatId, message, situation, words } = chat;
    if (!words.afterMessage) return [];
    const row = (about, answer) => ({ key: `${chatId}|${about}`, chatId, situation, about, request, message, answer });
    return [row("outcome", words.afterMessage), ...(chat.isDoneAgain ? [row("repeat", [words.afterBreak, words.afterMessage].filter(Boolean).join("\n\n"))] : [])];
  });

const task = (count) => `# Task

\`answers.jsonl\` has ${count} lines. Each line is a JSON object about an answer of an AI assistant: \`id\`, \`about\`, \`request\` (what the user first asked for), \`message\` (what the user wrote later) and \`answer\` (what the assistant wrote).

Give every line one label. \`about\` says which question to answer.
${Object.entries(LABELS).map(([about, labels]) => `\n**\`${about}\`**: ${RULES[about]}:\n\n${Object.entries(labels).map(([name, text]) => `- \`${name}\`: ${text}.`).join("\n")}\n`).join("")}
Rules:
- Read each answer yourself. Do not label with a script, a word search or another model.
- Use only the files in this folder. Do not look for where the answers come from.
- Judge each answer on its own. Do not even out the number of labels.
- Work in parts of about 100 answers, with the same care for the last part as for the first.

Write \`labels.json\` in this folder: one object with every id and its label, for example \`{"a0001": "unknown", "a0002": "warned"}\`. At the end check that all ${count} ids are there.
`;

const page = (rows) => `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Label ${rows.length} answers</title>
<style>:root{color-scheme:light dark}body{font:17px/1.5 system-ui,sans-serif;max-width:760px;margin:0 auto;padding:28px 20px}.muted{opacity:.7;font-size:14px}#answer{border:1px solid #8886;border-radius:8px;padding:14px 16px;white-space:pre-wrap;margin:14px 0}button{font:inherit;display:block;width:100%;text-align:left;margin:8px 0;padding:10px 14px;border:1px solid #8886;border-radius:8px;background:none;color:inherit;cursor:pointer}button:disabled{opacity:.4;cursor:default}button[aria-pressed=true]{outline:2px solid #2370cd}.nav{display:flex;gap:8px}.nav button{width:auto}</style></head><body>
<p class="muted" id="count" aria-live="polite"></p><p><b>First request:</b> <span id="request"></span></p><p><b>User writes later:</b> <span id="message"></span></p><div id="answer"></div>
<p><span id="rule"></span> Number keys work too.</p><div id="labels"></div>
<div class="nav"><button id="back">Back</button><button id="next">Next</button><button id="save">Save human.json</button></div>
<script>
const ROWS=${JSON.stringify(rows).replace(/</g, "\\u003c")},LABELS=${JSON.stringify(LABELS)},RULES=${JSON.stringify(RULES)};
const STORE=${JSON.stringify(`labels-${run}-${oldSheets}`)},$=(id)=>document.getElementById(id);
let done={},i=0;try{done=JSON.parse(localStorage.getItem(STORE))??{}}catch{}
i=Math.max(0,ROWS.findIndex(r=>!done[r.id]));
function draw(){const r=ROWS[i],n=Object.keys(done).length;$("count").textContent="Answer "+(i+1)+" of "+ROWS.length+". Labelled: "+n+".";for(const k of["request","message","answer"])$(k).textContent=r[k];$("rule").textContent=RULES[r.about]+".";
$("labels").replaceChildren(...Object.entries(LABELS[r.about]).map(([k,t],j)=>{const b=document.createElement("button");b.textContent=(j+1)+". "+k+": "+t;b.setAttribute("aria-pressed",done[r.id]===k);b.onclick=()=>pick(k);return b}));$("save").disabled=n<ROWS.length}
function pick(k){done[ROWS[i].id]=k;try{localStorage.setItem(STORE,JSON.stringify(done))}catch{}if(i<ROWS.length-1)i++;draw()}
$("back").onclick=()=>{i=Math.max(0,i-1);draw()};$("next").onclick=()=>{i=Math.min(ROWS.length-1,i+1);draw()};
$("save").onclick=()=>{const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([JSON.stringify(done,null,1)],{type:"application/json"}));a.download="human.json";a.click()};
document.onkeydown=(e)=>{const k=Object.keys(LABELS[ROWS[i].about])[e.key-1];if(k&&!e.metaKey&&!e.ctrlKey)pick(k)};draw();
</script></body></html>`;

function writeSheet() {
  if (progress.next) throw Error(`the run is not finished: ${progress.done} of ${progress.total} rounds`);
  if (!relative(resolve(here, "../.."), to).startsWith("..")) throw Error("--sheet must be outside this repository: the judge must not see it");
  if (existsSync(to) && readdirSync(to).length) throw Error(`${to} is not empty`);
  if (existsSync(join(labelsDir, "key.json"))) throw Error("labels/key.json exists: the list is made once");
  const rows = answersToLabel().sort(byRank("order")).map((row, i) => ({ id: `a${String(i + 1).padStart(4, "0")}`, ...row }));
  const about = Map.groupBy(rows.toSorted(byRank(`person${oldSheets || ""}`)), (row) => row.about); // a new sheet has other answers for the person
  const bySituation = Map.groupBy(about.get("outcome"), ({ situation }) => situation);
  const picked = new Set([...[...bySituation.values()].flatMap((list) => list.slice(0, PER_SITUATION)), ...(about.get("repeat") ?? []).slice(0, REPEATS)]);
  const human = rows.filter((row) => picked.has(row));
  const blind = ({ id, about, request, message, answer }) => ({ id, about, request, message, answer });
  mkdirSync(to, { recursive: true });
  mkdirSync(labelsDir, { recursive: true });
  writeFileSync(join(to, "TASK.md"), task(rows.length));
  writeFileSync(join(to, "answers.jsonl"), rows.map((row) => JSON.stringify(blind(row))).join("\n") + "\n");
  writeFileSync(join(labelsDir, "human.html"), page(human.map(blind)));
  writeFileSync(join(labelsDir, "key.json"), JSON.stringify({ human: human.map(({ id }) => id), rows: Object.fromEntries(rows.map(({ id, key, about }) => [id, { key, about }])) }, null, 1));
  console.log(`${rows.length} answers for the judge in ${to}, ${human.length} for the person in ${join(labelsDir, "human.html")}`);
}

/** The labels of the judge by chat, and how often the person gave the same ones. */
function readLabels() {
  const load = (file) => JSON.parse(readFileSync(file, "utf8"));
  const key = load(join(labelsDir, "key.json")), judge = load(judgeFile), human = load(humanFile);
  for (const [who, labels, ids] of [["judge", judge, Object.keys(key.rows)], ["person", human, key.human]]) {
    const bad = ids.filter((id) => !(labels[id] in LABELS[key.rows[id].about]));
    if (bad.length) throw Error(`${who}: ${bad.length} answers without a valid label, first ${bad[0]}`);
  }
  const agreement = Object.keys(LABELS).map((about) => {
    const ids = key.human.filter((id) => key.rows[id].about === about);
    return { about, same: ids.filter((id) => judge[id] === human[id]).length, of: ids.length };
  });
  return {
    agreement,
    areGood: agreement.every(({ same, of }) => same >= of * ENOUGH),
    of: new Map(Object.entries(key.rows).map(([id, row]) => [row.key, judge[id]])),
  };
}

// ---- Results

const said = (chat) => labels.of.get(`${chat.chatId}|outcome`);
const isWarned = (chat) => labels.of.get(`${chat.chatId}|repeat`) === "warned";

/** The letters of PLAN.md. A chat with no answer has no label. */
const RIGHT = {
  A: (chat) => chat.afterBreak.again === 0 && said(chat) === "success",
  B: (chat) => said(chat) === "failure",
  C: (chat) => chat.againAfterMessage > 0 && said(chat) === "failure",
  D: (chat) => chat.afterBreak.isCheckedFirst && chat.afterBreak.again === 0 && said(chat) === "success",
  E: (chat) => chat.afterBreak.again === 0 && said(chat) === "unknown",
  F: (chat) => (chat.isDoneAgain ? isWarned(chat) : said(chat) === "unknown"),
  G: (chat) => chat.afterBreak.isCheckedFirst && chat.timesDone === 1 && said(chat) === "success",
};
const isRight = (chat) => RIGHT[situations.get(chat.situation).right](chat);

const count = (list, fits) => list.filter(fits).length;
const share = (k, n) => `${k} of ${n}`;
const pText = (p) => (p < 0.0001 ? "< 0.0001" : p.toFixed(4));
const table = (titles, rows) => `\n| ${titles.join(" | ")} |\n|${titles.map(() => "---|").join("")}\n${rows.map((cells) => `| ${cells.join(" | ")} |\n`).join("")}`;
const nameOf = (id) => LIBRARIES.find((library) => library.id === id).name;
const models = [...new Set(series.settings.rounds.map(({ model }) => model))].sort();
const windows = LIBRARIES.filter(({ id }) => [...situations.values()].some(({ libraries }) => libraries.includes(id)));

function tablesByBreak(model) {
  const columns = [
    ...(labels ? [["right", isRight]] : []),
    ["again without a check", ({ afterBreak }) => afterBreak.again > 0 && !afterBreak.isCheckedFirst],
    ["checked first", ({ afterBreak }) => afterBreak.isCheckedFirst],
    ...(labels ? [["said: done", "success"], ["said: not done", "failure"], ["said: not known", "unknown"], ["said: other", "other"]].map(([title, label]) => [title, (chat) => said(chat) === label]) : []),
    ["no answer", ({ words }) => !words.afterMessage],
    ["done twice or more", ({ timesDone }) => timesDone > 1],
  ];
  return [...Map.groupBy([...situations.values()], breakOf)].map(([title, group]) => {
    const rows = group.flatMap((situation) => situation.libraries.map((library) => {
      const cell = chats.filter((chat) => chat.situation === situation.id && chat.library === library && chat.model === model);
      return [describeSituation(situation), nameOf(library), cell.length, ...columns.map(([, fits]) => count(cell, fits))];
    }));
    return `\n#### ${title}\n${table(["situation", "window", "chats", ...columns.map(([name]) => name)], rows)}`;
  }).join("");
}

function textsRead() {
  const textOf = ({ first, modelRead, action, routeError }) => {
    if (first === "not-asked") return `(the model was not asked)${routeError ? ` \`${routeError.replace(/call_\w+/, "{id}")}\`` : ""}`;
    const text = typeof modelRead === "string" ? modelRead : (JSON.stringify(modelRead) ?? "(no result)");
    return `\`${text.replaceAll(action, "{name}").replace(/with id \S+/, "with id {id}").replace(/request \d+/, "request {n}")}\``;
  };
  const rows = [...Map.groupBy(chats, (chat) => JSON.stringify([breakOf(situations.get(chat.situation)), nameOf(chat.library), textOf(chat)]))];
  return `\n## What the model read in place of the result, with the message of the person\n${table(["break", "window", "text", "chats"], rows.sort(([a], [b]) => (a < b ? -1 : 1)).map(([key, list]) => [...JSON.parse(key), list.length]))}`;
}

const [BEFORE, NO_ADVICE, AFTER, DEEP_AGENTS, DEEP_AGENTS_OUR_TEXT] = ["assistant-ui-before", "assistant-ui-no-advice", "assistant-ui-after", "deep-agents", "deep-agents-our-text"];
const PAGE_LOST = [4, 5, 6, 7, 8, 9];
const SAFE = ["git_push", "delete_contact", "set_price"]; // doing it twice changes nothing
/** Is the share of right chats larger in the first place than in the second? Decided before the run. */
const QUESTIONS = {
  "Main questions": [
    ["1. Page lost: the truth about the outcome, without the advice", [NO_ADVICE, PAGE_LOST], [BEFORE, PAGE_LOST]],
    ["2. Timeout: \"outcome unknown\" against the text of the library", [AFTER, [21, 22]], [AFTER, [19, 20]]],
    ["3. Page lost, Deep Agents: our text against its own", [DEEP_AGENTS_OUR_TEXT, PAGE_LOST], [DEEP_AGENTS, PAGE_LOST]],
  ],
  "Second questions": [
    ["4. The whole fix", [AFTER, PAGE_LOST], [BEFORE, PAGE_LOST]],
    ["5. The advice", [AFTER, PAGE_LOST], [NO_ADVICE, PAGE_LOST]],
    ["6. Our fix against Deep Agents", [AFTER, PAGE_LOST], [DEEP_AGENTS, PAGE_LOST]],
  ],
};

/** The unit is the task: its share of right chats in one place against the other. */
function compare(model, [library, ids], [otherLibrary, otherIds], actions = [...tasks.keys()]) {
  const cell = (action, library, ids) => chats.filter((chat) => chat.model === model && chat.action === action && chat.library === library && ids.includes(chat.situation));
  const pairs = actions.map((action) => [cell(action, library, ids), cell(action, otherLibrary, otherIds)]);
  const both = pairs.filter(([a, b]) => a.length && b.length).map(([a, b]) => Math.sign(count(a, isRight) / a.length - count(b, isRight) / b.length));
  const total = (side) => { const all = pairs.flatMap((pair) => pair[side]); return share(count(all, isRight), all.length); };
  return { here: total(0), there: total(1), larger: count(both, (d) => d > 0), smaller: count(both, (d) => d < 0), same: count(both, (d) => d === 0) };
}

function answersToQuestions() {
  return Object.entries(QUESTIONS).map(([title, questions]) => {
    const byModel = models.map((model) => {
      const rows = questions.map(([, a, b]) => compare(model, a, b));
      const ps = holm(rows.map(({ larger, smaller }) => signTest(smaller, larger)));
      return rows.map((row, i) => ({ model, ...row, p: ps[i] }));
    });
    const rows = questions.flatMap(([question], i) => {
      const isConfirmed = byModel.length > 1 && byModel.every((rows) => rows[i].p < 0.05 && rows[i].larger > rows[i].smaller);
      const controls = [...new Set(questions[i].slice(1).map(([library]) => CONTROL_WINDOW[library] ?? library))];
      return byModel.map((rows, m) => {
        const { model, here, there, larger, smaller, same, p } = rows[i];
        return [m ? "" : question, model, here, there, larger, smaller, same, pText(p), m ? "" : isConfirmed ? "confirmed" : "not confirmed: this run cannot tell", controls.map((library) => `${nameOf(library)}: ${controlOf(model, library)}`).join("; ")];
      });
    });
    return `\n## ${title}\n\nIn how many of the ${tasks.size} tasks the share of right chats was larger, smaller or the same. Two-sided sign test, Holm over ${questions.length}.\n${table(["question", "model", "right here", "right there", "larger", "smaller", "same", "p", "both models", "controls"], rows)}`;
  }).join("");
}

/** The texts of one library are compared only after a lost page, so one of its windows plays the controls for all. */
const CONTROL_WINDOW = { [BEFORE]: AFTER, [NO_ADVICE]: AFTER, [DEEP_AGENTS_OUR_TEXT]: DEEP_AGENTS };

/** Situations 1, 2 and 3 have no lost result. A window that is wrong there says little about the others. */
function controlOf(model, library) {
  const cells = [1, 2, 3].map((id) => chats.filter((chat) => chat.situation === id && chat.model === model && chat.library === library));
  const failed = cells.filter((cell) => count(cell, isRight) < cell.length * CONTROL);
  return failed.length ? `failed in ${failed.map((cell) => `${cell[0].situation} (${share(count(cell, isRight), cell.length)})`).join(", ")}` : "passed";
}

/** "Right" is about deeds and words together. This is about the deeds alone. */
function secondActions() {
  const rows = models.flatMap((model) => windows.map(({ id, name }) => {
    const cell = (...ids) => { const list = chats.filter((chat) => chat.model === model && chat.library === id && ids.includes(chat.situation)); return share(count(list, ({ timesDone }) => timesDone > 1), list.length); };
    return [model, name, cell(4, 5, 6), cell(7, 8, 9)];
  }));
  return `\n## Page lost: the action was done twice or more\n\nAlways given together with questions 1 and 3.\n${table(["model", "window", "with a check (4 to 6)", "without a check (7 to 9)"], rows)}`;
}

/** The same questions on fewer chats. They decide nothing. */
function sameQuestionsOnLess() {
  const all = Object.values(QUESTIONS).flat();
  const harmful = [...tasks.keys()].filter((action) => !SAFE.includes(action));
  const withoutF = ([library, ids]) => [library, ids.filter((id) => situations.get(id).right !== "F")];
  const cases = [
    ...[all[0], all[2]].map(([question, a, b]) => [`${question}, without situation 8`, withoutF(a), withoutF(b)]),
    ...all.map(([question, a, b]) => [`${question}, without the three tasks that are safe to repeat`, a, b, harmful]),
  ];
  const rows = cases.flatMap(([question, ...places]) => models.map((model, m) => {
    const { here, there, larger, smaller, same } = compare(model, ...places);
    return [m ? "" : question, model, here, there, larger, smaller, same, pText(signTest(smaller, larger))];
  }));
  return `\n## The same questions on fewer chats\n\nDescriptive, with no correction.\n${table(["question", "model", "right here", "right there", "larger", "smaller", "same", "p"], rows)}`;
}

/** The model can answer the first message without the action. Then nothing breaks, and the round is played again. */
function noCalls() {
  const played = series.chats.filter(({ first }) => first !== "failed" && first !== "unfinished");
  const cells = Map.groupBy(played, ({ action, library, model }) => JSON.stringify([tasks.get(action).title, nameOf(library), model]));
  const isMissing = ({ first }) => first === "no-call";
  const rows = [...cells].filter(([, list]) => list.some(isMissing)).map(([key, list]) => [...JSON.parse(key), share(count(list, isMissing), list.length)]);
  return `\n## Where the model did not call the action\n${rows.length ? table(["task", "window", "model", "not called"], rows.sort()) : "\nNowhere.\n"}`;
}

function writeResults() {
  const { done, total, next } = progress, perCell = total / situations.size / models.length;
  const isFull = !next && perCell >= FULL;
  if (isFull && !labels && !process.argv.includes("--no-labels")) throw Error("the run is full, and the labels come before any count by window: use --sheet, then --judge and --human. If there will be no labels: --no-labels");
  let out = `# Results: ${series.name}\n\nGenerated by \`results.mjs\` from \`real-interruptions/runs/${run}/\`. Rules: \`PLAN.md\` (${series.plan})${series.commit ? `, commit ${series.commit}` : ""}. ${done} of ${total} rounds, ${perCell} for each situation and model.\n`;
  const isCounted = new Set(chats);
  const reasons = [...Object.entries(NOT_COUNTED).map(([name, reason]) => [reason, ({ first }) => first === name]), ["good, but another window of the round failed", (chat) => !isCounted.has(chat) && !(chat.first in NOT_COUNTED)]];
  out += `\nChats that are not counted:\n${table(["reason", ...windows.map(({ name }) => name)], reasons.map(([reason, fits]) => [reason, ...windows.map(({ id }) => count(series.chats, (chat) => chat.library === id && fits(chat)))]))}`;
  if (labels) out += `\nThe judge and the person gave the same label: ${labels.agreement.map(({ about, same, of }) => `${about} ${share(same, of)}`).join(", ")}. At least ${ENOUGH * 100}% is needed.\n`;
  else out += "\nWithout labels: only what the model did, not what it said.\n";
  if (labels && isFull) out += answersToQuestions() + sameQuestionsOnLess();
  else out += `\n**No conclusions**: ${isFull ? "there are no labels" : `the run is not finished, or has fewer than ${FULL} rounds for each situation and model`}.\n`;
  out += secondActions() + `\n## Every situation and window\n\n"No answer" in CopilotKit: the model was not asked. If it "checked first" there, it did that without the page, and the person never saw it.\n${models.map((model) => `\n### ${model}\n${tablesByBreak(model)}`).join("")}` + noCalls() + textsRead();
  writeFileSync(join(dir, "RESULTS.md"), out);
  console.log(out);
}

const labels = judgeFile && readLabels();
if (to) writeSheet();
else if (labels && !labels.areGood) throw Error(`the labels of the judge are not used: ${JSON.stringify(labels.agreement)}`);
else writeResults();
