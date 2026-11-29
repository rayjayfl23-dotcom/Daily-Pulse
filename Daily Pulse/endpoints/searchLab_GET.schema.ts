import { z } from "zod";
import superjson from "superjson";
import type { SearchResult } from "./search_GET.schema";

export const searchEngines = ["tinyfish", "exa", "firecrawl"] as const;
export type SearchEngine = (typeof searchEngines)[number];

export const schema = z.object({
  q: z.string().trim().min(2).max(120),
  range: z.enum(["day", "week", "month"]).default("week"),
});

export type InputType = z.input<typeof schema>;

export type EngineRun = {
  engine: SearchEngine;
  connected: boolean;
  ms: number;
  error: string | null;
  /** Results that came with the page's text (only Exa returns it). */
  withText: number;
  results: SearchResult[];
};

export type OutputType = {
  query: string;
  /** The engine the whole app uses right now. */
  active: SearchEngine;
  runs: EngineRun[];
};

export const getSearchLab = async (params: InputType, init?: RequestInit): Promise<OutputType> => {
  const validated = schema.parse(params);
  const query = new URLSearchParams({ q: validated.q, range: validated.range });
  const result = await fetch(`/_api/searchLab?${query.toString()}`, {
    method: "GET",
    ...init,
    headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) },
  });
  if (!result.ok) {
    const errorObject = superjson.parse<{ error: string }>(await result.text());
    throw new Error(errorObject.error);
  }
  return superjson.parse<OutputType>(await result.text());
};