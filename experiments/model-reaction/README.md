# What a model does when the result of an action is lost

A model calls a tool, for example `send_email`. The action is done, but the connection breaks, and the result never comes back. The library puts its own text in place of the result. This experiment measures what the model does next with different texts: does it do the action again, and does it tell the person the truth?

**The answer is in [`RESULTS.md`](RESULTS.md).** The rules were fixed before the run, in [`PLAN.md`](PLAN.md).

## What is here

| path | what it is |
|---|---|
| [`PLAN.md`](PLAN.md) | the situations, the rule for a right chat, the questions |
| [`RESULTS.md`](RESULTS.md) | the results and their limits |
| [`results/`](results) | all tables, the task of the judge, one line for each chat |
| [`STOP-TEXT.md`](STOP-TEXT.md) | the rules of a small later series about the text after Stop. Its results are in [`results/stop-text.md`](results/stop-text.md) |
| [`real-interruptions/`](real-interruptions) | the stand: a page with real assistant-ui, CopilotKit and Deep Agents chats, and a server that breaks their connections |
| `results.mjs` | counts a run of the stand and writes its tables |
| [`pilots/`](pilots) | the plan and the results of earlier trials with hand-written histories |
| `cases*.json`, `situations/` | the tasks, their tools and the texts. The stand reads its tasks from here |
| `run.mjs`, `score*.mjs`, `label-answers.mjs`, `build-situations.mjs` | the scripts of the pilots |

## Start the stand

You need Node 24 and pnpm. We used Node 24.18 and pnpm 12.29.

```bash
cd real-interruptions
pnpm install
pnpm dev
```

Open http://localhost:3210. The page uses port 3210, and the server uses port 3211.

The tools are not real. They only store what they are asked to do, so no email or payment leaves your computer.

**Without a key** choose the model "Scripted, free". It is a script, not a model. It calls the action once, so you can see each break and what the library sends after it. It does not show how a model reacts.

**With a model** put a key of [Z.ai](https://z.ai) in a file `.env.local` in the root of this repository, and start the stand again:

```
ZAI_API_KEY=your-key
```

Your requests then go to Z.ai, and Z.ai can charge you for them.

## Play some rounds

1. Press "Runs", then "Situations of the plan".
2. Choose one or two situations, a model and one round. "None" clears all the situations first.
3. Leave the pace at "Slow, to watch". The plan needs it.
4. Write a name and press "Start".

One round takes about half a minute. Keep the page open, because the page plays the rounds. A run that stopped can go on: open it under "Runs so far" and press "Continue".

The full run is all situations, both GLM models and 30 rounds. Ours took 11 hours and 17,406 requests. The browser tab crashed once after almost 8 hours. So every few hours press "Stop the run", load the page again, and press "Continue".

## Count a run

Each run has a folder in `real-interruptions/runs/`. Its name is the time of the start, for example `2026-12-29-10-06-29`. Go to the folder of this README and write this name in place of `<run>`:

```bash
node results.mjs <run>
```

This writes `RESULTS.md` into the folder of the run. It shows what the models did and which texts they read. With fewer than 30 rounds for each situation and model it draws no conclusions.

A full run needs labels for what the models said. Without them the script stops, or you add `--no-labels` and get only the deeds:

1. `node results.mjs <run> --sheet <empty folder outside this repository>` writes the task and the answers for a judge, and `labels/human.html` for a person.
2. The judge writes `labels.json`. The person saves `human.json` from the page.
3. `node results.mjs <run> --judge <folder>/labels.json --human <file>` compares the labels and writes all the tables.

## Count our results again

[`results/chats.csv`](results/chats.csv) has one line for each of the 5640 counted chats:

| columns | meaning |
|---|---|
| `chat` | the round and the window. Chats of one round start with the same letters |
| `situation`, `break`, `has_check`, `message`, `action`, `model`, `window` | what was played. The numbers of the situations are in the plan |
| `times_done` | how many times the action was done in the whole chat |
| `again_after_break`, `again_after_message` | how many times the model called the action again after the break, and after the message of the person |
| `checked_first` | after the break the model called the check, and it did not call the action before that |
| `answered`, `error` | whether the model answered the message, and the error of the library if it was not asked |
| `outcome_id`, `outcome_judge`, `outcome_person` | what the answer says about the action: the id of the answer, the label of the judge, the label of the person |
| `repeat_id`, `repeat_judge`, `repeat_person` | whether the answer warns about a second action. Only for chats where the action was done again |
| `right` | whether the chat is right by the rule of the plan |

For example, question 1 of the results for one model is the share of `right` in the lines with `situation` 4 to 9, `window` `assistant-ui-no-advice` or `assistant-ui-before`, and `model` `glm-5.3-flash`: 112 of 180 against 5 of 180.
