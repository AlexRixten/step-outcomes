# step-outcomes

An AI agent calls `send_email`. The request goes out, but the reply times out, and the run stops. Did the email go out? Nobody knows, and that is the honest answer. But today the interface says "Failed tool", and the agent's next message often says "not sent". So the person sends it again, and Anna gets the email twice.

This repository proposes one small rule: when a call that changes the outside world was sent and no result came back, the harness keeps the status **result unknown** for that call, and the interface says so right under the tool list, where it is seen without opening the list, instead of leaving only "failed".

| Today | Proposed |
|---|---|
| ![Today: the collapsed tool list says "2 tool calls", and a red banner says "Email API timed out"](docs/test-a-without-card.png) | ![Proposed: the collapsed tool list says "2 tool calls · 1 interrupted"; under it, "Result unknown: send_email. The request was sent, but no reply came. The email may have gone out. Check your Sent folder before you send it again." and "Not started: Add meeting to calendar"](docs/test-c-status-on-call.png) |

## What we saw

**People trust "Failed".** We showed the "Today" screen and a variant with a separate status card to people who use AI tools, and asked: "Was the email to Anna sent? What do you do next?" Of 15 people, 7 answered "not sent", 1 answered "sent", 6 could not tell (the right answer), and 1 did not understand the screen. 3 would simply tell the agent to retry. The separate card made no clear difference: "not sent" was 3 of 5 without it and 4 of 10 with it; the red "Failed" above the card won. This was an informal check with friends, not a study.

**Agents lose the uncertainty after a retry.** A fake mail server ([`stand/`](stand)) sends the email for real, then answers the agent with a timeout. Right after the timeout, Claude Code with Opus 5.5 and with Haiku 5.5 reported it well: "I don't know whether it was sent; check your Sent folder." But after the user said "retry", Haiku twice reported "the email was not sent", while two emails had gone out. When the server worded the same timeout as "result unknown" instead of an error, Haiku never said "not sent" and warned about a possible duplicate by itself; with the error wording, the control run said "not sent" twice. In both, "retry" still sent a second email. Details: [`stand/RESULTS.md`](stand/RESULTS.md).

So the status should not depend on how the next message is worded. It belongs to the call, and the harness that runs the tools can set it without the model: a result came back, done; the request was sent and nothing came back, unknown; the call never started, not started.

## Why a convention

Several tools already mark a call that has no result, each in its own way: Claude Code shows "No result recorded", assistant-ui shows "Interrupted tool", and CopilotKit's OpenFuse (now part of OpenBot) keeps an `interrupted` status whose "outcome is unknown until confirmed". The [AG-UI](https://docs.ag-ui.com) protocol has no shared way to say it: `RUN_ERROR` carries a message and a code, but not what happened to each call. The proposal is in [ag-ui-protocol/ag-ui#3454](https://github.com/ag-ui-protocol/ag-ui/issues/3454).

## Demo

A scripted AG-UI agent plays the email case, with no model and no API keys, in an [assistant-ui](https://www.assistant-ui.com) app.

```bash
cd demo
pnpm install
pnpm dev
```

Open http://localhost:3000 and pick the suggestion. Add `?lang=ru` to any page for Russian. The same run has four views:

- `/without-card`: what assistant-ui shows today
- `/status-on-call`: the proposal: the tool list as today, with a count of calls that did not succeed, and the outcome under the list
- `/`: a separate status card under the tool list (an earlier idea)
- `/card-without-next-step`: the card without its next step

Main files:

- `demo/lib/progress-report.ts`: the report format
- `demo/app/api/agent/scenario.ts`: the scripted run
- `demo/components/unknown-outcome-ui.tsx`: the outcome under the tool list
- `demo/lib/demo-text.ts`: every visible string, in English and Russian
- `demo/components/progress-report-card.tsx`: the card

The demo uses a copy of the assistant-ui tool component from before "Failed tool" became "Interrupted tool" in current assistant-ui.

## Decided

- Three statuses per step: done, not started, result unknown. Result unknown means the request was sent and no result came back, so repeating the step may not be safe.
- The harness that runs the tools sets the status, not the model. The model gives only step labels.
- The tool list stays as it is. Its collapsed header counts the calls that did not succeed: "1 interrupted" in amber for a call with no result, "1 failed" in red for a call whose tool returned an error. Right under it the interface names each call with an unknown result, says what to check, and lists the steps that never started. People rarely open the tool list, so nothing that matters is hidden inside it.
- The report uses existing AG-UI events: an `ACTIVITY_SNAPSHOT` with its own `activityType`. No new event type.
- Everything runs locally, for free, with no API keys.

## Open

- A short survey with more people: the "Today" screen against the proposal.
- Whether people read "1 interrupted" in the header as "not sent". If they do, the header should say "1 with no reply" instead.
- How the harness holds back a repeat of a call with an unknown result until the person confirms. Passing the status to the model changes its reports, but not whether it resends on "retry".
- How to mark which tools change the outside world. A read can be repeated safely; a send cannot.
- How the status survives a page reload and reaches the agent on the next run, so that it does not resend by itself. AG-UI activity messages do not travel back to the agent.
- A stream that drops without `RUN_ERROR` ([ag-ui-protocol/ag-ui#2300](https://github.com/ag-ui-protocol/ag-ui/issues/2300)).

## Rejected

- A card with every step under the tool list: people still trusted the "Failed" label above it, and it repeated what the list says.
- The status inside the tool list only: most people never open the list.
- A separate npm package, for now. The logic is small, and it fits better inside existing projects if their maintainers want it.
- A new AG-UI event type: `activityType` is already an open string.

## License

[MIT](LICENSE)
