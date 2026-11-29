import { z } from "zod";
import superjson from "superjson";

export const searchRanges = ["day", "week", "month"] as const;

export type SearchRange = (typeof searchRanges)[number];

export const schema = z.object({
  q: z.string().trim().min(2, { error: "Type at least 2 characters." }).max(120),
  range: z.enum(searchRanges).default("week"),
});

export type InputType = z.input<typeof schema>;

export type SearchResult = {
  id: string;
  title: string;
  url: string;
  publisher: string;
  publishedAt: string | null;
  snippet: string;
  imageUrl: string | null;
};

export type OutputType = {
  query: string;
  range: SearchRange;
  results: SearchResult[];
  fetchedAt: string;
};

/** Same words, same URL: lets the CDN answer repeat searches without calling TinyFish. */
export const normalizeSearchQuery = (q: string) => q.trim().replace(/\s+/g, " ").toLowerCase();

export const getSearchNews = async (
  params: InputType,
  init?: RequestInit,
): Promise<OutputType> => {
  const validated = schema.parse(params);
  const query = new URLSearchParams({
    q: normalizeSearchQuery(validated.q),
    range: validated.range,
  });
  const result = await fetch(`/_api/search?${query.toString()}`, {
    method: "GET",
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
  });
  if (!result.ok) {
    const errorObject = superjson.parse<{ error: string }>(await result.text());
    throw new Error(errorObject.error);
  }
  return superjson.parse<OutputType>(await result.text());
};