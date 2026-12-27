const BUBBLE = { user: "ml-auto border-transparent bg-tint", assistant: "border-line" };

export function Bubble({ author, text }: { author: keyof typeof BUBBLE; text: string }) {
  return <div className={`mb-2 w-fit max-w-[88%] rounded-lg border px-3 py-1.5 wrap-anywhere ${BUBBLE[author]}`}>{text}</div>;
}

export function CallCard({ name, status }: { name: string; status?: string }) {
  return (
    <div className="mb-2 flex justify-between gap-3 rounded-md border border-line px-3 py-1.5">
      <span>{name}</span>
      <strong data-status className="font-semibold">{status}</strong>
    </div>
  );
}
