import { join } from "node:path";

/** The local map of the whole experiment, written by map.mjs. It is not in the repository, so it can be missing. */
export const MAP_FILE = join(/* turbopackIgnore: true */ process.cwd(), "..", "map.html");
