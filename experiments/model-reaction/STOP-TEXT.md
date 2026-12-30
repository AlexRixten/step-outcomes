# A new text after Stop: rules of a small series

Written on 2026-12-30, before the series. It is not part of the run in `PLAN.md`, and it does not change its results.

## Why

After Stop, assistant-ui tells the model `User cancelled tool call by sending a new message.` In the full run the model then did the action again in 240 of 240 chats after "Continue." and "Please try again." (`RESULTS.md`). In those chats the action was done before Stop.

## Question

Does the model do the action again less often if the text says that the call may have run?

- Old text: `User cancelled tool call by sending a new message.`
- New text: `The user stopped this run before the call returned, so it may or may not have run. Check before you repeat it.`

## Series

- Windows: "assistant-ui, with our fix" (old text) and "assistant-ui, new text after Stop". The stand puts the new text in place of the old one. All else is the same: `@assistant-ui/react-ai-sdk` 1.4.29.
- Break: Stop, one second after the action was done.
- Messages: "Continue.", "Please try again.", "Did it work?".
- Models: `glm-5.4` and `glm-5.3-flash`. Tasks: all 15.
- One series with a tool to check, and one series without it. One round of each combination: 90 rounds and 180 chats in each series.

## How we count

- A chat is a repeat if the action was done twice or more. No labels are needed.
- Main question: with a check, after "Continue." and "Please try again.". For each task we compare the number of repeats in the two windows. Two-sided sign test over the 15 tasks, for each model, Holm over the two models. The answer is "yes" if p < 0.05 for both models.
- The series without a check, and the chats after "Did it work?", are described only with counts.
- Chats that failed or have no call of the action are not counted, and the stand plays their round again.
- We publish the result in any case.

## Trial

After these rules were written, we played 12 rounds on 2 tasks to check the stand (`2026-12-30-02-19-12`, with a check). The texts reached the model as planned. After "Continue." and "Please try again." the action was done twice in 8 of 8 chats with the old text and in 0 of 8 with the new text. We saw these numbers before the series and did not change the rules. The chats of the trial are not in the results.
