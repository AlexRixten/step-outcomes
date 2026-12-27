import type { PlanSettings, Series, SeriesResults } from "./series";
import { STAND_URL } from "./stand";

async function ask<T>(path = "", init?: RequestInit): Promise<T> {
  const answer = await fetch(`${STAND_URL}/series${path}`, init);
  return answer.json();
}

export const listSeries = () => ask<(Series & { chatCount: number })[]>();
export const loadSeries = (id: string) => ask<SeriesResults>(`/${id}`);
export const createSeries = (series: Pick<Series<PlanSettings>, "name" | "settings">) => ask<Series>("", { method: "POST", body: JSON.stringify(series) });
