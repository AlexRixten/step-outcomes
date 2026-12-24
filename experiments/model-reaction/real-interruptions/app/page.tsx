import { Stand } from "@/components/stand";
import { readToolGroups } from "@/lib/read-tool-groups";

export default function Page() {
  return <Stand groups={readToolGroups()} />;
}
