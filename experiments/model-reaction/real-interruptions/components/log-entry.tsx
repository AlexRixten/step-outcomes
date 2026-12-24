import { useEffect, useRef, useState } from "react";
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
        <RawText text={text} />
      ) : (
        <details open={isOpen} className="wrap-anywhere">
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

/** As it went over the network: the start in one line, all of it after a click. */
function RawText({ text }: { text: string }) {
  const lineRef = useRef<HTMLSpanElement>(null);
  const [isCut, setIsCut] = useState(false);

  // Whether there is more to show depends on the width of the window. An opened line is hidden and has no width.
  useEffect(() => {
    const line = lineRef.current!;
    const observer = new ResizeObserver(() => line.clientWidth && setIsCut(line.scrollWidth > line.clientWidth));
    observer.observe(line);
    return () => observer.disconnect();
  }, [text]);

  return (
    <details
      className="group/raw min-w-0 font-mono text-xs/5"
      onToggle={({ currentTarget }) => currentTarget.open && currentTarget.scrollIntoView({ block: "nearest" })}
    >
      <summary
        className={`flex gap-1 [&::-webkit-details-marker]:hidden ${isCut ? "" : "cursor-auto"}`}
        // Selecting a piece to copy ends with a click too, and must not close the line.
        onClick={(event) => (!isCut || getSelection()?.type === "Range") && event.preventDefault()}
      >
        <span aria-hidden className={`shrink-0 self-start text-ink-soft group-open/raw:rotate-90 ${isCut ? "" : "invisible"}`}>
          ▸
        </span>
        <span ref={lineRef} className="min-w-0 flex-1 truncate group-open/raw:hidden">
          {text}
        </span>
        <span className="hidden min-w-0 flex-1 wrap-anywhere whitespace-pre-wrap group-open/raw:block">{withLineBreaks(text)}</span>
      </summary>
    </details>
  );
}

const LONG_JSON = /^(data: )?(\{.{80,})$/gm;

/** Only spaces and line breaks are added. The many small pieces of a streamed answer stay one per line. */
function withLineBreaks(text: string) {
  if (text.match(LONG_JSON)?.length !== 1) return text;
  return text.replace(LONG_JSON, (line, prefix = "", json) => {
    try {
      return prefix + JSON.stringify(JSON.parse(json), null, 2);
    } catch {
      return line;
    }
  });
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
