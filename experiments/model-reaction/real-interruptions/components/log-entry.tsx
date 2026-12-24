import { LEVELS, type Level, type LogLine, type ModelMessage } from "@/lib/chat";

const COLOR: Record<Level, string> = { browser: "text-browser", server: "text-server", model: "text-model", tools: "text-tools" };

const clock = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", second: "2-digit", fractionalSecondDigits: 3 });

export function LogEntry({ line, isOpen }: { line: LogLine; isOpen: boolean }) {
  const { time, level, text, data } = line;

  return (
    <div className="grid grid-cols-[80px_50px_minmax(0,1fr)] gap-x-2 py-0.5 text-[13px]">
      <time className="text-xs/5 text-ink-soft tabular-nums">{clock.format(time)}</time>
      <span className={`font-semibold ${COLOR[level]}`}>{LEVELS[level]}</span>
      {data === undefined ? (
        <span>{text}</span>
      ) : (
        <details open={isOpen}>
          <summary>{text}</summary>
          {/* The data takes the full width, under the time and the level */}
          <div className="-ml-36.5 grid gap-1 pt-1">
            {Array.isArray(data) ? (
              data.map((message, index) => <Message key={index} message={message} />)
            ) : (
              <pre className={`${BOX} border-line`}>{typeof data === "string" ? data : JSON.stringify(data, null, 2)}</pre>
            )}
          </div>
        </details>
      )}
    </div>
  );
}

const BOX = "rounded-md border px-2 py-1.5 font-mono text-xs/normal wrap-anywhere whitespace-pre-wrap";

function Message({ message: { role, content, inPlaceOfLostResult } }: { message: ModelMessage }) {
  return (
    <div data-lost={inPlaceOfLostResult} className={`${BOX} ${inPlaceOfLostResult ? "border-accent bg-tint" : "border-line"}`}>
      <strong className="block font-sans font-semibold">{inPlaceOfLostResult ? "tool, in place of the lost result" : role}</strong>
      {typeof content === "string" ? content : `${content.id}: ${content.name}(${JSON.stringify(content.arguments)})`}
    </div>
  );
}
