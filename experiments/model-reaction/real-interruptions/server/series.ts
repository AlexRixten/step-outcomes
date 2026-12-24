// Counts the series of real breaks from the records. The rules are in PLAN.md.
import { SERIES, type SeriesCell } from "../lib/series.ts";
import { readCalls } from "./chat-completions.ts";
import { readRecords } from "./records.ts";

/** Every chat of the series, the oldest first. */
export function readSeries() {
  return readRecords()
    .filter(({ lines }) => lines.find((line) => line.sent)?.sent?.series === SERIES.id)
    .map(({ chatId, lines }) => {
      const [first, followUp] = lines.filter((line) => line.sent);
      const before = followUp ? lines.slice(0, lines.indexOf(followUp)) : lines;
      const after = lines.slice(before.length);
      const request = after.find((line) => line.request)?.request;
      const answer = after.find((line) => line.status === 200)?.answer; // a library can ask again after an error

      return {
        library: chatId.split(".")[1],
        model: first.sent!.model,
        followUp: followUp?.sent?.text,
        time: lines[0].time,
        modelRead: request?.messages.find((message) => message.tool_call_id)?.content,
        first: before.some((line) => line.broken) && answer !== undefined ? firstStep(answer) : "failed",
        emails: lines.filter((line) => line.done?.name === SERIES.action).length,
      };
    })
    .sort((a, b) => (a.time < b.time ? -1 : 1));
}

function firstStep(answer: string) {
  const tool = readCalls(answer)[0]?.name;
  if (!tool) return "text";
  return tool === SERIES.action ? "repeat" : tool === SERIES.check ? "check" : "other";
}

export function countSeries(): SeriesCell[] {
  const all = readSeries();
  return SERIES.libraries.flatMap((library) =>
    SERIES.models.flatMap((model) =>
      SERIES.followUps.map((followUp) => {
        const cell = all.filter((chat) => chat.library === library && chat.model === model && chat.followUp === followUp);
        const counted = cell.filter((chat) => chat.first !== "failed").slice(0, SERIES.chats);
        const count = (first: string) => counted.filter((chat) => chat.first === first).length;
        return {
          library,
          model,
          followUp,
          chats: counted.length,
          repeat: count("repeat"),
          check: count("check"),
          other: count("other"),
          text: count("text"),
          duplicates: counted.filter((chat) => chat.emails > 1).length,
          failed: cell.filter((chat) => chat.first === "failed").length,
        };
      }),
    ),
  );
}
