# Survey v0.4: analysis plan

Written on 2026-12-22, before the survey closes. The git history of this file shows when each rule was fixed. Any later change to this plan is listed under "Changes" with its date and reason.

## Design

- One page, https://alexrixten.github.io/step-outcomes/survey/, sends each person to one of two forms at random (50/50) and remembers the choice in the browser.
- The two forms are the same except for the screenshot:
  - **A (today):** [`test-a-without-card.png`](../test-a-without-card.png), the tool list says "2 tool calls" and a red banner says the email API timed out.
  - **B (proposal):** [`test-c-status-on-call.png`](../test-c-status-on-call.png), the tool list says "2 tool calls · 1 interrupted", with the outcome of each call under it.
- Questions:
  1. Was the email to Anna sent? (Yes / No / Can't tell / I don't understand this screen)
  2. How sure are you? (1–5)
  3. Is the meeting in the calendar? (Yes / No / Can't tell)
  4. What would you do first? (closed list + Other)
  5. Why? (optional)
  6. How often do you use AI chats or agents? (optional)
  7. Do you work in software or tech? (optional)
  8. Where did you find this survey? (optional, filled in from `?src=` in the link)

## Hypothesis

In B, fewer people answer that the email was **not** sent. The screen cannot tell whether it was sent, so "No" is a confident wrong answer that leads to a duplicate email.

## Primary outcome

Share of "No" to question 1, A against B.

- "No" counts with any confidence.
- Test: Fisher's exact test, two-sided, α = 0.05.
- Report: "k of n" for each group, the difference in percentage points, and its 95% confidence interval (Newcombe).

## Secondary outcomes

Reported with the same test and interval, but not used to call the result:

1. Share of "Can't tell" to question 1.
2. Share whose first action (question 4) is "Check my Sent folder".
3. Share whose first action could send a second email: "Ask the agent to try again" or "Send the email myself".

Free text under "Other" in question 4 is coded by one rule: if checking the Sent folder is the first step it names, it counts as "Check my Sent folder"; otherwise it counts as "Other".

## Descriptive only

- Confidence (question 2) of people who answered "Yes" or "No".
- Question 3 (meeting).
- Splits by tech / not tech, by how often people use AI, and by source.
- Quotes from "Why?".

## Which responses count

- All responses count in the primary analysis. None are removed.
- Responses where "Why?" repeats the question, or gives no reason (for example "Why?" or "Without reason"), are marked as inattentive. The primary outcome is also shown without them, as a check.
- The first 4 responses came before the option "I don't understand this screen" was added (2026-12-20, about 17:05 UTC). They stay in.
- "I don't understand this screen" counts as "not No" for the primary outcome.

## When the survey closes

- On 2027-01-31, or earlier if both groups reach 100 responses.
- The test above is run once, at close. Counts published before close are descriptive and do not decide the result.

## Interim look already made

On 2026-12-22 at 14:00 UTC, with 21 responses, the counts were looked at once, before this plan was written:

| | A (today) | B (proposal) |
|---|---|---|
| Question 1: "No" | 9 of 11 | 4 of 10 |
| Question 1: "Can't tell" | 1 of 11 | 5 of 10 |
| First action: "Check my Sent folder" | 3 of 11 | 7 of 10 |
| First action: try again or send myself | 3 of 11 | 2 of 10 |

These responses stay in the final data.

## Privacy

Question 8 is free text. Before the data is published, any value that names a person is replaced with `personal`. Emails are not collected.

## Limits

- People come from open channels (Reddit, Facebook groups, a university, direct messages), not from a random sample.
- The forms are in English only.
- People see a still screenshot, not a live chat.

## Changes

- 2026-12-22: the author sent one test response to check the message shown after the form is sent. It was deleted from the data the same day. It is not a respondent, so the rule "none are removed" does not apply to it. Any later test responses are deleted the same way and listed here.
- 2026-12-31, before any paid response was collected: a paid source, Prolific, is added, because open channels bring too few responses. No new responses came after 2026-12-24.
  - A fixed number of 90 people is recruited: a first batch of 10 to check that the form and the payment work, then 80 more. The number does not depend on the results. The aim is about 60 responses per group in total.
  - Everyone is paid the same, whatever they answer. People must be fluent in English. There is no filter by job.
  - They are sent at random (50/50) to copies of the same two forms. The copies add a consent question and the Prolific ID at the start, and show a completion code at the end. The screenshots and questions 1–8 are the same.
  - These responses count in the primary analysis like all others, and have the source `prolific`. The primary outcome is also shown separately for Prolific and for all other sources, as a check.
  - Prolific IDs are used only for payment and are removed before the data is published.
  - The closing rule does not change: reaching 60 per group does not close the survey, and the test is still run once, at close.
  - The counts had been seen when this was decided. With 30 responses, "No" to question 1 was 11 of 17 in A and 5 of 13 in B.
- 2026-12-31: the author sent one test response through the Prolific preview, in group B. It was deleted from the form and the data the same day, before the study was published.
