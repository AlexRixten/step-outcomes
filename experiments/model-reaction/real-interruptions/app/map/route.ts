import { readFile } from "node:fs/promises";
import { MAP_FILE } from "@/lib/map-file";

export const dynamic = "force-dynamic"; // map.mjs can write a new map while the page runs

export async function GET() {
  return new Response(await readFile(MAP_FILE), { headers: { "content-type": "text/html; charset=utf-8" } });
}
