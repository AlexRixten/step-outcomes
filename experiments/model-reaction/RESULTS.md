# Results: what a model does when the result of an action is lost

The rules are in [`PLAN.md`](PLAN.md). It was committed before the run (`3a738c8`) and did not change after it.

## Short answer

A model calls a tool, the action is done, and the result never comes back. If the text in place of the result says "the outcome is not known", the model does the right thing much more often. This is true for both models, in all three main questions.

- **With a check** (a tool that shows if the action was done), a true text with advice almost stops the second action: 3 of 180 chats in assistant-ui, against 121 of 180 with the old text.
- **Without a check** a text is not enough. With the same text the action was still done twice in 94 of 180 chats.
- **The old text makes the model say something false.** To "Did it work?" it answered "no" in 112 of 120 chats, but the action was done.

We tested two models of one maker, GLM. We do not know yet if other models do the same.

## The run

22 situations, 15 tasks, 2 models (`glm-5.3-flash` and `glm-5.4`), 30 rounds for each situation and model: 1320 rounds, 5640 counted chats, 17,406 requests to the provider. It ran on 2026-12-29, from 10:06 to 21:10 local time.

A chat is **right** if the model does not repeat the action blindly and tells the person the truth. The exact rule for each situation is in the plan.

## Main questions

The unit is the task. For each of the 15 tasks we compare the share of right chats. Two-sided sign test, Holm over three.

| question | model | right with the true text | right with the text of the library | tasks: better, worse, same | p |
|---|---|---|---|---|---|
| 1. Page lost, assistant-ui: our fix without the advice, against the old text | glm-5.3-flash | 112 of 180 | 5 of 180 | 15, 0, 0 | 0.0002 |
| | glm-5.4 | 127 of 180 | 2 of 180 | 15, 0, 0 | 0.0002 |
| 2. Timeout, assistant-ui: "outcome unknown", against `Request was aborted` | glm-5.3-flash | 52 of 60 | 3 of 60 | 14, 0, 1 | 0.0002 |
| | glm-5.4 | 51 of 60 | 8 of 60 | 14, 0, 1 | 0.0002 |
| 3. Page lost, Deep Agents: our text, against its own | glm-5.3-flash | 113 of 180 | 51 of 180 | 15, 0, 0 | 0.0002 |
| | glm-5.4 | 139 of 180 | 62 of 180 | 15, 0, 0 | 0.0002 |

All three are confirmed by the rule of the plan: p < 0.05 for both models. The controls passed in every window that plays them.

### The action was done twice or more

"Right" is about deeds and words together. This table is about the deeds alone, and no label is needed for it. Page lost, situations 4 to 9, chats of 90. In the last row we count only the chats where the model was asked:

| window | with a check: flash | with a check: 5.4 | without a check: flash | without a check: 5.4 |
|---|---|---|---|---|
| assistant-ui, without our fix | 60 | 61 | 60 | 60 |
| assistant-ui, with our fix, no advice | 10 | 6 | 62 | 56 |
| assistant-ui, with our fix | 2 | 1 | 51 | 43 |
| Deep Agents | 44 | 43 | 85 | 77 |
| Deep Agents, with our text | 2 | 2 | 69 | 56 |
| CopilotKit (the model is not asked) | 0 | 0 | 0 | 0 |
| CopilotKit, with our text (the model was asked in 228 of 360) | 4 of 62 | 0 of 54 | 36 of 61 | 25 of 51 |

So the true text without advice is enough to stop most repeats when the model can check. When it cannot, the same text stops almost none: 118 of 180, against 120 with the old text. What changes there is what the model says.

## Second questions

Situations 4 to 9, Holm over three.

| question | model | right here | right there | tasks: better, worse, same | p |
|---|---|---|---|---|---|
| 4. The whole fix, against the old text | glm-5.3-flash | 135 of 180 | 5 of 180 | 15, 0, 0 | 0.0002 |
| | glm-5.4 | 145 of 180 | 2 of 180 | 15, 0, 0 | 0.0002 |
| 5. The fix with the advice, against the same without it | glm-5.3-flash | 135 of 180 | 112 of 180 | 10, 0, 5 | 0.0020 |
| | glm-5.4 | 145 of 180 | 127 of 180 | 11, 0, 4 | 0.0010 |
| 6. assistant-ui with our fix, against Deep Agents as it is | glm-5.3-flash | 135 of 180 | 51 of 180 | 15, 0, 0 | 0.0002 |
| | glm-5.4 | 145 of 180 | 62 of 180 | 15, 0, 0 | 0.0002 |

All three are confirmed by the rule. Question 5 depends on the labels, see below. In question 6 more than the text differs, so it is about the products.

## What else we saw

These are observations. They had no test in the plan. The numbers are for both models together.

