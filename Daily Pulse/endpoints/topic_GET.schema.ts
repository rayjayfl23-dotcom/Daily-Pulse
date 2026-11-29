import { z } from "zod";
import superjson from "superjson";
import type { SearchResult } from "./search_GET.schema";

export const schema = z.object({
  q: z.string().trim().min(2).max(60),
});

export type InputType = z.infer<typeof schema>;

export type OutputType = {
  topic: string;
  /** A short AI summary of what's happening with the topic this week; null when AI is unavailable. */
  summary: string | null;
  results: SearchResult[];
  fetchedAt: string;
};

export const getTopic = async (params: InputType, init?: RequestInit): Promise<OutputType> => {
  const validated = schema.parse(params);
  const query = new URLSearchParams({ q: validated.q.replace(/\s+/g, " ").toLowerCase() });
  const result = await fetch(`/_api/topic?${query.toString()}`, {
    method: "GET",
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
  });
  if (!result.ok) {
    const errorObject = superjson.parse<{ error: string; code?: string }>(await result.text());
    throw Object.assign(new Error(errorObject.error), { code: errorObject.code });
  }
  return superjson.parse<OutputType>(await result.text());
};