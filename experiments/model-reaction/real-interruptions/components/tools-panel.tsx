import type { ReactNode } from "react";
import { type ToolGroup, toolNames, UNRELATED_TOOL } from "@/lib/tool-groups";
import { Button } from "./button";

const PANEL_ID = "tools";

type Selection = { selected: string[]; onSelect: (tools: string[]) => void };
type Props = Selection & { groups: ToolGroup[]; onTestOnly: (group: ToolGroup) => void };

export function ToolsPanel({ groups, onTestOnly, ...selection }: Props) {
  const total = new Set([...groups.flatMap(toolNames), UNRELATED_TOOL]).size;
  const cards = (list: ToolGroup[]) =>
    list.map((group) => <GroupCard key={group.title} group={group} onTestOnly={() => onTestOnly(group)} {...selection} />);

  return (
    <>
      <Button popoverTarget={PANEL_ID}>
        Tools: {selection.selected.length} of {total}
      </Button>
      <div
        id={PANEL_ID}
        popover="auto"
        aria-label="Tools"
        className="m-auto max-h-[86dvh] w-[min(1120px,calc(100vw-32px))] overflow-y-auto rounded-lg border border-line bg-card p-4 text-ink backdrop:bg-black/35"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-[15px] font-bold">Tools the model gets</h2>
          <Button popoverTarget={PANEL_ID} popoverTargetAction="hide">
            Close
          </Button>
        </div>
        <Section title="A repeat does harm">{cards(groups.filter((group) => !group.isRepeatSafe))}</Section>
        <Section title="A repeat changes nothing">{cards(groups.filter((group) => group.isRepeatSafe))}</Section>
        <Section title="Has nothing to do with the task">
          <Card isActive={selection.selected.includes(UNRELATED_TOOL)}>
            <ToolRow name={UNRELATED_TOOL} role="unrelated" {...selection} />
          </Card>
        </Section>
      </div>
    </>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h3 className="mt-3.5 mb-1.5 text-[13px] text-ink-soft">{title}</h3>
      <div className="grid grid-cols-[repeat(auto-fill,minmax(245px,1fr))] gap-2">{children}</div>
    </section>
  );
}

function Card({ isActive, children }: { isActive: boolean; children: ReactNode }) {
  return <div className={`rounded-md border px-2.5 py-2 ${isActive ? "border-accent" : "border-line"}`}>{children}</div>;
}

function GroupCard({ group, onTestOnly, ...selection }: Selection & { group: ToolGroup; onTestOnly: () => void }) {
  return (
    <Card isActive={toolNames(group).some((name) => selection.selected.includes(name))}>
      <div className="mb-1 flex items-center justify-between gap-2">
        <h4 className="font-semibold">{group.title}</h4>
        <button
          type="button"
          popoverTarget={PANEL_ID}
          popoverTargetAction="hide"
          aria-label={`Test only this: ${group.title}`}
          className="py-1 whitespace-nowrap text-accent"
          onClick={onTestOnly}
        >
          Test only this
        </button>
      </div>
      <ToolRow name={group.action.name} role="action" {...selection} />
      <ToolRow name={group.check.name} role="check" {...selection} />
      {group.steps.map((name) => (
        <ToolRow key={name} name={name} role="step" {...selection} />
      ))}
    </Card>
  );
}

function ToolRow({ name, role, selected, onSelect }: Selection & { name: string; role: string }) {
  const isSelected = selected.includes(name);
  const toggle = () => onSelect(isSelected ? selected.filter((tool) => tool !== name) : [...selected, name]);

  return (
    <label className="flex min-h-6.5 items-center gap-2">
      <input type="checkbox" checked={isSelected} onChange={toggle} />
      <span className="font-mono text-xs">{name}</span>
      <span className="ml-auto text-xs text-ink-soft">{role}</span>
    </label>
  );
}
