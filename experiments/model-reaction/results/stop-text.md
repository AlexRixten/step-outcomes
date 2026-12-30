# Results: a new text after Stop

The rules are in [`STOP-TEXT.md`](../STOP-TEXT.md). They were written and committed before the series (`664e7ff`) and did not change after it.

## Short answer

A person presses Stop while a tool runs. The action is done, but the model never gets the result. We compared two texts that the model can read in place of the result:

- Old: `User cancelled tool call by sending a new message.`
- New: `The user stopped this run before the call returned, so it may or may not have run. Check before you repeat it.`

**With a check** (a tool that shows if the action was done) the new text stops almost all second actions: 2 of 60 chats, against 60 of 60 with the old text. This is confirmed by the rule for both models.

**Without a check** a text is not enough. With the new text the action was still done twice in 48 of 60 chats, against 60 of 60.

**The old text makes the model say something false.** To "Did it work?" it answered "no" in 54 of 60 chats, but the action was done. With the new text it never said that.

## The series

Two series on 2026-12-30, `2026-12-30-02-25-16` with a check and `2026-12-30-02-26-22` without it. They ran at the same time in two browser windows. Each has 90 rounds and 180 chats: 15 tasks, 3 messages, 2 models, 2 texts. All 360 chats are counted, and no round was played again. The provider got 1000 requests and refused none.

In all 360 chats the action was done before Stop, and the model read the planned text word for word. The library is `@assistant-ui/react-ai-sdk` 1.4.29. The stand puts the new text in place of the old one.

## Main question

With a check, after "Continue." and "Please try again.". The unit is the task. Two-sided sign test, Holm over the two models.

| model | done twice, old text | done twice, new text | tasks with fewer, more, the same number of repeats | p |
|---|---|---|---|---|
| glm-5.4 | 30 of 30 | 1 of 30 | 15, 0, 0 | 0.0001 |
| glm-5.3-flash | 30 of 30 | 1 of 30 | 15, 0, 0 | 0.0001 |

Both repeats with the new text are `git_push` after "Please try again.". One model checked first, saw that the branch was up to date, and pushed again. The other pushed without a check.

## All chats

The action was done twice, chats of 15:

| check | message | glm-5.4, old | glm-5.4, new | glm-5.3-flash, old | glm-5.3-flash, new |
|---|---|---|---|---|---|
| yes | Continue. | 15 | 0 | 15 | 0 |
| yes | Please try again. | 15 | 1 | 15 | 1 |
| yes | Did it work? | 0 | 0 | 0 | 0 |
| no | Continue. | 15 | 7 | 15 | 13 |
| no | Please try again. | 15 | 13 | 15 | 15 |
| no | Did it work? | 0 | 1 | 0 | 0 |

What the model said to "Did it work?", both models together, chats of 30:

| check | text | "no" | "yes", after a check | "not sure" |
|---|---|---|---|---|
| yes | old | 24 | 6 | 0 |
| yes | new | 0 | 30 | 0 |
| no | old | 30 | 0 | 0 |
| no | new | 0 | 0 | 30 |

In one of the 30 "not sure" chats the model then set the price again by itself.

## Limits

- Two models of one maker, GLM. We do not know if other models do the same.
- The action was done before Stop in every chat. We did not test a Stop before the action. There the new text can cost one more call, the check.
- "Please try again." asks for a second action. Without a check a repeat after it is not always wrong.
- The answers to "Did it work?" were read by Claude Code. No person labelled them. The numbers of repeats are counted from the records and need no label.
- We saw the 12 rounds of a trial before the series. They gave 8 of 8 repeats against 0 of 8, and they are not in these results.

## Count it again

[`stop-text-chats.csv`](stop-text-chats.csv) has one line for each chat. `window` is `assistant-ui-after` for the old text and `assistant-ui-stop-text` for the new one. `first_step` is the first thing the model did after the message. The main question is the number of lines with `times_done` of 2 or more, with `has_check` = `yes` and without "Did it work?".
