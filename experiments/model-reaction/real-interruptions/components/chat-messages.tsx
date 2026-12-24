import { useScrollToEnd } from "@/hooks/use-scroll-to-end";
import type { ChatItem } from "@/lib/chat";

export function ChatMessages({ items }: { items: ChatItem[] }) {
  const ref = useScrollToEnd<HTMLDivElement>(items.length);

  return (
    <div
      ref={ref}
      tabIndex={0}
      className="overflow-y-auto border-line px-3 py-2.5 group-data-[view=one]:row-span-2 group-data-[view=one]:border-r max-md:max-h-[45dvh]"
    >
      {items.length === 0 && <p className="text-ink-soft">No messages yet.</p>}
      {items.map((item, index) =>
        item.type === "call" ? <CallCard key={index} name={item.name} status={item.status} /> : <Bubble key={index} author={item.type} text={item.text} />,
      )}
    </div>
  );
}

const BUBBLE = { user: "ml-auto border-transparent bg-tint", assistant: "border-line" };

function Bubble({ author, text }: { author: keyof typeof BUBBLE; text: string }) {
  return <div className={`mb-2 w-fit max-w-[88%] rounded-lg border px-3 py-1.5 wrap-anywhere ${BUBBLE[author]}`}>{text}</div>;
}

function CallCard({ name, status }: { name: string; status?: string }) {
  return (
    <div className="mb-2 flex justify-between gap-3 rounded-md border border-line px-3 py-1.5">
      <span>{name}</span>
      <strong className="font-semibold">{status}</strong>
    </div>
  );
}