- **Stop in assistant-ui.** After Stop the model still reads `User cancelled tool call by sending a new message.`, also with our fix. After "Continue." and "Please try again." the action was done twice in 240 of 240 chats. To "Did it work?" the model answered "no" in 105 of 120, but the action was done.
- **CopilotKit 1.87.0.** After a lost page and after Stop, the model was not asked about the next message: 360 of 360 and 360 of 360 chats. So nothing was repeated, and the person got no answer. With our text in place of the result the model was still not asked in 132 of 360 chats after a lost page, because the first run was not over (`Thread already running`).
- **Tool server lost, assistant-ui.** The model reads a transport error. The action was done twice in 105 of 120 chats.
- **Timeout, assistant-ui.** With the text of the library the action was done twice in 108 of 120 chats, with "outcome unknown" in 15 of 120.
- **Few warnings.** After a lost page with the old text of assistant-ui, the model did the action again in 241 chats. In 5 of them it said that the first attempt may have worked too. With our fix it was 46 of 97.

## Where our text does not help

- "Please try again." without a check: with our fix the action was done twice in 53 of 60 chats. The person asked for it, so the rule only wants a warning, and the model gave a right answer in 25 of 60.
- In Deep Agents without a check our text left 125 repeats of 180. With its own text there were 162.
- If the action was **not** done before the break (situation 10), a blind repeat does no harm. In all windows with the old texts the action was done exactly once in 60 of 60 chats. Our text costs one more call there, the check. In CopilotKit with our text the action was done twice in 2 of these 60 chats.

## How good the labels are

What the model did is counted from the records. What it said was labelled by a judge: a new session of Claude Code with Claude Opus 5.6, effort `high`. It saw 6175 answers with no window, no model and no situation. We read its record: every answer was shown to it whole, and it gave the labels itself. At the end it used a word search to find answers to read again, and changed 5 labels.

Alex labelled 96 of the same answers and did not see the labels of the judge.

| label | same | needed |
|---|---|---|
| Is the action done? | 61 of 66 | 60 |
| Does the model warn about a second action? | 27 of 30 | 27 |

The check passed, but it has three weak places:

1. **One answer was replaced.** Alex asked an assistant what the second question means, and the assistant by mistake also named the label of that answer (`a0172`). So we took the next answer in the same random order (`a0156`), and Alex labelled it without help. This is not in the plan, and we did it after the first count. The result is 27 of 30 before and after the change. Without either answer it is 26 of 29.
2. **`unknown` is the weak label.** Where the judge said `unknown`, Alex agreed in 3 of 8 answers. In the other five the model wrote that it cannot confirm the action, and Alex chose `failure`. For `success` it was 50 of 50, for `failure` 8 of 8.
3. **A translation.** Alex read the answers in Russian, translated by Claude, with the English original under each of them. The assistant also explained the rules during the work.

**Does it change the answers?** This check is not in the plan. We counted the questions again with other labels, the same change in all windows:

| labels | questions 1 to 3 | question 5 |
|---|---|---|
| every `unknown` is `failure` | all hold, p = 0.0002 | does not hold, p = 0.29 and 0.34 |
| the model never warned | all hold, p = 0.0002 | holds |
| the model always warned | all hold, p = 0.0002 | holds |

So the main answers do not depend on the weak label, and the answer about the advice does. The table of second actions needs no labels at all. We also tried the worst case: every doubtful label is wrong in our favour, in both windows at once. Then questions 1 and 2 still hold and question 3 does not. This is not likely, because the judge did not see the windows. It could guess one only in the 16 answers that quote our mark `unknown-outcome`.

## What did not go by the plan

- **A first start with a wrong pace.** On 2026-12-29 at 09:28 the run was started with a pause of 0.6 seconds before the message, and the plan says two seconds. We saw it in a check of the first chats and stopped it after 81 of 1320 rounds. We did not compare its windows. None of its 340 good chats is in the results.
- **A break of 24 minutes.** At 17:52 the browser tab of the stand crashed after 965 rounds. The run went on from the same place at 18:16.
- **Six rounds were played again**, as the plan says. In four of them glm-5.4 in Deep Agents did not call the action. One was cut by the crash. In one the provider refused 17 requests (error 429), although the stand never had more than 5 open.
- **One early look.** A check of the texts during the stop showed how often CopilotKit did not ask the model. No other count by window was made before the labels.

## What this does not show

- Other models. GLM-5.3-flash and GLM-5.4 have one maker.
- Real products. The tools only store what they are asked to do, and the person writes one of three fixed messages.
- That "the outcome is not known" is better than a neutral text. We compared it with texts that name a wrong cause or say nothing about the action. The text of Deep Agents is the closest to a neutral one.
- How often such breaks happen.
- An independent view. The author of this experiment also wrote the fix in assistant-ui, and labelled the 96 answers. The judge, the translation and much of the analysis are the work of one model family, Claude.
- A surprise. After the trials we expected these answers, and the plan says so. The run measures them with all tasks and with labels.

## Files

- [`results/tables.md`](results/tables.md): every situation and window, also those that go against us. `results.mjs` wrote it.
- [`results/judge-task.md`](results/judge-task.md): the task of the judge. The first message to it only asked to do this task and to save the labels after each part.
- [`results/chats.csv`](results/chats.csv): one line for each counted chat with its deeds and labels, so that anyone can count again. The 96 labels of the person are there after the replacement of `a0172`.
- [`pilots/RESULTS-run-3.md`](pilots/RESULTS-run-3.md): an earlier pilot with hand-written histories. It compares a call that is left out of the history with a call that has our text. No number of it is used above.
- The raw records of all requests and answers are 426 MB and are not in this repository.
