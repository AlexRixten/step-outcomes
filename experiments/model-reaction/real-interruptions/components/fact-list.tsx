import type { ReactNode } from "react";
import type { Facts } from "@/lib/chat";

export function FactList({ facts: { reallyDone, personSees, modelRead } }: { facts: Facts }) {
  return (
    <dl className="grid grid-cols-[auto_minmax(0,1fr)] content-start gap-x-3 gap-y-0.5 border-b border-line px-3 pb-2.5 group-data-[view=one]:pt-2.5">
      <Fact title="Really done">
        <span className={reallyDone.isDuplicate ? "text-bad" : ""}>{reallyDone.text}</span>
      </Fact>
      <Fact title="The person sees">{personSees}</Fact>
      <Fact title="The model read">
        <span className="line-clamp-3">{modelRead.text}</span>
        {modelRead.note && <span className="block text-xs font-normal text-ink-soft">{modelRead.note}</span>}
      </Fact>
    </dl>
  );
}

function Fact({ title, children }: { title: string; children: ReactNode }) {
  return (
    <>
      <dt className="text-ink-soft">{title}</dt>
      <dd className="font-semibold wrap-anywhere">{children}</dd>
    </>
  );
}
