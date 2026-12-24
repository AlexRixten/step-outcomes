import { existsSync } from "node:fs";
import { ClientStand } from "@/components/client-stand";
import { MAP_FILE } from "@/lib/map-file";
import { readMocks, readToolGroups } from "@/lib/read-cases";

export default function Page() {
  return <ClientStand groups={readToolGroups()} mocks={readMocks()} hasMap={existsSync(MAP_FILE)} />;
}
